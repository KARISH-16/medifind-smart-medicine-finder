import path from 'node:path';
import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { getDb } from '../database/db.ts';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import {
  computeAvailabilityStatus,
  mapInventoryHistoryRow,
  mapInventoryRow,
  mapMedicineRow,
  mapPharmacyRow,
  mapRequestRow,
  mapResponseRow,
  normalizeIndianPhone,
  validateIndianPhone,
} from '../utils/helpers.ts';
import { broadcastEvent, broadcastStatsAndRefresh } from '../utils/events.ts';
import { uploadLicense } from './uploads.ts';

export const pharmacyRouter = Router();

pharmacyRouter.use(requireAuth, requireRole('pharmacy'));

function getOwnedPharmacy(ownerId: string): Record<string, any> | undefined {
  const db = getDb();
  return db.prepare('SELECT * FROM pharmacies WHERE owner_id = ?').get(ownerId) as
    | Record<string, any>
    | undefined;
}

pharmacyRouter.get('/workspace', (req: AuthenticatedRequest, res) => {
  try {
    const db = getDb();
    const pharmacyRow = getOwnedPharmacy(req.authUser!.id);

    const medicines = db
      .prepare('SELECT * FROM medicines WHERE is_active = 1 ORDER BY name ASC')
      .all() as Array<Record<string, any>>;

    if (!pharmacyRow) {
      res.json({
        pharmacy: null,
        medicines: medicines.map(mapMedicineRow),
        inventory: [],
        inventoryHistory: [],
        requests: [],
        responses: [],
      });
      return;
    }

    const inventoryRows = db
      .prepare(
        'SELECT * FROM pharmacy_inventory WHERE pharmacy_id = ? AND is_active = 1 ORDER BY last_updated DESC'
      )
      .all(pharmacyRow.id) as Array<Record<string, any>>;

    const historyRows = db
      .prepare(
        'SELECT * FROM inventory_update_history WHERE pharmacy_id = ? ORDER BY updated_at DESC LIMIT 150'
      )
      .all(pharmacyRow.id) as Array<Record<string, any>>;

    // Requests targeted specifically to this pharmacy OR matching this pharmacy's district
    const requestRows = db
      .prepare(
        `SELECT * FROM medicine_requests
         WHERE target_pharmacy_id = ?
            OR (target_pharmacy_id IS NULL AND preferred_district = ? COLLATE NOCASE)
         ORDER BY created_at DESC`
      )
      .all(pharmacyRow.id, pharmacyRow.district) as Array<Record<string, any>>;

    const responseRows = db
      .prepare('SELECT * FROM request_responses WHERE pharmacy_id = ? ORDER BY responded_at DESC')
      .all(pharmacyRow.id) as Array<Record<string, any>>;

    res.json({
      pharmacy: mapPharmacyRow(pharmacyRow),
      medicines: medicines.map(mapMedicineRow),
      inventory: inventoryRows.map(mapInventoryRow),
      inventoryHistory: historyRows.map(mapInventoryHistoryRow),
      requests: requestRows.map(mapRequestRow),
      responses: responseRows.map(mapResponseRow),
    });
  } catch (err) {
    console.error('Pharmacy workspace error:', err);
    res.status(500).json({ error: 'Failed to load pharmacy workspace.' });
  }
});

pharmacyRouter.get('/profile', (req: AuthenticatedRequest, res) => {
  const row = getOwnedPharmacy(req.authUser!.id);
  res.json({ pharmacy: row ? mapPharmacyRow(row) : null });
});

pharmacyRouter.post(
  '/profile',
  uploadLicense.single('licenseFile'),
  (req: AuthenticatedRequest, res) => {
    try {
      const existing = getOwnedPharmacy(req.authUser!.id);
      if (existing) {
        res.status(409).json({ error: 'Your pharmacy profile already exists.' });
        return;
      }

      const body = req.body || {};
      const name = String(body.name || '').trim();
      const ownerName = String(body.ownerName || req.authUser!.name).trim();
      const email = String(body.email || req.authUser!.email).trim().toLowerCase();
      const phone = normalizeIndianPhone(String(body.phone || req.authUser!.phone));
      const contactNumber = String(body.contactNumber || phone).trim();
      const whatsappNumber = String(body.whatsappNumber || phone).trim();
      const fullAddress = String(body.fullAddress || '').trim();
      const district = String(body.district || '').trim();
      const locality = String(body.locality || '').trim();
      const pincode = String(body.pincode || '').trim();
      const lat = Number(body.lat);
      const lng = Number(body.lng);
      const drugLicenseNumber = String(body.drugLicenseNumber || '').trim().toUpperCase();
      const pharmacistName = String(body.pharmacistName || '').trim();
      const pharmacistRegNumber = String(body.pharmacistRegNumber || '').trim().toUpperCase();
      const openingHours = String(body.openingHours || '08:30 AM - 10:30 PM').trim();

      if (
        !name ||
        !fullAddress ||
        !district ||
        !locality ||
        !pincode ||
        !drugLicenseNumber ||
        !pharmacistName ||
        !pharmacistRegNumber
      ) {
        res.status(400).json({ error: 'Please complete all required pharmacy profile fields.' });
        return;
      }

      if (!validateIndianPhone(phone)) {
        res.status(400).json({ error: 'Valid +91 phone number is required.' });
        return;
      }
      if (!/^\d{6}$/.test(pincode)) {
        res.status(400).json({ error: 'Valid 6-digit PIN code is required.' });
        return;
      }
      if (Number.isNaN(lat) || Number.isNaN(lng)) {
        res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
        return;
      }

      const db = getDb();
      const duplicateLic = db
        .prepare('SELECT id FROM pharmacies WHERE drug_license_number = ?')
        .get(drugLicenseNumber);
      if (duplicateLic) {
        res.status(409).json({
          error: `Drug License Number "${drugLicenseNumber}" is already registered.`,
        });
        return;
      }

      const pharmacyId = crypto.randomUUID();
      const licenseFileName = req.file?.originalname || null;
      const licenseFilePath = req.file ? `pharmacy-licenses/${req.file.filename}` : null;

      db.prepare(`
        INSERT INTO pharmacies (
          id, owner_id, name, owner_name, email, phone, contact_number, whatsapp_number,
          full_address, state, district, locality, pincode, lat, lng,
          drug_license_number, pharmacist_name, pharmacist_reg_number, opening_hours,
          verification_status, verification_remarks, license_document_name, license_document_path
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Tamil Nadu', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)
      `).run(
        pharmacyId,
        req.authUser!.id,
        name,
        ownerName,
        email,
        phone,
        contactNumber,
        whatsappNumber,
        fullAddress,
        district,
        locality,
        pincode,
        lat,
        lng,
        drugLicenseNumber,
        pharmacistName,
        pharmacistRegNumber,
        openingHours,
        'Submitted for administrative verification.',
        licenseFileName,
        licenseFilePath
      );

      const created = getOwnedPharmacy(req.authUser!.id)!;
      broadcastStatsAndRefresh(db, 'pharmacy_profile_created');
      res.status(201).json({ pharmacy: mapPharmacyRow(created) });
    } catch (err) {
      console.error('Create pharmacy profile error:', err);
      res.status(500).json({ error: 'Failed to create pharmacy profile.' });
    }
  }
);

