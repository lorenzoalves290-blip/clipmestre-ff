import React, { useEffect, useState } from 'react';
import {
  Upload,
  Wand2,
  Download,
  Loader2,
  Music,
  Scissors,
  Captions,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { apiFetch, mediaUrl } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { VideoItem } from '../types';

export function EditorPage() {
  const { notify } = useToast();
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<VideoItem | null>(null);

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [musicFile, setMusicFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);

  // Opções de edição real via FFmpeg + Whisper
  const [removeSilences, setRemoveSilences] = useState(true);
  const [generateSubtitles, setGenerateSubtitles] = useState(true);
  const [addZoom, setAddZoom] = useState(true);
  const [addTransitions, setAddTransitions] = useState(true);
  const [addColorBoost, setAddColorBoost] = useState(true);
  const [subtitleLanguage, setSubtitleLanguage] = useState('pt');
  const [subtitleColorHex, setSubtitleColorHex] = useState('#FFFFFF');
  const [musicVolume, setMusicVolume] = useState(0.14);

  const loadVideos = async () => {
    const list = await apiFetch<VideoItem[]>('/api/videos');
    setVideos(list);
    if (!selectedVideo && list.length > 0) setSelectedVideo(list[0]);
  };

  useEffect(() => {
    loadVideos().catch(() => {});
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoFile) return notify('Selecione um arquivo de vídeo.', 'error');

    setUploading(true);
    try {
      const form = new FormData();
      form.append('video', videoFile);
      if (musicFile) form.append('music', musicFile);
      if (title.trim()) form.append('title', title.trim());

      const created = await apiFetch<VideoItem>('/api/videos/upload', {
        method: 'POST',
        body: form,
      });

      notify('Vídeo enviado para o servidor!', 'success');
      setVideoFile(null);
      setMusicFile(null);
      setTitle('');
      await loadVideos();
      setSelectedVideo(created);
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleProcess = async () => {
    if (!selectedVideo) return;
    setProcessing(true);
    notify('Processando vídeo com FFmpeg e IA. Isso pode levar alguns instantes...', 'info');
    try {
      const updated = await apiFetch<VideoItem>(`/api/videos/${selectedVideo.id}/process`, {
        method: 'POST',
        body: JSON.stringify({
          removeSilences,
          generateSubtitles,
          addZoom,
          addTransitions,
          addColorBoost,
          subtitleLanguage,
          subtitleColorHex,
          musicVolume,
        }),
      });
      setSelectedVideo(updated);
      setVideos((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
      notify(
        `Edição concluída! Silêncios removidos: ${updated.silenceRemovedSec ?? 0}s.`,
        'success'
      );
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Editor de Vídeo IA</h2>
        <p className="text-sm text-zinc-400">
          Envie sua gravação bruta para cortar silêncios, gerar legendas sincronizadas, aplicar zoom dinâmico e mixar trilha sonora.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Coluna Upload + Opções */}
        <div className="lg:col-span-5 space-y-5">
          <form onSubmit={handleUpload} className="glass-card p-5 space-y-4">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <Upload className="w-4 h-4 text-[#00d4ff]" /> 1. Enviar Gravação
            </h3>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nome do projeto/vídeo (opcional)"
              className="input-dark"
            />
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Arquivo de Vídeo (MP4, MOV, MKV)</label>
              <input
                type="file"
                accept="video/*"
                onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-zinc-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-violet-600/25 file:text-violet-200 hover:file:bg-violet-600/40"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5 flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-cyan-400" /> Trilha Sonora de Fundo (Opcional MP3/WAV)
              </label>
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => setMusicFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-zinc-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-cyan-600/20 file:text-cyan-200 hover:file:bg-cyan-600/35"
              />
            </div>
            <button type="submit" disabled={uploading || !videoFile} className="btn-primary w-full">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              Enviar para o Estúdio
            </button>
          </form>

          <div className="glass-card p-5 space-y-4">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <Wand2 className="w-4 h-4 text-violet-400" /> 2. Pipeline de Automação IA
            </h3>

            {videos.length > 0 && (
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Vídeo selecionado</label>
                <select
                  value={selectedVideo?.id || ''}
                  onChange={(e) =>
                    setSelectedVideo(videos.find((v) => v.id === e.target.value) || null)
                  }
                  className="input-dark"
                >
                  {videos.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title} ({v.status})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-2.5 text-sm">
              <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#131322] border border-white/5 cursor-pointer">
                <span className="flex items-center gap-2 text-zinc-200">
                  <Scissors className="w-4 h-4 text-cyan-400" /> Cortes automáticos e remoção de silêncio
                </span>
                <input
                  type="checkbox"
                  checked={removeSilences}
                  onChange={(e) => setRemoveSilences(e.target.checked)}
                  className="accent-violet-500 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#131322] border border-white/5 cursor-pointer">
                <span className="flex items-center gap-2 text-zinc-200">
                  <Captions className="w-4 h-4 text-violet-400" /> Gerar e queimar legendas sincronizadas (Whisper)
                </span>
                <input
                  type="checkbox"
                  checked={generateSubtitles}
                  onChange={(e) => setGenerateSubtitles(e.target.checked)}
                  className="accent-violet-500 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#131322] border border-white/5 cursor-pointer">
                <span className="flex items-center gap-2 text-zinc-200">
                  <Sparkles className="w-4 h-4 text-cyan-400" /> Zoom dinâmico automático (retenção)
                </span>
                <input
                  type="checkbox"
                  checked={addZoom}
                  onChange={(e) => setAddZoom(e.target.checked)}
                  className="accent-violet-500 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#131322] border border-white/5 cursor-pointer">
                <span className="text-zinc-200">Transições Fade In/Out + Realce de Cor</span>
                <input
                  type="checkbox"
                  checked={addTransitions && addColorBoost}
                  onChange={(e) => {
                    setAddTransitions(e.target.checked);
                    setAddColorBoost(e.target.checked);
                  }}
                  className="accent-violet-500 w-4 h-4"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Idioma Legenda</label>
                <select
                  value={subtitleLanguage}
                  onChange={(e) => setSubtitleLanguage(e.target.value)}
                  className="input-dark"
                >
                  <option value="pt">Português</option>
                  <option value="en">Inglês</option>
                  <option value="es">Espanhol</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Cor da Legenda</label>
                <input
                  type="color"
                  value={subtitleColorHex}
                  onChange={(e) => setSubtitleColorHex(e.target.value)}
                  className="w-full h-10 bg-[#131322] border border-white/10 rounded-xl p-1 cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Volume da Trilha Sonora ({Math.round(musicVolume * 100)}%)
              </label>
              <input
                type="range"
                min="0.05"
                max="0.45"
                step="0.01"
                value={musicVolume}
                onChange={(e) => setMusicVolume(Number(e.target.value))}
                className="w-full accent-[#00d4ff]"
              />
            </div>

            <button
              onClick={handleProcess}
              disabled={!selectedVideo || processing}
              className="btn-primary w-full"
            >
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
              {processing ? 'Renderizando no FFmpeg...' : 'Processar Vídeo com IA'}
            </button>
          </div>
        </div>

        {/* Coluna Preview & Exportação */}
        <div className="lg:col-span-7 glass-card p-5 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-white">Pré-visualização e Exportação</h3>
              {selectedVideo?.status === 'ready' && (
                <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Pronto para publicar
                </span>
              )}
            </div>

            {selectedVideo ? (
              <div className="space-y-4">
                <div className="rounded-2xl overflow-hidden bg-black border border-white/10 aspect-video flex items-center justify-center">
                  <video
                    key={`${selectedVideo.id}-${selectedVideo.status}-${selectedVideo.processedPath}`}
                    controls
                    className="w-full h-full"
                    src={mediaUrl(`/api/videos/${selectedVideo.id}/stream`)}
                  />
                </div>

                {selectedVideo.errorMessage && (
                  <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                    Erro no processamento: {selectedVideo.errorMessage}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-[#131322] border border-white/5">
                    <p className="text-[11px] text-zinc-400">Duração Original</p>
                    <p className="text-base font-bold text-white">
                      {selectedVideo.durationSec ? `${selectedVideo.durationSec.toFixed(1)}s` : '--'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#131322] border border-white/5">
                    <p className="text-[11px] text-zinc-400">Duração Editada</p>
                    <p className="text-base font-bold text-cyan-300">
                      {selectedVideo.processedDuration
                        ? `${selectedVideo.processedDuration.toFixed(1)}s`
                        : '--'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#131322] border border-white/5">
                    <p className="text-[11px] text-zinc-400">Silêncio Cortado</p>
                    <p className="text-base font-bold text-emerald-300">
                      {selectedVideo.silenceRemovedSec != null
                        ? `${selectedVideo.silenceRemovedSec}s`
                        : '--'}
                    </p>
                  </div>
                </div>

                {selectedVideo.transcriptSrt && (
                  <div>
                    <p className="text-xs font-medium text-zinc-400 mb-1.5">Legendas Geradas (.SRT)</p>
                    <pre className="max-h-36 overflow-y-auto text-[11px] bg-[#06060b] border border-white/10 rounded-xl p-3 text-zinc-300 whitespace-pre-wrap">
                      {selectedVideo.transcriptSrt}
                    </pre>
                  </div>
                )}
              </div>
            ) : (
              <div className="aspect-video rounded-2xl border border-dashed border-white/10 flex items-center justify-center text-zinc-500 text-sm">
                Envie um vídeo à esquerda para começar a editar com IA.
              </div>
            )}
          </div>

          {selectedVideo && (
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href={mediaUrl(`/api/videos/${selectedVideo.id}/download`)}
                className="btn-primary flex-1"
              >
                <Download className="w-4 h-4" /> Exportar Vídeo MP4
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}