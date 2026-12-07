import { Router } from 'express';
import { getDb } from '../database/db.ts';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import {
  haversineKm,
  isBatchExpired,
  mapInventoryRow,
  mapMedicineRow,
  mapPharmacyRow,
} from '../utils/helpers.ts';

export const medicinesRouter = Router();

medicinesRouter.use(requireAuth);

medicinesRouter.get('/catalogue', requireRole('patient', 'pharmacy', 'admin'), async (_req, res) => {
  try {
    const db = getDb();
    const result = await db.query('SELECT * FROM medicines WHERE is_active = 1 ORDER BY name ASC');
    const rows = result.rows as Array<Record<string, any>>;
    res.json({ medicines: rows.map(mapMedicineRow) });
  } catch (err) {
    console.error('Medicines catalogue error:', err);
    res.status(500).json({ error: 'Failed to load medicine catalogue.' });
  }
});

medicinesRouter.get(
  '/search',
  requireRole('patient', 'admin'),
  async (req, res) => {
    try {
      const db = getDb();
      const q = String(req.query.q || '').trim().toLowerCase();
      const district = String(req.query.district || '').trim();
      const locality = String(req.query.locality || '').trim().toLowerCase();
      const pharmacyId = String(req.query.pharmacyId || '').trim();
      const form = String(req.query.form || 'all').trim().toLowerCase();
      const availability = String(req.query.availability || 'all').trim().toLowerCase();
      const rx = String(req.query.rx || 'all').trim().toLowerCase();
      const maxPrice = req.query.maxPrice !== undefined && req.query.maxPrice !== '' ? Number(req.query.maxPrice) : null;
      const lat = req.query.lat !== undefined && req.query.lat !== '' ? Number(req.query.lat) : null;
      const lng = req.query.lng !== undefined && req.query.lng !== '' ? Number(req.query.lng) : null;
      const radiusKm =
        req.query.radiusKm !== undefined && req.query.radiusKm !== ''
          ? Number(req.query.radiusKm)
          : null;
      const sortBy = String(req.query.sortBy || 'distance').trim();

      const hasCoords = lat !== null && lng !== null && !Number.isNaN(lat) && !Number.isNaN(lng);

      const result = await db.query(`SELECT
             pi.id as inv_id,
             pi.pharmacy_id as inv_pharmacy_id,
             pi.medicine_id as inv_medicine_id,
             pi.quantity as inv_quantity,
             pi.mrp as inv_mrp,
             pi.listed_price as inv_listed_price,
             pi.batch_number as inv_batch_number,
             pi.expiry_date as inv_expiry_date,
             pi.availability_status as inv_availability_status,
             pi.low_stock_threshold as inv_low_stock_threshold,
             pi.is_active as inv_is_active,
             pi.last_updated as inv_last_updated,
             m.id as med_id,
             m.name as med_name,
             m.brand_name as med_brand_name,
             m.generic_name as med_generic_name,
             m.composition as med_composition,
             m.strength as med_strength,
             m.form as med_form,
             m.manufacturer as med_manufacturer,
             m.prescription_required as med_prescription_required,
             m.standard_mrp as med_standard_mrp,
             m.category as med_category,
             m.description as med_description,
             m.storage_instructions as med_storage_instructions,
             p.id as ph_id,
             p.owner_id as ph_owner_id,
             p.name as ph_name,
             p.owner_name as ph_owner_name,
             p.email as ph_email,
             p.phone as ph_phone,
             p.contact_number as ph_contact_number,
             p.whatsapp_number as ph_whatsapp_number,
             p.full_address as ph_full_address,
             p.state as ph_state,
             p.district as ph_district,
             p.locality as ph_locality,
             p.pincode as ph_pincode,
             p.lat as ph_lat,
             p.lng as ph_lng,
             p.drug_license_number as ph_drug_license_number,
             p.pharmacist_name as ph_pharmacist_name,
             p.pharmacist_reg_number as ph_pharmacist_reg_number,
             p.opening_hours as ph_opening_hours,
             p.verification_status as ph_verification_status,
             p.verification_remarks as ph_verification_remarks,
             p.license_document_name as ph_license_document_name,
             p.license_document_path as ph_license_document_path,
             p.rating as ph_rating,
             p.total_reviews as ph_total_reviews,
             p.created_at as ph_created_at
           FROM pharmacy_inventory pi
           INNER JOIN medicines m ON m.id = pi.medicine_id
           INNER JOIN pharmacies p ON p.id = pi.pharmacy_id
           WHERE pi.is_active = 1
             AND m.is_active = 1
             AND p.verification_status = 'verified'
             AND p.is_active = 1`);
      const rows = result.rows as Array<Record<string, any>>;

      const results = [];

      for (const r of rows) {
        if (isBatchExpired(r.inv_expiry_date)) continue;

        if (district && r.ph_district.toLowerCase() !== district.toLowerCase()) continue;
        if (locality && !r.ph_locality.toLowerCase().includes(locality)) continue;
        if (pharmacyId && pharmacyId !== 'all' && r.ph_id !== pharmacyId) continue;
        if (form !== 'all' && String(r.med_form).toLowerCase() !== form) continue;

        if (availability === 'in_stock_only' || availability === 'in_stock') {
          if (r.inv_availability_status !== 'in_stock') continue;
        } else if (availability === 'limited_stock') {
          if (r.inv_availability_status !== 'limited_stock') continue;
        } else if (availability === 'out_of_stock') {
          if (r.inv_availability_status !== 'out_of_stock') continue;
        } else if (availability === 'available' && r.inv_availability_status === 'out_of_stock') {
          continue;
        }

        if (rx === 'otc' && Boolean(r.med_prescription_required)) continue;
        if (rx === 'rx' && !Boolean(r.med_prescription_required)) continue;

        if (maxPrice !== null && !Number.isNaN(maxPrice) && Number(r.inv_listed_price) > maxPrice) {
          continue;
        }

        if (q) {
          const hay = `${r.med_name} ${r.med_brand_name} ${r.med_generic_name} ${r.med_composition} ${r.med_strength} ${r.med_category} ${r.ph_name} ${r.ph_locality} ${r.ph_district}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }

        const distanceKm = hasCoords
          ? haversineKm(lat!, lng!, Number(r.ph_lat), Number(r.ph_lng))
          : undefined;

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

        const inv = mapInventoryRow({
          id: r.inv_id,
          pharmacy_id: r.inv_pharmacy_id,
          medicine_id: r.inv_medicine_id,
          quantity: r.inv_quantity,
          mrp: r.inv_mrp,
          listed_price: r.inv_listed_price,
          batch_number: r.inv_batch_number,
          expiry_date: r.inv_expiry_date,
          availability_status: r.inv_availability_status,
          low_stock_threshold: r.inv_low_stock_threshold,
          is_active: r.inv_is_active,
          last_updated: r.inv_last_updated,
        });

        const medicine = mapMedicineRow({
          id: r.med_id,
          name: r.med_name,
          brand_name: r.med_brand_name,
          generic_name: r.med_generic_name,
          composition: r.med_composition,
          strength: r.med_strength,
          form: r.med_form,
          manufacturer: r.med_manufacturer,
          prescription_required: r.med_prescription_required,
          standard_mrp: r.med_standard_mrp,
          category: r.med_category,
          description: r.med_description,
          storage_instructions: r.med_storage_instructions,
        });

        const pharmacy = mapPharmacyRow({
          id: r.ph_id,
          owner_id: r.ph_owner_id,
          name: r.ph_name,
          owner_name: r.ph_owner_name,
          email: r.ph_email,
          phone: r.ph_phone,
          contact_number: r.ph_contact_number,
          whatsapp_number: r.ph_whatsapp_number,
          full_address: r.ph_full_address,
          state: r.ph_state,
          district: r.ph_district,
          locality: r.ph_locality,
          pincode: r.ph_pincode,
          lat: r.ph_lat,
          lng: r.ph_lng,
          drug_license_number: r.ph_drug_license_number,
          pharmacist_name: r.ph_pharmacist_name,
          pharmacist_reg_number: r.ph_pharmacist_reg_number,
          opening_hours: r.ph_opening_hours,
          verification_status: r.ph_verification_status,
          verification_remarks: r.ph_verification_remarks,
          license_document_name: r.ph_license_document_name,
          license_document_path: r.ph_license_document_path,
          rating: r.ph_rating,
          total_reviews: r.ph_total_reviews,
          created_at: r.ph_created_at,
        });

        results.push({
          ...inv,
          medicine,
          pharmacy,
          distanceKm,
        });
      }

      results.sort((a, b) => {
        if (sortBy === 'price_low' || sortBy === 'price') return a.listedPrice - b.listedPrice;
        if (sortBy === 'price_high') return b.listedPrice - a.listedPrice;
        if (sortBy === 'updated') {
          return new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime();
        }
        const da = a.distanceKm ?? 99999;
        const dbDist = b.distanceKm ?? 99999;
        if (da !== dbDist) return da - dbDist;
        return a.listedPrice - b.listedPrice;
      });

      const verifiedPhResult = await db.query("SELECT * FROM pharmacies WHERE verification_status = 'verified' AND is_active = 1 ORDER BY name ASC");
      const verifiedPhRows = verifiedPhResult.rows as Array<Record<string, any>>;

      res.json({
        results,
        verifiedPharmacies: verifiedPhRows.map(mapPharmacyRow),
      });
    } catch (err) {
      console.error('Medicine search error:', err);
      res.status(500).json({ error: 'Failed to search medicine availability.' });
    }
  }
);
