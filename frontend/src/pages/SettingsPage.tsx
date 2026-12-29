import React, { useEffect, useState } from 'react';
import { Save, CheckCircle2, AlertTriangle, Loader2, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

interface SettingsResponse {
  account: {
    name: string;
    email: string;
    defaultLanguage: string;
    defaultPrivacy: string;
    subtitleColor: string;
    youtubeConnected: boolean;
    googleEmail: string | null;
  };
  integrations: {
    ffmpegInstalled: boolean;
    openaiConfigured: boolean;
    googleOAuthConfigured: boolean;
  };
}

export function SettingsPage() {
  const { refreshUser } = useAuth();
  const { notify } = useToast();
  const [data, setData] = useState<SettingsResponse | null>(null);
  const [name, setName] = useState('');
  const [defaultLanguage, setDefaultLanguage] = useState('pt');
  const [defaultPrivacy, setDefaultPrivacy] = useState('private');
  const [subtitleColor, setSubtitleColor] = useState('#FFFFFF');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<SettingsResponse>('/api/settings').then((res) => {
      setData(res);
      setName(res.account.name);
      setDefaultLanguage(res.account.defaultLanguage);
      setDefaultPrivacy(res.account.defaultPrivacy);
      setSubtitleColor(res.account.subtitleColor);
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({ name, defaultLanguage, defaultPrivacy, subtitleColor }),
      });
      await refreshUser();
      notify('Preferências salvas!', 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!data) {
    return (
      <div className="flex items-center justify-center h-48">
        <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
      </div>
    );
  }

  const statusItems = [
    {
      label: 'Motor de Vídeo FFmpeg',
      ok: data.integrations.ffmpegInstalled,
      hint: 'Necessário no PATH do servidor para cortes, zoom e legendas.',
    },
    {
      label: 'OpenAI API (OPENAI_API_KEY)',
      ok: data.integrations.openaiConfigured,
      hint: 'Configurada no backend/.env para Whisper, SEO e Thumbnails.',
    },
    {
      label: 'Google OAuth 2.0 + YouTube API v3',
      ok: data.integrations.googleOAuthConfigured,
      hint: 'Configurada no backend/.env (GOOGLE_CLIENT_ID / SECRET / REDIRECT_URI).',
    },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-bold text-white">Configurações & Integrações</h2>
        <p className="text-sm text-zinc-400">
          Gerencie suas preferências e verifique a saúde das integrações seguras do servidor.
        </p>
      </div>

      <form onSubmit={handleSave} className="glass-card p-6 space-y-4">
        <h3 className="font-semibold text-white">Preferências da Conta</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Nome</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="input-dark" />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">E-mail</label>
            <input value={data.account.email} disabled className="input-dark opacity-60" />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Idioma padrão das legendas</label>
            <select
              value={defaultLanguage}
              onChange={(e) => setDefaultLanguage(e.target.value)}
              className="input-dark"
            >
              <option value="pt">Português</option>
              <option value="en">Inglês</option>
              <option value="es">Espanhol</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Privacidade padrão no YouTube</label>
            <select
              value={defaultPrivacy}
              onChange={(e) => setDefaultPrivacy(e.target.value)}
              className="input-dark"
            >
              <option value="private">Privado</option>
              <option value="unlisted">Não listado</option>
              <option value="public">Público</option>
            </select>
          </div>
        </div>
        <div className="w-48">
          <label className="block text-xs text-zinc-400 mb-1">Cor padrão da legenda</label>
          <input
            type="color"
            value={subtitleColor}
            onChange={(e) => setSubtitleColor(e.target.value)}
            className="w-full h-10 bg-[#131322] border border-white/10 rounded-xl p-1"
          />
        </div>
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Salvar Preferências
        </button>
      </form>

      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-cyan-400" />
          <h3 className="font-semibold text-white">Diagnóstico Seguro das APIs (Backend)</h3>
        </div>
        <p className="text-xs text-zinc-400">
          Por segurança, nenhuma chave secreta é trafegada para o navegador. Configure-as no arquivo{' '}
          <code className="text-cyan-300">backend/.env</code>.
        </p>

        <div className="space-y-3">
          {statusItems.map((item) => (
            <div
              key={item.label}
              className="p-3.5 rounded-xl bg-[#131322] border border-white/5 flex items-center justify-between gap-4"
            >
              <div>
                <p className="text-sm font-medium text-white">{item.label}</p>
                <p className="text-xs text-zinc-400">{item.hint}</p>
              </div>
              {item.ok ? (
                <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 shrink-0">
                  <CheckCircle2 className="w-4 h-4" /> Ativo
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 shrink-0">
                  <AlertTriangle className="w-4 h-4" /> Pendente no .env
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}