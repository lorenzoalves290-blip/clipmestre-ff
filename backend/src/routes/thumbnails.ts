import { Router } from 'express';
import path from 'path';
import fs from 'fs/promises';
import fsSync from 'fs';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';

const router = Router();
const THUMB_DIR = path.resolve('uploads/thumbnails');
fsSync.mkdirSync(THUMB_DIR, { recursive: true });

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  const thumbs = await prisma.thumbnail.findMany({
    where: { userId: req.userId },
    orderBy: { createdAt: 'desc' },
  });
  return res.json(thumbs);
});

router.post('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { imageDataUrl, titleText, style, prompt, projectId } = req.body;
    if (!imageDataUrl || typeof imageDataUrl !== 'string' || !imageDataUrl.startsWith('data:image/')) {
      return res.status(400).json({ error: 'Imagem inválida.' });
    }

    const base64Data = imageDataUrl.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');
    const filename = `thumb-${Date.now()}-${Math.round(Math.random() * 1e6)}.png`;
    const filePath = path.join(THUMB_DIR, filename);

    await fs.writeFile(filePath, buffer);

    const created = await prisma.thumbnail.create({
      data: {
        userId: req.userId!,
        projectId: projectId || null,
        titleText: String(titleText || 'Sem título'),
        style: String(style || 'Personalizado'),
        prompt: prompt ? String(prompt) : null,
        filePath,
      },
    });

    return res.status(201).json(created);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/:id/file', requireAuth, async (req: AuthRequest, res) => {
  const thumb = await prisma.thumbnail.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!thumb || !fsSync.existsSync(thumb.filePath)) {
    return res.status(404).json({ error: 'Thumbnail não encontrada.' });
  }
  return res.sendFile(path.resolve(thumb.filePath));
});

router.delete('/:id', requireAuth, async (req: AuthRequest, res) => {
  const thumb = await prisma.thumbnail.findFirst({
    where: { id: req.params.id, userId: req.userId },
  });
  if (!thumb) return res.status(404).json({ error: 'Thumbnail não encontrada.' });

  await fs.unlink(thumb.filePath).catch(() => {});
  await prisma.thumbnail.delete({ where: { id: thumb.id } });
  return res.json({ deleted: true });
});

export default router;