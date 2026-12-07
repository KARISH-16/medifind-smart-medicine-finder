import crypto from 'node:crypto';
import { Router } from 'express';
import { getDb, withTransaction } from '../database/db.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import {
  mapComplaintRow,
  mapInventoryHistoryRow,
  mapInventoryRow,
  mapMedicineRow,
  mapPharmacyRow,
  mapRequestRow,
  mapResponseRow,
  mapSearchLogRow,
} from '../utils/helpers.ts';
import { broadcastStatsAndRefresh } from '../utils/events.ts';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));

adminRouter.get('/overview', async (_req, res) => {
  try {
    const db = getDb();
    const pharmacies = (await db.query('SELECT * FROM pharmacies ORDER BY created_at DESC', [])).rows as Array<Record<string, any>>;
    const medicines = (await db.query('SELECT * FROM medicines WHERE is_active = 1 ORDER BY name ASC', [])).rows as Array<Record<string, any>>;
    const inventory = (await db.query('SELECT * FROM pharmacy_inventory WHERE is_active = 1 ORDER BY last_updated DESC', [])).rows as Array<Record<string, any>>;
    const inventoryHistory = (await db.query('SELECT * FROM inventory_update_history ORDER BY updated_at DESC LIMIT 150', [])).rows as Array<Record<string, any>>;
    const requests = (await db.query('SELECT * FROM medicine_requests ORDER BY created_at DESC', [])).rows as Array<Record<string, any>>;
    const responses = (await db.query('SELECT * FROM request_responses ORDER BY responded_at DESC', [])).rows as Array<Record<string, any>>;
    const complaints = (await db.query('SELECT * FROM complaints ORDER BY created_at DESC', [])).rows as Array<Record<string, any>>;
    const searchLogs = (await db.query('SELECT * FROM search_query_logs ORDER BY timestamp DESC LIMIT 100', [])).rows as Array<Record<string, any>>;

    res.json({
      pharmacies: pharmacies.map(mapPharmacyRow),
      medicines: medicines.map(mapMedicineRow),
      inventory: inventory.map(mapInventoryRow),
      inventoryHistory: inventoryHistory.map(mapInventoryHistoryRow),
      requests: requests.map(mapRequestRow),
      responses: responses.map(mapResponseRow),
      complaints: complaints.map(mapComplaintRow),
      searchLogs: searchLogs.map(mapSearchLogRow),
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Failed to load administrator overview.' });
  }
});

adminRouter.put('/pharmacies/:id/verify', async (req, res) => {
  try {
    const status = String(req.body?.status || '').trim();
    const remarks = String(req.body?.remarks || '').trim();

    if (!['verified', 'rejected', 'suspended'].includes(status)) {
      res.status(400).json({ error: 'Invalid verification status.' });
      return;
    }

    const db = getDb();
    const pharmacy = (await db.query('SELECT * FROM pharmacies WHERE id = $1', [req.params.id])).rows[0] as
      | Record<string, any>
      | undefined;

    if (!pharmacy) {
      res.status(404).json({ error: 'Pharmacy not found.' });
      return;
    }

    const tx = () => withTransaction(async (client) => {
      const db = client;
      await db.query(`
        UPDATE pharmacies
        SET verification_status = $1,
            verification_remarks = $2,
            updated_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
        WHERE id = $3
      `, [status, remarks || null, pharmacy.id]);

      const title =
        status === 'verified'
          ? 'Pharmacy Verification Approved'
          : status === 'rejected'
          ? 'Pharmacy Verification Rejected'
          : 'Pharmacy Account Suspended';

      const message =
        status === 'verified'
          ? `Your pharmacy "${pharmacy.name}" is now verified and visible to patients.`
          : `Status updated to ${status.toUpperCase()}. Remarks: ${remarks || 'Reviewed by Administrator.'}`;

      await db.query(`
        INSERT INTO notifications (id, user_id, user_role, title, message, type)
        VALUES ($1, $2, 'pharmacy', $3, $4, 'verification')
      `, [crypto.randomUUID(), pharmacy.owner_id, title, message]);
    });

    await tx();

    const updated = (await db.query('SELECT * FROM pharmacies WHERE id = $1', [pharmacy.id])).rows[0] as Record<
      string,
      any
    >;
    await broadcastStatsAndRefresh(db, `pharmacy_${status}`);
    res.json({ pharmacy: mapPharmacyRow(updated) });
  } catch (err) {
    console.error('Admin verify pharmacy error:', err);
    res.status(500).json({ error: 'Failed to update pharmacy verification status.' });
  }
});

adminRouter.post('/medicines', async (req, res) => {
  try {
    const m = req.body || {};
    const name = String(m.name || '').trim();
    const brandName = String(m.brandName || '').trim();
    const genericName = String(m.genericName || '').trim();
    const composition = String(m.composition || '').trim();
    const strength = String(m.strength || '').trim();
    const form = String(m.form || 'tablet').trim().toLowerCase();
    const manufacturer = String(m.manufacturer || '').trim();
    const prescriptionRequired = Boolean(m.prescriptionRequired);
    const standardMrp = Number(m.standardMrp || 0);
    const category = String(m.category || 'General Health').trim();
    const description = m.description ? String(m.description).trim() : null;
    const storageInstructions = m.storageInstructions ? String(m.storageInstructions).trim() : null;

    if (!name || !brandName || !genericName || !composition || !strength || !manufacturer) {
      res.status(400).json({ error: 'All required medicine catalogue fields must be filled.' });
      return;
    }

    const db = getDb();
    const id = crypto.randomUUID();
    await db.query(`
      INSERT INTO medicines (
        id, name, brand_name, generic_name, composition, strength, form,
        manufacturer, prescription_required, standard_mrp, category,
        description, storage_instructions
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
    `, [id, name, brandName, genericName, composition, strength, form, manufacturer, prescriptionRequired ? 1 : 0, standardMrp, category, description, storageInstructions]);

    const created = (await db.query('SELECT * FROM medicines WHERE id = $1', [id])).rows[0] as Record<string, any>;
    await broadcastStatsAndRefresh(db, 'medicine_catalog_added');
    res.status(201).json({ medicine: mapMedicineRow(created) });
  } catch (err) {
    console.error('Admin add medicine error:', err);
    res.status(500).json({ error: 'Failed to add medicine to catalogue.' });
  }
});

adminRouter.put('/medicines/:id', async (req, res) => {
  try {
    const db = getDb();
    const existing = (await db.query('SELECT id FROM medicines WHERE id = $1', [req.params.id])).rows[0];
    if (!existing) {
      res.status(404).json({ error: 'Medicine not found.' });
      return;
    }

    const m = req.body || {};
    const name = String(m.name || '').trim();
    const brandName = String(m.brandName || '').trim();
    const genericName = String(m.genericName || '').trim();
    const composition = String(m.composition || '').trim();
    const strength = String(m.strength || '').trim();
    const form = String(m.form || 'tablet').trim().toLowerCase();
    const manufacturer = String(m.manufacturer || '').trim();
    const prescriptionRequired = Boolean(m.prescriptionRequired);
    const standardMrp = Number(m.standardMrp || 0);
    const category = String(m.category || 'General Health').trim();
    const description = m.description ? String(m.description).trim() : null;
    const storageInstructions = m.storageInstructions ? String(m.storageInstructions).trim() : null;

    await db.query(`
      UPDATE medicines
      SET name = $1, brand_name = $2, generic_name = $3, composition = $4, strength = $5,
          form = $6, manufacturer = $7, prescription_required = $8, standard_mrp = $9,
          category = $10, description = $11, storage_instructions = $12,
          updated_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      WHERE id = $13
    `, [name, brandName, genericName, composition, strength, form, manufacturer, prescriptionRequired ? 1 : 0, standardMrp, category, description, storageInstructions, req.params.id]);

    const updated = (await db.query('SELECT * FROM medicines WHERE id = $1', [req.params.id])).rows[0] as Record<
      string,
      any
    >;
    await broadcastStatsAndRefresh(db, 'medicine_catalog_updated');
    res.json({ medicine: mapMedicineRow(updated) });
  } catch (err) {
    console.error('Admin update medicine error:', err);
    res.status(500).json({ error: 'Failed to update medicine.' });
  }
});

adminRouter.put('/complaints/:id/resolve', async (req, res) => {
  try {
    const db = getDb();
    const existing = (await db.query('SELECT id FROM complaints WHERE id = $1', [req.params.id])).rows[0];
    if (!existing) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const notes = String(req.body?.notes || 'Reviewed and resolved by Administrator.').trim();
    await db.query(`
      UPDATE complaints
      SET status = 'resolved',
          admin_notes = $1,
          updated_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      WHERE id = $2
    `, [notes, req.params.id]);

    const updated = (await db.query('SELECT * FROM complaints WHERE id = $1', [req.params.id])).rows[0] as Record<
      string,
      any
    >;
    res.json({ complaint: mapComplaintRow(updated) });
  } catch (err) {
    console.error('Admin resolve complaint error:', err);
    res.status(500).json({ error: 'Failed to resolve complaint.' });
  }
});
