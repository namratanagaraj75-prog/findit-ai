# FindIt AI

FindIt AI is a lost-and-found web application designed to help people report lost or found items, browse public listings, and keep sensitive proof-of-ownership details separated from public data.

## Technology Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, `@supabase/supabase-js`
- **Backend:** Node.js (`^20.19.0` or `>=22.12.0`), Express 5, `@supabase/supabase-js`, `dotenv`
- **Database & Auth:** Supabase PostgreSQL (Row Level Security, column-level privileges, SQL views, and `SECURITY DEFINER` RPC functions) and Supabase Auth

## Project Structure

```text
findit-ai/
├── client/                         React + Vite + Tailwind CSS frontend
│   ├── .env.example                Frontend environment variable template
│   └── src/                        Pages, components, auth context, API helpers
├── server/                         Express API server
│   ├── .env.example                Backend environment variable template
│   ├── config/                     Supabase client configuration (publishable key only)
│   ├── controllers/                HTTP request handlers
│   ├── database/migrations/        PostgreSQL schema, RLS policies, view, and RPCs
│   ├── middleware/                 Auth verification, 404, and error handling
│   ├── routes/                     API route definitions
│   ├── services/                   Validation and report persistence/query logic
│   └── tests/                      Backend unit and HTTP tests (node:test)
└── package.json                    Root helper scripts
```

## Current Implementation Status

### Implemented
- **Authentication:** Supabase email/password sign-up, sign-in, session restoration, sign-out, and `GET /api/auth/me` JWT verification (`requireAuth` middleware).
- **Lost & Found Item Reporting:**
  - `POST /api/reports/lost` and `POST /api/reports/found` (authenticated).
  - Derives `owner_id` from the verified Supabase JWT on the backend; rejects client-supplied ownership or status overrides.
  - Inserts reports initially as `draft` in `public.item_reports`, stores private ownership details separately in `public.report_private_details`, and publishes via `public.publish_report(uuid)`.
  - Active Report Lost (`/report-lost`) and Report Found (`/report-found`) forms with client/server validation, loading states, and sign-in gating.
- **Public Browsing:**
  - `GET /api/reports` (unauthenticated) querying `public.public_item_listings` and returning only public-safe columns.
  - Supports `reportType` (`lost` / `found`), `category`, `search` (title and public description), and `page` / `limit` pagination.
  - Connected Browse Items page (`/browse`) with filters, search, pagination, and loading/empty/error states.
- **Health Check:** `GET /api/health`.

### Not Yet Implemented
- **Image Uploads:** `report_photos` metadata and `item-photos-private` private Storage upload/delete flows are defined in SQL but not yet wired in the API or UI.
- **AI Matching:** Automated image and description matching agents (`server/agents/`) are planned and not implemented yet.
- **Ownership Verification & Recovery:** Claim submission, private verification checks, and hand-off coordination workflows are not implemented yet.
- **Report Management UI:** Viewing, editing, or withdrawing a user's own reports or drafts is not implemented yet.
- **Deployment:** Production deployment configuration (e.g., Google Cloud Run) is not configured yet.

## Environment Variables

Do **not** commit `.env`, `.env.local`, or `server/.env`, and never place Supabase secret or service-role keys in the frontend or normal user flows.

### Backend (`server/.env`)
Copy `server/.env.example` to `server/.env`:
- `SUPABASE_URL` — Your Supabase project URL (`https://<project-ref>.supabase.co`).
- `SUPABASE_PUBLISHABLE_KEY` — Your Supabase publishable key (`sb_publishable_...`).
- `PORT` *(optional)* — Express server port (defaults to `3000`).

### Frontend (`client/.env.local`)
Copy `client/.env.example` to `client/.env.local`:
- `VITE_SUPABASE_URL` — Same Supabase project URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Same Supabase publishable key (`sb_publishable_...`).

## Setup & Local Development

1. **Apply the database migration:**
   Run `server/database/migrations/001_initial_schema.sql` against your Supabase PostgreSQL database.
   In your Supabase project's Authentication URL settings, add `http://localhost:5173` to the allowed redirect URLs if using email confirmation.

2. **Install dependencies:**
   ```sh
   npm --prefix client install
   npm --prefix server install
   ```

3. **Configure environment files:**
   Create `server/.env` from `server/.env.example` and `client/.env.local` from `client/.env.example`.

4. **Run the development servers** (in separate terminals):
   ```sh
   npm run dev:server
   npm run dev:client
   ```
   Vite runs on `http://localhost:5173` and proxies `/api` requests to Express at `http://localhost:3000`.

## Verification Commands

- **Run backend tests:**
  ```sh
  node --test server/tests/report.test.js
  ```
- **Build frontend for production:**
  ```sh
  npm run build:client
  ```
