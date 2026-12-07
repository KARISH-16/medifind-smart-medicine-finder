
BEGIN;

-- 1. USERS
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'patient'
        CHECK (role IN ('patient', 'pharmacy', 'admin')),
    state TEXT NOT NULL DEFAULT 'Tamil Nadu',
    district TEXT NOT NULL,
    locality TEXT NOT NULL,
    address TEXT,
    pincode TEXT,
    latitude REAL,
    longitude REAL,
    created_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    updated_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

-- 2. ADMIN USERS
CREATE TABLE IF NOT EXISTS admin_users (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    permissions TEXT NOT NULL DEFAULT 'full_oversight',
    created_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    last_login_at TEXT
);

-- 3. PHARMACIES
CREATE TABLE IF NOT EXISTS pharmacies (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    email TEXT NOT NULL,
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
    drug_license_number TEXT NOT NULL,
    pharmacist_name TEXT NOT NULL,
    pharmacist_reg_number TEXT NOT NULL,
    opening_hours TEXT NOT NULL,
    verification_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (verification_status IN ('pending','verified','rejected','suspended')),
    verification_remarks TEXT,
    license_document_name TEXT,
    license_document_path TEXT,
    rating REAL NOT NULL DEFAULT 0,
    total_reviews INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    updated_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

-- 4. MEDICINES
CREATE TABLE IF NOT EXISTS medicines (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    brand_name TEXT NOT NULL,
    generic_name TEXT NOT NULL,
    composition TEXT NOT NULL,
    strength TEXT NOT NULL,
    form TEXT NOT NULL CHECK (
        form IN ('tablet','capsule','syrup','injection','ointment','drops','sachet')
    ),
    manufacturer TEXT NOT NULL,
    prescription_required INTEGER NOT NULL DEFAULT 0,
    standard_mrp REAL NOT NULL DEFAULT 0,
    category TEXT NOT NULL DEFAULT 'General Health',
    description TEXT,
    storage_instructions TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    updated_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

-- 5. PHARMACY INVENTORY
CREATE TABLE IF NOT EXISTS pharmacy_inventory (
    id TEXT PRIMARY KEY,
    pharmacy_id TEXT NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
    medicine_id TEXT NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    mrp REAL NOT NULL CHECK (mrp >= 0),
    listed_price REAL NOT NULL CHECK (listed_price >= 0),
    batch_number TEXT NOT NULL,
    expiry_date TEXT NOT NULL,
    availability_status TEXT NOT NULL DEFAULT 'in_stock'
        CHECK (availability_status IN ('in_stock','limited_stock','out_of_stock','unconfirmed')),
    low_stock_threshold INTEGER NOT NULL DEFAULT 5,
    is_active INTEGER NOT NULL DEFAULT 1,
    last_updated TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    created_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

-- 6. INVENTORY BATCHES
CREATE TABLE IF NOT EXISTS inventory_batches (
    id TEXT PRIMARY KEY,
    inventory_id TEXT NOT NULL REFERENCES pharmacy_inventory(id) ON DELETE CASCADE,
    pharmacy_id TEXT NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
    medicine_id TEXT NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
    batch_number TEXT NOT NULL,
    expiry_date TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    mrp REAL NOT NULL CHECK (mrp >= 0),
    listed_price REAL NOT NULL CHECK (listed_price >= 0),
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    updated_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

-- 7. INVENTORY UPDATE HISTORY
CREATE TABLE IF NOT EXISTS inventory_update_history (
    id TEXT PRIMARY KEY,
    inventory_id TEXT REFERENCES pharmacy_inventory(id) ON DELETE SET NULL,
    pharmacy_id TEXT NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
    medicine_id TEXT NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
    previous_quantity INTEGER NOT NULL,
    new_quantity INTEGER NOT NULL,
    quantity_changed INTEGER NOT NULL,
    update_type TEXT NOT NULL CHECK (
        update_type IN ('add','restock','dispense','correction','deactivate')
    ),
    notes TEXT,
    updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    updated_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

-- 8. MEDICINE REQUESTS
CREATE TABLE IF NOT EXISTS medicine_requests (
    id TEXT PRIMARY KEY,
    patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    patient_name TEXT NOT NULL,
    patient_phone TEXT NOT NULL,
    medicine_name TEXT NOT NULL,
    generic_name TEXT,
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    form TEXT,
    preferred_district TEXT NOT NULL,
    preferred_locality TEXT NOT NULL,
    prescription_uploaded INTEGER NOT NULL DEFAULT 0,
    prescription_file_name TEXT,
    prescription_file_path TEXT,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending','accepted','rejected','available','completed','cancelled')),
    target_pharmacy_id TEXT REFERENCES pharmacies(id) ON DELETE SET NULL,
    responses_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    updated_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

-- 9. REQUEST RESPONSES
CREATE TABLE IF NOT EXISTS request_responses (
    id TEXT PRIMARY KEY,
    request_id TEXT NOT NULL REFERENCES medicine_requests(id) ON DELETE CASCADE,
    pharmacy_id TEXT NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
    pharmacy_name TEXT NOT NULL,
    pharmacy_phone TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('accepted','rejected','available')),
    quoted_price REAL,
    estimated_availability_time TEXT,
    notes TEXT,
    responded_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

-- 10. SAVED MEDICINES
CREATE TABLE IF NOT EXISTS saved_medicines (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    medicine_id TEXT NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    UNIQUE(user_id, medicine_id)
);

-- 11. SAVED PHARMACIES
CREATE TABLE IF NOT EXISTS saved_pharmacies (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pharmacy_id TEXT NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    UNIQUE(user_id, pharmacy_id)
);

-- 12. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_role TEXT NOT NULL CHECK (user_role IN ('patient','pharmacy','admin')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'system'
        CHECK (type IN ('request','stock','verification','system')),
    read INTEGER NOT NULL DEFAULT 0,
    link_action TEXT,
    created_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

-- 13. CUSTOMER HISTORY
CREATE TABLE IF NOT EXISTS customer_history (
    id TEXT PRIMARY KEY,
    patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pharmacy_id TEXT REFERENCES pharmacies(id) ON DELETE SET NULL,
    pharmacy_name TEXT NOT NULL,
    medicine_name TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    quoted_price REAL,
    request_id TEXT REFERENCES medicine_requests(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'reserved'
        CHECK (status IN ('reserved','collected','cancelled')),
    notes TEXT,
    recorded_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

-- 14. SEARCH QUERY LOGS
CREATE TABLE IF NOT EXISTS search_query_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    query TEXT NOT NULL,
    district TEXT NOT NULL,
    locality TEXT,
    results_count INTEGER NOT NULL DEFAULT 0,
    was_found INTEGER NOT NULL DEFAULT 0,
    timestamp TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

-- 15. COMPLAINTS
CREATE TABLE IF NOT EXISTS complaints (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL,
    pharmacy_id TEXT REFERENCES pharmacies(id) ON DELETE SET NULL,
    pharmacy_name TEXT,
    subject TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open'
        CHECK (status IN ('open','investigating','resolved')),
    admin_notes TEXT,
    created_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    updated_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

-- 16. PASSWORD RESET TOKENS
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

-- 17. REVOKED TOKENS
CREATE TABLE IF NOT EXISTS revoked_tokens (
    jti TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    revoked_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

-- 18. IMPORT HISTORY
CREATE TABLE IF NOT EXISTS import_history (
    id TEXT PRIMARY KEY,
    pharmacy_id TEXT NOT NULL REFERENCES pharmacies(id) ON DELETE CASCADE,
    file_hash TEXT NOT NULL,
    file_name TEXT,
    rows_count INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

-- MIGRATION TRACKING
CREATE TABLE IF NOT EXISTS schema_migrations (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    version TEXT NOT NULL UNIQUE,
    description TEXT,
    applied_at TEXT NOT NULL DEFAULT
        to_char(clock_timestamp() AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

-- CASE-INSENSITIVE UNIQUE CONSTRAINTS
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
    ON users (LOWER(email));

CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_users_email_lower
    ON admin_users (LOWER(email));

CREATE UNIQUE INDEX IF NOT EXISTS idx_pharmacies_license_lower
    ON pharmacies (LOWER(drug_license_number));

-- PERFORMANCE INDEXES
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_pharmacies_status_district
    ON pharmacies(verification_status, district);
CREATE INDEX IF NOT EXISTS idx_pharmacies_coords ON pharmacies(lat, lng);
CREATE INDEX IF NOT EXISTS idx_inventory_pharmacy_active
    ON pharmacy_inventory(pharmacy_id, is_active);
CREATE INDEX IF NOT EXISTS idx_inventory_medicine_active
    ON pharmacy_inventory(medicine_id, is_active);
CREATE INDEX IF NOT EXISTS idx_batches_inventory ON inventory_batches(inventory_id);
CREATE INDEX IF NOT EXISTS idx_history_pharmacy
    ON inventory_update_history(pharmacy_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_requests_patient
    ON medicine_requests(patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_requests_district
    ON medicine_requests(preferred_district, status);
CREATE INDEX IF NOT EXISTS idx_notifications_user
    ON notifications(user_id, read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customer_history_patient
    ON customer_history(patient_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_search_logs_user
    ON search_query_logs(user_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_medicines_name
    ON medicines(name, generic_name);
CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires
    ON revoked_tokens(expires_at);
CREATE INDEX IF NOT EXISTS idx_import_history_hash
    ON import_history(pharmacy_id, file_hash);

COMMIT;
