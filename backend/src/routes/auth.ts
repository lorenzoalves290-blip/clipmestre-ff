import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, getJwtSecret, requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password || password.length < 6) {
      return res.status(400).json({ error: 'Informe nome, e-mail válido e senha com no mínimo 6 caracteres.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return res.status(409).json({ error: 'Este e-mail já está cadastrado.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name: String(name).trim(), email: normalizedEmail, passwordHash },
    });

    const token = jwt.sign({ userId: user.id }, getJwtSecret(), { expiresIn: '7d' });

    return res.status(201).json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        defaultLanguage: user.defaultLanguage,
        defaultPrivacy: user.defaultPrivacy,
        subtitleColor: user.subtitleColor,
        youtubeConnected: false,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Erro ao criar conta.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'E-mail e senha são obrigatórios.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      return res.status(401).json({ error: 'Credenciais inválidas.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Credenciais inválidas.' });
    }

    const token = jwt.sign({ userId: user.id }, getJwtSecret(), { expiresIn: '7d' });

    return res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        defaultLanguage: user.defaultLanguage,
        defaultPrivacy: user.defaultPrivacy,
        subtitleColor: user.subtitleColor,
        youtubeConnected: Boolean(user.googleRefreshToken || user.googleAccessToken),
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Erro ao entrar.' });
  }
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado.' });

    return res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      defaultLanguage: user.defaultLanguage,
      defaultPrivacy: user.defaultPrivacy,
      subtitleColor: user.subtitleColor,
      youtubeConnected: Boolean(user.googleRefreshToken || user.googleAccessToken),
      googleEmail: user.googleEmail,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;