import { Router } from 'express';
import { getDb } from '../database/db.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { mapNotificationRow } from '../utils/helpers.ts';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

notificationsRouter.get('/', async (req: AuthenticatedRequest, res) => {
  try {
    const result = await getDb().query(
      'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100',
      [req.authUser!.id]
    );
    const rows = result.rows as Array<Record<string, any>>;
    res.json({ notifications: rows.map(mapNotificationRow) });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

notificationsRouter.put('/read-all', async (req: AuthenticatedRequest, res) => {
  try {
    await getDb().query(
      'UPDATE notifications SET read = 1 WHERE user_id = $1 AND read = 0',
      [req.authUser!.id]
    );
    res.json({ ok: true });
  } catch (error) {
    console.error('Mark notifications read error:', error);
    res.status(500).json({ error: 'Failed to update notifications.' });
  }
});

notificationsRouter.put('/:id/read', async (req: AuthenticatedRequest, res) => {
  try {
    await getDb().query(
      'UPDATE notifications SET read = 1 WHERE id = $1 AND user_id = $2',
      [req.params.id, req.authUser!.id]
    );
    res.json({ ok: true });
  } catch (error) {
    console.error('Mark notification read error:', error);
    res.status(500).json({ error: 'Failed to update notification.' });
  }
});
