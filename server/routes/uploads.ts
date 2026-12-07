import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { getDb } from '../database/db.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { createDocumentDownloadUrl } from '../utils/supabaseStorage.ts';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

function makeUploader() {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error('Only PDF, PNG, JPG, and WEBP files up to 5 MB are allowed.'));
      }
    },
  });
}

export const uploadLicense = makeUploader();
export const uploadPrescription = makeUploader();

export const uploadsRouter = Router();

uploadsRouter.get('/:bucket/:filename', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const bucket = String(req.params.bucket || '');
    const filename = path.basename(String(req.params.filename || '')).replace(/[^a-zA-Z0-9._-]/g, '');
    if (!filename) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (bucket !== 'pharmacy-licenses' && bucket !== 'prescriptions') {
      res.status(404).json({ error: 'Invalid document bucket.' });
      return;
    }

    const db = getDb();
    const user = req.authUser!;
    const storedPath = `${bucket}/${filename}`;

    if (bucket === 'pharmacy-licenses') {
      const result = await db.query(
        'SELECT owner_id FROM pharmacies WHERE license_document_path = $1',
        [storedPath]
      );
      const pharmacy = result.rows[0] as { owner_id: string } | undefined;
      if (!pharmacy) {
        res.status(404).json({ error: 'License record not found.' });
        return;
      }
      if (user.role !== 'admin' && pharmacy.owner_id !== user.id) {
        res.status(403).json({ error: 'You are not authorized to view this pharmacy license.' });
        return;
      }
    } else {
      const result = await db.query(
        `SELECT patient_id, target_pharmacy_id, preferred_district
         FROM medicine_requests
         WHERE prescription_file_path = $1`,
        [storedPath]
      );
      const requestRow = result.rows[0] as
        | { patient_id: string; target_pharmacy_id: string | null; preferred_district: string }
        | undefined;
      if (!requestRow) {
        res.status(404).json({ error: 'Prescription record not found.' });
        return;
      }

      let allowed = user.role === 'admin' || requestRow.patient_id === user.id;
      if (!allowed && user.role === 'pharmacy') {
        const pharmacyResult = await db.query(
          'SELECT id, district FROM pharmacies WHERE owner_id = $1',
          [user.id]
        );
        const pharmacy = pharmacyResult.rows[0] as
          | { id: string; district: string }
          | undefined;
        if (
          pharmacy &&
          (requestRow.target_pharmacy_id === pharmacy.id ||
            (!requestRow.target_pharmacy_id &&
              pharmacy.district.toLowerCase() ===
                requestRow.preferred_district.toLowerCase()))
        ) {
          allowed = true;
        }
      }
      if (!allowed) {
        res.status(403).json({ error: 'You are not authorized to view this prescription.' });
        return;
      }
    }

    const signedUrl = await createDocumentDownloadUrl(storedPath);
    res.redirect(302, signedUrl);
  } catch (error) {
    console.error('Download uploaded document error:', error);
    res.status(500).json({ error: 'Failed to load document.' });
  }
});
