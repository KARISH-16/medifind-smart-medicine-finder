# MediFind Deployment Guide

## 1. Supabase project

1. Create a Supabase project.
2. In Project Settings, open Database and note the project region.
3. Add only the team or environment IPs that require direct access if using a restricted network.

## 2. PostgreSQL connection

Use Supabase's pooled transaction or session connection string for Render.

Set `DATABASE_URL` to the complete URI, for example:

`postgresql://postgres:[password]@db.[project-ref].supabase.co:5432/postgres`

Set `PGSSLMODE=require`. Do not commit credentials.

Before the first deployment, run the idempotent schema and seed initializer locally or through a one-off Render shell:

```sh
npm ci
npm run db:init
```

The initializer reads the same `DATABASE_URL` and optional `ADMIN_EMAIL` / `ADMIN_PASSWORD` variables.

## 3. Schema initialization

The application executes `server/database/postgres-schema.sql` automatically at startup through `runMigrations()`. It is safe to restart:

- Existing tables are preserved with `CREATE TABLE IF NOT EXISTS`.
- Reference medicines use `ON CONFLICT (id)` and are not duplicated.
- Admin credentials are synchronized only when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set.

To initialize manually, use the Supabase SQL Editor to run `server/database/postgres-schema.sql`.

## 4. Migrating existing SQLite data

Back up the existing `server/database/*.sqlite*` file before migration. The application no longer reads SQLite in production.

Create a database migration tool that:

1. Reads each SQLite table in deterministic primary-key order.
2. Inserts records into PostgreSQL with `ON CONFLICT` rules.
3. Migrates parent tables before child tables.
4. Preserves foreign-key identifiers and timestamps.
5. Verifies row counts for every table after import.

Do not run a migration until the destination schema is initialized. Do not assume an empty Supabase database contains the existing SQLite data.

## 5. GitHub

```sh
git add .
git commit -m "Prepare MediFind for PostgreSQL deployment"
git push origin main
```

Never commit `.env`, uploaded files, database files, credentials, or secrets.

## 6. Render Web Service

Create a Render Web Service from the GitHub repository:

- Runtime: Node
- Build Command: `npm ci && npm run build`
- Start Command: `npm start`
- Health Check Path: `/health`
- Instance: a service with outbound access to Supabase

Recommended Render environment values:

```text
NODE_ENV=production
DATABASE_URL=<Supabase PostgreSQL connection string>
PGSSLMODE=require
JWT_SECRET=<random secret with at least 16 characters>
APP_URL=https://<service-name>.onrender.com
```

Render supplies `PORT`; the server uses it.

## 7. Render environment variables

Required:

- `NODE_ENV=production`
- `DATABASE_URL=<Supabase PostgreSQL URI>`
- `JWT_SECRET=<random secret of at least 16 characters>`
- `PGSSLMODE=require`

Optional:

- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `GEMINI_API_KEY`
- `APP_URL`
- `PGPOOL_MAX`
- `PGPOOL_IDLE_TIMEOUT_MS`
- `PGPOOL_CONNECTION_TIMEOUT_MS`

Set secrets in Render's Environment page, not in repository files.

## 8. File uploads

MediFind stores license and prescription documents in the private Supabase Storage bucket `medifind-documents`.

Required Render environment variables:

- `SUPABASE_URL=https://<project-ref>.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY=<service role key>`

The service role key is used only by server-side upload and signed-download operations. Never place it in `VITE_*` variables or frontend source.

The application creates the private bucket automatically during startup when the two variables are configured. Existing PostgreSQL fields continue to store paths such as:

- `pharmacy-licenses/<generated-file-name>`
- `prescriptions/<generated-file-name>`

Uploads are size/type constrained to 5 MB and PDF, PNG, JPG/JPEG, or WEBP. Download routes remain authenticated and authorized, then return short-lived signed URLs.

## 9. Deployment checks

After deployment:

1. Open `https://<service>.onrender.com/health`.
2. Verify customer registration and login.
3. Verify pharmacy registration and login.
4. Verify admin login.
5. Search the medicine catalogue.
6. Check nearby pharmacies and inventory.
7. Test customer requests, saved items, complaints, and notifications.
8. Test uploads only after persistent storage is configured.
9. Inspect tables in Supabase Table Editor.

## 10. Troubleshooting

- `DATABASE_URL is required`: configure the Supabase URI in Render.
- SSL or certificate errors: set `PGSSLMODE=require` and confirm the Supabase host is correct.
- Startup timeout: verify Render can reach Supabase and that the connection pool settings are not excessive.
- Duplicate or stale schema: inspect `schema_migrations` and rerun the idempotent startup migration.
- Migration failures: check foreign-key order and restore from the pre-migration backup if necessary.
