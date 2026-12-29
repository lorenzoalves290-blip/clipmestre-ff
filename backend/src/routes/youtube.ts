import { Router } from 'express';
import { google } from 'googleapis';
import jwt from 'jsonwebtoken';
import fsSync from 'fs';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, getJwtSecret, requireAuth } from '../middleware/auth.js';

const router = Router();

function createOAuthClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error('Credenciais GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET ou GOOGLE_REDIRECT_URI não configuradas no backend.');
  }
  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

async function getAuthenticatedYouTubeClient(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || (!user.googleRefreshToken && !user.googleAccessToken)) {
    throw new Error('Conta do Google/YouTube não conectada.');
  }

  const oauth2 = createOAuthClient();
  oauth2.setCredentials({
    access_token: user.googleAccessToken || undefined,
    refresh_token: user.googleRefreshToken || undefined,
    expiry_date: user.googleTokenExpiry ? user.googleTokenExpiry.getTime() : undefined,
  });

  oauth2.on('tokens', async (tokens) => {
    await prisma.user.update({
      where: { id: userId },
      data: {
        googleAccessToken: tokens.access_token || user.googleAccessToken,
        googleRefreshToken: tokens.refresh_token || user.googleRefreshToken,
        googleTokenExpiry: tokens.expiry_date ? new Date(tokens.expiry_date) : user.googleTokenExpiry,
      },
    });
  });

  return google.youtube({ version: 'v3', auth: oauth2 });
}

router.get('/auth-url', requireAuth, async (req: AuthRequest, res) => {
  try {
    const oauth2 = createOAuthClient();
    const state = jwt.sign({ userId: req.userId }, getJwtSecret(), { expiresIn: '15m' });

    const url = oauth2.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: [
        'https://www.googleapis.com/auth/youtube.upload',
        'https://www.googleapis.com/auth/youtube.readonly',
        'https://www.googleapis.com/auth/youtube.force-ssl',
        'https://www.googleapis.com/auth/userinfo.email',
      ],
      state,
    });

    return res.json({ url });
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

router.get('/callback', async (req, res) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  try {
    const code = String(req.query.code || '');
    const state = String(req.query.state || '');
    if (!code || !state) {
      return res.redirect(`${frontendUrl}/?youtube=error&reason=missing_params`);
    }

    const payload = jwt.verify(state, getJwtSecret()) as { userId: string };
    const oauth2 = createOAuthClient();
    const { tokens } = await oauth2.getToken(code);
    oauth2.setCredentials(tokens);

    let googleEmail: string | null = null;
    try {
      const oauth2Api = google.oauth2({ version: 'v2', auth: oauth2 });
      const me = await oauth2Api.userinfo.get();
      googleEmail = me.data.email || null;
    } catch {
      // opcional
    }

    await prisma.user.update({
      where: { id: payload.userId },
      data: {
        googleAccessToken: tokens.access_token || undefined,
        googleRefreshToken: tokens.refresh_token || undefined,
        googleTokenExpiry: tokens.expiry_date ? new Date(tokens.expiry_date) : undefined,
        googleEmail,
      },
    });

    return res.redirect(`${frontendUrl}/?youtube=connected`);
  } catch {
    return res.redirect(`${frontendUrl}/?youtube=error`);
  }
});

router.post('/disconnect', requireAuth, async (req: AuthRequest, res) => {
  await prisma.user.update({
    where: { id: req.userId },
    data: {
      googleAccessToken: null,
      googleRefreshToken: null,
      googleTokenExpiry: null,
      googleEmail: null,
    },
  });
  return res.json({ disconnected: true });
});

