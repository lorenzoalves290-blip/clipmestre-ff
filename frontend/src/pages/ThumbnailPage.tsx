import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Save, Download, Loader2, Upload } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useToast } from '../context/ToastContext';

const STYLES = [
  'Futurista Neon Roxo e Azul',
  'Cinematográfico Alto Contraste',
  'Estilo MrBeast Vibrante',
  'Minimalista Tech Dark',
];

export function ThumbnailPage() {
  const { notify } = useToast();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [prompt, setPrompt] = useState('Criador de vídeo surpreso olhando para tela holográfica com gráficos subindo');
  const [style, setStyle] = useState(STYLES[0]);
  const [bgDataUrl, setBgDataUrl] = useState<string | null>(null);

  const [headline, setHeadline] = useState('VÍDEO AUTOMÁTICO');
  const [subline, setSubline] = useState('EM 5 MINUTOS COM IA');
  const [badgeText, setBadgeText] = useState('NOVO MÉTODO');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [accentColor, setAccentColor] = useState('#00D4FF');
  const [fontSize, setFontSize] = useState(96);
  const [overlayDarkness, setOverlayDarkness] = useState(0.35);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  const renderCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1280;
    const H = 720;

    const drawForeground = () => {
      // Vinheta / contraste para leitura do texto
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, `rgba(6, 6, 11, ${overlayDarkness})`);
      grad.addColorStop(1, `rgba(124, 58, 237, ${overlayDarkness * 0.65})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Badge superior
      if (badgeText.trim()) {
        ctx.font = 'bold 30px Inter, Arial, sans-serif';
        const padX = 24;
        const bw = ctx.measureText(badgeText.toUpperCase()).width + padX * 2;
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.roundRect(64, 70, bw, 54, 14);
        ctx.fill();

        ctx.fillStyle = '#06060b';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText.toUpperCase(), 64 + padX, 97);
      }

      // Título principal com quebra automática
      ctx.font = `900 ${fontSize}px Impact, Arial Black, sans-serif`;
      ctx.textBaseline = 'top';
      const words = headline.toUpperCase().split(' ');
      const lines: string[] = [];
      let current = '';
      for (const w of words) {
        const test = current ? `${current} ${w}` : w;
        if (ctx.measureText(test).width > W - 140) {
          if (current) lines.push(current);
          current = w;
        } else {
          current = test;
        }
      }
      if (current) lines.push(current);

      let y = 170;
      for (const line of lines.slice(0, 3)) {
        ctx.lineWidth = 14;
        ctx.strokeStyle = '#000000';
        ctx.strokeText(line, 64, y);
        ctx.fillStyle = textColor;
        ctx.fillText(line, 64, y);
        y += fontSize * 1.06;
      }

      // Subtítulo em destaque
      if (subline.trim()) {
        ctx.font = '900 54px Arial Black, sans-serif';
        const sw = ctx.measureText(subline.toUpperCase()).width + 44;
        ctx.fillStyle = '#7c3aed';
        ctx.beginPath();
        ctx.roundRect(64, Math.min(y + 18, H - 110), sw, 74, 16);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.textBaseline = 'middle';
        ctx.fillText(subline.toUpperCase(), 86, Math.min(y + 18, H - 110) + 38);
      }
    };

    if (bgDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, W, H);
        drawForeground();
      };
      img.src = bgDataUrl;
    } else {
      const baseGrad = ctx.createLinearGradient(0, 0, W, H);
      baseGrad.addColorStop(0, '#090915');
      baseGrad.addColorStop(0.55, '#3b1578');
      baseGrad.addColorStop(1, '#006b99');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, W, H);
      drawForeground();
    }
  };

  useEffect(() => {
    renderCanvas();
  }, [bgDataUrl, headline, subline, badgeText, textColor, accentColor, fontSize, overlayDarkness]);

  const handleGenerateAI = async () => {
    setGenerating(true);
    try {
      const res = await apiFetch<{ dataUrl: string }>('/api/ai/thumbnail-background', {
        method: 'POST',
        body: JSON.stringify({ prompt, style }),
      });
      setBgDataUrl(res.dataUrl);
      notify('Fundo gerado com IA! Agora ajuste os textos e salve.', 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleLocalImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setBgDataUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setSaving(true);
    try {
      const imageDataUrl = canvas.toDataURL('image/png');
      await apiFetch('/api/thumbnails', {
        method: 'POST',
        body: JSON.stringify({
          imageDataUrl,
          titleText: headline,
          style,
          prompt,
        }),
      });
      notify('Thumbnail salva na Biblioteca! Pronta para usar no YouTube.', 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `thumbnail-clipmestre-1280x720.png`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Thumbnail IA (1280×720)</h2>
        <p className="text-sm text-zinc-400">
          Gere fundos cinematográficos com IA ou envie uma foto e personalize textos chamativos em HD.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 glass-card p-5 space-y-4">
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Cena para gerar fundo com IA</label>
            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="input-dark"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Estilo Visual</label>
              <select value={style} onChange={(e) => setStyle(e.target.value)} className="input-dark">
                {STYLES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Ou enviar imagem própria</label>
              <label className="input-dark flex items-center justify-center gap-2 cursor-pointer hover:border-cyan-400">
                <Upload className="w-4 h-4 text-cyan-400" />
                <span className="text-xs">Escolher foto</span>
                <input type="file" accept="image/*" onChange={handleLocalImage} className="hidden" />
              </label>
            </div>
          </div>

          <button onClick={handleGenerateAI} disabled={generating} className="btn-primary w-full">
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {generating ? 'Gerando imagem IA...' : 'Gerar Fundo com IA'}
          </button>

          <hr className="border-white/10" />

          <div className="space-y-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Texto Principal</label>
              <input value={headline} onChange={(e) => setHeadline(e.target.value)} className="input-dark" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Faixa Destaque</label>
                <input value={subline} onChange={(e) => setSubline(e.target.value)} className="input-dark" />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Selo Superior</label>
                <input value={badgeText} onChange={(e) => setBadgeText(e.target.value)} className="input-dark" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Cor Texto</label>
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  className="w-full h-10 bg-[#131322] rounded-xl border border-white/10 p-1"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Cor Selo</label>
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-full h-10 bg-[#131322] rounded-xl border border-white/10 p-1"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Tam. Fonte ({fontSize})</label>
                <input
                  type="range"
                  min={56}
                  max={130}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="w-full mt-3 accent-violet-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Contraste do Fundo ({Math.round(overlayDarkness * 100)}%)
              </label>
              <input
                type="range"
                min={0}
                max={0.75}
                step={0.05}
                value={overlayDarkness}
                onChange={(e) => setOverlayDarkness(Number(e.target.value))}
                className="w-full accent-[#00d4ff]"
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 glass-card p-5 space-y-4 flex flex-col justify-between">
          <div>
            <h3 className="font-semibold text-white mb-3">Prévia em Tempo Real (1280×720)</h3>
            <canvas
              ref={canvasRef}
              width={1280}
              height={720}
              className="w-full rounded-2xl border border-white/10 shadow-2xl"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button onClick={handleSave} disabled={saving} className="btn-primary flex-1">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Salvar na Biblioteca
            </button>
            <button
              onClick={handleDownload}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold text-white flex items-center gap-2 transition"
            >
              <Download className="w-4 h-4" /> Baixar PNG
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}