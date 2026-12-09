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
- **Deployment preparation:** Vercel and Railway configuration files, environment templates, and deployment instructions are included. The app has not been deployed.

## Environment Variables

Do **not** commit `.env`, `.env.local`, or `server/.env`, and never place Supabase secret or service-role keys in the frontend or normal user flows.

### Backend (`server/.env`)
Copy `server/.env.example` to `server/.env`:
- `SUPABASE_URL` — Your Supabase project URL (`https://<project-ref>.supabase.co`).
- `SUPABASE_PUBLISHABLE_KEY` — Your Supabase publishable key (`sb_publishable_...`).
- `CORS_ALLOWED_ORIGINS` — Comma-separated list of allowed frontend origins (e.g. `http://localhost:5173` locally, or `https://your-app.vercel.app` in production).
- `NODE_ENV` — `development` locally, `production` on Railway.
- `PORT` *(optional)* — Express server port (defaults to `3000`; Railway injects `PORT` automatically).

### Frontend (`client/.env.local`)
Copy `client/.env.example` to `client/.env.local`:
- `VITE_SUPABASE_URL` — Same Supabase project URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Same Supabase publishable key (`sb_publishable_...`).
- `VITE_API_BASE_URL` — Leave blank locally to use Vite's `/api` proxy; set to the Railway HTTPS origin (without a path) in Vercel, such as `https://your-service.up.railway.app`.
- `VITE_API_PROXY_TARGET` — Local Vite proxy target, normally `http://localhost:3000`; do not set this in Vercel.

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
   Vite runs on `http://localhost:5173` and proxies `/api` requests to the URL in `VITE_API_PROXY_TARGET` (normally `http://localhost:3000`).

## Deployment (Vercel + Railway + Supabase)

### 1. Supabase (Database & Auth)
1. Ensure `server/database/migrations/001_initial_schema.sql` has been applied to your Supabase database.
2. In **Authentication → URL Configuration**:
   - Set **Site URL** to your production Vercel URL (`https://your-app.vercel.app`).
   - Add **Redirect URLs**:
     - `https://your-app.vercel.app/**`
     - `http://localhost:5173/**` (for local development)

### 2. Backend on Railway (`server/`)
1. Create a new Railway service from your GitHub repository and set **Root Directory** to `server`.
2. `server/railway.json` configures:
   - Start command: `npm start`
   - Healthcheck path: `/api/health`
3. Set Railway environment variables:
   - `NODE_ENV=production`
   - `SUPABASE_URL=https://<project-ref>.supabase.co`
   - `SUPABASE_PUBLISHABLE_KEY=sb_publishable_...`
   - `CORS_ALLOWED_ORIGINS=https://your-app.vercel.app` (update once your Vercel domain is created)
4. Generate a public Railway domain (e.g. `https://your-api.up.railway.app`) and verify `GET https://your-api.up.railway.app/api/health` returns `200 OK`.

### 3. Frontend on Vercel (`client/`)
1. Import the GitHub repository in Vercel and set **Root Directory** to `client`.
2. Framework Preset: **Vite** (Build Command: `npm run build`, Output Directory: `dist`). `client/vercel.json` handles SPA client-side route rewrites to `/index.html`.
3. Set Vercel environment variables:
   - `VITE_SUPABASE_URL=https://<project-ref>.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...`
   - `VITE_API_BASE_URL=https://your-api.up.railway.app`
4. Deploy and confirm `CORS_ALLOWED_ORIGINS` on Railway and Supabase **Site URL / Redirect URLs** match the deployed Vercel URL.

## Verification Commands

- **Run backend tests:**
  ```sh
  npm --prefix server test
  ```
- **Build frontend for production:**
  ```sh
  npm run build:client
  ```
