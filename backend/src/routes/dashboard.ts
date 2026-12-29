import { Router } from 'express';
import { google } from 'googleapis';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;
    const [user, videosCount, readyVideosCount, publications, thumbnailsCount, seoCount] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.video.count({ where: { userId } }),
      prisma.video.count({ where: { userId, status: 'ready' } }),
      prisma.youTubePublication.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      prisma.thumbnail.count({ where: { userId } }),
      prisma.seoPack.count({ where: { userId } }),
    ]);

    let youtubeViews = 0;
    let youtubeSubscribers = 0;
    let channelTitle: string | null = null;
    let videoPerformance: Array<{ title: string; views: number; likes: number; comments: number }> = [];

    if (user && (user.googleRefreshToken || user.googleAccessToken) && process.env.GOOGLE_CLIENT_ID) {
      try {
        const oauth2 = new google.auth.OAuth2(
          process.env.GOOGLE_CLIENT_ID,
          process.env.GOOGLE_CLIENT_SECRET,
          process.env.GOOGLE_REDIRECT_URI
        );
        oauth2.setCredentials({
          access_token: user.googleAccessToken || undefined,
          refresh_token: user.googleRefreshToken || undefined,
        });

        const youtube = google.youtube({ version: 'v3', auth: oauth2 });
        const channelsRes = await youtube.channels.list({
          mine: true,
          part: ['snippet', 'statistics'],
        });

        const ch = channelsRes.data.items?.[0];
        if (ch) {
          channelTitle = ch.snippet?.title || null;
          youtubeViews = Number(ch.statistics?.viewCount || 0);
          youtubeSubscribers = Number(ch.statistics?.subscriberCount || 0);
        }

        const ids = publications.map((p) => p.youtubeVideoId).filter(Boolean).slice(0, 8);
        if (ids.length > 0) {
          const vidsRes = await youtube.videos.list({
            id: ids,
            part: ['snippet', 'statistics'],
          });
          videoPerformance = (vidsRes.data.items || []).map((v) => ({
            title: (v.snippet?.title || 'Vídeo').slice(0, 22),
            views: Number(v.statistics?.viewCount || 0),
            likes: Number(v.statistics?.likeCount || 0),
            comments: Number(v.statistics?.commentCount || 0),
          }));
        }
      } catch {
        // Caso token tenha sido revogado, retorna métricas locais sem quebrar o dashboard
      }
    }

    const totalSilenceSavedResult = await prisma.video.aggregate({
      where: { userId },
      _sum: { silenceRemovedSec: true },
    });

    return res.json({
      kpis: {
        videosProduced: readyVideosCount,
        totalUploadedVideos: videosCount,
        videosPublished: publications.length,
        totalViews: youtubeViews,
        subscribers: youtubeSubscribers,
        thumbnailsCreated: thumbnailsCount,
        seoPacksGenerated: seoCount,
        silenceSavedSec: Number((totalSilenceSavedResult._sum.silenceRemovedSec || 0).toFixed(1)),
      },
      channelTitle,
      youtubeConnected: Boolean(user?.googleRefreshToken || user?.googleAccessToken),
      videoPerformance,
      recentPublications: publications,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;