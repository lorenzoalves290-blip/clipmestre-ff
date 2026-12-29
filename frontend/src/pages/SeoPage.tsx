import React, { useState } from 'react';
import { Sparkles, Copy, Loader2, Hash, Tag, KeyRound } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { SeoResult } from '../types';

export function SeoPage() {
  const { notify } = useToast();
  const [topic, setTopic] = useState('');
  const [audience, setAudience] = useState('');
  const [language, setLanguage] = useState('Português (Brasil)');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SeoResult | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await apiFetch<SeoResult>('/api/ai/seo', {
        method: 'POST',
        body: JSON.stringify({ topic, audience, language }),
      });
      setResult(data);
      notify('Pacote SEO gerado com 10 títulos otimizados!', 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const copyText = (txt: string, label: string) => {
    navigator.clipboard.writeText(txt);
    notify(`${label} copiado para a área de transferência!`, 'info');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">SEO IA para YouTube</h2>
        <p className="text-sm text-zinc-400">
          Gere 10 títulos de alto CTR, descrição estruturada, hashtags e tags para ranquear nas buscas.
        </p>
      </div>

      <form onSubmit={handleGenerate} className="glass-card p-5 space-y-4">
        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">
            Assunto, roteiro ou resumo do vídeo
          </label>
          <textarea
            rows={4}
            required
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Ex: Tutorial completo de como editar vídeos 3x mais rápido usando inteligência artificial sem pagar caro..."
            className="input-dark"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Público-alvo (opcional)</label>
            <input
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="Ex: Criadores iniciantes, freelancers"
              className="input-dark"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Idioma</label>
            <select value={language} onChange={(e) => setLanguage(e.target.value)} className="input-dark">
              <option>Português (Brasil)</option>
              <option>Inglês</option>
              <option>Espanhol</option>
            </select>
          </div>
        </div>
        <button type="submit" disabled={loading} className="btn-primary">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {loading ? 'Gerando estratégia SEO...' : 'Gerar 10 Títulos + SEO Completo'}
        </button>
      </form>

      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-card p-5 space-y-3">
            <h3 className="font-semibold text-white">10 Títulos Otimizados (Alto CTR)</h3>
            <div className="space-y-2">
              {result.titles.map((t, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#131322] border border-white/5"
                >
                  <span className="text-sm text-zinc-100">
                    <span className="text-cyan-400 font-bold mr-2">{i + 1}.</span>
                    {t}
                  </span>
                  <button
                    onClick={() => copyText(t, 'Título')}
                    className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white shrink-0"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            <div className="glass-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-white">Descrição Completa</h3>
                <button
                  onClick={() => copyText(result.description, 'Descrição')}
                  className="text-xs text-cyan-400 flex items-center gap-1 hover:underline"
                >
                  <Copy className="w-3.5 h-3.5" /> Copiar
                </button>
              </div>
              <pre className="text-xs text-zinc-300 whitespace-pre-wrap bg-[#131322] p-3.5 rounded-xl border border-white/5 max-h-60 overflow-y-auto font-sans">
                {result.description}
              </pre>
            </div>

            <div className="glass-card p-5 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                    <Hash className="w-3.5 h-3.5 text-cyan-400" /> Hashtags
                  </span>
                  <button
                    onClick={() => copyText(result.hashtags.join(' '), 'Hashtags')}
                    className="text-xs text-cyan-400 hover:underline"
                  >
                    Copiar todas
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {result.hashtags.map((h, i) => (
                    <span key={i} className="text-xs px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-300">
                      {h}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-violet-400" /> Tags do YouTube
                  </span>
                  <button
                    onClick={() => copyText(result.tags.join(', '), 'Tags')}
                    className="text-xs text-cyan-400 hover:underline"
                  >
                    Copiar separadas por vírgula
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {result.tags.map((tag, i) => (
                    <span key={i} className="text-xs px-2.5 py-1 rounded-lg bg-violet-500/15 text-violet-200">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5 mb-2">
                  <KeyRound className="w-3.5 h-3.5 text-emerald-400" /> Palavras-chave Sugeridas
                </span>
                <p className="text-xs text-zinc-400">{result.keywords.join(' • ')}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}