import crypto from 'node:crypto';
import { Router } from 'express';
import { getDb } from '../database/db.ts';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import {
  mapComplaintRow,
  mapRequestRow,
  mapReservationRow,
  mapResponseRow,
  mapSearchLogRow,
  mapUserRow,
  normalizeIndianPhone,
  validateIndianPhone,
} from '../utils/helpers.ts';
import { broadcastEvent } from '../utils/events.ts';
import { uploadPrescription } from './uploads.ts';

export const customerRouter = Router();

customerRouter.use(requireAuth);

customerRouter.get('/profile', requireRole('patient'), (req: AuthenticatedRequest, res) => {
  try {
    const db = getDb();
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.authUser!.id) as
      | Record<string, any>
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Customer profile not found.' });
      return;
    }
    res.json({ user: mapUserRow(row) });
  } catch (err) {
    console.error('Get customer profile error:', err);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

customerRouter.put('/profile', requireRole('patient'), (req: AuthenticatedRequest, res) => {
  try {
    const body = req.body || {};
    const name = String(body.name || req.authUser!.name).trim();
    const phone = normalizeIndianPhone(String(body.phone || req.authUser!.phone));
    const district = String(body.district || req.authUser!.district).trim();
    const locality = String(body.locality || req.authUser!.locality).trim();
    const address = body.address !== undefined ? String(body.address || '').trim() : undefined;
    const pincode = body.pincode !== undefined ? String(body.pincode || '').trim() : undefined;
    const latitude =
      body.latitude !== undefined && body.latitude !== null && !Number.isNaN(Number(body.latitude))
        ? Number(body.latitude)
        : null;
    const longitude =
      body.longitude !== undefined && body.longitude !== null && !Number.isNaN(Number(body.longitude))
        ? Number(body.longitude)
        : null;

    if (!name || !district || !locality) {
      res.status(400).json({ error: 'Name, district, and locality are required.' });
      return;
    }

    if (!validateIndianPhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number (+91).' });
      return;
    }

    if (pincode && !/^\d{6}$/.test(pincode)) {
      res.status(400).json({ error: 'PIN code must be 6 digits.' });
      return;
    }

    const db = getDb();
    db.prepare(`
      UPDATE users
      SET name = ?,
          phone = ?,
          district = ?,
          locality = ?,
          address = COALESCE(?, address),
          pincode = COALESCE(?, pincode),
          latitude = COALESCE(?, latitude),
          longitude = COALESCE(?, longitude),
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE id = ?
    `).run(
      name,
      phone,
      district,
      locality,
      address !== undefined ? address || null : null,
      pincode !== undefined ? pincode || null : null,
      latitude,
      longitude,
      req.authUser!.id
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.authUser!.id) as Record<
      string,
      any
    >;
    res.json({ user: mapUserRow(updated) });
  } catch (err) {
    console.error('Update customer profile error:', err);
    res.status(500).json({ error: 'Failed to update customer profile.' });
  }
});

customerRouter.get('/workspace', requireRole('patient'), (req: AuthenticatedRequest, res) => {
  try {
    const db = getDb();
    const userId = req.authUser!.id;

    const reqRows = db
      .prepare('SELECT * FROM medicine_requests WHERE patient_id = ? ORDER BY created_at DESC')
      .all(userId) as Array<Record<string, any>>;

    const reqIds = reqRows.map((r) => r.id);
    let respRows: Array<Record<string, any>> = [];
    if (reqIds.length > 0) {
      const placeholders = reqIds.map(() => '?').join(', ');
      respRows = db
        .prepare(
          `SELECT * FROM request_responses WHERE request_id IN (${placeholders}) ORDER BY responded_at DESC`
        )
        .all(...reqIds) as Array<Record<string, any>>;
    }

    const compRows = db
      .prepare('SELECT * FROM complaints WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as Array<Record<string, any>>;

    const savedMedRows = db
      .prepare('SELECT medicine_id FROM saved_medicines WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as Array<{ medicine_id: string }>;

    const savedPhRows = db
      .prepare('SELECT pharmacy_id FROM saved_pharmacies WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as Array<{ pharmacy_id: string }>;

    const searchRows = db
      .prepare('SELECT * FROM search_query_logs WHERE user_id = ? ORDER BY timestamp DESC LIMIT 100')
      .all(userId) as Array<Record<string, any>>;

    const historyRows = db
      .prepare('SELECT * FROM customer_history WHERE patient_id = ? ORDER BY recorded_at DESC')
      .all(userId) as Array<Record<string, any>>;

    res.json({
      requests: reqRows.map(mapRequestRow),
      responses: respRows.map(mapResponseRow),
      complaints: compRows.map(mapComplaintRow),
      savedMedicineIds: savedMedRows.map((r) => r.medicine_id),
      savedPharmacyIds: savedPhRows.map((r) => r.pharmacy_id),
      searchLogs: searchRows.map(mapSearchLogRow),
      reservationHistory: historyRows.map(mapReservationRow),
    });
  } catch (err) {
    console.error('Customer workspace error:', err);
    res.status(500).json({ error: 'Failed to load customer workspace data.' });
  }
});

customerRouter.get('/requests', requireRole('patient'), (req: AuthenticatedRequest, res) => {
  try {
    const db = getDb();
    const reqRows = db
      .prepare('SELECT * FROM medicine_requests WHERE patient_id = ? ORDER BY created_at DESC')
      .all(req.authUser!.id) as Array<Record<string, any>>;

    const reqIds = reqRows.map((r) => r.id);
    let respRows: Array<Record<string, any>> = [];
    if (reqIds.length > 0) {
      const placeholders = reqIds.map(() => '?').join(', ');
      respRows = db
        .prepare(
          `SELECT * FROM request_responses WHERE request_id IN (${placeholders}) ORDER BY responded_at DESC`
        )
        .all(...reqIds) as Array<Record<string, any>>;
    }

    res.json({
      requests: reqRows.map(mapRequestRow),
      responses: respRows.map(mapResponseRow),
    });
  } catch (err) {
    console.error('Get customer requests error:', err);
    res.status(500).json({ error: 'Failed to load medicine requests.' });
  }
});

customerRouter.post(
  '/requests',
  requireRole('patient'),
  uploadPrescription.single('prescriptionFile'),
  (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body || {};
      const medicineName = String(body.medicineName || '').trim();
      const genericName = String(body.genericName || '').trim();
      const quantity = Math.max(1, Number(body.quantity || 1));
      const form = String(body.form || 'tablet').trim();
      const preferredDistrict = String(body.preferredDistrict || req.authUser!.district).trim();
      const preferredLocality = String(body.preferredLocality || req.authUser!.locality).trim();
      const notes = String(body.notes || '').trim();
      const targetPharmacyId = body.targetPharmacyId ? String(body.targetPharmacyId).trim() : null;

      if (!medicineName || !preferredDistrict || !preferredLocality) {
        res.status(400).json({ error: 'Medicine name, preferred district, and locality are required.' });
        return;
      }

      const db = getDb();
      const requestId = crypto.randomUUID();
      const prescriptionUploaded = Boolean(req.file);
      const prescriptionFileName = req.file?.originalname || null;
      const prescriptionFilePath = req.file ? `prescriptions/${req.file.filename}` : null;

      const tx = db.transaction(() => {
        db.prepare(`
          INSERT INTO medicine_requests (
            id, patient_id, patient_name, patient_phone, medicine_name, generic_name,
            quantity, form, preferred_district, preferred_locality,
            prescription_uploaded, prescription_file_name, prescription_file_path,
            notes, status, target_pharmacy_id, responses_count
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, 0)
        `).run(
          requestId,
          req.authUser!.id,
          req.authUser!.name,
          req.authUser!.phone,
          medicineName,
          genericName || null,
          quantity,
          form,
          preferredDistrict,
          preferredLocality,
          prescriptionUploaded ? 1 : 0,
          prescriptionFileName,
          prescriptionFilePath,
          notes || null,
          targetPharmacyId
        );

        // Notify target pharmacy or verified pharmacies in the same district
        let recipientOwners: Array<{ owner_id: string }> = [];
        if (targetPharmacyId) {
          recipientOwners = db
            .prepare("SELECT owner_id FROM pharmacies WHERE id = ? AND verification_status = 'verified' AND is_active = 1")
            .all(targetPharmacyId) as Array<{ owner_id: string }>;
        } else {
          recipientOwners = db
            .prepare(
              "SELECT owner_id FROM pharmacies WHERE district = ? COLLATE NOCASE AND verification_status = 'verified' AND is_active = 1"
            )
            .all(preferredDistrict) as Array<{ owner_id: string }>;
        }

        const insertNotif = db.prepare(`
          INSERT INTO notifications (id, user_id, user_role, title, message, type)
          VALUES (?, ?, 'pharmacy', ?, ?, 'request')
        `);
        for (const owner of recipientOwners) {
          insertNotif.run(
            crypto.randomUUID(),
            owner.owner_id,
            `New Medicine Request: ${medicineName}`,
            `${req.authUser!.name} in ${preferredLocality}, ${preferredDistrict} requested ${quantity} unit(s) of ${medicineName}.`
          );
        }
      });

      tx();

      const created = db.prepare('SELECT * FROM medicine_requests WHERE id = ?').get(requestId) as Record<
        string,
        any
      >;
      broadcastEvent('request_created', { requestId, district: preferredDistrict });
      res.status(201).json({ request: mapRequestRow(created) });
    } catch (err) {
      console.error('Create medicine request error:', err);
      res.status(500).json({ error: 'Failed to submit medicine request.' });
    }
  }
);

customerRouter.put('/requests/:id/cancel', requireRole('patient'), (req: AuthenticatedRequest, res) => {
  try {
    const db = getDb();
    const row = db
      .prepare('SELECT id, patient_id FROM medicine_requests WHERE id = ?')
      .get(req.params.id) as { id: string; patient_id: string } | undefined;

    if (!row) {
      res.status(404).json({ error: 'Medicine request not found.' });
      return;
    }
    if (row.patient_id !== req.authUser!.id) {
      res.status(403).json({ error: 'You can only cancel your own medicine requests.' });
      return;
    }

    db.prepare(
      "UPDATE medicine_requests SET status = 'cancelled', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
    ).run(req.params.id);

    broadcastEvent('request_updated', { requestId: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    console.error('Cancel request error:', err);
    res.status(500).json({ error: 'Failed to cancel medicine request.' });
  }
});

customerRouter.get('/history', requireRole('patient'), (req: AuthenticatedRequest, res) => {
  try {
    const db = getDb();
    const historyRows = db
      .prepare('SELECT * FROM customer_history WHERE patient_id = ? ORDER BY recorded_at DESC')
      .all(req.authUser!.id) as Array<Record<string, any>>;
    const searchRows = db
      .prepare('SELECT * FROM search_query_logs WHERE user_id = ? ORDER BY timestamp DESC LIMIT 100')
      .all(req.authUser!.id) as Array<Record<string, any>>;

    res.json({
      reservationHistory: historyRows.map(mapReservationRow),
      searchLogs: searchRows.map(mapSearchLogRow),
    });
  } catch (err) {
    console.error('Customer history error:', err);
    res.status(500).json({ error: 'Failed to load customer history.' });
  }
});

customerRouter.get('/saved-medicines', requireRole('patient'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const rows = db
    .prepare('SELECT medicine_id FROM saved_medicines WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.authUser!.id) as Array<{ medicine_id: string }>;
  res.json({ savedMedicineIds: rows.map((r) => r.medicine_id) });
});

customerRouter.post('/saved-medicines', requireRole('patient'), (req: AuthenticatedRequest, res) => {
  try {
    const medicineId = String(req.body?.medicineId || '').trim();
    if (!medicineId) {
      res.status(400).json({ error: 'Medicine ID is required.' });
      return;
    }

    const db = getDb();
    const existing = db
      .prepare('SELECT id FROM saved_medicines WHERE user_id = ? AND medicine_id = ?')
      .get(req.authUser!.id, medicineId) as { id: string } | undefined;

    if (existing) {
      db.prepare('DELETE FROM saved_medicines WHERE id = ?').run(existing.id);
      res.json({ saved: false });
    } else {
      const medExists = db.prepare('SELECT id FROM medicines WHERE id = ?').get(medicineId);
      if (!medExists) {
        res.status(404).json({ error: 'Medicine not found.' });
        return;
      }
      db.prepare('INSERT INTO saved_medicines (id, user_id, medicine_id) VALUES (?, ?, ?)').run(
        crypto.randomUUID(),
        req.authUser!.id,
        medicineId
      );
      res.json({ saved: true });
    }
  } catch (err) {
    console.error('Toggle saved medicine error:', err);
    res.status(500).json({ error: 'Failed to update saved medicine.' });
  }
});

customerRouter.get('/saved-pharmacies', requireRole('patient'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const rows = db
    .prepare('SELECT pharmacy_id FROM saved_pharmacies WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.authUser!.id) as Array<{ pharmacy_id: string }>;
  res.json({ savedPharmacyIds: rows.map((r) => r.pharmacy_id) });
});

customerRouter.post('/saved-pharmacies', requireRole('patient'), (req: AuthenticatedRequest, res) => {
  try {
    const pharmacyId = String(req.body?.pharmacyId || '').trim();
    if (!pharmacyId) {
      res.status(400).json({ error: 'Pharmacy ID is required.' });
      return;
    }

    const db = getDb();
    const existing = db
      .prepare('SELECT id FROM saved_pharmacies WHERE user_id = ? AND pharmacy_id = ?')
      .get(req.authUser!.id, pharmacyId) as { id: string } | undefined;

    if (existing) {
      db.prepare('DELETE FROM saved_pharmacies WHERE id = ?').run(existing.id);
      res.json({ saved: false });
    } else {
      const phExists = db.prepare('SELECT id FROM pharmacies WHERE id = ?').get(pharmacyId);
      if (!phExists) {
        res.status(404).json({ error: 'Pharmacy not found.' });
        return;
      }
      db.prepare('INSERT INTO saved_pharmacies (id, user_id, pharmacy_id) VALUES (?, ?, ?)').run(
        crypto.randomUUID(),
        req.authUser!.id,
        pharmacyId
      );
      res.json({ saved: true });
    }
  } catch (err) {
    console.error('Toggle saved pharmacy error:', err);
    res.status(500).json({ error: 'Failed to update saved pharmacy.' });
  }
});

customerRouter.post('/search-logs', requireRole('patient'), (req: AuthenticatedRequest, res) => {
  try {
    const query = String(req.body?.query || '').trim();
    const district = String(req.body?.district || 'All Districts').trim();
    const locality = String(req.body?.locality || '').trim();
    const resultsCount = Math.max(0, Number(req.body?.resultsCount || 0));

    if (!query) {
      res.json({ log: null });
      return;
    }

    const db = getDb();
    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO search_query_logs (id, user_id, query, district, locality, results_count, was_found)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, req.authUser!.id, query, district, locality || null, resultsCount, resultsCount > 0 ? 1 : 0);

    const row = db.prepare('SELECT * FROM search_query_logs WHERE id = ?').get(id) as Record<
      string,
      any
    >;
    res.status(201).json({ log: mapSearchLogRow(row) });
  } catch (err) {
    console.error('Search log error:', err);
    res.status(500).json({ error: 'Failed to record search query.' });
  }
});

customerRouter.get('/complaints', requireRole('patient', 'pharmacy', 'admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const rows =
    req.authUser!.role === 'admin'
      ? (db.prepare('SELECT * FROM complaints ORDER BY created_at DESC').all() as Array<Record<string, any>>)
      : (db
          .prepare('SELECT * FROM complaints WHERE user_id = ? ORDER BY created_at DESC')
          .all(req.authUser!.id) as Array<Record<string, any>>);
  res.json({ complaints: rows.map(mapComplaintRow) });
});

customerRouter.post('/complaints', requireRole('patient', 'pharmacy'), (req: AuthenticatedRequest, res) => {
  try {
    const subject = String(req.body?.subject || '').trim();
    const description = String(req.body?.description || '').trim();
    const pharmacyId = req.body?.pharmacyId ? String(req.body.pharmacyId).trim() : null;
    const pharmacyName = req.body?.pharmacyName ? String(req.body.pharmacyName).trim() : null;

    if (!subject || !description) {
      res.status(400).json({ error: 'Complaint subject and description are required.' });
      return;
    }

    const db = getDb();
    const id = crypto.randomUUID();
    db.prepare(`
      INSERT INTO complaints (id, user_id, user_name, pharmacy_id, pharmacy_name, subject, description, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'open')
    `).run(id, req.authUser!.id, req.authUser!.name, pharmacyId, pharmacyName, subject, description);

    const created = db.prepare('SELECT * FROM complaints WHERE id = ?').get(id) as Record<string, any>;
    broadcastEvent('complaint_created', { complaintId: id });
    res.status(201).json({ complaint: mapComplaintRow(created) });
  } catch (err) {
    console.error('Submit complaint error:', err);
    res.status(500).json({ error: 'Failed to submit complaint.' });
  }
});
