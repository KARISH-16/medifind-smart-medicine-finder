import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { getDb } from '../database/db.ts';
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
import { uploadLicense } from './uploads.ts';

export const authRouter = Router();

authRouter.post('/customer/register', authRateLimiter, (req, res) => {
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
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(resolvedEmail);
    if (existing) {
      res.status(409).json({
        error: 'An account with this email address already exists. Please sign in instead.',
      });
      return;
    }

    const userId = crypto.randomUUID();
    const passwordHash = bcrypt.hashSync(resolvedPassword, 12);

    db.prepare(`
      INSERT INTO users (
        id, name, email, phone, password_hash, role, state, district, locality,
        address, pincode, latitude, longitude
      ) VALUES (?, ?, ?, ?, ?, 'patient', 'Tamil Nadu', ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      resolvedName,
      resolvedEmail,
      resolvedPhone,
      passwordHash,
      resolvedDistrict,
      resolvedLocality,
      resolvedAddress || null,
      pincode ? String(pincode).trim() : null,
      latitude != null && !Number.isNaN(Number(latitude)) ? Number(latitude) : null,
      longitude != null && !Number.isNaN(Number(longitude)) ? Number(longitude) : null
    );

    const createdRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, any>;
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

authRouter.post('/customer/login', authRateLimiter, (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const db = getDb();
    const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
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
  (req, res) => {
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
      const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (existingEmail) {
        res.status(409).json({
          error: 'An account with this email address already exists. Please use Pharmacy Sign In.',
        });
        return;
      }

      const existingLicense = db
        .prepare('SELECT id FROM pharmacies WHERE drug_license_number = ?')
        .get(drugLicenseNumber);
      if (existingLicense) {
        res.status(409).json({
          error: `Drug License Number "${drugLicenseNumber}" is already registered on MediFind.`,
        });
        return;
      }

      const userId = crypto.randomUUID();
      const pharmacyId = crypto.randomUUID();
      const passwordHash = bcrypt.hashSync(password, 12);
      const licenseFileName = req.file?.originalname || null;
      const licenseFilePath = req.file ? `pharmacy-licenses/${req.file.filename}` : null;

      const tx = db.transaction(() => {
        db.prepare(`
          INSERT INTO users (
            id, name, email, phone, password_hash, role, state, district, locality,
            address, pincode, latitude, longitude
          ) VALUES (?, ?, ?, ?, ?, 'pharmacy', 'Tamil Nadu', ?, ?, ?, ?, ?, ?)
        `).run(
          userId,
          ownerName,
          email,
          phone,
          passwordHash,
          district,
          locality,
          fullAddress,
          pincode,
          lat,
          lng
        );

        db.prepare(`
          INSERT INTO pharmacies (
            id, owner_id, name, owner_name, email, phone, contact_number, whatsapp_number,
            full_address, state, district, locality, pincode, lat, lng,
            drug_license_number, pharmacist_name, pharmacist_reg_number, opening_hours,
            verification_status, verification_remarks, license_document_name, license_document_path
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Tamil Nadu', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)
        `).run(
          pharmacyId,
          userId,
          pharmacyName,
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

        // Notify admins if any exist
        const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all() as Array<{ id: string }>;
        const insertNotif = db.prepare(`
          INSERT INTO notifications (id, user_id, user_role, title, message, type)
          VALUES (?, ?, 'admin', ?, ?, 'verification')
        `);
        for (const admin of admins) {
          insertNotif.run(
            crypto.randomUUID(),
            admin.id,
            'New Pharmacy Registration Pending',
            `${pharmacyName} (${locality}, ${district}) submitted Drug License ${drugLicenseNumber} for verification.`
          );
        }
      });

      tx();

      const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, any>;
      const pharmacyRow = db.prepare('SELECT * FROM pharmacies WHERE id = ?').get(pharmacyId) as Record<string, any>;

      const token = signAuthToken({ userId, role: 'pharmacy', email });
      setSessionCookie(req, res, token);
      broadcastStatsAndRefresh(db, 'pharmacy_registered');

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

authRouter.post('/pharmacy/login', authRateLimiter, (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const db = getDb();
    const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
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

    const pharmacyRow = db
      .prepare('SELECT * FROM pharmacies WHERE owner_id = ?')
      .get(userRow.id) as Record<string, any> | undefined;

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

authRouter.get('/admin/status', (_req, res) => {
  try {
    const db = getDb();
    const envConfigured = Boolean(process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSWORD?.trim());
    const adminCountRow = db
      .prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'")
      .get() as { cnt: number };

    res.json({
      needsSetup: !envConfigured && adminCountRow.cnt === 0,
    });
  } catch (err) {
    console.error('Admin status error:', err);
    res.status(500).json({ error: 'Failed to check administrator status.' });
  }
});

authRouter.post('/admin/setup', authRateLimiter, (req, res) => {
  try {
    const envConfigured = Boolean(process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSWORD?.trim());
    if (envConfigured) {
      res.status(403).json({
        error: 'Administrator credentials are already configured via environment variables.',
      });
      return;
    }

    const db = getDb();
    const existingAdmin = db
      .prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1")
      .get();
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

    const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existingEmail) {
      res.status(409).json({ error: 'This email is already registered under another account.' });
      return;
    }

    const userId = crypto.randomUUID();
    const adminId = crypto.randomUUID();
    const hash = bcrypt.hashSync(password, 12);

    const tx = db.transaction(() => {
      db.prepare(`
        INSERT INTO users (id, name, email, phone, password_hash, role, state, district, locality)
        VALUES (?, ?, ?, '+919840000001', ?, 'admin', 'Tamil Nadu', 'Chennai', 'Anna Nagar')
      `).run(userId, name, email, hash);

      db.prepare(`
        INSERT INTO admin_users (id, user_id, email, permissions, last_login_at)
        VALUES (?, ?, ?, 'full_oversight', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      `).run(adminId, userId, email);
    });
    tx();

    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, any>;
    const token = signAuthToken({ userId, role: 'admin', email });
    setSessionCookie(req, res, token);

    res.status(201).json({ user: mapUserRow(userRow) });
  } catch (err) {
    console.error('Admin setup error:', err);
    res.status(500).json({ error: 'Failed to claim administrator account.' });
  }
});

authRouter.post('/admin/login', authRateLimiter, (req, res) => {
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
      let userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
        | Record<string, any>
        | undefined;
      if (!userRow) {
        const userId = crypto.randomUUID();
        const adminId = crypto.randomUUID();
        const hash = bcrypt.hashSync(envPassword, 12);
        const tx = db.transaction(() => {
          db.prepare(`
            INSERT INTO users (id, name, email, phone, password_hash, role, state, district, locality)
            VALUES (?, 'State Drug Administrator', ?, '+919840000001', ?, 'admin', 'Tamil Nadu', 'Chennai', 'Anna Nagar')
          `).run(userId, email, hash);
          db.prepare('INSERT INTO admin_users (id, user_id, email) VALUES (?, ?, ?)').run(
            adminId,
            userId,
            email
          );
        });
        tx();
        userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, any>;
      }
      db.prepare("UPDATE admin_users SET last_login_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE user_id = ?")
        .run(userRow.id);
      const token = signAuthToken({ userId: userRow.id, role: 'admin', email: userRow.email });
      setSessionCookie(req, res, token);
      res.json({ user: mapUserRow(userRow) });
      return;
    }

    const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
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

    db.prepare("UPDATE admin_users SET last_login_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE user_id = ?")
      .run(userRow.id);

    const token = signAuthToken({ userId: userRow.id, role: 'admin', email: userRow.email });
    setSessionCookie(req, res, token);

    res.json({ user: mapUserRow(userRow) });
  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ error: 'Administrator sign-in failed.' });
  }
});

authRouter.post('/forgot-password', authRateLimiter, (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) {
      res.status(400).json({ error: 'Please enter your registered email address.' });
      return;
    }

    const db = getDb();
    const userRow = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as
      | { id: string }
      | undefined;

    if (userRow) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      db.prepare(`
        INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at)
        VALUES (?, ?, ?, ?)
      `).run(crypto.randomUUID(), userRow.id, tokenHash, expiresAt);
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

authRouter.post('/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }

    const db = getDb();
    const userRow = db
      .prepare('SELECT id, password_hash FROM users WHERE id = ?')
      .get(req.authUser!.id) as { id: string; password_hash: string } | undefined;

    if (!userRow || !bcrypt.compareSync(currentPassword, userRow.password_hash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const newHash = bcrypt.hashSync(newPassword, 12);
    db.prepare(
      "UPDATE users SET password_hash = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
    ).run(newHash, userRow.id);

    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Failed to update password.' });
  }
});

authRouter.post('/logout', (req, res) => {
  const token = extractTokenFromRequest(req);
  if (token) {
    revokeAuthToken(token);
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

authRouter.get('/me', (req, res) => {
  try {
    const token = extractTokenFromRequest(req);
    if (!token) {
      res.json({ user: null, pharmacy: null });
      return;
    }

    const decoded = verifyAuthToken(token);
    if (!decoded) {
      clearSessionCookie(req, res);
      res.json({ user: null, pharmacy: null });
      return;
    }

    const db = getDb();
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(decoded.userId) as
      | Record<string, any>
      | undefined;

    if (!userRow) {
      clearSessionCookie(req, res);
      res.json({ user: null, pharmacy: null });
      return;
    }

    let pharmacy = null;
    if (userRow.role === 'pharmacy') {
      const pharmacyRow = db
        .prepare('SELECT * FROM pharmacies WHERE owner_id = ?')
        .get(userRow.id) as Record<string, any> | undefined;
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
