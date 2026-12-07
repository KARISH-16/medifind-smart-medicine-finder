import 'dotenv/config';
import { closeDatabase, initDatabase } from './db.ts';
import { ensureDocumentBucket } from '../utils/supabaseStorage.ts';

async function initializeAndSeed(): Promise<void> {
  await initDatabase();
  await ensureDocumentBucket();
  console.log('PostgreSQL schema initialized and reference seed verified.');
  await closeDatabase();
}

void initializeAndSeed().catch((error) => {
  console.error(
    'Database initialization failed:',
    error instanceof Error ? error.message : String(error)
  );
  process.exitCode = 1;
});
