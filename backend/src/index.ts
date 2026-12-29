import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import videosRoutes from './routes/videos.js';
import aiRoutes from './routes/ai.js';
import thumbnailsRoutes from './routes/thumbnails.js';
import youtubeRoutes from './routes/youtube.js';
import settingsRoutes from './routes/settings.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '25mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'CLIPMESTRE AI API' });
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/videos', videosRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/thumbnails', thumbnailsRoutes);
app.use('/api/youtube', youtubeRoutes);
app.use('/api/settings', settingsRoutes);

// Serve o frontend compilado pelo mesmo serviço da API.
const publicDir = path.resolve(process.cwd(), 'public');
app.use(express.static(publicDir));
app.get('*', (_req, res) => res.sendFile(path.join(publicDir, 'index.html')));

app.listen(PORT, () => {
  console.log(`🚀 CLIPMESTRE AI Backend rodando em http://localhost:${PORT}`);
});