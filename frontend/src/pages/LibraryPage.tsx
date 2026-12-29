import React, { useEffect, useState } from 'react';
import { Trash2, Download, Video, Image as ImageIcon, SearchCheck, Youtube, ExternalLink } from 'lucide-react';
import { apiFetch, mediaUrl } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { ThumbnailItem, VideoItem, YouTubePublication } from '../types';

export function LibraryPage() {
  const { notify } = useToast();
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [thumbs, setThumbs] = useState<ThumbnailItem[]>([]);
  const [seos, setSeos] = useState<any[]>([]);
  const [pubs, setPubs] = useState<YouTubePublication[]>([]);

  const loadAll = async () => {
    const [v, t, s, p] = await Promise.all([
      apiFetch<VideoItem[]>('/api/videos'),
      apiFetch<ThumbnailItem[]>('/api/thumbnails'),
      apiFetch<any[]>('/api/ai/seo'),
      apiFetch<YouTubePublication[]>('/api/youtube/publications'),
    ]);
    setVideos(v);
    setThumbs(t);
    setSeos(s);
    setPubs(p);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const deleteVideo = async (id: string) => {
    await apiFetch(`/api/videos/${id}`, { method: 'DELETE' });
    setVideos((prev) => prev.filter((x) => x.id !== id));
    notify('Vídeo removido da biblioteca.', 'info');
  };

  const deleteThumb = async (id: string) => {
    await apiFetch(`/api/thumbnails/${id}`, { method: 'DELETE' });
    setThumbs((prev) => prev.filter((x) => x.id !== id));
    notify('Thumbnail removida.', 'info');
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-white">Biblioteca de Ativos</h2>
        <p className="text-sm text-zinc-400">
          Todos os seus vídeos editados, thumbnails, pacotes de SEO e publicações em um só lugar.
        </p>
      </div>

      {/* Vídeos */}
      <section className="space-y-3">
        <h3 className="font-semibold text-white flex items-center gap-2">
          <Video className="w-4 h-4 text-cyan-400" /> Vídeos ({videos.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {videos.map((v) => (
            <div key={v.id} className="glass-card p-4 space-y-3">
              <video
                controls
                className="w-full aspect-video rounded-xl bg-black"
                src={mediaUrl(`/api/videos/${v.id}/stream`)}
              />
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{v.title}</p>
                  <p className="text-xs text-zinc-400">Status: {v.status}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <a
                    href={mediaUrl(`/api/videos/${v.id}/download`)}
                    className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-300"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                  <button
                    onClick={() => deleteVideo(v.id)}
                    className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Thumbnails */}
      <section className="space-y-3">
        <h3 className="font-semibold text-white flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-violet-400" /> Thumbnails ({thumbs.length})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {thumbs.map((t) => (
            <div key={t.id} className="glass-card p-3 space-y-2.5">
              <img
                src={mediaUrl(`/api/thumbnails/${t.id}/file`)}
                alt={t.titleText}
                className="w-full aspect-video object-cover rounded-xl"
              />
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-white truncate">{t.titleText}</p>
                <button
                  onClick={() => deleteThumb(t.id)}
                  className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SEO e Publicações */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-5 space-y-3">
          <h3 className="font-semibold text-white flex items-center gap-2">
            <SearchCheck className="w-4 h-4 text-emerald-400" /> Pacotes SEO Salvos ({seos.length})
          </h3>
          {seos.map((s) => (
            <div key={s.id} className="p-3 rounded-xl bg-[#131322] border border-white/5">
              <p className="text-xs font-semibold text-white line-clamp-1">{s.topic}</p>
              <p className="text-[11px] text-zinc-400 mt-1">
                {new Date(s.createdAt).toLocaleString('pt-BR')}
              </p>
            </div>
          ))}
        </div>

        <div className="glass-card p-5 space-y-3">
          <h3 className="font-semibold text-white flex items-center gap-2">
            <Youtube className="w-4 h-4 text-rose-400" /> Histórico de Publicações ({pubs.length})
          </h3>
          {pubs.map((p) => (
            <div
              key={p.id}
              className="p-3 rounded-xl bg-[#131322] border border-white/5 flex items-center justify-between"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{p.title}</p>
                <p className="text-[11px] text-zinc-400">
                  {p.channelTitle} • {p.privacyStatus}
                </p>
              </div>
              <a
                href={`https://youtu.be/${p.youtubeVideoId}`}
                target="_blank"
                rel="noreferrer"
                className="text-cyan-400 hover:text-cyan-300"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}