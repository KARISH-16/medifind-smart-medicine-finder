import { Router } from 'express';
import { getDb } from '../database/db.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import { haversineKm, isBatchExpired, mapPharmacyRow } from '../utils/helpers.ts';

export const pharmaciesRouter = Router();

pharmaciesRouter.use(requireAuth);

pharmaciesRouter.get('/nearby', requireRole('patient', 'admin'), async (req, res) => {
  try {
    const db = getDb();
    const q = String(req.query.q || '').trim().toLowerCase();
    const district = String(req.query.district || '').trim();
    const lat = req.query.lat !== undefined && req.query.lat !== '' ? Number(req.query.lat) : null;
    const lng = req.query.lng !== undefined && req.query.lng !== '' ? Number(req.query.lng) : null;
    const radiusKm =
      req.query.radiusKm !== undefined && req.query.radiusKm !== ''
        ? Number(req.query.radiusKm)
        : null;

    const hasCoords = lat !== null && lng !== null && !Number.isNaN(lat) && !Number.isNaN(lng);

    const pharmacyResult = await db.query("SELECT * FROM pharmacies WHERE verification_status = 'verified' AND is_active = 1 ORDER BY created_at DESC");
    const pharmacyRows = pharmacyResult.rows as Array<Record<string, any>>;

    const invResult = await db.query(`SELECT pi.pharmacy_id, pi.expiry_date, pi.availability_status, pi.quantity
         FROM pharmacy_inventory pi
         INNER JOIN medicines m ON m.id = pi.medicine_id
         WHERE pi.is_active = 1 AND m.is_active = 1`);
    const invRows = invResult.rows as Array<{
        pharmacy_id: string;
        expiry_date: string;
        availability_status: string;
        quantity: number;
      }>;

    const listedByPharmacy: Record<string, number> = {};
    const inStockByPharmacy: Record<string, number> = {};

    for (const inv of invRows) {
      if (isBatchExpired(inv.expiry_date)) continue;
      listedByPharmacy[inv.pharmacy_id] = (listedByPharmacy[inv.pharmacy_id] || 0) + 1;
      if (inv.quantity > 0 && inv.availability_status !== 'out_of_stock') {
        inStockByPharmacy[inv.pharmacy_id] = (inStockByPharmacy[inv.pharmacy_id] || 0) + 1;
      }
    }

    const nearby = [];

    for (const row of pharmacyRows) {
      if (district && row.district.toLowerCase() !== district.toLowerCase()) continue;
      if (q) {
        const hay = `${row.name} ${row.locality} ${row.district} ${row.full_address} ${row.pincode}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }

      const distanceKm = hasCoords ? haversineKm(lat!, lng!, Number(row.lat), Number(row.lng)) : undefined;

      if (
        hasCoords &&
        radiusKm !== null &&
        !Number.isNaN(radiusKm) &&
        radiusKm > 0 &&
        distanceKm !== undefined &&
        distanceKm > radiusKm
      ) {
        continue;
      }

      nearby.push({
        pharmacy: mapPharmacyRow(row),
        distanceKm,
        listedMedsCount: listedByPharmacy[row.id] || 0,
        inStockCount: inStockByPharmacy[row.id] || 0,
      });
    }

    nearby.sort((a, b) => {
      const da = a.distanceKm ?? 99999;
      const dbDist = b.distanceKm ?? 99999;
      if (da !== dbDist) return da - dbDist;
      return b.inStockCount - a.inStockCount;
    });

    res.json({ pharmacies: nearby });
  } catch (err) {
    console.error('Nearby pharmacies error:', err);
    res.status(500).json({ error: 'Failed to load nearby verified pharmacies.' });
  }
});
