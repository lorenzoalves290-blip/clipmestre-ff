import { Router } from 'express';
import OpenAI from 'openai';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';

const router = Router();

function getOpenAIClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY não configurada no backend (.env).');
  }
  return new OpenAI({ apiKey });
}

router.get('/seo', requireAuth, async (req: AuthRequest, res) => {
  const list = await prisma.seoPack.findMany({
    where: { userId: req.userId },
    orderBy: { createdAt: 'desc' },
  });
  return res.json(list);
});

router.post('/seo', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { topic, audience, language = 'Português (Brasil)', projectId } = req.body;
    if (!topic || String(topic).trim().length < 5) {
      return res.status(400).json({ error: 'Descreva o assunto ou cole parte do conteúdo do vídeo.' });
    }

    const openai = getOpenAIClient();
    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_SEO_MODEL || 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `Você é um estrategista sênior de YouTube SEO e CTR. Responda EXCLUSIVAMENTE em JSON válido com as chaves:
- "titles": array com EXATAMENTE 10 títulos altamente clicáveis e otimizados para YouTube (máximo 90 caracteres cada).
- "description": string com descrição completa e estruturada (gancho inicial com palavras-chave, resumo do vídeo, marcadores de capítulos sugeridos e CTA para inscrição).
- "hashtags": array com 6 a 8 hashtags iniciando com # (ex: "#YouTube").
- "tags": array com 15 a 20 tags para o campo de tags do YouTube.
- "keywords": array com 8 palavras-chave principais de cauda curta e longa.
Idioma da resposta: ${language}.`,
        },
        {
          role: 'user',
          content: `Assunto/conteúdo do vídeo: ${topic}\nPúblico-alvo: ${audience || 'Criadores e público geral do nicho'}`,
        },
      ],
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) throw new Error('A OpenAI não retornou conteúdo.');
    const parsed = JSON.parse(raw);

    const saved = await prisma.seoPack.create({
      data: {
        userId: req.userId!,
        projectId: projectId || null,
        topic: String(topic).slice(0, 500),
        titlesJson: JSON.stringify(parsed.titles || []),
        description: String(parsed.description || ''),
        hashtagsJson: JSON.stringify(parsed.hashtags || []),
        tagsJson: JSON.stringify(parsed.tags || []),
        keywordsJson: JSON.stringify(parsed.keywords || []),
      },
    });

    return res.status(201).json({
      id: saved.id,
      topic: saved.topic,
      titles: parsed.titles || [],
      description: parsed.description || '',
      hashtags: parsed.hashtags || [],
      tags: parsed.tags || [],
      keywords: parsed.keywords || [],
      createdAt: saved.createdAt,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Erro ao gerar SEO com IA.' });
  }
});

router.post('/thumbnail-background', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { prompt, style } = req.body;
    if (!prompt || String(prompt).trim().length < 3) {
      return res.status(400).json({ error: 'Descreva a cena desejada para gerar o fundo da thumbnail.' });
    }

    const openai = getOpenAIClient();
    const model = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1';
    const fullPrompt = `High-CTR YouTube video thumbnail background illustration/photo, style: ${style || 'cinematic vibrant lighting'}, scene: ${prompt}. Ultra sharp, dramatic contrast, no text, no letters, no watermark, 16:9 composition with space for bold title overlay.`;

    const imgResponse = await openai.images.generate({
      model,
      prompt: fullPrompt,
      n: 1,
      size: model.startsWith('dall-e') ? '1792x1024' : '1536x1024',
    });

    const first = imgResponse.data?.[0];
    let base64 = first?.b64_json;

    if (!base64 && first?.url) {
      const fetched = await fetch(first.url);
      const buffer = Buffer.from(await fetched.arrayBuffer());
      base64 = buffer.toString('base64');
    }

    if (!base64) {
      throw new Error('Não foi possível obter a imagem gerada pela IA.');
    }

    return res.json({ dataUrl: `data:image/png;base64,${base64}` });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Erro ao gerar imagem com IA.' });
  }
});

export default router;