import { Router } from 'express';
import { getDb } from '../database/db.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { mapNotificationRow } from '../utils/helpers.ts';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

notificationsRouter.get('/', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100')
    .all(req.authUser!.id) as Array<Record<string, any>>;
  res.json({ notifications: rows.map(mapNotificationRow) });
});

notificationsRouter.put('/read-all', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ? AND read = 0').run(req.authUser!.id);
  res.json({ ok: true });
});

notificationsRouter.put('/:id/read', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?').run(
    req.params.id,
    req.authUser!.id
  );
  res.json({ ok: true });
});
