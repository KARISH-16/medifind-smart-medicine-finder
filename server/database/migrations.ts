import fs from 'node:fs';
import path from 'node:path';
import type { Pool } from 'pg';

const MIGRATIONS = [
  {
    version: '001_postgresql_schema',
    description: 'Create MediFind PostgreSQL schema',
  },
];

export async function runMigrations(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      version TEXT,
      description TEXT,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await pool.query(`
    DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'schema_migrations_version_key'
      ) THEN
        ALTER TABLE schema_migrations ADD CONSTRAINT schema_migrations_version_key UNIQUE (version);
      END IF;
    END $$;
  `);

  for (const migration of MIGRATIONS) {
    const applied = await pool.query(
      'SELECT 1 FROM schema_migrations WHERE version = $1',
      [migration.version]
    );
    if (applied.rowCount) continue;

    const schemaPath = path.resolve(process.cwd(), 'server', 'database', 'postgres-schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8')
      .replace(/^\s*BEGIN\s*;\s*/i, '')
      .replace(/\s*COMMIT\s*;\s*$/i, '');

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(schemaSql);
      await client.query(
        'INSERT INTO schema_migrations (version, description) VALUES ($1, $2)',
        [migration.version, migration.description]
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
