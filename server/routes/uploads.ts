import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { getDb } from '../database/db.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';

const UPLOADS_ROOT = path.resolve(process.cwd(), 'server', 'uploads');
const LICENSES_DIR = path.join(UPLOADS_ROOT, 'pharmacy-licenses');
const PRESCRIPTIONS_DIR = path.join(UPLOADS_ROOT, 'prescriptions');

fs.mkdirSync(LICENSES_DIR, { recursive: true });
fs.mkdirSync(PRESCRIPTIONS_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

function makeUploader(targetDir: string) {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(targetDir, { recursive: true });
      cb(null, targetDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeExt = ['.pdf', '.png', '.jpg', '.jpeg', '.webp'].includes(ext) ? ext : '';
      cb(null, `${Date.now()}-${crypto.randomUUID()}${safeExt}`);
    },
  });

  return multer({
    storage,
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

export const uploadLicense = makeUploader(LICENSES_DIR);
export const uploadPrescription = makeUploader(PRESCRIPTIONS_DIR);

export const uploadsRouter = Router();

uploadsRouter.get('/:bucket/:filename', requireAuth, (req: AuthenticatedRequest, res) => {
  const bucket = String(req.params.bucket || '');
  const filename = String(req.params.filename || '');

  if (bucket !== 'pharmacy-licenses' && bucket !== 'prescriptions') {
    res.status(404).json({ error: 'Invalid document bucket.' });
    return;
  }

  const baseDir = bucket === 'pharmacy-licenses' ? LICENSES_DIR : PRESCRIPTIONS_DIR;
  const resolved = path.resolve(baseDir, path.basename(filename));
  if (!resolved.startsWith(baseDir + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }

  const db = getDb();
  const user = req.authUser!;
  const relativeStoredPath = `${bucket}/${path.basename(filename)}`;

  if (bucket === 'pharmacy-licenses') {
    const pharmacy = db
      .prepare('SELECT owner_id FROM pharmacies WHERE license_document_path = ?')
      .get(relativeStoredPath) as { owner_id: string } | undefined;

    if (!pharmacy) {
      res.status(404).json({ error: 'License record not found.' });
      return;
    }

    if (user.role !== 'admin' && pharmacy.owner_id !== user.id) {
      res.status(403).json({ error: 'You are not authorized to view this pharmacy license.' });
      return;
    }
  } else {
    const requestRow = db
      .prepare('SELECT patient_id, target_pharmacy_id, preferred_district FROM medicine_requests WHERE prescription_file_path = ?')
      .get(relativeStoredPath) as
      | { patient_id: string; target_pharmacy_id: string | null; preferred_district: string }
      | undefined;

    if (!requestRow) {
      res.status(404).json({ error: 'Prescription record not found.' });
      return;
    }

    let allowed = user.role === 'admin' || requestRow.patient_id === user.id;
    if (!allowed && user.role === 'pharmacy') {
      const pharmacy = db
        .prepare('SELECT id, district FROM pharmacies WHERE owner_id = ?')
        .get(user.id) as { id: string; district: string } | undefined;
      if (
        pharmacy &&
        (requestRow.target_pharmacy_id === pharmacy.id ||
          (!requestRow.target_pharmacy_id &&
            pharmacy.district.toLowerCase() === requestRow.preferred_district.toLowerCase()))
      ) {
        allowed = true;
      }
    }

    if (!allowed) {
      res.status(403).json({ error: 'You are not authorized to view this prescription.' });
      return;
    }
  }

  res.sendFile(resolved);
});