router.get('/channels', requireAuth, async (req: AuthRequest, res) => {
  try {
    const youtube = await getAuthenticatedYouTubeClient(req.userId!);
    const response = await youtube.channels.list({
      mine: true,
      part: ['snippet', 'statistics'],
    });

    const channels = (response.data.items || []).map((c) => ({
      id: c.id!,
      title: c.snippet?.title || 'Canal sem nome',
      thumbnail: c.snippet?.thumbnails?.default?.url || '',
      subscribers: Number(c.statistics?.subscriberCount || 0),
      views: Number(c.statistics?.viewCount || 0),
    }));

    return res.json(channels);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

router.get('/publications', requireAuth, async (req: AuthRequest, res) => {
  const pubs = await prisma.youTubePublication.findMany({
    where: { userId: req.userId },
    orderBy: { createdAt: 'desc' },
  });
  return res.json(pubs);
});

router.post('/upload', requireAuth, async (req: AuthRequest, res) => {
  try {
    const {
      videoId,
      thumbnailId,
      channelId,
      channelTitle,
      title,
      description,
      tags,
      privacyStatus,
      scheduledAt,
      categoryId = '22',
    } = req.body;

    if (!videoId || !title || !channelId) {
      return res.status(400).json({ error: 'Selecione o vídeo, o canal e informe o título.' });
    }

    const video = await prisma.video.findFirst({
      where: { id: videoId, userId: req.userId },
    });
    if (!video) return res.status(404).json({ error: 'Vídeo não encontrado.' });

    const filePath = video.processedPath || video.originalPath;
    if (!fsSync.existsSync(filePath)) {
      return res.status(404).json({ error: 'Arquivo de vídeo não encontrado no servidor.' });
    }

    const youtube = await getAuthenticatedYouTubeClient(req.userId!);

    const parsedTags: string[] = Array.isArray(tags)
      ? tags
      : String(tags || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);

    const isScheduled = Boolean(scheduledAt);
    const effectivePrivacy = isScheduled ? 'private' : (privacyStatus || 'private');

    const insertRes = await youtube.videos.insert({
      part: ['snippet', 'status'],
      requestBody: {
        snippet: {
          title: String(title).slice(0, 100),
          description: String(description || '').slice(0, 5000),
          tags: parsedTags.slice(0, 30),
          categoryId: String(categoryId),
        },
        status: {
          privacyStatus: effectivePrivacy,
          selfDeclaredMadeForKids: false,
          ...(isScheduled ? { publishAt: new Date(scheduledAt).toISOString() } : {}),
        },
      },
      media: {
        body: fsSync.createReadStream(filePath),
      },
    });

    const youtubeVideoId = insertRes.data.id;
    if (!youtubeVideoId) {
      throw new Error('O YouTube não retornou o ID do vídeo enviado.');
    }

    if (thumbnailId) {
      const thumb = await prisma.thumbnail.findFirst({
        where: { id: thumbnailId, userId: req.userId },
      });
      if (thumb && fsSync.existsSync(thumb.filePath)) {
        await youtube.thumbnails.set({
          videoId: youtubeVideoId,
          media: {
            mimeType: 'image/png',
            body: fsSync.createReadStream(thumb.filePath),
          },
        });
      }
    }

    const publication = await prisma.youTubePublication.create({
      data: {
        userId: req.userId!,
        videoId: video.id,
        thumbnailId: thumbnailId || null,
        channelId,
        channelTitle: channelTitle || 'Canal YouTube',
        youtubeVideoId,
        title,
        description: description || '',
        tagsJson: JSON.stringify(parsedTags),
        privacyStatus: effectivePrivacy,
        scheduledAt: isScheduled ? new Date(scheduledAt) : null,
        status: isScheduled ? 'scheduled' : 'uploaded',
      },
    });

    return res.status(201).json(publication);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Erro ao enviar vídeo para o YouTube.' });
  }
});

router.put('/publications/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const pub = await prisma.youTubePublication.findFirst({
      where: { id: req.params.id, userId: req.userId },
    });
    if (!pub) return res.status(404).json({ error: 'Publicação não encontrada.' });

    const { title, description, tags, privacyStatus, scheduledAt, thumbnailId } = req.body;
    const parsedTags: string[] = Array.isArray(tags)
      ? tags
      : String(tags || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);

    const youtube = await getAuthenticatedYouTubeClient(req.userId!);
    const isScheduled = Boolean(scheduledAt);
    const effectivePrivacy = isScheduled ? 'private' : (privacyStatus || pub.privacyStatus);

    await youtube.videos.update({
      part: ['snippet', 'status'],
      requestBody: {
        id: pub.youtubeVideoId,
        snippet: {
          title: String(title || pub.title).slice(0, 100),
          description: String(description ?? pub.description).slice(0, 5000),
          tags: parsedTags,
          categoryId: '22',
        },
        status: {
          privacyStatus: effectivePrivacy,
          ...(isScheduled ? { publishAt: new Date(scheduledAt).toISOString() } : {}),
        },
      },
    });

    if (thumbnailId) {
      const thumb = await prisma.thumbnail.findFirst({
        where: { id: thumbnailId, userId: req.userId },
      });
      if (thumb && fsSync.existsSync(thumb.filePath)) {
        await youtube.thumbnails.set({
          videoId: pub.youtubeVideoId,
          media: {
            mimeType: 'image/png',
            body: fsSync.createReadStream(thumb.filePath),
          },
        });
      }
    }

    const updated = await prisma.youTubePublication.update({
      where: { id: pub.id },
      data: {
        title: title || pub.title,
        description: description ?? pub.description,
        tagsJson: JSON.stringify(parsedTags),
        privacyStatus: effectivePrivacy,
        scheduledAt: isScheduled ? new Date(scheduledAt) : null,
        thumbnailId: thumbnailId || pub.thumbnailId,
        status: isScheduled ? 'scheduled' : 'uploaded',
      },
    });

    return res.json(updated);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;