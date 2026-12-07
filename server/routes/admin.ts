import crypto from 'node:crypto';
import { Router } from 'express';
import { getDb } from '../database/db.ts';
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

adminRouter.get('/overview', (_req, res) => {
  try {
    const db = getDb();
    const pharmacies = db
      .prepare('SELECT * FROM pharmacies ORDER BY created_at DESC')
      .all() as Array<Record<string, any>>;
    const medicines = db
      .prepare('SELECT * FROM medicines WHERE is_active = 1 ORDER BY name ASC')
      .all() as Array<Record<string, any>>;
    const inventory = db
      .prepare('SELECT * FROM pharmacy_inventory WHERE is_active = 1 ORDER BY last_updated DESC')
      .all() as Array<Record<string, any>>;
    const inventoryHistory = db
      .prepare('SELECT * FROM inventory_update_history ORDER BY updated_at DESC LIMIT 150')
      .all() as Array<Record<string, any>>;
    const requests = db
      .prepare('SELECT * FROM medicine_requests ORDER BY created_at DESC')
      .all() as Array<Record<string, any>>;
    const responses = db
      .prepare('SELECT * FROM request_responses ORDER BY responded_at DESC')
      .all() as Array<Record<string, any>>;
    const complaints = db
      .prepare('SELECT * FROM complaints ORDER BY created_at DESC')
      .all() as Array<Record<string, any>>;
    const searchLogs = db
      .prepare('SELECT * FROM search_query_logs ORDER BY timestamp DESC LIMIT 100')
      .all() as Array<Record<string, any>>;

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

adminRouter.put('/pharmacies/:id/verify', (req, res) => {
  try {
    const status = String(req.body?.status || '').trim();
    const remarks = String(req.body?.remarks || '').trim();

    if (!['verified', 'rejected', 'suspended'].includes(status)) {
      res.status(400).json({ error: 'Invalid verification status.' });
      return;
    }

    const db = getDb();
    const pharmacy = db.prepare('SELECT * FROM pharmacies WHERE id = ?').get(req.params.id) as
      | Record<string, any>
      | undefined;

    if (!pharmacy) {
      res.status(404).json({ error: 'Pharmacy not found.' });
      return;
    }

    const tx = db.transaction(() => {
      db.prepare(`
        UPDATE pharmacies
        SET verification_status = ?,
            verification_remarks = ?,
            updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE id = ?
      `).run(status, remarks || null, pharmacy.id);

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

      db.prepare(`
        INSERT INTO notifications (id, user_id, user_role, title, message, type)
        VALUES (?, ?, 'pharmacy', ?, ?, 'verification')
      `).run(crypto.randomUUID(), pharmacy.owner_id, title, message);
    });

    tx();

    const updated = db.prepare('SELECT * FROM pharmacies WHERE id = ?').get(pharmacy.id) as Record<
      string,
      any
    >;
    broadcastStatsAndRefresh(db, `pharmacy_${status}`);
    res.json({ pharmacy: mapPharmacyRow(updated) });
  } catch (err) {
    console.error('Admin verify pharmacy error:', err);
    res.status(500).json({ error: 'Failed to update pharmacy verification status.' });
  }
});

adminRouter.post('/medicines', (req, res) => {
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
    db.prepare(`
      INSERT INTO medicines (
        id, name, brand_name, generic_name, composition, strength, form,
        manufacturer, prescription_required, standard_mrp, category,
        description, storage_instructions
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      name,
      brandName,
      genericName,
      composition,
      strength,
      form,
      manufacturer,
      prescriptionRequired ? 1 : 0,
      standardMrp,
      category,
      description,
      storageInstructions
    );

    const created = db.prepare('SELECT * FROM medicines WHERE id = ?').get(id) as Record<string, any>;
    broadcastStatsAndRefresh(db, 'medicine_catalog_added');
    res.status(201).json({ medicine: mapMedicineRow(created) });
  } catch (err) {
    console.error('Admin add medicine error:', err);
    res.status(500).json({ error: 'Failed to add medicine to catalogue.' });
  }
});

adminRouter.put('/medicines/:id', (req, res) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT id FROM medicines WHERE id = ?').get(req.params.id);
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

    db.prepare(`
      UPDATE medicines
      SET name = ?, brand_name = ?, generic_name = ?, composition = ?, strength = ?,
          form = ?, manufacturer = ?, prescription_required = ?, standard_mrp = ?,
          category = ?, description = ?, storage_instructions = ?,
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE id = ?
    `).run(
      name,
      brandName,
      genericName,
      composition,
      strength,
      form,
      manufacturer,
      prescriptionRequired ? 1 : 0,
      standardMrp,
      category,
      description,
      storageInstructions,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM medicines WHERE id = ?').get(req.params.id) as Record<
      string,
      any
    >;
    broadcastStatsAndRefresh(db, 'medicine_catalog_updated');
    res.json({ medicine: mapMedicineRow(updated) });
  } catch (err) {
    console.error('Admin update medicine error:', err);
    res.status(500).json({ error: 'Failed to update medicine.' });
  }
});

adminRouter.put('/complaints/:id/resolve', (req, res) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT id FROM complaints WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const notes = String(req.body?.notes || 'Reviewed and resolved by Administrator.').trim();
    db.prepare(`
      UPDATE complaints
      SET status = 'resolved',
          admin_notes = ?,
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE id = ?
    `).run(notes, req.params.id);

    const updated = db.prepare('SELECT * FROM complaints WHERE id = ?').get(req.params.id) as Record<
      string,
      any
    >;
    res.json({ complaint: mapComplaintRow(updated) });
  } catch (err) {
    console.error('Admin resolve complaint error:', err);
    res.status(500).json({ error: 'Failed to resolve complaint.' });
  }
});
