import React, { useEffect, useState } from 'react';
import {
  Youtube,
  UploadCloud,
  Loader2,
  ExternalLink,
  Calendar,
  Edit3,
  Link2,
  Unlink,
} from 'lucide-react';
import { apiFetch, mediaUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ThumbnailItem, VideoItem, YouTubeChannel, YouTubePublication } from '../types';

export function YouTubePage() {
  const { user, refreshUser } = useAuth();
  const { notify } = useToast();

  const [channels, setChannels] = useState<YouTubeChannel[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [thumbs, setThumbs] = useState<ThumbnailItem[]>([]);
  const [publications, setPublications] = useState<YouTubePublication[]>([]);

  const [selectedChannelId, setSelectedChannelId] = useState('');
  const [videoId, setVideoId] = useState('');
  const [thumbnailId, setThumbnailId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [privacyStatus, setPrivacyStatus] = useState<'public' | 'private' | 'unlisted'>('private');
  const [scheduledAt, setScheduledAt] = useState('');
  const [editingPubId, setEditingPubId] = useState<string | null>(null);

  const [loadingChannels, setLoadingChannels] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadAssets = async () => {
    const [vids, ths, pubs] = await Promise.all([
      apiFetch<VideoItem[]>('/api/videos'),
      apiFetch<ThumbnailItem[]>('/api/thumbnails'),
      apiFetch<YouTubePublication[]>('/api/youtube/publications'),
    ]);
    setVideos(vids);
    setThumbs(ths);
    setPublications(pubs);
    if (vids.length > 0 && !videoId) setVideoId(vids[0].id);
  };

  const loadChannels = async () => {
    if (!user?.youtubeConnected) return;
    setLoadingChannels(true);
    try {
      const ch = await apiFetch<YouTubeChannel[]>('/api/youtube/channels');
      setChannels(ch);
      if (ch.length > 0) setSelectedChannelId(ch[0].id);
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setLoadingChannels(false);
    }
  };

  useEffect(() => {
    loadAssets().catch(() => {});
  }, []);

  useEffect(() => {
    loadChannels();
  }, [user?.youtubeConnected]);

  const handleConnectGoogle = async () => {
    try {
      const { url } = await apiFetch<{ url: string }>('/api/youtube/auth-url');
      window.location.href = url;
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleDisconnect = async () => {
    await apiFetch('/api/youtube/disconnect', { method: 'POST' });
    await refreshUser();
    setChannels([]);
    notify('Conta do YouTube desconectada.', 'info');
  };

  const handlePublishOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingPubId) {
        await apiFetch(`/api/youtube/publications/${editingPubId}`, {
          method: 'PUT',
          body: JSON.stringify({
            title,
            description,
            tags,
            privacyStatus,
            scheduledAt: scheduledAt || null,
            thumbnailId: thumbnailId || null,
          }),
        });
        notify('Vídeo atualizado diretamente no YouTube!', 'success');
        setEditingPubId(null);
      } else {
        const ch = channels.find((c) => c.id === selectedChannelId);
        await apiFetch('/api/youtube/upload', {
          method: 'POST',
          body: JSON.stringify({
            videoId,
            thumbnailId: thumbnailId || null,
            channelId: selectedChannelId,
            channelTitle: ch?.title || 'Canal YouTube',
            title,
            description,
            tags,
            privacyStatus,
            scheduledAt: scheduledAt || null,
          }),
        });
        notify('Vídeo enviado para o YouTube via Data API v3!', 'success');
      }

      setTitle('');
      setDescription('');
      setTags('');
      setScheduledAt('');
      await loadAssets();
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (pub: YouTubePublication) => {
    setEditingPubId(pub.id);
    setTitle(pub.title);
    setDescription(pub.description);
    try {
      setTags((JSON.parse(pub.tagsJson) as string[]).join(', '));
    } catch {
      setTags('');
    }
    setPrivacyStatus(pub.privacyStatus);
    setScheduledAt(pub.scheduledAt ? pub.scheduledAt.slice(0, 16) : '');
    setThumbnailId(pub.thumbnailId || '');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Publicação YouTube (OAuth 2.0)</h2>
          <p className="text-sm text-zinc-400">
            Conecte seu canal, envie vídeos processados, aplique thumbnail e agende a publicação.
          </p>
        </div>

        {user?.youtubeConnected ? (
          <button
            onClick={handleDisconnect}
            className="px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-sm font-medium flex items-center gap-2 hover:bg-rose-500/25"
          >
            <Unlink className="w-4 h-4" /> Desconectar ({user.googleEmail || 'Google'})
          </button>
        ) : (
          <button onClick={handleConnectGoogle} className="btn-primary">
            <Link2 className="w-4 h-4" /> Conectar Canal com Google OAuth
          </button>
        )}
      </div>

      {!user?.youtubeConnected ? (
        <div className="glass-card p-8 text-center space-y-3">
          <Youtube className="w-12 h-12 text-rose-500 mx-auto" />
          <h3 className="text-lg font-semibold text-white">Conecte sua conta do Google para publicar</h3>
          <p className="text-sm text-zinc-400 max-w-lg mx-auto">
            Utilizamos autenticação oficial OAuth 2.0 do Google e a YouTube Data API v3. Suas credenciais ficam protegidas no servidor.
          </p>
          <button onClick={handleConnectGoogle} className="btn-primary mx-auto">
            Autorizar Acesso ao YouTube
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handlePublishOrUpdate} className="lg:col-span-7 glass-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-white">
                {editingPubId ? 'Editar Vídeo Já Publicado' : 'Enviar Novo Vídeo para o YouTube'}
              </h3>
              {editingPubId && (
                <button
                  type="button"
                  onClick={() => setEditingPubId(null)}
                  className="text-xs text-zinc-400 hover:text-white"
                >
                  Cancelar edição
                </button>
              )}
            </div>

            {!editingPubId && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Canal do YouTube</label>
                  {loadingChannels ? (
                    <div className="input-dark flex items-center gap-2 text-zinc-400">
                      <Loader2 className="w-4 h-4 animate-spin" /> Carregando canais...
                    </div>
                  ) : (
                    <select
                      required
                      value={selectedChannelId}
                      onChange={(e) => setSelectedChannelId(e.target.value)}
                      className="input-dark"
                    >
                      {channels.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title} ({c.subscribers} inscritos)
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Vídeo da Biblioteca</label>
                  <select
                    required
                    value={videoId}
                    onChange={(e) => setVideoId(e.target.value)}
                    className="input-dark"
                  >
                    <option value="">Selecione um vídeo...</option>
                    {videos.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.title} ({v.status === 'ready' ? 'Editado IA' : v.status})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Título do Vídeo (máx. 100 caracteres)</label>
              <input
                required
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Cole um dos títulos gerados no módulo SEO IA"
                className="input-dark"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Descrição</label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descrição completa com palavras-chave e hashtags..."
                className="input-dark"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Tags (separadas por vírgula)</label>
              <input
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="youtube, ia, edicao automatica"
                className="input-dark"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Miniatura (Thumbnail)</label>
                <select
                  value={thumbnailId}
                  onChange={(e) => setThumbnailId(e.target.value)}
                  className="input-dark"
                >
                  <option value="">Nenhuma (padrão)</option>
                  {thumbs.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.titleText}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Visibilidade</label>
                <select
                  value={scheduledAt ? 'private' : privacyStatus}
                  disabled={Boolean(scheduledAt)}
                  onChange={(e) => setPrivacyStatus(e.target.value as any)}
                  className="input-dark"
                >
                  <option value="private">Privado</option>
                  <option value="unlisted">Não listado</option>
                  <option value="public">Público</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-cyan-400" /> Agendar (opcional)
                </label>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="input-dark"
                />
              </div>
            </div>

            {thumbnailId && (
              <div className="w-48 rounded-xl overflow-hidden border border-white/10">
                <img
                  src={mediaUrl(`/api/thumbnails/${thumbnailId}/file`)}
                  alt="Thumbnail selecionada"
                  className="w-full aspect-video object-cover"
                />
              </div>
            )}

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
              {editingPubId
                ? 'Salvar Alterações no YouTube'
                : scheduledAt
                ? 'Enviar e Agendar Publicação'
                : 'Enviar Vídeo para o YouTube'}
            </button>
          </form>

          <div className="lg:col-span-5 glass-card p-5 space-y-4">
            <h3 className="font-semibold text-white">Vídeos Enviados</h3>
            {publications.length === 0 ? (
              <p className="text-sm text-zinc-500">Nenhum envio realizado ainda.</p>
            ) : (
              <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                {publications.map((pub) => (
                  <div
                    key={pub.id}
                    className="p-3.5 rounded-xl bg-[#131322] border border-white/5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-white">{pub.title}</p>
                        <p className="text-xs text-zinc-400">
                          {pub.channelTitle} • {pub.scheduledAt ? `Agendado: ${new Date(pub.scheduledAt).toLocaleString('pt-BR')}` : pub.privacyStatus}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => startEdit(pub)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300"
                          title="Editar metadados no YouTube"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <a
                          href={`https://studio.youtube.com/video/${pub.youtubeVideoId}/edit`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300"
                          title="Abrir no YouTube Studio"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}