pharmacyRouter.put('/profile', (req: AuthenticatedRequest, res) => {
  try {
    const owned = getOwnedPharmacy(req.authUser!.id);
    if (!owned) {
      res.status(404).json({ error: 'Pharmacy profile not found for this account.' });
      return;
    }

    const body = req.body || {};
    const name = body.name !== undefined ? String(body.name).trim() : owned.name;
    const contactNumber =
      body.contactNumber !== undefined ? String(body.contactNumber).trim() : owned.contact_number;
    const whatsappNumber =
      body.whatsappNumber !== undefined ? String(body.whatsappNumber).trim() : owned.whatsapp_number;
    const fullAddress =
      body.fullAddress !== undefined ? String(body.fullAddress).trim() : owned.full_address;
    const district = body.district !== undefined ? String(body.district).trim() : owned.district;
    const locality = body.locality !== undefined ? String(body.locality).trim() : owned.locality;
    const pincode = body.pincode !== undefined ? String(body.pincode).trim() : owned.pincode;
    const lat = body.lat !== undefined && !Number.isNaN(Number(body.lat)) ? Number(body.lat) : owned.lat;
    const lng = body.lng !== undefined && !Number.isNaN(Number(body.lng)) ? Number(body.lng) : owned.lng;
    const openingHours =
      body.openingHours !== undefined ? String(body.openingHours).trim() : owned.opening_hours;

    const db = getDb();
    db.prepare(`
      UPDATE pharmacies
      SET name = ?,
          contact_number = ?,
          whatsapp_number = ?,
          full_address = ?,
          district = ?,
          locality = ?,
          pincode = ?,
          lat = ?,
          lng = ?,
          opening_hours = ?,
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE id = ? AND owner_id = ?
    `).run(
      name,
      contactNumber,
      whatsappNumber,
      fullAddress,
      district,
      locality,
      pincode,
      lat,
      lng,
      openingHours,
      owned.id,
      req.authUser!.id
    );

    const updated = getOwnedPharmacy(req.authUser!.id)!;
    broadcastStatsAndRefresh(db, 'pharmacy_profile_updated');
    res.json({ pharmacy: mapPharmacyRow(updated) });
  } catch (err) {
    console.error('Update pharmacy profile error:', err);
    res.status(500).json({ error: 'Failed to update pharmacy profile.' });
  }
});

pharmacyRouter.get('/inventory', (req: AuthenticatedRequest, res) => {
  const owned = getOwnedPharmacy(req.authUser!.id);
  if (!owned) {
    res.json({ inventory: [] });
    return;
  }
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT * FROM pharmacy_inventory WHERE pharmacy_id = ? AND is_active = 1 ORDER BY last_updated DESC'
    )
    .all(owned.id) as Array<Record<string, any>>;
  res.json({ inventory: rows.map(mapInventoryRow) });
});

