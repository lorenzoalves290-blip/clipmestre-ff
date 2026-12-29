import { spawn } from 'child_process';
import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import OpenAI from 'openai';

export interface VideoProbeInfo {
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
}

export interface ProcessVideoOptions {
  removeSilences: boolean;
  silenceThresholdDb: number;
  minSilenceDuration: number;
  generateSubtitles: boolean;
  subtitleLanguage: string;
  subtitleColorHex: string;
  addZoom: boolean;
  addTransitions: boolean;
  addColorBoost: boolean;
  musicPath?: string | null;
  musicVolume: number;
}

export interface ProcessVideoResult {
  outputPath: string;
  originalDuration: number;
  processedDuration: number;
  silenceRemovedSec: number;
  transcriptSrt: string | null;
}

function runCommand(
  cmd: string,
  args: string[],
  cwd?: string
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { cwd });
    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    proc.on('error', (err) => {
      reject(new Error(`Falha ao executar ${cmd}: ${err.message}. Verifique se o FFmpeg está instalado no PATH.`));
    });

    proc.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(new Error(`${cmd} encerrou com código ${code}: ${stderr.slice(-1200)}`));
      }
    });
  });
}

export async function checkFfmpegAvailable(): Promise<boolean> {
  try {
    await runCommand('ffmpeg', ['-version']);
    return true;
  } catch {
    return false;
  }
}

export async function probeVideo(filePath: string): Promise<VideoProbeInfo> {
  const { stdout } = await runCommand('ffprobe', [
    '-v', 'quiet',
    '-print_format', 'json',
    '-show_format',
    '-show_streams',
    filePath,
  ]);

  const parsed = JSON.parse(stdout);
  const videoStream = parsed.streams?.find((s: any) => s.codec_type === 'video');
  const audioStream = parsed.streams?.find((s: any) => s.codec_type === 'audio');
  const duration = Number(parsed.format?.duration || videoStream?.duration || 0);

  return {
    duration,
    width: Number(videoStream?.width || 1280),
    height: Number(videoStream?.height || 720),
    hasAudio: Boolean(audioStream),
  };
}

interface Segment {
  start: number;
  end: number;
}

async function detectNonSilentSegments(
  inputPath: string,
  duration: number,
  thresholdDb: number,
  minSilenceSec: number
): Promise<Segment[]> {
  const { stderr } = await runCommand('ffmpeg', [
    '-i', inputPath,
    '-af', `silencedetect=noise=${thresholdDb}dB:d=${minSilenceSec}`,
    '-f', 'null',
    '-',
  ]);

  const silences: Segment[] = [];
  let currentStart: number | null = null;

  for (const line of stderr.split('\n')) {
    const startMatch = line.match(/silence_start:\s*([\d.]+)/);
    if (startMatch) {
      currentStart = parseFloat(startMatch[1]);
    }
    const endMatch = line.match(/silence_end:\s*([\d.]+)/);
    if (endMatch && currentStart !== null) {
      silences.push({ start: currentStart, end: parseFloat(endMatch[1]) });
      currentStart = null;
    }
  }

  if (currentStart !== null) {
    silences.push({ start: currentStart, end: duration });
  }

  if (silences.length === 0) {
    return [{ start: 0, end: duration }];
  }

  const padding = 0.1;
  const kept: Segment[] = [];
  let cursor = 0;

  for (const s of silences) {
    const segEnd = Math.min(duration, s.start + padding);
    if (segEnd - cursor > 0.25) {
      kept.push({ start: Math.max(0, cursor - padding), end: segEnd });
    }
    cursor = Math.max(cursor, s.end - padding);
  }

  if (duration - cursor > 0.25) {
    kept.push({ start: Math.max(0, cursor), end: duration });
  }

  // Mescla intervalos muito próximos e limita quantidade para manter o filtergraph estável
  const merged: Segment[] = [];
  for (const seg of kept) {
    const last = merged[merged.length - 1];
    if (last && seg.start - last.end < 0.2) {
      last.end = seg.end;
    } else {
      merged.push({ ...seg });
    }
  }

  return merged.length > 0 ? merged.slice(0, 45) : [{ start: 0, end: duration }];
}

