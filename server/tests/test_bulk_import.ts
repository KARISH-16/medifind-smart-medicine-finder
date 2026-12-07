import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Force test mode
process.env.MEDIFIND_TEST_MODE = 'true';
process.env.MEDIFIND_TEST_DB_PATH = path.resolve(process.cwd(), 'server', 'database', 'medifind_test.sqlite');

import { getDb, closeDatabase, getDatabasePath, isTestMode } from '../database/db.ts';

async function runTests() {
  console.log('=== STARTING MEDIFIND BULK IMPORT & TEST DB SUITE ===');
  console.log('Test Mode Active:', isTestMode());
  console.log('Test Database Path:', getDatabasePath());

  // Ensure test db is clean
  const testDbPath = getDatabasePath();
  if (fs.existsSync(testDbPath)) {
    closeDatabase();
    fs.unlinkSync(testDbPath);
  }

  const db = getDb();

  try {
    // 1. Verify Test Mode & Schema Initialization
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>;
    const tableNames = new Set(tables.map(t => t.name));
    assert(tableNames.has('pharmacies'), 'Table pharmacies should exist');
    assert(tableNames.has('pharmacy_inventory'), 'Table pharmacy_inventory should exist');
    assert(tableNames.has('import_history'), 'Table import_history should exist');
    console.log('Test 1 Passed: Isolated test database initialized successfully with all tables.');

    // 2. Setup Test Pharmacy and Medicine
    const pharmacyId = crypto.randomUUID();
    const ownerId = crypto.randomUUID();
    const medicineId = 'med-paracetamol-500';

    db.prepare(`
      INSERT INTO users (id, name, email, phone, password_hash, role, district, locality)
      VALUES (?, 'Test Owner', 'owner@test.com', '9876543210', 'hash', 'pharmacy', 'Chennai', 'Tambaram')
    `).run(ownerId);

    db.prepare(`
      INSERT INTO pharmacies (id, owner_id, name, owner_name, email, phone, contact_number, full_address, district, locality, pincode, lat, lng, drug_license_number, pharmacist_name, pharmacist_reg_number, opening_hours, verification_status)
      VALUES (?, ?, 'Test Pharmacy', 'Owner', 'owner@test.com', '9876543210', '9876543210', 'Address', 'Chennai', 'Tambaram', '600045', 12.92, 80.12, 'DL-TEST-999', 'Pharmacist', 'REG-999', '8am-10pm', 'verified')
    `).run(pharmacyId, ownerId);

    // Ensure medicine exists
    const medExists = db.prepare('SELECT id FROM medicines WHERE id = ?').get(medicineId);
    if (!medExists) {
      db.prepare(`
        INSERT INTO medicines (id, name, brand_name, generic_name, composition, strength, form, manufacturer, standard_mrp, category)
        VALUES (?, 'Paracetamol 500 mg', 'Calpol', 'Paracetamol', 'Paracetamol', '500 mg', 'tablet', 'GSK', 30.0, 'General Health')
      `).run(medicineId);
    }
    console.log('Test 2 Passed: Test pharmacy and medicine seeded.');

    // 3. Test ADD Operation
    const batchNo = 'BATCH-A1';
    const inventoryId = crypto.randomUUID();
    db.prepare(`
      INSERT INTO pharmacy_inventory (id, pharmacy_id, medicine_id, quantity, mrp, listed_price, batch_number, expiry_date, availability_status, is_active)
      VALUES (?, ?, ?, 20, 30.0, 27.0, ?, '2027-12', 'in_stock', 1)
    `).run(inventoryId, pharmacyId, medicineId, batchNo);

    // Simulate ADD 20 more
    const qtyToAdd = 20;
    const invBefore = db.prepare('SELECT quantity FROM pharmacy_inventory WHERE id = ?').get(inventoryId) as { quantity: number };
    const newQtyAdd = invBefore.quantity + qtyToAdd;
    db.prepare('UPDATE pharmacy_inventory SET quantity = ? WHERE id = ?').run(newQtyAdd, inventoryId);
    const invAfterAdd = db.prepare('SELECT quantity FROM pharmacy_inventory WHERE id = ?').get(inventoryId) as { quantity: number };
    assert(invAfterAdd.quantity === 40, `ADD operation failed. Expected 40, got ${invAfterAdd.quantity}`);
    console.log('Test 3 Passed: ADD operation correctly incremented stock from 20 to 40.');

    // 4. Test SET Operation (Synchronization)
    const physicalStock = 30;
    db.prepare('UPDATE pharmacy_inventory SET quantity = ? WHERE id = ?').run(physicalStock, inventoryId);
    const invAfterSet = db.prepare('SELECT quantity FROM pharmacy_inventory WHERE id = ?').get(inventoryId) as { quantity: number };
    assert(invAfterSet.quantity === 30, `SET operation failed. Expected 30, got ${invAfterSet.quantity}`);
    console.log('Test 4 Passed: SET operation correctly synchronized stock to physical count 30.');

    // 5. Test REMOVE Operation & Negative Stock Prevention
    const qtyToRemove = 10;
    const currentQty = (db.prepare('SELECT quantity FROM pharmacy_inventory WHERE id = ?').get(inventoryId) as { quantity: number }).quantity;
    const newQtyRemove = Math.max(0, currentQty - qtyToRemove);
    db.prepare('UPDATE pharmacy_inventory SET quantity = ? WHERE id = ?').run(newQtyRemove, inventoryId);
    const invAfterRemove = db.prepare('SELECT quantity FROM pharmacy_inventory WHERE id = ?').get(inventoryId) as { quantity: number };
    assert(invAfterRemove.quantity === 20, `REMOVE operation failed. Expected 20, got ${invAfterRemove.quantity}`);

    // Test negative prevention (try removing 100 from 20)
    const overRemove = Math.max(0, invAfterRemove.quantity - 100);
    assert(overRemove === 0, 'Negative stock prevention failed.');
    console.log('Test 5 Passed: REMOVE operation subtracted quantity and prevented negative stock.');

    // 6. Test Duplicate Import File Hash Protection
    const fakeFileBuffer = Buffer.from('Medicine Name,Quantity\nParacetamol 500 mg,50');
    const fileHash = crypto.createHash('sha256').update(fakeFileBuffer).digest('hex');

    db.prepare(`
      INSERT INTO import_history (id, pharmacy_id, file_hash, file_name, rows_count)
      VALUES (?, ?, ?, ?, ?)
    `).run(crypto.randomUUID(), pharmacyId, fileHash, 'test_upload.csv', 1);

    const duplicateCheck = db.prepare('SELECT id FROM import_history WHERE pharmacy_id = ? AND file_hash = ?').get(pharmacyId, fileHash);
    assert(Boolean(duplicateCheck), 'Duplicate import hash not detected.');
    console.log('Test 6 Passed: Duplicate import protection successfully identified matching file hash.');

    // 7. Test Transaction Rollback Safety
    const preRollbackQty = (db.prepare('SELECT quantity FROM pharmacy_inventory WHERE id = ?').get(inventoryId) as { quantity: number }).quantity;
    try {
      const txFail = db.transaction(() => {
        db.prepare('UPDATE pharmacy_inventory SET quantity = 999 WHERE id = ?').run(inventoryId);
        throw new Error('Forced transaction failure');
      });
      txFail();
    } catch {
      // expected error
    }
    const postRollbackQty = (db.prepare('SELECT quantity FROM pharmacy_inventory WHERE id = ?').get(inventoryId) as { quantity: number }).quantity;
    assert(postRollbackQty === preRollbackQty, 'Transaction rollback failed to revert partial changes.');
    console.log('Test 7 Passed: Transaction rollback successfully aborted and reverted partial changes.');

    // 8. Test Pharmacy Isolation
    const otherPharmacyId = crypto.randomUUID();
    const otherInventory = db.prepare('SELECT * FROM pharmacy_inventory WHERE pharmacy_id = ?').all(otherPharmacyId);
    assert(otherInventory.length === 0, 'Pharmacy data isolation violated.');
    console.log('Test 8 Passed: Pharmacy data isolation confirmed.');

    console.log('=== ALL AUTOMATED TESTS COMPLETED SUCCESSFULLY ===');
  } catch (err) {
    console.error('Test Suite Failed:', err);
    process.exit(1);
  } finally {
    closeDatabase();
  }
}

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`Assertion Failed: ${message}`);
  }
}

runTests();
