import { Pool, type PoolClient, type QueryResult } from 'pg';
import { runMigrations } from './migrations.ts';
import { seedDatabase } from './seed.ts';

let pool: Pool | null = null;
let initializationPromise: Promise<Pool> | null = null;

export function isTestMode(): boolean {
  return process.env.MEDIFIND_TEST_MODE === 'true' || process.env.NODE_ENV === 'test';
}

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      'DATABASE_URL is required. Configure a Supabase PostgreSQL connection string before starting MediFind.'
    );
  }

  const sslRequired =
    process.env.PGSSLMODE === 'require' ||
    connectionString.toLowerCase().includes('sslmode=require');

  return new Pool({
    connectionString,
    max: Number(process.env.PGPOOL_MAX || 10),
    idleTimeoutMillis: Number(process.env.PGPOOL_IDLE_TIMEOUT_MS || 30000),
    connectionTimeoutMillis: Number(process.env.PGPOOL_CONNECTION_TIMEOUT_MS || 10000),
    ssl: sslRequired ? { rejectUnauthorized: false } : undefined,
  });
}

export function getDb(): Pool {
  if (!pool) {
    throw new Error('Database is not initialized. Call initDatabase() before handling requests.');
  }
  return pool;
}

export async function initDatabase(): Promise<Pool> {
  if (pool) return pool;
  if (initializationPromise) return initializationPromise;

  initializationPromise = (async () => {
    let newPool: Pool | null = null;
    try {
      newPool = createPool();
      await newPool.query('SELECT 1');
      await runMigrations(newPool);
      await seedDatabase(newPool);
      pool = newPool;
      return newPool;
    } catch (error) {
      if (newPool) {
        await newPool.end().catch(() => undefined);
      }
      throw new Error(
        `PostgreSQL initialization failed: ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      initializationPromise = null;
    }
  })();

  return initializationPromise;
}

export async function closeDatabase(): Promise<void> {
  if (pool) {
    const activePool = pool;
    pool = null;
    await activePool.end();
  }
}

export async function withTransaction<T>(
  operation: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getDb().connect();
  try {
    await client.query('BEGIN');
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function query<T extends Record<string, unknown> = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  return getDb().query<T>(text, params);
}
