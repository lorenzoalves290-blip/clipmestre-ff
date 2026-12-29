import React, { useEffect, useState } from 'react';
import {
  Video,
  UploadCloud,
  Eye,
  Clock,
  Loader2,
  ExternalLink,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { apiFetch } from '../lib/api';
import { ModuleId } from '../types';

interface DashboardData {
  kpis: {
    videosProduced: number;
    totalUploadedVideos: number;
    videosPublished: number;
    totalViews: number;
    subscribers: number;
    thumbnailsCreated: number;
    seoPacksGenerated: number;
    silenceSavedSec: number;
  };
  channelTitle: string | null;
  youtubeConnected: boolean;
  videoPerformance: Array<{ title: string; views: number; likes: number; comments: number }>;
  recentPublications: Array<{
    id: string;
    title: string;
    youtubeVideoId: string;
    privacyStatus: string;
    createdAt: string;
  }>;
}

export function DashboardPage({ onNavigate }: { onNavigate: (m: ModuleId) => void }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<DashboardData>('/api/dashboard')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-7 h-7 animate-spin text-[#00d4ff]" />
      </div>
    );
  }

  const kpis = data?.kpis;

  const cards = [
    {
      label: 'Vídeos Produzidos (IA)',
      value: kpis?.videosProduced ?? 0,
      sub: `${kpis?.totalUploadedVideos ?? 0} enviados no total`,
      icon: Video,
      accent: 'from-violet-500/20 to-violet-900/5 border-violet-500/30 text-violet-300',
    },
    {
      label: 'Vídeos Publicados',
      value: kpis?.videosPublished ?? 0,
      sub: data?.channelTitle || 'Conecte seu canal',
      icon: UploadCloud,
      accent: 'from-cyan-500/20 to-blue-900/5 border-cyan-500/30 text-cyan-300',
    },
    {
      label: 'Visualizações no Canal',
      value: (kpis?.totalViews ?? 0).toLocaleString('pt-BR'),
      sub: `${(kpis?.subscribers ?? 0).toLocaleString('pt-BR')} inscritos`,
      icon: Eye,
      accent: 'from-blue-500/20 to-indigo-900/5 border-blue-500/30 text-blue-300',
    },
    {
      label: 'Silêncio Removido',
      value: `${kpis?.silenceSavedSec ?? 0}s`,
      sub: `${kpis?.thumbnailsCreated ?? 0} capas • ${kpis?.seoPacksGenerated ?? 0} SEOs`,
      icon: Clock,
      accent: 'from-emerald-500/20 to-teal-900/5 border-emerald-500/30 text-emerald-300',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Painel Geral</h2>
          <p className="text-sm text-zinc-400">
            Acompanhe sua produção automatizada e o desempenho real do seu canal.
          </p>
        </div>
        <button onClick={() => onNavigate('editor')} className="btn-primary">
          + Novo Vídeo com IA
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className={`rounded-2xl p-5 bg-gradient-to-br ${c.accent} border backdrop-blur-xl`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-zinc-300">{c.label}</span>
                <Icon className="w-5 h-5" />
              </div>
              <p className="text-2xl font-bold text-white">{c.value}</p>
              <p className="text-xs text-zinc-400 mt-1 truncate">{c.sub}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-card p-5 lg:col-span-2">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-[#00d4ff]" />
            <h3 className="font-semibold text-white">Desempenho dos Vídeos Publicados</h3>
          </div>
          {data?.videoPerformance && data.videoPerformance.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.videoPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                  <XAxis dataKey="title" stroke="#9ca3af" fontSize={11} />
                  <YAxis stroke="#9ca3af" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#131322',
                      borderColor: '#ffffff20',
                      borderRadius: '12px',
                    }}
                  />
                  <Bar dataKey="views" name="Visualizações" fill="#00d4ff" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="likes" name="Curtidas" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-white/10 rounded-xl p-6">
              <p className="text-sm text-zinc-300 font-medium">
                {data?.youtubeConnected
                  ? 'Publique seu primeiro vídeo pela plataforma para visualizar o gráfico de views.'
                  : 'Conecte seu canal do YouTube para sincronizar estatísticas reais.'}
              </p>
              <button
                onClick={() => onNavigate('youtube')}
                className="mt-3 text-xs text-[#00d4ff] hover:underline"
              >
                Ir para módulo YouTube →
              </button>
            </div>
          )}
        </div>

        <div className="glass-card p-5">
          <h3 className="font-semibold text-white mb-4">Últimas Publicações</h3>
          {data?.recentPublications && data.recentPublications.length > 0 ? (
            <div className="space-y-3">
              {data.recentPublications.map((pub) => (
                <div
                  key={pub.id}
                  className="p-3 rounded-xl bg-[#131322] border border-white/5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{pub.title}</p>
                    <p className="text-[11px] text-zinc-400">
                      Status: {pub.privacyStatus} • {new Date(pub.createdAt).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                  <a
                    href={`https://youtu.be/${pub.youtubeVideoId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-400 shrink-0"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-500">Nenhuma publicação realizada ainda.</p>
          )}
        </div>
      </div>
    </div>
  );
}