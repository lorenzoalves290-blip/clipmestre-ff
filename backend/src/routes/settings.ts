import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';
import { checkFfmpegAvailable } from '../lib/ffmpeg.js';

const router = Router();

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  const [user, ffmpegReady] = await Promise.all([
    prisma.user.findUnique({ where: { id: req.userId } }),
    checkFfmpegAvailable(),
  ]);

  if (!user) return res.status(404).json({ error: 'Usuário não encontrado.' });

  // Retorna apenas status booleano das variáveis sensíveis (jamais os valores das chaves)
  return res.json({
    account: {
      name: user.name,
      email: user.email,
      defaultLanguage: user.defaultLanguage,
      defaultPrivacy: user.defaultPrivacy,
      subtitleColor: user.subtitleColor,
      youtubeConnected: Boolean(user.googleRefreshToken || user.googleAccessToken),
      googleEmail: user.googleEmail,
    },
    integrations: {
      ffmpegInstalled: ffmpegReady,
      openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
      googleOAuthConfigured: Boolean(
        process.env.GOOGLE_CLIENT_ID &&
        process.env.GOOGLE_CLIENT_SECRET &&
        process.env.GOOGLE_REDIRECT_URI
      ),
    },
  });
});

router.put('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { name, defaultLanguage, defaultPrivacy, subtitleColor } = req.body;
    const updated = await prisma.user.update({
      where: { id: req.userId },
      data: {
        ...(name ? { name: String(name).trim() } : {}),
        ...(defaultLanguage ? { defaultLanguage: String(defaultLanguage) } : {}),
        ...(defaultPrivacy ? { defaultPrivacy: String(defaultPrivacy) } : {}),
        ...(subtitleColor ? { subtitleColor: String(subtitleColor) } : {}),
      },
    });

    return res.json({
      name: updated.name,
      email: updated.email,
      defaultLanguage: updated.defaultLanguage,
      defaultPrivacy: updated.defaultPrivacy,
      subtitleColor: updated.subtitleColor,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;