pharmacyRouter.post('/inventory', (req: AuthenticatedRequest, res) => {
  try {
    const owned = getOwnedPharmacy(req.authUser!.id);
    if (!owned) {
      res.status(404).json({ error: 'Complete your pharmacy profile before adding medicines.' });
      return;
    }

    const body = req.body || {};
    const quantity = Math.max(0, Math.floor(Number(body.quantity ?? 0)));
    const mrp = Number(body.mrp ?? 0);
    const listedPrice = Number(body.listedPrice ?? 0);
    const batchNumber = String(body.batchNumber || '').trim();
    const expiryDate = String(body.expiryDate || '').trim();
    const lowStockThreshold = Math.max(1, Math.floor(Number(body.lowStockThreshold ?? 5)));

    if (!batchNumber || !/^\d{4}-\d{2}$/.test(expiryDate)) {
      res.status(400).json({ error: 'Valid batch number and expiry date (YYYY-MM) are required.' });
      return;
    }
    if (Number.isNaN(mrp) || mrp < 0 || Number.isNaN(listedPrice) || listedPrice < 0) {
      res.status(400).json({ error: 'Valid MRP and selling price are required.' });
      return;
    }

    const db = getDb();
    let medicineId = String(body.medicineId || '').trim();
    let createdMedicineRow: Record<string, any> | undefined;

    const tx = db.transaction(() => {
      if (!medicineId && body.customMedicine) {
        const cm = body.customMedicine;
        const mName = String(cm.name || '').trim();
        const mBrand = String(cm.brandName || mName).trim();
        const mGeneric = String(cm.genericName || mName).trim();
        const mComp = String(cm.composition || mGeneric).trim();
        const mStrength = String(cm.strength || 'Standard').trim();
        const mForm = String(cm.form || 'tablet').trim().toLowerCase();
        const mMaker = String(cm.manufacturer || 'Registered Manufacturer').trim();
        const mRx = cm.prescriptionRequired ? 1 : 0;
        const mMrp = Number(cm.standardMrp ?? mrp);
        const mCategory = String(cm.category || 'General Health').trim();

        if (!mName) {
          throw new Error('Medicine name is required.');
        }

        const existingMed = db
          .prepare('SELECT id FROM medicines WHERE LOWER(name) = LOWER(?) AND LOWER(strength) = LOWER(?) LIMIT 1')
          .get(mName, mStrength) as { id: string } | undefined;

        if (existingMed) {
          medicineId = existingMed.id;
        } else {
          medicineId = crypto.randomUUID();
          db.prepare(`
            INSERT INTO medicines (
              id, name, brand_name, generic_name, composition, strength, form,
              manufacturer, prescription_required, standard_mrp, category
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(medicineId, mName, mBrand, mGeneric, mComp, mStrength, mForm, mMaker, mRx, mMrp, mCategory);
          createdMedicineRow = db.prepare('SELECT * FROM medicines WHERE id = ?').get(medicineId) as Record<
            string,
            any
          >;
        }
      }

      const medExists = db.prepare('SELECT id FROM medicines WHERE id = ?').get(medicineId);
      if (!medExists) {
        throw new Error('Selected medicine was not found in the catalogue.');
      }

      const status = computeAvailabilityStatus(quantity, lowStockThreshold);
      const inventoryId = crypto.randomUUID();
      const batchId = crypto.randomUUID();
      const historyId = crypto.randomUUID();

      db.prepare(`
        INSERT INTO pharmacy_inventory (
          id, pharmacy_id, medicine_id, quantity, mrp, listed_price,
          batch_number, expiry_date, availability_status, low_stock_threshold, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `).run(
        inventoryId,
        owned.id,
        medicineId,
        quantity,
        mrp,
        listedPrice,
        batchNumber,
        expiryDate,
        status,
        lowStockThreshold
      );

      db.prepare(`
        INSERT INTO inventory_batches (
          id, inventory_id, pharmacy_id, medicine_id, batch_number, expiry_date,
          quantity, mrp, listed_price, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `).run(batchId, inventoryId, owned.id, medicineId, batchNumber, expiryDate, quantity, mrp, listedPrice);

      db.prepare(`
        INSERT INTO inventory_update_history (
          id, inventory_id, pharmacy_id, medicine_id, previous_quantity, new_quantity,
          quantity_changed, update_type, notes, updated_by
        ) VALUES (?, ?, ?, ?, 0, ?, ?, 'add', ?, ?)
      `).run(
        historyId,
        inventoryId,
        owned.id,
        medicineId,
        quantity,
        quantity,
        `Initial batch ${batchNumber} added`,
        req.authUser!.id
      );

      return inventoryId;
    });

    const createdInventoryId = tx();
    const itemRow = db
      .prepare('SELECT * FROM pharmacy_inventory WHERE id = ?')
      .get(createdInventoryId) as Record<string, any>;

    broadcastStatsAndRefresh(db, 'inventory_added');
    res.status(201).json({
      item: mapInventoryRow(itemRow),
      medicine: createdMedicineRow ? mapMedicineRow(createdMedicineRow) : undefined,
    });
  } catch (err: any) {
    console.error('Add inventory error:', err);
    res.status(400).json({ error: err?.message || 'Failed to add inventory listing.' });
  }
});

pharmacyRouter.put('/inventory/:id', (req: AuthenticatedRequest, res) => {
  try {
    const owned = getOwnedPharmacy(req.authUser!.id);
    if (!owned) {
      res.status(404).json({ error: 'Pharmacy profile not found.' });
      return;
    }

    const db = getDb();
    const existing = db
      .prepare('SELECT * FROM pharmacy_inventory WHERE id = ? AND pharmacy_id = ? AND is_active = 1')
      .get(req.params.id, owned.id) as Record<string, any> | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Inventory listing not found for your pharmacy.' });
      return;
    }

    const body = req.body || {};
    const quantity = Math.max(0, Math.floor(Number(body.quantity ?? existing.quantity)));
    const mrp = Number(body.mrp ?? existing.mrp);
    const listedPrice = Number(body.listedPrice ?? existing.listed_price);
    const batchNumber = String(body.batchNumber ?? existing.batch_number).trim();
    const expiryDate = String(body.expiryDate ?? existing.expiry_date).trim();
    const lowStockThreshold = Math.max(
      1,
      Math.floor(Number(body.lowStockThreshold ?? existing.low_stock_threshold ?? 5))
    );

    if (!batchNumber || !/^\d{4}-\d{2}$/.test(expiryDate)) {
      res.status(400).json({ error: 'Valid batch number and expiry date (YYYY-MM) are required.' });
      return;
    }

    const status = computeAvailabilityStatus(quantity, lowStockThreshold);

    const tx = db.transaction(() => {
      db.prepare(`
        UPDATE pharmacy_inventory
        SET quantity = ?,
            mrp = ?,
            listed_price = ?,
            batch_number = ?,
            expiry_date = ?,
            low_stock_threshold = ?,
            availability_status = ?,
            last_updated = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE id = ? AND pharmacy_id = ?
      `).run(
        quantity,
        mrp,
        listedPrice,
        batchNumber,
        expiryDate,
        lowStockThreshold,
        status,
        existing.id,
        owned.id
      );

      db.prepare(`
        UPDATE inventory_batches
        SET quantity = ?, mrp = ?, listed_price = ?, batch_number = ?, expiry_date = ?,
            updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE inventory_id = ? AND is_active = 1
      `).run(quantity, mrp, listedPrice, batchNumber, expiryDate, existing.id);

      if (quantity !== Number(existing.quantity)) {
        const diff = quantity - Number(existing.quantity);
        db.prepare(`
          INSERT INTO inventory_update_history (
            id, inventory_id, pharmacy_id, medicine_id, previous_quantity, new_quantity,
            quantity_changed, update_type, notes, updated_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          crypto.randomUUID(),
          existing.id,
          owned.id,
          existing.medicine_id,
          Number(existing.quantity),
          quantity,
          diff,
          diff > 0 ? 'restock' : 'correction',
          'Updated via listing editor',
          req.authUser!.id
        );
      }

      if (quantity <= lowStockThreshold) {
        const med = db.prepare('SELECT name FROM medicines WHERE id = ?').get(existing.medicine_id) as
          | { name: string }
          | undefined;
        db.prepare(`
          INSERT INTO notifications (id, user_id, user_role, title, message, type)
          VALUES (?, ?, 'pharmacy', ?, ?, 'stock')
        `).run(
          crypto.randomUUID(),
          req.authUser!.id,
          quantity === 0 ? 'Out of Stock Alert' : 'Low Stock Alert',
          `${med?.name || 'Medicine'} (${batchNumber}) is at ${quantity} unit(s).`
        );
      }
    });

    tx();

    const updated = db.prepare('SELECT * FROM pharmacy_inventory WHERE id = ?').get(existing.id) as Record<
      string,
      any
    >;
    broadcastStatsAndRefresh(db, 'inventory_updated');
    res.json({ item: mapInventoryRow(updated) });
  } catch (err) {
    console.error('Update inventory error:', err);
    res.status(500).json({ error: 'Failed to update inventory listing.' });
  }
});

pharmacyRouter.patch('/inventory/:id/stock', (req: AuthenticatedRequest, res) => {
  try {
    const owned = getOwnedPharmacy(req.authUser!.id);
    if (!owned) {
      res.status(404).json({ error: 'Pharmacy profile not found.' });
      return;
    }

    const db = getDb();
    const existing = db
      .prepare('SELECT * FROM pharmacy_inventory WHERE id = ? AND pharmacy_id = ? AND is_active = 1')
      .get(req.params.id, owned.id) as Record<string, any> | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Inventory listing not found for your pharmacy.' });
      return;
    }

    const newQuantity = Math.max(0, Math.floor(Number(req.body?.quantity ?? existing.quantity)));
    const rawType = String(req.body?.updateType || 'correction');
    const updateType = ['restock', 'dispense', 'correction'].includes(rawType)
      ? rawType
      : 'correction';
    const notes = req.body?.notes ? String(req.body.notes).trim() : null;
    const prevQuantity = Number(existing.quantity);
    const status = computeAvailabilityStatus(newQuantity, Number(existing.low_stock_threshold ?? 5));

    const tx = db.transaction(() => {
      db.prepare(`
        UPDATE pharmacy_inventory
        SET quantity = ?,
            availability_status = ?,
            last_updated = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE id = ? AND pharmacy_id = ?
      `).run(newQuantity, status, existing.id, owned.id);

      db.prepare(`
        UPDATE inventory_batches
        SET quantity = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE inventory_id = ? AND is_active = 1
      `).run(newQuantity, existing.id);

      db.prepare(`
        INSERT INTO inventory_update_history (
          id, inventory_id, pharmacy_id, medicine_id, previous_quantity, new_quantity,
          quantity_changed, update_type, notes, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        existing.id,
        owned.id,
        existing.medicine_id,
        prevQuantity,
        newQuantity,
        newQuantity - prevQuantity,
        updateType,
        notes,
        req.authUser!.id
      );

      if (newQuantity <= Number(existing.low_stock_threshold ?? 5)) {
        const med = db.prepare('SELECT name FROM medicines WHERE id = ?').get(existing.medicine_id) as
          | { name: string }
          | undefined;
        db.prepare(`
          INSERT INTO notifications (id, user_id, user_role, title, message, type)
          VALUES (?, ?, 'pharmacy', ?, ?, 'stock')
        `).run(
          crypto.randomUUID(),
          req.authUser!.id,
          newQuantity === 0 ? 'Out of Stock Alert' : 'Low Stock Alert',
          `${med?.name || 'Medicine'} now has ${newQuantity} unit(s) remaining.`
        );
      }
    });

    tx();

    const updated = db.prepare('SELECT * FROM pharmacy_inventory WHERE id = ?').get(existing.id) as Record<
      string,
      any
    >;
    broadcastStatsAndRefresh(db, 'stock_updated');
    res.json({ item: mapInventoryRow(updated) });
  } catch (err) {
    console.error('Update stock error:', err);
    res.status(500).json({ error: 'Failed to update stock quantity.' });
  }
});

pharmacyRouter.delete('/inventory/:id', (req: AuthenticatedRequest, res) => {
  try {
    const owned = getOwnedPharmacy(req.authUser!.id);
    if (!owned) {
      res.status(404).json({ error: 'Pharmacy profile not found.' });
      return;
    }

    const db = getDb();
    const existing = db
      .prepare('SELECT * FROM pharmacy_inventory WHERE id = ? AND pharmacy_id = ? AND is_active = 1')
      .get(req.params.id, owned.id) as Record<string, any> | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Inventory listing not found.' });
      return;
    }

    const tx = db.transaction(() => {
      db.prepare(
        "UPDATE pharmacy_inventory SET is_active = 0, last_updated = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
      ).run(existing.id);

      db.prepare(
        "UPDATE inventory_batches SET is_active = 0, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE inventory_id = ?"
      ).run(existing.id);

      db.prepare(`
        INSERT INTO inventory_update_history (
          id, inventory_id, pharmacy_id, medicine_id, previous_quantity, new_quantity,
          quantity_changed, update_type, notes, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, 0, 'deactivate', 'Listing deactivated by pharmacy owner', ?)
      `).run(
        crypto.randomUUID(),
        existing.id,
        owned.id,
        existing.medicine_id,
        Number(existing.quantity),
        Number(existing.quantity),
        req.authUser!.id
      );
    });

    tx();
    broadcastStatsAndRefresh(db, 'inventory_deactivated');
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete inventory error:', err);
    res.status(500).json({ error: 'Failed to remove inventory listing.' });
  }
});

pharmacyRouter.get('/inventory/history', (req: AuthenticatedRequest, res) => {
  const owned = getOwnedPharmacy(req.authUser!.id);
  if (!owned) {
    res.json({ history: [] });
    return;
  }
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT * FROM inventory_update_history WHERE pharmacy_id = ? ORDER BY updated_at DESC LIMIT 150'
    )
    .all(owned.id) as Array<Record<string, any>>;
  res.json({ history: rows.map(mapInventoryHistoryRow) });
});

pharmacyRouter.get('/requests', (req: AuthenticatedRequest, res) => {
  const owned = getOwnedPharmacy(req.authUser!.id);
  if (!owned) {
    res.json({ requests: [], responses: [] });
    return;
  }

  const db = getDb();
  const reqRows = db
    .prepare(
      `SELECT * FROM medicine_requests
       WHERE target_pharmacy_id = ?
          OR (target_pharmacy_id IS NULL AND preferred_district = ? COLLATE NOCASE)
       ORDER BY created_at DESC`
    )
    .all(owned.id, owned.district) as Array<Record<string, any>>;

  const respRows = db
    .prepare('SELECT * FROM request_responses WHERE pharmacy_id = ? ORDER BY responded_at DESC')
    .all(owned.id) as Array<Record<string, any>>;

  res.json({
    requests: reqRows.map(mapRequestRow),
    responses: respRows.map(mapResponseRow),
  });
});

pharmacyRouter.post('/requests/:id/respond', (req: AuthenticatedRequest, res) => {
  try {
    const owned = getOwnedPharmacy(req.authUser!.id);
    if (!owned) {
      res.status(404).json({ error: 'Pharmacy profile not found.' });
      return;
    }

    const db = getDb();
    const requestRow = db
      .prepare('SELECT * FROM medicine_requests WHERE id = ?')
      .get(req.params.id) as Record<string, any> | undefined;

    if (!requestRow) {
      res.status(404).json({ error: 'Customer medicine request not found.' });
      return;
    }

    if (requestRow.target_pharmacy_id && requestRow.target_pharmacy_id !== owned.id) {
      res.status(403).json({ error: 'This medicine request is targeted to another pharmacy.' });
      return;
    }

    if (requestRow.status === 'cancelled') {
      res.status(400).json({ error: 'Cannot respond to a cancelled customer request.' });
      return;
    }

    const status = String(req.body?.status || '').trim();
    if (!['accepted', 'rejected', 'available'].includes(status)) {
      res.status(400).json({ error: 'Invalid response status.' });
      return;
    }

    const quotedPrice =
      req.body?.quotedPrice !== undefined && req.body?.quotedPrice !== ''
        ? Number(req.body.quotedPrice)
        : null;
    const estimatedAvailabilityTime = req.body?.estimatedAvailabilityTime
      ? String(req.body.estimatedAvailabilityTime).trim()
      : null;
    const notes = req.body?.notes ? String(req.body.notes).trim() : null;

    const responseId = crypto.randomUUID();

    const tx = db.transaction(() => {
      db.prepare(`
        INSERT INTO request_responses (
          id, request_id, pharmacy_id, pharmacy_name, pharmacy_phone,
          status, quoted_price, estimated_availability_time, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        responseId,
        requestRow.id,
        owned.id,
        owned.name,
        owned.contact_number,
        status,
        quotedPrice,
        estimatedAvailabilityTime,
        notes
      );

      db.prepare(`
        UPDATE medicine_requests
        SET status = ?,
            responses_count = responses_count + 1,
            updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE id = ?
      `).run(status, requestRow.id);

      db.prepare(`
        INSERT INTO notifications (id, user_id, user_role, title, message, type)
        VALUES (?, ?, 'patient', ?, ?, 'request')
      `).run(
        crypto.randomUUID(),
        requestRow.patient_id,
        `Response from ${owned.name}`,
        `${owned.name} marked your request for ${requestRow.medicine_name} as ${status.toUpperCase()}${
          quotedPrice ? ` (Quoted ₹${quotedPrice})` : ''
        }.`
      );

      if (status === 'accepted' || status === 'available') {
        db.prepare(`
          INSERT INTO customer_history (
            id, patient_id, pharmacy_id, pharmacy_name, medicine_name,
            quantity, quoted_price, request_id, status, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'reserved', ?)
        `).run(
          crypto.randomUUID(),
          requestRow.patient_id,
          owned.id,
          owned.name,
          requestRow.medicine_name,
          Number(requestRow.quantity),
          quotedPrice,
          requestRow.id,
          estimatedAvailabilityTime || 'Confirmed by pharmacy for pickup'
        );
      }
    });

    tx();

    const createdResponse = db
      .prepare('SELECT * FROM request_responses WHERE id = ?')
      .get(responseId) as Record<string, any>;

    broadcastEvent('request_responded', {
      requestId: requestRow.id,
      patientId: requestRow.patient_id,
      pharmacyId: owned.id,
    });

    res.status(201).json({ response: mapResponseRow(createdResponse) });
  } catch (err) {
    console.error('Respond to request error:', err);
    res.status(500).json({ error: 'Failed to respond to medicine request.' });
  }
});



const uploadSpreadsheet = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (['.xlsx', '.xls', '.csv'].includes(ext) || file.mimetype.includes('sheet') || file.mimetype.includes('excel') || file.mimetype.includes('csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel (.xlsx, .xls) and CSV files are allowed.'));
    }
  },
});

