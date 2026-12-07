import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { getDb, withTransaction } from '../database/db.ts';
import {
  authRateLimiter,
  clearSessionCookie,
  extractTokenFromRequest,
  requireAuth,
  revokeAuthToken,
  setSessionCookie,
  signAuthToken,
  verifyAuthToken,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import {
  mapPharmacyRow,
  mapUserRow,
  normalizeIndianPhone,
  validateIndianPhone,
} from '../utils/helpers.ts';
import { broadcastStatsAndRefresh } from '../utils/events.ts';
import { uploadDocument } from '../utils/supabaseStorage.ts';
import { uploadLicense } from './uploads.ts';

export const authRouter = Router();

authRouter.post('/customer/register', authRateLimiter, async (req: AuthenticatedRequest, res) => {
  try {
    const {
      fullName,
      name,
      email,
      phone,
      password,
      district,
      locality,
      address,
      pincode,
      latitude,
      longitude,
    } = req.body || {};

    const resolvedName = String(fullName || name || '').trim();
    const resolvedEmail = String(email || '').trim().toLowerCase();
    const resolvedPhone = normalizeIndianPhone(String(phone || ''));
    const resolvedPassword = String(password || '');
    const resolvedDistrict = String(district || '').trim();
    const resolvedLocality = String(locality || '').trim();
    const resolvedAddress = String(address || '').trim();

    if (!resolvedName || !resolvedEmail || !resolvedPassword || !resolvedDistrict || !resolvedLocality) {
      res.status(400).json({ error: 'All required customer registration fields must be filled.' });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resolvedEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    if (!validateIndianPhone(resolvedPhone)) {
      res.status(400).json({
        error: 'Please enter a valid 10-digit Indian mobile number starting with +91.',
      });
      return;
    }

    if (resolvedPassword.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const db = getDb();
    const existing = (await db.query('SELECT id FROM users WHERE email = $1', [resolvedEmail])).rows[0];
    if (existing) {
      res.status(409).json({
        error: 'An account with this email address already exists. Please sign in instead.',
      });
      return;
    }

    const userId = crypto.randomUUID();
    const passwordHash = bcrypt.hashSync(resolvedPassword, 12);

    await db.query(`
      INSERT INTO users (
        id, name, email, phone, password_hash, role, state, district, locality,
        address, pincode, latitude, longitude
      ) VALUES ($1, $2, $3, $4, $5, 'patient', 'Tamil Nadu', $6, $7, $8, $9, $10, $11)
    `, [userId, resolvedName, resolvedEmail, resolvedPhone, passwordHash, resolvedDistrict, resolvedLocality, resolvedAddress || null, pincode ? String(pincode).trim() : null, latitude != null && !Number.isNaN(Number(latitude)) ? Number(latitude) : null, longitude != null && !Number.isNaN(Number(longitude)) ? Number(longitude) : null]);

    const createdRow = (await db.query('SELECT * FROM users WHERE id = $1', [userId])).rows[0] as Record<string, any>;
    const token = signAuthToken({ userId, role: 'patient', email: resolvedEmail });
    setSessionCookie(req, res, token);

    res.status(201).json({
      user: mapUserRow(createdRow),
      requiresEmailConfirmation: false,
    });
  } catch (err) {
    console.error('Customer register error:', err);
    res.status(500).json({ error: 'Unable to complete customer registration. Please try again.' });
  }
});

authRouter.post('/customer/login', authRateLimiter, async (req: AuthenticatedRequest, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const db = getDb();
    const userRow = (await db.query('SELECT * FROM users WHERE email = $1', [email])).rows[0] as
      | Record<string, any>
      | undefined;

    if (!userRow || !bcrypt.compareSync(password, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (userRow.role !== 'patient') {
      res.status(403).json({
        error:
          userRow.role === 'pharmacy'
            ? 'This account belongs to a Pharmacy Owner. Please use Pharmacy Sign In.'
            : 'This account is not a Customer account. Please use the appropriate sign-in portal.',
      });
      return;
    }

    const token = signAuthToken({ userId: userRow.id, role: 'patient', email: userRow.email });
    setSessionCookie(req, res, token);

    res.json({ user: mapUserRow(userRow) });
  } catch (err) {
    console.error('Customer login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
  }
});

authRouter.post(
  '/pharmacy/register',
  authRateLimiter,
  uploadLicense.single('licenseFile'),
  async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body || {};
      const pharmacyName = String(body.pharmacyName || body.name || '').trim();
      const ownerName = String(body.ownerName || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const phone = normalizeIndianPhone(String(body.phone || ''));
      const contactNumber = String(body.contactNumber || phone).trim();
      const whatsappNumber = String(body.whatsappNumber || phone).trim();
      const password = String(body.password || '');
      const drugLicenseNumber = String(body.drugLicenseNumber || '').trim().toUpperCase();
      const pharmacistName = String(body.pharmacistName || '').trim();
      const pharmacistRegNumber = String(body.pharmacistRegNumber || '').trim().toUpperCase();
      const fullAddress = String(body.fullAddress || '').trim();
      const district = String(body.district || '').trim();
      const locality = String(body.locality || '').trim();
      const pincode = String(body.pincode || '').trim();
      const lat = Number(body.lat);
      const lng = Number(body.lng);
      const openingHours = String(body.openingHours || '08:30 AM - 10:30 PM').trim();

      if (
        !pharmacyName ||
        !ownerName ||
        !email ||
        !password ||
        !drugLicenseNumber ||
        !pharmacistName ||
        !pharmacistRegNumber ||
        !fullAddress ||
        !district ||
        !locality ||
        !pincode
      ) {
        res.status(400).json({ error: 'Please complete all required pharmacy registration fields.' });
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }

      if (!validateIndianPhone(phone)) {
        res.status(400).json({
          error: 'Please enter a valid 10-digit Indian mobile number starting with +91.',
        });
        return;
      }

      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }

      if (!/^\d{6}$/.test(pincode)) {
        res.status(400).json({ error: 'Please enter a valid 6-digit Indian PIN code.' });
        return;
      }

      if (Number.isNaN(lat) || Number.isNaN(lng)) {
        res.status(400).json({ error: 'Valid pharmacy latitude and longitude coordinates are required.' });
        return;
      }

      const db = getDb();
      const existingEmail = (await db.query('SELECT id FROM users WHERE email = $1', [email])).rows[0];
      if (existingEmail) {
        res.status(409).json({
          error: 'An account with this email address already exists. Please use Pharmacy Sign In.',
        });
        return;
      }

      const existingLicense = (await db.query('SELECT id FROM pharmacies WHERE drug_license_number = $1', [drugLicenseNumber])).rows[0];
      if (existingLicense) {
        res.status(409).json({
          error: `Drug License Number "${drugLicenseNumber}" is already registered on MediFind.`,
        });
        return;
      }

      const userId = crypto.randomUUID();
      const pharmacyId = crypto.randomUUID();
      const passwordHash = bcrypt.hashSync(password, 12);
      let licenseFileName: string | null = null;
      let licenseFilePath: string | null = null;
      if (req.file) {
        const uploaded = await uploadDocument(
          'pharmacy-licenses',
          req.file.originalname,
          req.file.mimetype,
          req.file.buffer
        );
        licenseFileName = req.file.originalname;
        licenseFilePath = uploaded.storedPath;
      }

      const tx = () => withTransaction(async (client) => {
      const db = client;
        await db.query(`
          INSERT INTO users (
            id, name, email, phone, password_hash, role, state, district, locality,
            address, pincode, latitude, longitude
          ) VALUES ($1, $2, $3, $4, $5, 'pharmacy', 'Tamil Nadu', $6, $7, $8, $9, $10, $11)
        `, [userId, ownerName, email, phone, passwordHash, district, locality, fullAddress, pincode, lat, lng]);

        await db.query(`
          INSERT INTO pharmacies (
            id, owner_id, name, owner_name, email, phone, contact_number, whatsapp_number,
            full_address, state, district, locality, pincode, lat, lng,
            drug_license_number, pharmacist_name, pharmacist_reg_number, opening_hours,
            verification_status, verification_remarks, license_document_name, license_document_path
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'Tamil Nadu', $10, $11, $12, $13, $14, $15, $16, $17, $18, 'pending', $19, $20, $21)
        `, [pharmacyId, userId, pharmacyName, ownerName, email, phone, contactNumber, whatsappNumber, fullAddress, district, locality, pincode, lat, lng, drugLicenseNumber, pharmacistName, pharmacistRegNumber, openingHours, 'Submitted for administrative verification.', licenseFileName, licenseFilePath]);

        // Notify admins if any exist
        const admins = (await db.query("SELECT id FROM users WHERE role = 'admin'", [])).rows as Array<{ id: string }>;
        for (const admin of admins) {
          await db.query(`
          INSERT INTO notifications (id, user_id, user_role, title, message, type)
          VALUES ($1, $2, 'admin', $3, $4, 'verification')
        `, [crypto.randomUUID(), admin.id, 'New Pharmacy Registration Pending', `${pharmacyName} (${locality}, ${district}) submitted Drug License ${drugLicenseNumber} for verification.`]);
        }
      });

      await tx();

      const userRow = (await db.query('SELECT * FROM users WHERE id = $1', [userId])).rows[0] as Record<string, any>;
      const pharmacyRow = (await db.query('SELECT * FROM pharmacies WHERE id = $1', [pharmacyId])).rows[0] as Record<string, any>;

      const token = signAuthToken({ userId, role: 'pharmacy', email });
      setSessionCookie(req, res, token);
      await broadcastStatsAndRefresh(db, 'pharmacy_registered');

      res.status(201).json({
        user: mapUserRow(userRow),
        pharmacy: mapPharmacyRow(pharmacyRow),
        requiresEmailConfirmation: false,
      });
    } catch (err) {
      console.error('Pharmacy register error:', err);
      res.status(500).json({ error: 'Unable to register pharmacy. Please verify details and try again.' });
    }
  }
);

authRouter.post('/pharmacy/login', authRateLimiter, async (req: AuthenticatedRequest, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const db = getDb();
    const userRow = (await db.query('SELECT * FROM users WHERE email = $1', [email])).rows[0] as
      | Record<string, any>
      | undefined;

    if (!userRow || !bcrypt.compareSync(password, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (userRow.role !== 'pharmacy') {
      res.status(403).json({
        error:
          userRow.role === 'patient'
            ? 'This account belongs to a Customer. Please use Customer Sign In.'
            : 'This account is not registered as a Pharmacy Owner.',
      });
      return;
    }

    const pharmacyRow = (await db.query('SELECT * FROM pharmacies WHERE owner_id = $1', [userRow.id])).rows[0] as Record<string, any> | undefined;

    const token = signAuthToken({ userId: userRow.id, role: 'pharmacy', email: userRow.email });
    setSessionCookie(req, res, token);

    res.json({
      user: mapUserRow(userRow),
      pharmacy: pharmacyRow ? mapPharmacyRow(pharmacyRow) : null,
    });
  } catch (err) {
    console.error('Pharmacy login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
  }
});

authRouter.get('/admin/status', async (_req: AuthenticatedRequest, res) => {
  try {
    const db = getDb();
    const envConfigured = Boolean(process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSWORD?.trim());
    const adminCountRow = (await db.query("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'", [])).rows[0] as { cnt: number };

    res.json({
      needsSetup: !envConfigured && adminCountRow.cnt === 0,
    });
  } catch (err) {
    console.error('Admin status error:', err);
    res.status(500).json({ error: 'Failed to check administrator status.' });
  }
});

authRouter.post('/admin/setup', authRateLimiter, async (req: AuthenticatedRequest, res) => {
  try {
    const envConfigured = Boolean(process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSWORD?.trim());
    if (envConfigured) {
      res.status(403).json({
        error: 'Administrator credentials are already configured via environment variables.',
      });
      return;
    }

    const db = getDb();
    const existingAdmin = (await db.query("SELECT id FROM users WHERE role = 'admin' LIMIT 1", [])).rows[0];
    if (existingAdmin) {
      res.status(403).json({
        error: 'An administrator account already exists. Public registration cannot create admins.',
      });
      return;
    }

    const name = String(req.body?.name || 'State Drug Administrator').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Valid administrator email is required.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Administrator password must be at least 8 characters long.' });
      return;
    }

    const existingEmail = (await db.query('SELECT id FROM users WHERE email = $1', [email])).rows[0];
    if (existingEmail) {
      res.status(409).json({ error: 'This email is already registered under another account.' });
      return;
    }

    const userId = crypto.randomUUID();
    const adminId = crypto.randomUUID();
    const hash = bcrypt.hashSync(password, 12);

    const tx = () => withTransaction(async (client) => {
      const db = client;
      await db.query(`
        INSERT INTO users (id, name, email, phone, password_hash, role, state, district, locality)
        VALUES ($1, $2, $3, '+919840000001', $4, 'admin', 'Tamil Nadu', 'Chennai', 'Anna Nagar')
      `, [userId, name, email, hash]);

      await db.query(`
        INSERT INTO admin_users (id, user_id, email, permissions, last_login_at)
        VALUES ($1, $2, $3, 'full_oversight', to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
      `, [adminId, userId, email]);
    });
    await tx();

    const userRow = (await db.query('SELECT * FROM users WHERE id = $1', [userId])).rows[0] as Record<string, any>;
    const token = signAuthToken({ userId, role: 'admin', email });
    setSessionCookie(req, res, token);

    res.status(201).json({ user: mapUserRow(userRow) });
  } catch (err) {
    console.error('Admin setup error:', err);
    res.status(500).json({ error: 'Failed to claim administrator account.' });
  }
});

authRouter.post('/admin/login', authRateLimiter, async (req: AuthenticatedRequest, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      res.status(400).json({ error: 'Administrator email and password are required.' });
      return;
    }

    const db = getDb();
    const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const envPassword = process.env.ADMIN_PASSWORD?.trim();

    if (envEmail && envPassword && email === envEmail && password === envPassword) {
      let userRow = (await db.query('SELECT * FROM users WHERE email = $1', [email])).rows[0] as
        | Record<string, any>
        | undefined;
      if (!userRow) {
        const userId = crypto.randomUUID();
        const adminId = crypto.randomUUID();
        const hash = bcrypt.hashSync(envPassword, 12);
        const tx = () => withTransaction(async (client) => {
      const db = client;
          await db.query(`
            INSERT INTO users (id, name, email, phone, password_hash, role, state, district, locality)
            VALUES ($1, 'State Drug Administrator', $2, '+919840000001', $3, 'admin', 'Tamil Nadu', 'Chennai', 'Anna Nagar')
          `, [userId, email, hash]);
          await db.query('INSERT INTO admin_users (id, user_id, email) VALUES ($1, $2, $3)', [adminId, userId, email]);
        });
        await tx();
        userRow = (await db.query('SELECT * FROM users WHERE id = $1', [userId])).rows[0] as Record<string, any>;
      }
      await db.query(`UPDATE admin_users SET last_login_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') WHERE user_id = $1`, [userRow.id]);
      const token = signAuthToken({ userId: userRow.id, role: 'admin', email: userRow.email });
      setSessionCookie(req, res, token);
      res.json({ user: mapUserRow(userRow) });
      return;
    }

    const userRow = (await db.query('SELECT * FROM users WHERE email = $1', [email])).rows[0] as
      | Record<string, any>
      | undefined;

    if (!userRow || !bcrypt.compareSync(password, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    if (userRow.role !== 'admin') {
      res.status(403).json({ error: 'Access denied: Administrator authorization required.' });
      return;
    }

    await db.query(`UPDATE admin_users SET last_login_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') WHERE user_id = $1`, [userRow.id]);

    const token = signAuthToken({ userId: userRow.id, role: 'admin', email: userRow.email });
    setSessionCookie(req, res, token);

    res.json({ user: mapUserRow(userRow) });
  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ error: 'Administrator sign-in failed.' });
  }
});

authRouter.post('/forgot-password', authRateLimiter, async (req: AuthenticatedRequest, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) {
      res.status(400).json({ error: 'Please enter your registered email address.' });
      return;
    }

    const db = getDb();
    const userRow = (await db.query('SELECT id FROM users WHERE email = $1', [email])).rows[0] as
      | { id: string }
      | undefined;

    if (userRow) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      await db.query(`
        INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at)
        VALUES ($1, $2, $3, $4)
      `, [crypto.randomUUID(), userRow.id, tokenHash, expiresAt]);
    }

    res.json({
      message:
        'Password reset request recorded. Because an external SMTP mail server is not configured in this local environment, please contact your platform administrator or change your password once signed in.',
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Unable to process password reset request.' });
  }
});

authRouter.post('/change-password', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }

    const db = getDb();
    const userRow = (await db.query('SELECT id, password_hash FROM users WHERE id = $1', [req.authUser!.id])).rows[0] as { id: string; password_hash: string } | undefined;

    if (!userRow || !bcrypt.compareSync(currentPassword, userRow.password_hash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const newHash = bcrypt.hashSync(newPassword, 12);
    await db.query(`UPDATE users SET password_hash = $1, updated_at = to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') WHERE id = $2`, [newHash, userRow.id]);

    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Failed to update password.' });
  }
});

