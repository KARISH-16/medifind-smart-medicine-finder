# MediFind – Smart Medicine Availability Finder

**Tagline:** *Find Your Medicine. Find Your Pharmacy. Save Your Time.*

MediFind is a full-stack, responsive healthcare web application built to help patients and caregivers locate real-time medicine stock across verified pharmacies in Tamil Nadu, India, while empowering pharmacy owners with live inventory management and enabling administrators to verify pharmacy credentials and monitor platform demand.

---

## Architecture & Persistent Storage

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons, and Google Maps Platform (`@vis.gl/react-google-maps`).
- **Backend**: Node.js + Express (`server.ts`) serving authenticated REST APIs, Server-Sent Events (`GET /api/events`) for live homepage statistics and cross-dashboard updates, and local document storage.
- **Database**: Persistent local **SQLite** via `better-sqlite3` stored at `server/database/medifind.sqlite` (configurable via `MEDIFIND_DB_PATH`) with WAL journaling, foreign key enforcement (`PRAGMA foreign_keys = ON`), atomic ACID transactions, and automatic pre-migration database backups.
- **Database Tables**:
  `users`, `pharmacies`, `medicines`, `pharmacy_inventory`, `inventory_update_history`, `medicine_requests`, `request_responses`, `saved_medicines`, `saved_pharmacies`, `notifications`, `complaints`, `search_query_logs`, `user_recent_searches`, `reservation_history`, and `schema_migrations`.

---

## Key Capabilities

### 1. Public Homepage & Live Statistics
- **Strict Pre-Login Access Control**: Unauthenticated visitors see the public homepage, live platform statistics (`Verified Pharmacies` and `Verified In-Stock Listings` queried directly from SQLite), and separate Customer / Pharmacy / Administrator login and registration portals.
- **Real-Time Counters**: Homepage statistics exclude unverified, suspended, or rejected pharmacies, deactivated inventory listings, zero-quantity rows, and expired medicine batches. Updates propagate via Server-Sent Events (`/api/events`) and polling.

### 2. Customer / Patient Experience
- **Dedicated Customer Authentication**: Email/password registration and login (`bcryptjs` password hashing + `HttpOnly` JWT cookies), password update, and profile/location preferences isolated to the signed-in customer.
- **GPS & Radius Search**: Uses `navigator.geolocation` (distinguishing permission denied, timeout, unavailable, and unsupported states cleanly without hardcoded overrides), manual Tamil Nadu district/locality selection across all 38 districts, and preset/custom radius filters (`1, 3, 5, 10, 15, 25 km` or custom km) powered by SQLite + Haversine distance sorting.
- **Detailed Search Listings**: Displays Medicine/Brand/Generic names, Strength, Composition, Dosage Form, Pharmacy Name & Full Address, Available Quantity, Stock Status, Listed Price & MRP, Distance, and Last Updated timestamp.
- **Google Maps & Directions**: Interactive 2D Google Maps view (`AdvancedMarker` + `InfoWindow`) and driving/walking routes (`Route.computeRoutes`), plus phone (`tel:`) and WhatsApp (`wa.me`) links.
- **Requests & Saved Items**: Submit medicine availability requests with optional prescription upload, cancel pending requests, bookmark medicines/pharmacies, and lodge grievances.

### 3. Pharmacy Owner Experience
- **Dedicated Pharmacy Owner Portal**: Separate login and registration capturing Drug License Number (Form 20/21), Registered Pharmacist credentials, GPS coordinates, and private license upload (`pending` until admin approval).
- **Strict Ownership Isolation**: All inventory, stock history, request responses, and profile actions verify `owner_id = authenticated_user.id` on the Express server.
- **Persistent Inventory Engine**: Add medicines from the master catalogue or create custom medicines, adjust stock quantities atomically with audit trail logging in `inventory_update_history`, deactivate listings, reply to patient inquiries, and edit pharmacy details.

### 4. Administrator Oversight
- **First-Run Setup & Role Protection**: When no administrator account exists yet and `ADMIN_PASSWORD` is unset, visit `/admin` (Administrator Sign In) to create the primary administrator account once. Optionally set `ADMIN_EMAIL` / `ADMIN_PASSWORD` via environment variables.
- **Verification & Oversight**: Inspect uploaded license documents securely, approve/reject pending pharmacies, suspend/reactivate accounts, manage the master medicine catalogue, monitor live SQLite search logs, and resolve patient complaints.

---

## Prerequisites

- **Node.js** 20+ (Node 22+ recommended for native TypeScript execution on `npm start`)
- **Google Cloud** project with **Maps JavaScript API** and **Routes API** enabled (optional for interactive Google Maps & routing)

---

## Environment Variables

Copy `.env.example` to `.env` if customizing locally:

```env
PORT=3000
MEDIFIND_DB_PATH="server/database/medifind.sqlite"
JWT_SECRET="replace-with-a-long-random-secret"
VITE_GOOGLE_MAPS_API_KEY="your-google-maps-browser-api-key"
# Optional bootstrap administrator credentials:
# ADMIN_EMAIL="admin@example.com"
# ADMIN_PASSWORD="strong-admin-password"
```

---

## Local Development & Production Start

```bash
# Install dependencies
npm install

# Start unified Express + Vite dev server on port 3000
npm run dev

# Type-check with TypeScript
npm run lint

# Build production frontend bundle
npm run build

# Start production server on port 3000
npm start
```

The application and Express API run together on `http://localhost:3000`. In development, `vite.config.ts` also configures `/api` proxying to `http://localhost:3000` if running standalone Vite.