function normalizeHeaderKey(key: string): string {
  return String(key || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

const ALLOWED_MEDICINE_FORMS = new Set([
  'tablet',
  'capsule',
  'syrup',
  'injection',
  'ointment',
  'drops',
  'sachet',
]);

function normalizeMedicineForm(raw: any): string {
  const s = String(raw || 'tablet').trim().toLowerCase();
  if (ALLOWED_MEDICINE_FORMS.has(s)) return s;
  if (s === 'tablets' || s === 'tab' || s === 'tabs') return 'tablet';
  if (s === 'capsules' || s === 'cap' || s === 'caps') return 'capsule';
  if (s === 'syrups' || s === 'suspension' || s === 'liquid') return 'syrup';
  if (s === 'injections' || s === 'inj' || s === 'vial') return 'injection';
  if (s === 'ointments' || s === 'cream' || s === 'gel') return 'ointment';
  if (s === 'drop' || s === 'eyedrops' || s === 'eardrops') return 'drops';
  if (s === 'sachets' || s === 'powder') return 'sachet';
  return 'tablet';
}

function parseExpiryDate(val: any): string {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getUTCFullYear();
    const m = val.getUTCMonth() + 1;
    return `${y}-${String(m).padStart(2, '0')}`;
  }
  const s = String(val ?? '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.substring(0, 7);
  const slashYm = s.match(/^(\d{4})\/(\d{1,2})(?:\/\d{1,2})?$/);
  if (slashYm) {
    const month = Number(slashYm[2]);
    if (month >= 1 && month <= 12) {
      return `${slashYm[1]}-${String(month).padStart(2, '0')}`;
    }
  }
  const mmYyyy = s.match(/^(\d{1,2})[/-](\d{4})$/);
  if (mmYyyy) {
    const month = Number(mmYyyy[1]);
    if (month >= 1 && month <= 12) {
      return `${mmYyyy[2]}-${String(month).padStart(2, '0')}`;
    }
  }
  const num = Number(s);
  if (!Number.isNaN(num) && num > 30000 && num < 100000) {
    const d = new Date(Math.round((num - 25569) * 86400 * 1000));
    if (!Number.isNaN(d.getTime())) {
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    }
  }
  return s;
}

pharmacyRouter.get('/inventory/template', (_req, res) => {
  const csvContent =
    "Medicine Name,Brand Name,Generic Name,Composition,Strength,Dosage Form,Manufacturer,Batch Number,Expiry Date,Quantity,MRP,Listed Price,Action\n" +
    "Paracetamol 500 mg,Calpol,Paracetamol,Paracetamol,500 mg,tablet,GSK,BAT-2026-A,2027-12,50,30.00,27.00,ADD\n" +
    "Amoxicillin 500 mg,Moxikind,Amoxicillin,Amoxicillin Trihydrate,500 mg,capsule,Mankind,AMX-998,2028-06,30,110.00,99.00,SET\n";
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="medifind_inventory_template.csv"');
  res.send(csvContent);
});

pharmacyRouter.post('/inventory/bulk-preview', uploadSpreadsheet.single('file'), (req: AuthenticatedRequest, res) => {
  try {
    const owned = getOwnedPharmacy(req.authUser!.id);
    if (!owned) {
      res.status(404).json({ error: 'Complete your pharmacy profile before uploading inventory.' });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: 'No spreadsheet file uploaded.' });
      return;
    }

    const requestedDefaultAction = String(req.body?.defaultAction || 'ADD').trim().toUpperCase();
    const fallbackAction = ['ADD', 'SET', 'REMOVE'].includes(requestedDefaultAction)
      ? requestedDefaultAction
      : 'ADD';

    const fileHash = crypto.createHash('sha256').update(req.file.buffer).digest('hex');
    const db = getDb();
    const existingImport = db
      .prepare('SELECT id, file_name, created_at FROM import_history WHERE pharmacy_id = ? AND file_hash = ?')
      .get(owned.id, fileHash) as { id: string; file_name: string | null; created_at: string } | undefined;
    const alreadyImported = Boolean(existingImport);

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      res.status(400).json({ error: 'Uploaded spreadsheet contains no sheets.' });
      return;
    }

    const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(workbook.Sheets[sheetName], { defval: '' });
    if (!rawRows || rawRows.length === 0) {
      res.status(400).json({ error: 'Uploaded spreadsheet is empty.' });
      return;
    }

    const catalogueMedicines = db.prepare('SELECT * FROM medicines WHERE is_active = 1').all() as Array<Record<string, any>>;
    const existingInventory = db.prepare('SELECT * FROM pharmacy_inventory WHERE pharmacy_id = ? AND is_active = 1').all(owned.id) as Array<Record<string, any>>;

    const previewRows = [];
    let validRows = 0;
    let invalidRows = 0;
    let matchedCount = 0;
    let unmatchedCount = 0;
    let stockIncreases = 0;
    let stockDecreases = 0;

    for (let i = 0; i < rawRows.length; i++) {
      const row = rawRows[i];
      const normalizedRow: Record<string, any> = {};
      for (const [k, v] of Object.entries(row)) {
        normalizedRow[normalizeHeaderKey(k)] = v;
      }

      const medicineName = String(normalizedRow['medicinename'] || normalizedRow['medicine'] || normalizedRow['productname'] || normalizedRow['itemname'] || normalizedRow['name'] || '').trim();
      const brandName = String(normalizedRow['brandname'] || normalizedRow['brand'] || medicineName).trim();
      const genericName = String(normalizedRow['genericname'] || normalizedRow['generic'] || medicineName).trim();
      const composition = String(normalizedRow['composition'] || normalizedRow['activeingredient'] || genericName).trim();
      const strength = String(normalizedRow['strength'] || normalizedRow['dose'] || 'Standard').trim();
      const form = normalizeMedicineForm(normalizedRow['dosageform'] || normalizedRow['form'] || normalizedRow['type']);
      const manufacturer = String(normalizedRow['manufacturer'] || normalizedRow['maker'] || 'Registered Manufacturer').trim();
      const batchNumber = String(normalizedRow['batchnumber'] || normalizedRow['batchno'] || normalizedRow['batch'] || normalizedRow['lot'] || '').trim();
      const expiryDate = parseExpiryDate(normalizedRow['expirydate'] || normalizedRow['expiry'] || normalizedRow['exp'] || normalizedRow['validtill']);
      const quantityVal = Number(normalizedRow['quantity'] ?? normalizedRow['qty'] ?? normalizedRow['stock'] ?? normalizedRow['count'] ?? 0);
      const mrpVal = Number(normalizedRow['mrp'] ?? normalizedRow['maxretailprice'] ?? 0);
      const listedPriceVal = Number(normalizedRow['listedprice'] ?? normalizedRow['sellingprice'] ?? normalizedRow['price'] ?? mrpVal);
      const rawActionCell = String(normalizedRow['action'] || normalizedRow['operation'] || '').trim().toUpperCase();
      const action = rawActionCell || fallbackAction;

      const errors: string[] = [];
      if (!medicineName) errors.push('Medicine name is required.');
      if (Number.isNaN(quantityVal) || quantityVal < 0) errors.push('Valid non-negative quantity is required.');
      if (Number.isNaN(mrpVal) || mrpVal < 0) errors.push('Valid MRP is required.');
      if (Number.isNaN(listedPriceVal) || listedPriceVal < 0) errors.push('Valid selling price is required.');
      if (!batchNumber) errors.push('Batch number is required.');
      if (!/^\d{4}-\d{2}$/.test(expiryDate)) errors.push('Valid expiry date (YYYY-MM) is required.');
      if (!['ADD', 'SET', 'REMOVE'].includes(action)) errors.push('Action must be ADD, SET, or REMOVE.');

      let matchedMed = catalogueMedicines.find(
        (m) =>
          m.name.toLowerCase() === medicineName.toLowerCase() &&
          String(m.strength).toLowerCase() === strength.toLowerCase()
      );
      if (!matchedMed && medicineName) {
        matchedMed = catalogueMedicines.find(
          (m) =>
            m.name.toLowerCase().includes(medicineName.toLowerCase()) ||
            medicineName.toLowerCase().includes(m.name.toLowerCase())
        );
      }

      const isMatched = Boolean(matchedMed);
      if (isMatched) matchedCount++;
      else unmatchedCount++;

      let existingInv = null;
      let previousQty = 0;
      if (matchedMed) {
        existingInv = existingInventory.find(
          (inv) =>
            inv.medicine_id === matchedMed.id &&
            String(inv.batch_number).toLowerCase() === batchNumber.toLowerCase()
        );
        if (existingInv) {
          previousQty = Number(existingInv.quantity);
        }
      }

      let expectedFinalQuantity = Math.floor(quantityVal);
      if (errors.length === 0) {
        const qtyInt = Math.floor(quantityVal);
        if (action === 'ADD') {
          expectedFinalQuantity = previousQty + qtyInt;
          if (qtyInt > 0) stockIncreases++;
        } else if (action === 'SET') {
          expectedFinalQuantity = qtyInt;
          if (qtyInt > previousQty) stockIncreases++;
          else if (qtyInt < previousQty) stockDecreases++;
        } else if (action === 'REMOVE') {
          expectedFinalQuantity = Math.max(0, previousQty - qtyInt);
          if (previousQty > expectedFinalQuantity) stockDecreases++;
        }
        validRows++;
      } else {
        invalidRows++;
      }

      previewRows.push({
        rowNumber: i + 1,
        medicineName,
        brandName,
        genericName,
        composition,
        strength,
        form,
        manufacturer,
        batchNumber,
        expiryDate,
        quantity: Number.isNaN(quantityVal) ? 0 : Math.floor(quantityVal),
        mrp: mrpVal,
        listedPrice: listedPriceVal,
        action,
        matchedMedicineId: matchedMed?.id || null,
        matchedMedicineName: matchedMed?.name || null,
        isMatched,
        previousQuantity: previousQty,
        expectedFinalQuantity,
        errors,
      });
    }

    res.json({
      summary: {
        totalRows: rawRows.length,
        validRows,
        invalidRows,
        matchedMedicines: matchedCount,
        unmatchedMedicines: unmatchedCount,
        stockIncreases,
        stockDecreases,
        alreadyImported,
        warning: alreadyImported
          ? `Duplicate file detected: "${existingImport?.file_name || req.file.originalname}" was already imported on ${new Date(existingImport!.created_at).toLocaleString()}. Re-importing the exact same file is blocked to prevent duplicate stock updates.`
          : null,
      },
      fileHash,
      fileName: req.file.originalname,
      rows: previewRows,
    });
  } catch (err: any) {
    console.error('Bulk preview error:', err);
    res.status(400).json({ error: err?.message || 'Failed to preview uploaded spreadsheet.' });
  }
});