authRouter.post('/logout', async (req: AuthenticatedRequest, res) => {
  const token = extractTokenFromRequest(req);
  if (token) {
    await revokeAuthToken(token);
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

authRouter.get('/me', async (req: AuthenticatedRequest, res) => {
  try {
    const token = extractTokenFromRequest(req);
    if (!token) {
      res.json({ user: null, pharmacy: null });
      return;
    }

    const decoded = await verifyAuthToken(token);
    if (!decoded) {
      clearSessionCookie(req, res);
      res.json({ user: null, pharmacy: null });
      return;
    }

    const db = getDb();
    const userRow = (await db.query('SELECT * FROM users WHERE id = $1', [decoded.userId])).rows[0] as
      | Record<string, any>
      | undefined;

    if (!userRow) {
      clearSessionCookie(req, res);
      res.json({ user: null, pharmacy: null });
      return;
    }

    let pharmacy = null;
    if (userRow.role === 'pharmacy') {
      const pharmacyRow = (await db.query('SELECT * FROM pharmacies WHERE owner_id = $1', [userRow.id])).rows[0] as Record<string, any> | undefined;
      if (pharmacyRow) {
        pharmacy = mapPharmacyRow(pharmacyRow);
      }
    }

    res.json({
      user: mapUserRow(userRow),
      pharmacy,
    });
  } catch (err) {
    console.error('/auth/me error:', err);
    res.status(500).json({ error: 'Failed to load current session.' });
  }
});