function hexToAssColor(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '&H00FFFFFF';
  const r = clean.slice(0, 2);
  const g = clean.slice(2, 4);
  const b = clean.slice(4, 6);
  return `&H00${b}${g}${r}`.toUpperCase();
}

export async function processVideoWithFFmpeg(
  inputPath: string,
  outputPath: string,
  workDir: string,
  options: ProcessVideoOptions
): Promise<ProcessVideoResult> {
  await fs.mkdir(workDir, { recursive: true });
  await fs.mkdir(path.dirname(outputPath), { recursive: true });

  const probe = await probeVideo(inputPath);
  if (!probe.duration || probe.duration <= 0) {
    throw new Error('Não foi possível ler a duração do vídeo enviado.');
  }

  let workingVideo = inputPath;
  const tempCutPath = path.join(workDir, 'step_cut.mp4');

  // 1. Corte automático de silêncios
  if (options.removeSilences && probe.hasAudio) {
    const segments = await detectNonSilentSegments(
      inputPath,
      probe.duration,
      options.silenceThresholdDb,
      options.minSilenceDuration
    );

    if (segments.length > 1 || (segments.length === 1 && segments[0].end - segments[0].start < probe.duration - 0.5)) {
      const filters: string[] = [];
      const concatInputs: string[] = [];

      segments.forEach((seg, idx) => {
        filters.push(`[0:v]trim=start=${seg.start.toFixed(3)}:end=${seg.end.toFixed(3)},setpts=PTS-STARTPTS[v${idx}]`);
        filters.push(`[0:a]atrim=start=${seg.start.toFixed(3)}:end=${seg.end.toFixed(3)},asetpts=PTS-STARTPTS[a${idx}]`);
        concatInputs.push(`[v${idx}][a${idx}]`);
      });

      filters.push(`${concatInputs.join('')}concat=n=${segments.length}:v=1:a=1[vout][aout]`);

      await runCommand('ffmpeg', [
        '-y',
        '-i', inputPath,
        '-filter_complex', filters.join(';'),
        '-map', '[vout]',
        '-map', '[aout]',
        '-c:v', 'libx264',
        '-preset', 'fast',
        '-crf', '22',
        '-c:a', 'aac',
        '-b:a', '192k',
        tempCutPath,
      ]);

      workingVideo = tempCutPath;
    }
  }

  const afterCutProbe = await probeVideo(workingVideo);

  // 2. Transcrição Whisper + criação do arquivo SRT
  let transcriptSrt: string | null = null;
  const srtFileName = 'subtitles.srt';
  const srtFilePath = path.join(workDir, srtFileName);

  if (options.generateSubtitles && afterCutProbe.hasAudio) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY não configurada no backend para gerar legendas automáticas.');
    }

    const audioPath = path.join(workDir, 'audio_for_whisper.mp3');
    await runCommand('ffmpeg', [
      '-y',
      '-i', workingVideo,
      '-vn',
      '-acodec', 'libmp3lame',
      '-ar', '16000',
      '-ac', '1',
      '-b:a', '64k',
      audioPath,
    ]);

    const openai = new OpenAI({ apiKey });
    const srtResult = await openai.audio.transcriptions.create({
      file: fsSync.createReadStream(audioPath),
      model: 'whisper-1',
      language: options.subtitleLanguage || 'pt',
      response_format: 'srt',
    });

    transcriptSrt = typeof srtResult === 'string' ? srtResult : String(srtResult);
    await fs.writeFile(srtFilePath, transcriptSrt, 'utf-8');
  }

  // 3. Filtros visuais (Zoom, Transições Fade, Cor, Legendas) + Trilha sonora
  const videoFilters: string[] = [];

  // Garante dimensões pares para H.264
  const evenW = afterCutProbe.width % 2 === 0 ? afterCutProbe.width : afterCutProbe.width - 1;
  const evenH = afterCutProbe.height % 2 === 0 ? afterCutProbe.height : afterCutProbe.height - 1;
  videoFilters.push(`scale=${evenW}:${evenH}`);

  if (options.addZoom) {
    // Punch-in suave a cada 6s sem perder sincronia de áudio
    videoFilters.push(
      `zoompan=z='if(lt(mod(on,180),90),1.0,1.07)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${evenW}x${evenH}:fps=30`
    );
  }

  if (options.addColorBoost) {
    videoFilters.push('eq=contrast=1.06:saturation=1.14:brightness=0.02');
  }

  if (options.addTransitions && afterCutProbe.duration > 1.5) {
    const fadeOutStart = Math.max(0, afterCutProbe.duration - 0.5).toFixed(2);
    videoFilters.push(`fade=t=in:st=0:d=0.45,fade=t=out:st=${fadeOutStart}:d=0.45`);
  }

  if (transcriptSrt) {
    const assColor = hexToAssColor(options.subtitleColorHex);
    videoFilters.push(
      `subtitles=${srtFileName}:force_style='FontName=Arial,FontSize=20,Bold=1,PrimaryColour=${assColor},OutlineColour=&H00000000,BorderStyle=1,Outline=2,Shadow=1,Alignment=2,MarginV=32'`
    );
  }

  const finalArgs: string[] = ['-y', '-i', path.resolve(workingVideo)];
  const hasMusic = Boolean(options.musicPath && fsSync.existsSync(options.musicPath));

  if (hasMusic && options.musicPath) {
    finalArgs.push('-stream_loop', '-1', '-i', path.resolve(options.musicPath));
  }

  const filterComplexParts: string[] = [];
  if (videoFilters.length > 0) {
    filterComplexParts.push(`[0:v]${videoFilters.join(',')}[vfinal]`);
  }

  if (hasMusic && afterCutProbe.hasAudio) {
    const vol = Math.min(0.6, Math.max(0.03, options.musicVolume || 0.14));
    filterComplexParts.push(`[0:a]volume=1.0[amain]`);
    filterComplexParts.push(`[1:a]volume=${vol.toFixed(2)}[abg]`);
    filterComplexParts.push(`[amain][abg]amix=inputs=2:duration=first:dropout_transition=2[afinal]`);
  } else if (hasMusic && !afterCutProbe.hasAudio) {
    const vol = Math.min(0.6, Math.max(0.05, options.musicVolume || 0.25));
    filterComplexParts.push(`[1:a]volume=${vol.toFixed(2)}[afinal]`);
  }

  if (filterComplexParts.length > 0) {
    finalArgs.push('-filter_complex', filterComplexParts.join(';'));
    finalArgs.push('-map', videoFilters.length > 0 ? '[vfinal]' : '0:v');
    if (hasMusic) {
      finalArgs.push('-map', '[afinal]');
    } else if (afterCutProbe.hasAudio) {
      finalArgs.push('-map', '0:a');
    }
  }

  finalArgs.push(
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '21',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart'
  );

  if (hasMusic || afterCutProbe.hasAudio) {
    finalArgs.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
  }

  finalArgs.push(path.resolve(outputPath));

  // Executa com cwd=workDir para o filtro subtitles=subtitles.srt funcionar em Windows/Linux/macOS
  await runCommand('ffmpeg', finalArgs, workDir);

  const finalProbe = await probeVideo(outputPath);

  // Limpa arquivos temporários
  await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});

  return {
    outputPath,
    originalDuration: probe.duration,
    processedDuration: finalProbe.duration,
    silenceRemovedSec: Math.max(0, Number((probe.duration - finalProbe.duration).toFixed(2))),
    transcriptSrt,
  };
}