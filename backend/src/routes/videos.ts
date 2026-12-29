import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import fsSync from 'fs';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';
import { probeVideo, processVideoWithFFmpeg } from '../lib/ffmpeg.js';

const router = Router();

const UPLOAD_RAW_DIR = path.resolve('uploads/raw');
const UPLOAD_PROCESSED_DIR = path.resolve('uploads/processed');
const UPLOAD_MUSIC_DIR = path.resolve('uploads/music');

fsSync.mkdirSync(UPLOAD_RAW_DIR, { recursive: true });
fsSync.mkdirSync(UPLOAD_PROCESSED_DIR, { recursive: true });
fsSync.mkdirSync(UPLOAD_MUSIC_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, file, cb) => {
    if (file.fieldname === 'music') {
      cb(null, UPLOAD_MUSIC_DIR);
    } else {
      cb(null, UPLOAD_RAW_DIR);
    }
  },
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname) || '.mp4';
    cb(null, `${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 1024 * 1024 * 1024 }, // 1 GB
});

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  const videos = await prisma.video.findMany({
    where: { userId: req.userId },
    orderBy: { createdAt: 'desc' },
  });
  return res.json(videos);
});

router.post(
  '/upload',
  requireAuth,
  upload.fields([
    { name: 'video', maxCount: 1 },
    { name: 'music', maxCount: 1 },
  ]),
  async (req: AuthRequest, res) => {
    try {
      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const videoFile = files?.video?.[0];
      const musicFile = files?.music?.[0];

      if (!videoFile) {
        return res.status(400).json({ error: 'Selecione um arquivo de vídeo para enviar.' });
      }

      let durationSec: number | null = null;
      try {
        const info = await probeVideo(videoFile.path);
        durationSec = info.duration;
      } catch {
        // Se ffprobe não encontrar duração, segue null até processamento
      }

      const project = await prisma.project.create({
        data: {
          userId: req.userId!,
          title: req.body.title || path.parse(videoFile.originalname).name,
        },
      });

      const video = await prisma.video.create({
        data: {
          userId: req.userId!,
          projectId: project.id,
          title: req.body.title || path.parse(videoFile.originalname).name,
          originalName: videoFile.originalname,
          originalPath: videoFile.path,
          musicPath: musicFile?.path || null,
          durationSec,
          status: 'uploaded',
        },
      });

      return res.status(201).json(video);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
);

router.post('/:id/process', requireAuth, async (req: AuthRequest, res) => {
  const videoId = req.params.id;
  try {
    const video = await prisma.video.findFirst({
      where: { id: videoId, userId: req.userId },
    });

    if (!video) {
      return res.status(404).json({ error: 'Vídeo não encontrado.' });
    }

    const user = await prisma.user.findUnique({ where: { id: req.userId } });

    const options = {
      removeSilences: Boolean(req.body.removeSilences ?? true),
      silenceThresholdDb: Number(req.body.silenceThresholdDb ?? -35),
      minSilenceDuration: Number(req.body.minSilenceDuration ?? 0.65),
      generateSubtitles: Boolean(req.body.generateSubtitles ?? true),
      subtitleLanguage: String(req.body.subtitleLanguage || user?.defaultLanguage || 'pt'),
      subtitleColorHex: String(req.body.subtitleColorHex || user?.subtitleColor || '#FFFFFF'),
      addZoom: Boolean(req.body.addZoom ?? true),
      addTransitions: Boolean(req.body.addTransitions ?? true),
      addColorBoost: Boolean(req.body.addColorBoost ?? true),
      musicPath: video.musicPath,
      musicVolume: Number(req.body.musicVolume ?? 0.14),
    };

    await prisma.video.update({
      where: { id: video.id },
      data: {
        status: 'processing',
        errorMessage: null,
        optionsJson: JSON.stringify(options),
      },
    });

    const outputPath = path.join(UPLOAD_PROCESSED_DIR, `${video.id}-edited.mp4`);
    const workDir = path.resolve(`uploads/tmp/${video.id}-${Date.now()}`);

    const result = await processVideoWithFFmpeg(
      video.originalPath,
      outputPath,
      workDir,
      options
    );

    const updated = await prisma.video.update({
      where: { id: video.id },
      data: {
        processedPath: result.outputPath,
        durationSec: result.originalDuration,
        processedDuration: result.processedDuration,
        silenceRemovedSec: result.silenceRemovedSec,
        transcriptSrt: result.transcriptSrt,
        status: 'ready',
      },
    });

    return res.json(updated);
  } catch (err: any) {
    await prisma.video.updateMany({
      where: { id: videoId, userId: req.userId },
      data: { status: 'error', errorMessage: err.message },
    });
    return res.status(500).json({ error: err.message || 'Erro no processamento do vídeo.' });
  }
});

router.get('/:id/stream', requireAuth, async (req: AuthRequest, res) => {
  try {
    const video = await prisma.video.findFirst({
      where: { id: req.params.id, userId: req.userId },
    });
    if (!video) return res.status(404).json({ error: 'Vídeo não encontrado.' });

    const variant = req.query.variant === 'original' ? video.originalPath : (video.processedPath || video.originalPath);
    if (!fsSync.existsSync(variant)) {
      return res.status(404).json({ error: 'Arquivo de vídeo não localizado no disco.' });
    }

    const stat = await fs.stat(variant);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = end - start + 1;

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': 'video/mp4',
      });
      fsSync.createReadStream(variant, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': 'video/mp4',
      });
      fsSync.createReadStream(variant).pipe(res);
    }
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/:id/download', requireAuth, async (req: AuthRequest, res) => {
  const video = await prisma.video.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!video) return res.status(404).json({ error: 'Vídeo não encontrado.' });

  const filePath = video.processedPath || video.originalPath;
  if (!fsSync.existsSync(filePath)) {
    return res.status(404).json({ error: 'Arquivo não encontrado no disco.' });
  }

  return res.download(filePath, `${video.title}-clipmestre.mp4`);
});

router.delete('/:id', requireAuth, async (req: AuthRequest, res) => {
  const video = await prisma.video.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!video) return res.status(404).json({ error: 'Vídeo não encontrado.' });

  for (const p of [video.originalPath, video.processedPath, video.musicPath]) {
    if (p) await fs.unlink(p).catch(() => {});
  }

  await prisma.video.delete({ where: { id: video.id } });
  return res.json({ deleted: true });
});

export default router;