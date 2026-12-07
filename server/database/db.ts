import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { runMigrations } from './migrations.ts';
import { seedDatabase } from './seed.ts';

const DEFAULT_DB_PATH = path.resolve(process.cwd(), 'server', 'database', 'medifind.sqlite');
const DEFAULT_TEST_DB_PATH = path.resolve(process.cwd(), 'server', 'database', 'medifind_test.sqlite');

let dbInstance: Database.Database | null = null;

export function isTestMode(): boolean {
  return process.env.MEDIFIND_TEST_MODE === 'true' || process.env.NODE_ENV === 'test';
}

export function getDatabasePath(): string {
  if (isTestMode()) {
    const testPath = process.env.MEDIFIND_TEST_DB_PATH?.trim() || DEFAULT_TEST_DB_PATH;
    return path.resolve(testPath);
  }
  const customPath = process.env.MEDIFIND_DB_PATH?.trim();
  if (customPath) {
    return path.resolve(customPath);
  }
  return DEFAULT_DB_PATH;
}

export function getDb(): Database.Database {
  if (!dbInstance) {
    return initDatabase();
  }
  return dbInstance;
}

export function initDatabase(): Database.Database {
  if (dbInstance) {
    return dbInstance;
  }

  const dbPath = getDatabasePath();
  const dbDir = path.dirname(dbPath);
  fs.mkdirSync(dbDir, { recursive: true });

  const isTest = isTestMode();
  try {
    const dbExisted = fs.existsSync(dbPath) && fs.statSync(dbPath).size > 0;
    const db = new Database(dbPath);

    // Configure SQLite pragmas: WAL mode + strict Foreign Key enforcement
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    db.pragma('busy_timeout = 5000');

    runMigrations(db, dbPath, dbExisted);
    seedDatabase(db);

    dbInstance = db;
    return dbInstance;
  } catch (err) {
    if (isTest) {
      dbInstance = null;
      console.error(`CRITICAL: Test database initialization failed at ${dbPath}. Strictly refusing to fall back to production.`);
      throw new Error(`Test database initialization failed for ${dbPath}: ${(err as any)?.message}. Halting to prevent production fallback.`);
    }
    throw err;
  }
}

export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
