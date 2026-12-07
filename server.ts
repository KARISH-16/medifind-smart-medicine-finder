import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import { closeDatabase, initDatabase } from './server/database/db.ts';
import { csrfGuard } from './server/middleware/auth.ts';
import { authRouter } from './server/routes/auth.ts';
import { publicRouter } from './server/routes/public.ts';
import { customerRouter } from './server/routes/customer.ts';
import { medicinesRouter } from './server/routes/medicines.ts';
import { pharmaciesRouter } from './server/routes/pharmacies.ts';
import { pharmacyRouter } from './server/routes/pharmacy.ts';
import { adminRouter } from './server/routes/admin.ts';
import { uploadsRouter } from './server/routes/uploads.ts';
import { notificationsRouter } from './server/routes/notifications.ts';
import { ensureDocumentBucket } from './server/utils/supabaseStorage.ts';

export async function createMediFindApp(options?: { skipVite?: boolean }) {
  await initDatabase();
  await ensureDocumentBucket();

  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use('/api', csrfGuard);
  app.get('/health', async (_req, res) => {
    try {
      const { getDb } = await import('./server/database/db.ts');
      await getDb().query('SELECT 1');
      res.status(200).json({ status: 'ok', database: 'connected' });
    } catch (error) {
      console.error('Health check database failure:', error);
      res.status(503).json({ status: 'unhealthy', database: 'disconnected' });
    }
  });

  app.use('/api/auth', authRouter);
  app.use('/api/public', publicRouter);
  app.use('/api', publicRouter);
  app.use('/api/customer', customerRouter);
  app.use('/api/medicines', medicinesRouter);
  app.use('/api/pharmacies', pharmaciesRouter);
  app.use('/api/pharmacy', pharmacyRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/uploads', uploadsRouter);
  app.use('/api/notifications', notificationsRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if (err?.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'Uploaded file exceeds the 5 MB size limit.' });
      return;
    }
    if (err?.message && typeof err.message === 'string' && err.message.includes('Only PDF')) {
      res.status(400).json({ error: err.message });
      return;
    }
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'An unexpected server error occurred. Please try again.' });
  });

  if (!options?.skipVite) {
    const isProduction = process.env.NODE_ENV === 'production';
    const distDir = path.resolve(process.cwd(), 'dist');

    if (!isProduction) {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  return app;
}

const isMainEntry =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainEntry) {
  const port = Number(process.env.PORT || 3000);
  createMediFindApp()
    .then((app) => {
      const server = app.listen(port, '0.0.0.0', () => {
        console.log(`MediFind server running on http://0.0.0.0:${port}`);
      });

      const shutdown = async (signal: string) => {
        console.log(`Received ${signal}; shutting down gracefully.`);
        server.close(async () => {
          await closeDatabase();
          process.exit(0);
        });
        setTimeout(() => process.exit(1), 10000).unref();
      };
      process.once('SIGTERM', () => void shutdown('SIGTERM'));
      process.once('SIGINT', () => void shutdown('SIGINT'));
    })
    .catch((err) => {
      console.error('Failed to start MediFind server:', err);
      process.exit(1);
    });
}
