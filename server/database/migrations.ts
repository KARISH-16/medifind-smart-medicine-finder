import fs from 'node:fs';
import path from 'node:path';
import type Database from 'better-sqlite3';

interface MigrationStep {
  version: string;
  description: string;
  sql: string;
}

const MIGRATIONS: MigrationStep[] = [
  {
    version: '001_initial_sqlite_schema',
    description: 'Create core MediFind tables, constraints, and indexes',
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        phone TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('patient', 'pharmacy', 'admin')) DEFAULT 'patient',
        state TEXT NOT NULL DEFAULT 'Tamil Nadu',
        district TEXT NOT NULL,
        locality TEXT NOT NULL,
        address TEXT,
        pincode TEXT,
        latitude REAL,
        longitude REAL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );

      CREATE TABLE IF NOT EXISTS admin_users (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL UNIQUE,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        permissions TEXT NOT NULL DEFAULT 'full_oversight',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        last_login_at TEXT,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS pharmacies (
        id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        owner_name TEXT NOT NULL,
        email TEXT NOT NULL COLLATE NOCASE,
        phone TEXT NOT NULL,
        contact_number TEXT NOT NULL,
        whatsapp_number TEXT,
        full_address TEXT NOT NULL,
        state TEXT NOT NULL DEFAULT 'Tamil Nadu',
        district TEXT NOT NULL,
        locality TEXT NOT NULL,
        pincode TEXT NOT NULL,
        lat REAL NOT NULL,
        lng REAL NOT NULL,
        drug_license_number TEXT NOT NULL UNIQUE COLLATE NOCASE,
        pharmacist_name TEXT NOT NULL,
        pharmacist_reg_number TEXT NOT NULL,
        opening_hours TEXT NOT NULL,
        verification_status TEXT NOT NULL CHECK (verification_status IN ('pending', 'verified', 'rejected', 'suspended')) DEFAULT 'pending',
        verification_remarks TEXT,
        license_document_name TEXT,
        license_document_path TEXT,
        rating REAL NOT NULL DEFAULT 0,
        total_reviews INTEGER NOT NULL DEFAULT 0,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS medicines (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        brand_name TEXT NOT NULL,
        generic_name TEXT NOT NULL,
        composition TEXT NOT NULL,
        strength TEXT NOT NULL,
        form TEXT NOT NULL CHECK (form IN ('tablet', 'capsule', 'syrup', 'injection', 'ointment', 'drops', 'sachet')),
        manufacturer TEXT NOT NULL,
        prescription_required INTEGER NOT NULL DEFAULT 0,
        standard_mrp REAL NOT NULL DEFAULT 0,
        category TEXT NOT NULL DEFAULT 'General Health',
        description TEXT,
        storage_instructions TEXT,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );

      CREATE TABLE IF NOT EXISTS pharmacy_inventory (
        id TEXT PRIMARY KEY,
        pharmacy_id TEXT NOT NULL,
        medicine_id TEXT NOT NULL,
        quantity INTEGER NOT NULL CHECK (quantity >= 0) DEFAULT 0,
        mrp REAL NOT NULL CHECK (mrp >= 0),
        listed_price REAL NOT NULL CHECK (listed_price >= 0),
        batch_number TEXT NOT NULL,
        expiry_date TEXT NOT NULL,
        availability_status TEXT NOT NULL CHECK (availability_status IN ('in_stock', 'limited_stock', 'out_of_stock', 'unconfirmed')) DEFAULT 'in_stock',
        low_stock_threshold INTEGER NOT NULL DEFAULT 5,
        is_active INTEGER NOT NULL DEFAULT 1,
        last_updated TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE,
        FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS inventory_batches (
        id TEXT PRIMARY KEY,
        inventory_id TEXT NOT NULL,
        pharmacy_id TEXT NOT NULL,
        medicine_id TEXT NOT NULL,
        batch_number TEXT NOT NULL,
        expiry_date TEXT NOT NULL,
        quantity INTEGER NOT NULL CHECK (quantity >= 0) DEFAULT 0,
        mrp REAL NOT NULL CHECK (mrp >= 0),
        listed_price REAL NOT NULL CHECK (listed_price >= 0),
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        FOREIGN KEY (inventory_id) REFERENCES pharmacy_inventory(id) ON DELETE CASCADE,
        FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE,
        FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS inventory_update_history (
        id TEXT PRIMARY KEY,
        inventory_id TEXT,
        pharmacy_id TEXT NOT NULL,
        medicine_id TEXT NOT NULL,
        previous_quantity INTEGER NOT NULL,
        new_quantity INTEGER NOT NULL,
        quantity_changed INTEGER NOT NULL,
        update_type TEXT NOT NULL CHECK (update_type IN ('add', 'restock', 'dispense', 'correction', 'deactivate')),
        notes TEXT,
        updated_by TEXT,
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        FOREIGN KEY (inventory_id) REFERENCES pharmacy_inventory(id) ON DELETE SET NULL,
        FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE,
        FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE CASCADE,
        FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS medicine_requests (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL,
        patient_name TEXT NOT NULL,
        patient_phone TEXT NOT NULL,
        medicine_name TEXT NOT NULL,
        generic_name TEXT,
        quantity INTEGER NOT NULL CHECK (quantity > 0) DEFAULT 1,
        form TEXT,
        preferred_district TEXT NOT NULL,
        preferred_locality TEXT NOT NULL,
        prescription_uploaded INTEGER NOT NULL DEFAULT 0,
        prescription_file_name TEXT,
        prescription_file_path TEXT,
        notes TEXT,
        status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected', 'available', 'completed', 'cancelled')) DEFAULT 'pending',
        target_pharmacy_id TEXT,
        responses_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (target_pharmacy_id) REFERENCES pharmacies(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS request_responses (
        id TEXT PRIMARY KEY,
        request_id TEXT NOT NULL,
        pharmacy_id TEXT NOT NULL,
        pharmacy_name TEXT NOT NULL,
        pharmacy_phone TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('accepted', 'rejected', 'available')),
        quoted_price REAL,
        estimated_availability_time TEXT,
        notes TEXT,
        responded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        FOREIGN KEY (request_id) REFERENCES medicine_requests(id) ON DELETE CASCADE,
        FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS saved_medicines (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        medicine_id TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        UNIQUE(user_id, medicine_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS saved_pharmacies (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        pharmacy_id TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        UNIQUE(user_id, pharmacy_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        user_role TEXT NOT NULL CHECK (user_role IN ('patient', 'pharmacy', 'admin')),
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('request', 'stock', 'verification', 'system')) DEFAULT 'system',
        read INTEGER NOT NULL DEFAULT 0,
        link_action TEXT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS customer_history (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL,
        pharmacy_id TEXT,
        pharmacy_name TEXT NOT NULL,
        medicine_name TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        quoted_price REAL,
        request_id TEXT,
        status TEXT NOT NULL CHECK (status IN ('reserved', 'collected', 'cancelled')) DEFAULT 'reserved',
        notes TEXT,
        recorded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE SET NULL,
        FOREIGN KEY (request_id) REFERENCES medicine_requests(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS search_query_logs (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        query TEXT NOT NULL,
        district TEXT NOT NULL,
        locality TEXT,
        results_count INTEGER NOT NULL DEFAULT 0,
        was_found INTEGER NOT NULL DEFAULT 0,
        timestamp TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS complaints (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        user_name TEXT NOT NULL,
        pharmacy_id TEXT,
        pharmacy_name TEXT,
        subject TEXT NOT NULL,
        description TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('open', 'investigating', 'resolved')) DEFAULT 'open',
        admin_notes TEXT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS password_reset_tokens (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TEXT NOT NULL,
        used_at TEXT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
      CREATE INDEX IF NOT EXISTS idx_pharmacies_status_district ON pharmacies(verification_status, district);
      CREATE INDEX IF NOT EXISTS idx_pharmacies_coords ON pharmacies(lat, lng);
      CREATE INDEX IF NOT EXISTS idx_inventory_pharmacy_active ON pharmacy_inventory(pharmacy_id, is_active);
      CREATE INDEX IF NOT EXISTS idx_inventory_medicine_active ON pharmacy_inventory(medicine_id, is_active);
      CREATE INDEX IF NOT EXISTS idx_batches_inventory ON inventory_batches(inventory_id);
      CREATE INDEX IF NOT EXISTS idx_history_pharmacy ON inventory_update_history(pharmacy_id, updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_requests_patient ON medicine_requests(patient_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_requests_district ON medicine_requests(preferred_district, status);
      CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_customer_history_patient ON customer_history(patient_id, recorded_at DESC);
      CREATE INDEX IF NOT EXISTS idx_search_logs_user ON search_query_logs(user_id, timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_medicines_name ON medicines(name, generic_name);
    `,
  },
  {
    version: '002_session_revocation',
    description: 'Add server-side revoked_tokens table for immediate logout session invalidation',
    sql: `
      CREATE TABLE IF NOT EXISTS revoked_tokens (
        jti TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        revoked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires ON revoked_tokens(expires_at);
    `,
  },
  {
    version: '003_import_history',
    description: 'Create import history table for duplicate file detection',
    sql: `
      CREATE TABLE IF NOT EXISTS import_history (
        id TEXT PRIMARY KEY,
        pharmacy_id TEXT NOT NULL,
        file_hash TEXT NOT NULL,
        file_name TEXT,
        rows_count INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        FOREIGN KEY (pharmacy_id) REFERENCES pharmacies(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_import_history_hash ON import_history(pharmacy_id, file_hash);
    `,
  },
];

function createBackup(db: Database.Database, dbPath: string): void {
  try {
    const backupsDir = path.join(path.dirname(dbPath), 'backups');
    fs.mkdirSync(backupsDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(backupsDir, `medifind_pre_migration_${stamp}.sqlite`);
    db.pragma('wal_checkpoint(TRUNCATE)');
    fs.copyFileSync(dbPath, backupFile);
  } catch (err) {
    console.warn('Pre-migration backup warning:', err);
  }
}

export function runMigrations(
  db: Database.Database,
  dbPath: string,
  dbExisted: boolean
): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version TEXT NOT NULL UNIQUE,
      description TEXT,
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
  `);

  const appliedRows = db
    .prepare('SELECT version FROM schema_migrations')
    .all() as Array<{ version: string }>;
  const applied = new Set(appliedRows.map((r) => r.version));

  const pending = MIGRATIONS.filter((m) => !applied.has(m.version));
  if (pending.length === 0) {
    return;
  }

  if (dbExisted) {
    createBackup(db, dbPath);
  }

  const insertMigration = db.prepare(
    'INSERT INTO schema_migrations (version, description) VALUES (?, ?)'
  );

  for (const migration of pending) {
    const tx = db.transaction(() => {
      db.exec(migration.sql);
      insertMigration.run(migration.version, migration.description);
    });
    tx();
  }
}
