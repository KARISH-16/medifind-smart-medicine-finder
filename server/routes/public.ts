import { Router } from 'express';
import { getDb } from '../database/db.ts';
import { getPublicStatistics, registerSseClient } from '../utils/events.ts';

export const publicRouter = Router();

publicRouter.get('/statistics', async (_req, res) => {
  try {
    const stats = await getPublicStatistics(getDb());
    res.json(stats);
  } catch (err) {
    console.error('Failed to fetch public statistics:', err);
    res.status(500).json({ error: 'Failed to load platform statistics.' });
  }
});

publicRouter.get('/events', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const unregister = registerSseClient(res);

  try {
    const stats = await getPublicStatistics(getDb());
    res.write(`event: connected\ndata: ${JSON.stringify(stats)}\n\n`);
  } catch {
    // ignore initial write failures
  }

  const heartbeat = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(heartbeat);
      unregister();
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    unregister();
  });
});
