import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import { Server as SocketIOServer } from 'socket.io';
import { config } from './config.js';
import { initDatabase } from './db/index.js';
import { getAdminDb } from './db/adminStore.js';
import { seedIfEmpty } from './db/seed.js';
import { attachSocketIO } from './services/fcmAdapter.js';
import authRoutes from './routes/auth.js';
import itemRoutes from './routes/items.js';
import matchRoutes from './routes/matches.js';
import chatRoutes from './routes/chat.js';
import notificationRoutes from './routes/notifications.js';
import adminRoutes from './routes/admin.js';

async function bootstrap() {
  const db = await initDatabase();
  await seedIfEmpty();

  const app = express();
  const server = http.createServer(app);

  const io = new SocketIOServer(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    },
  });

  app.set('io', io);
  attachSocketIO(io);

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next();
    try {
      const payload = jwt.verify(token, config.jwtSecret);
      socket.userId = payload.sub;
    } catch {
      // allow unauthenticated socket to stay read-free
    }
    next();
  });

  io.on('connection', (socket) => {
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
    }
    socket.on('conversation:join', (conversationId) => {
      if (conversationId) socket.join(`conv:${conversationId}`);
    });
    socket.on('conversation:leave', (conversationId) => {
      if (conversationId) socket.leave(`conv:${conversationId}`);
    });
    socket.on('typing', ({ conversationId, isTyping }) => {
      if (conversationId && socket.userId) {
        socket.to(`conv:${conversationId}`).emit('typing', { userId: socket.userId, isTyping });
      }
    });
  });

  app.use(cors({ origin: '*' }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use('/uploads', express.static(config.uploadsDir));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'FOUNDIT! API Server',
      databaseMode: db.mode,
      adminDatabaseMode: getAdminDb().mode,
      maxAdmins: config.maxAdmins,
      aiServiceUrl: config.aiServiceUrl,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/items', itemRoutes);
  app.use('/api/matches', matchRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);

  // Serve built React app (single-port production mode: works for PC app, LAN phone & cloud deploy!)
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const clientDist = process.env.FOUNDIT_CLIENT_DIST || path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(path.join(clientDist, 'index.html'))) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/socket.io')) {
        return next();
      }
      return res.sendFile(path.join(clientDist, 'index.html'));
    });
    console.log(`   Serving built app from: ${clientDist}`);
  }

  app.use((err, _req, res, _next) => {
    console.error('[Server Error]', err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  });

  server.listen(config.port, () => {
    console.log(`🚀 FOUNDIT! backend running on http://localhost:${config.port}`);
    console.log(`   Database mode: ${db.mode}`);
    console.log(`   Uploads dir:   ${config.uploadsDir}`);
  });
}

bootstrap().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
