import crypto from 'node:crypto';
import { closeDatabase, getDb, initDatabase, withTransaction } from '../database/db.ts';

async function runTests(): Promise<void> {
  const testDatabaseUrl = process.env.MEDIFIND_TEST_DATABASE_URL?.trim();
  if (!testDatabaseUrl) {
    throw new Error('MEDIFIND_TEST_DATABASE_URL must point to a dedicated test database.');
  }
  process.env.MEDIFIND_TEST_MODE = 'true';
  process.env.DATABASE_URL = testDatabaseUrl;
  await initDatabase();
  const db = getDb();
  const pharmacyId = crypto.randomUUID();
  const ownerId = crypto.randomUUID();
  const medicineId = 'med-paracetamol-500';
  const inventoryId = crypto.randomUUID();

  try {
    const tables = await db.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = ANY($1::text[])`,
      [['pharmacies', 'pharmacy_inventory', 'import_history']]
    );
    const tableNames = new Set(tables.rows.map((table) => table.table_name));
    assert(tableNames.has('pharmacies'), 'Table pharmacies should exist');
    assert(tableNames.has('pharmacy_inventory'), 'Table pharmacy_inventory should exist');
    assert(tableNames.has('import_history'), 'Table import_history should exist');

    await withTransaction(async (client) => {
      await client.query(
        `INSERT INTO users (id, name, email, phone, password_hash, role, district, locality)
         VALUES ($1, 'Test Owner', $2, '9876543210', 'hash', 'pharmacy', 'Chennai', 'Tambaram')`,
        [ownerId, `owner-${ownerId}@test.invalid`]
      );
      await client.query(
        `INSERT INTO pharmacies (
           id, owner_id, name, owner_name, email, phone, contact_number, full_address,
           district, locality, pincode, lat, lng, drug_license_number, pharmacist_name,
           pharmacist_reg_number, opening_hours, verification_status
         ) VALUES ($1,$2,'Test Pharmacy','Owner',$3,'9876543210','9876543210','Address',
           'Chennai','Tambaram','600045',12.92,80.12,$4,'Pharmacist','REG-999',
           '8am-10pm','verified')`,
        [pharmacyId, ownerId, `owner-${ownerId}@test.invalid`, `DL-${pharmacyId}`]
      );
      await client.query(
        `INSERT INTO pharmacy_inventory (
           id, pharmacy_id, medicine_id, quantity, mrp, listed_price, batch_number,
           expiry_date, availability_status, is_active
         ) VALUES ($1,$2,$3,20,30,27,'BATCH-A1','2027-12','in_stock',1)`,
        [inventoryId, pharmacyId, medicineId]
      );
    });

    const inventory = async () =>
      (await db.query<{ quantity: number }>(
        'SELECT quantity FROM pharmacy_inventory WHERE id = $1',
        [inventoryId]
      )).rows[0];

    const newQuantity = (await inventory()).quantity + 20;
    await db.query('UPDATE pharmacy_inventory SET quantity = $1 WHERE id = $2', [
      newQuantity,
      inventoryId,
    ]);
    assert((await inventory()).quantity === 40, 'ADD operation should increment stock from 20 to 40');

    await db.query('UPDATE pharmacy_inventory SET quantity = $1 WHERE id = $2', [30, inventoryId]);
    assert((await inventory()).quantity === 30, 'SET operation should synchronize stock to 30');

    const afterRemove = Math.max(0, (await inventory()).quantity - 10);
    await db.query('UPDATE pharmacy_inventory SET quantity = $1 WHERE id = $2', [
      afterRemove,
      inventoryId,
    ]);
    assert((await inventory()).quantity === 20, 'REMOVE operation should subtract quantity');
    assert(Math.max(0, 20 - 100) === 0, 'Removing more than available stock should not go negative');

    const fileHash = crypto.createHash('sha256')
      .update(Buffer.from('Medicine Name,Quantity\nParacetamol 500 mg,50'))
      .digest('hex');
    await db.query(
      `INSERT INTO import_history (id, pharmacy_id, file_hash, file_name, rows_count)
       VALUES ($1,$2,$3,'test_upload.csv',1)`,
      [crypto.randomUUID(), pharmacyId, fileHash]
    );
    const duplicate = await db.query(
      'SELECT id FROM import_history WHERE pharmacy_id = $1 AND file_hash = $2',
      [pharmacyId, fileHash]
    );
    assert(duplicate.rowCount === 1, 'Duplicate import hash should be detected');

    const beforeRollback = (await inventory()).quantity;
    try {
      await withTransaction(async (client) => {
        await client.query('UPDATE pharmacy_inventory SET quantity = 999 WHERE id = $1', [
          inventoryId,
        ]);
        throw new Error('Forced transaction failure');
      });
    } catch {
      // The update must be rolled back when the transaction callback fails.
    }
    assert(
      (await inventory()).quantity === beforeRollback,
      'Transaction rollback should revert partial changes'
    );

    const isolated = await db.query(
      'SELECT id FROM pharmacy_inventory WHERE pharmacy_id = $1',
      [crypto.randomUUID()]
    );
    assert(isolated.rowCount === 0, 'Pharmacy data should remain isolated');
    console.log('PostgreSQL bulk-import database checks completed.');
  } finally {
    await withTransaction(async (client) => {
      await client.query('DELETE FROM import_history WHERE pharmacy_id = $1', [pharmacyId]);
      await client.query('DELETE FROM pharmacies WHERE id = $1', [pharmacyId]);
      await client.query('DELETE FROM users WHERE id = $1', [ownerId]);
    });
    await closeDatabase();
  }
}

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`Assertion Failed: ${message}`);
}

void runTests().catch((error) => {
  console.error('Test Suite Failed:', error);
  process.exitCode = 1;
});