pharmacyRouter.post('/inventory/bulk-import', (req: AuthenticatedRequest, res) => {
  try {
    const owned = getOwnedPharmacy(req.authUser!.id);
    if (!owned) {
      res.status(404).json({ error: 'Complete your pharmacy profile before importing inventory.' });
      return;
    }

    const body = req.body || {};
    const rows = Array.isArray(body.rows) ? body.rows : [];
    const defaultActionRaw = String(body.defaultAction || 'ADD').trim().toUpperCase();
    const defaultAction = ['ADD', 'SET', 'REMOVE'].includes(defaultActionRaw) ? defaultActionRaw : 'ADD';
    const fileHash = body.fileHash ? String(body.fileHash).trim() : null;
    const fileName = body.fileName ? String(body.fileName).trim() : 'inventory_upload.xlsx';

    if (rows.length === 0) {
      res.status(400).json({ error: 'No inventory rows provided for import.' });
      return;
    }

    const db = getDb();

    if (fileHash) {
      const existingImport = db
        .prepare('SELECT id, created_at FROM import_history WHERE pharmacy_id = ? AND file_hash = ?')
        .get(owned.id, fileHash) as { id: string; created_at: string } | undefined;
      if (existingImport) {
        res.status(409).json({
          error: 'Duplicate import blocked: this exact spreadsheet file has already been imported for your pharmacy.',
        });
        return;
      }
    }

    let addedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    const tx = db.transaction(() => {
      for (const row of rows) {
        const medicineName = String(row.medicineName || '').trim();
        const rawQty = Number(row.quantity ?? 0);
        const mrp = Number(row.mrp ?? 0);
        const listedPrice = Number(row.listedPrice ?? mrp);
        const batchNumber = String(row.batchNumber || '').trim();
        const expiryDate = String(row.expiryDate || '').trim();
        const rawAction = String(row.action || defaultAction).trim().toUpperCase();
        const action = ['ADD', 'SET', 'REMOVE'].includes(rawAction) ? rawAction : defaultAction;
        let medicineId = String(row.matchedMedicineId || '').trim();

        if (
          !medicineName ||
          !batchNumber ||
          !/^\d{4}-\d{2}$/.test(expiryDate) ||
          Number.isNaN(rawQty) ||
          rawQty < 0 ||
          Number.isNaN(mrp) ||
          mrp < 0 ||
          Number.isNaN(listedPrice) ||
          listedPrice < 0
        ) {
          throw new Error(
            `Invalid row data for "${medicineName || 'Unknown'}": batch, YYYY-MM expiry, non-negative quantity, MRP, and price are required.`
          );
        }

        const quantity = Math.max(0, Math.floor(rawQty));

        if (!medicineId) {
          const strength = String(row.strength || 'Standard').trim();
          const existingMed = db
            .prepare(
              'SELECT id FROM medicines WHERE LOWER(name) = LOWER(?) AND LOWER(strength) = LOWER(?) LIMIT 1'
            )
            .get(medicineName, strength) as { id: string } | undefined;
          if (existingMed) {
            medicineId = existingMed.id;
          } else {
            medicineId = crypto.randomUUID();
            db.prepare(`
              INSERT INTO medicines (id, name, brand_name, generic_name, composition, strength, form, manufacturer, standard_mrp, category)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'General Health')
            `).run(
              medicineId,
              medicineName,
              String(row.brandName || medicineName).trim(),
              String(row.genericName || medicineName).trim(),
              String(row.composition || medicineName).trim(),
              strength,
              normalizeMedicineForm(row.form),
              String(row.manufacturer || 'Registered Manufacturer').trim(),
              mrp
            );
          }
        }

        const existingInv = db
          .prepare(
            'SELECT * FROM pharmacy_inventory WHERE pharmacy_id = ? AND medicine_id = ? AND LOWER(batch_number) = LOWER(?) AND is_active = 1'
          )
          .get(owned.id, medicineId, batchNumber) as Record<string, any> | undefined;

        if (!existingInv && action === 'REMOVE') {
          skippedCount++;
          continue;
        }

        const previousQty = existingInv ? Number(existingInv.quantity) : 0;
        let newQty = quantity;
        let updateType = 'restock';

        if (action === 'ADD') {
          newQty = previousQty + quantity;
          updateType = existingInv ? 'restock' : 'add';
        } else if (action === 'SET') {
          newQty = quantity;
          updateType = 'correction';
        } else if (action === 'REMOVE') {
          newQty = Math.max(0, previousQty - quantity);
          updateType = 'dispense';
        }

        const status = computeAvailabilityStatus(
          newQty,
          existingInv ? Number(existingInv.low_stock_threshold) : 5
        );
        const nowIso = new Date().toISOString();
        let targetInventoryId: string;

        if (existingInv) {
          targetInventoryId = existingInv.id;
          db.prepare(`
            UPDATE pharmacy_inventory
            SET quantity = ?, mrp = ?, listed_price = ?, expiry_date = ?, availability_status = ?, last_updated = ?
            WHERE id = ? AND pharmacy_id = ?
          `).run(newQty, mrp, listedPrice, expiryDate, status, nowIso, existingInv.id, owned.id);

          const batchUpdated = db
            .prepare(`
              UPDATE inventory_batches
              SET quantity = ?, mrp = ?, listed_price = ?, expiry_date = ?, updated_at = ?
              WHERE inventory_id = ? AND LOWER(batch_number) = LOWER(?)
            `)
            .run(newQty, mrp, listedPrice, expiryDate, nowIso, existingInv.id, batchNumber);

          if (batchUpdated.changes === 0) {
            db.prepare(`
              INSERT INTO inventory_batches (id, inventory_id, pharmacy_id, medicine_id, batch_number, expiry_date, quantity, mrp, listed_price, is_active)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
            `).run(
              crypto.randomUUID(),
              existingInv.id,
              owned.id,
              medicineId,
              batchNumber,
              expiryDate,
              newQty,
              mrp,
              listedPrice
            );
          }

          updatedCount++;
        } else {
          targetInventoryId = crypto.randomUUID();
          const batchId = crypto.randomUUID();

          db.prepare(`
            INSERT INTO pharmacy_inventory (id, pharmacy_id, medicine_id, quantity, mrp, listed_price, batch_number, expiry_date, availability_status, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
          `).run(
            targetInventoryId,
            owned.id,
            medicineId,
            newQty,
            mrp,
            listedPrice,
            batchNumber,
            expiryDate,
            status
          );

          db.prepare(`
            INSERT INTO inventory_batches (id, inventory_id, pharmacy_id, medicine_id, batch_number, expiry_date, quantity, mrp, listed_price, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
          `).run(
            batchId,
            targetInventoryId,
            owned.id,
            medicineId,
            batchNumber,
            expiryDate,
            newQty,
            mrp,
            listedPrice
          );

          addedCount++;
        }

        db.prepare(`
          INSERT INTO inventory_update_history (
            id, inventory_id, pharmacy_id, medicine_id, previous_quantity, new_quantity,
            quantity_changed, update_type, notes, updated_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          crypto.randomUUID(),
          targetInventoryId,
          owned.id,
          medicineId,
          previousQty,
          newQty,
          newQty - previousQty,
          updateType,
          `Bulk spreadsheet import (${action}) - Batch ${batchNumber}`,
          req.authUser!.id
        );
      }

      if (fileHash) {
        db.prepare(`
          INSERT INTO import_history (id, pharmacy_id, file_hash, file_name, rows_count)
          VALUES (?, ?, ?, ?, ?)
        `).run(crypto.randomUUID(), owned.id, fileHash, fileName, rows.length);
      }
    });

    tx();
    broadcastStatsAndRefresh(db, 'inventory_bulk_imported');

    res.json({
      success: true,
      summary: {
        processed: rows.length,
        added: addedCount,
        updated: updatedCount,
        skipped: skippedCount,
        failed: 0,
      },
    });
  } catch (err: any) {
    console.error('Bulk import error:', err);
    const status = err?.message?.startsWith('Invalid row data') ? 400 : 500;
    res.status(status).json({ error: err?.message || 'Failed to execute bulk inventory import.' });
  }
});

pharmacyRouter.get('/statistics', (req: AuthenticatedRequest, res) => {
  const owned = getOwnedPharmacy(req.authUser!.id);
  if (!owned) {
    res.json({ totalListings: 0, inStock: 0, lowStock: 0, outOfStock: 0, pendingRequests: 0 });
    return;
  }

  const db = getDb();
  const invRows = db
    .prepare(
      'SELECT availability_status FROM pharmacy_inventory WHERE pharmacy_id = ? AND is_active = 1'
    )
    .all(owned.id) as Array<{ availability_status: string }>;

  const pendingReqCount = db
    .prepare(
      `SELECT COUNT(*) as cnt FROM medicine_requests
       WHERE status = 'pending'
         AND (target_pharmacy_id = ? OR (target_pharmacy_id IS NULL AND preferred_district = ? COLLATE NOCASE))`
    )
    .get(owned.id, owned.district) as { cnt: number };

  res.json({
    totalListings: invRows.length,
    inStock: invRows.filter((i) => i.availability_status === 'in_stock').length,
    lowStock: invRows.filter((i) => i.availability_status === 'limited_stock').length,
    outOfStock: invRows.filter((i) => i.availability_status === 'out_of_stock').length,
    pendingRequests: pendingReqCount.cnt,
  });
});
