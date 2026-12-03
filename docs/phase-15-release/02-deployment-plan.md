# LankaTrade Solutions CRM — Deployment Plan (Local & Free-Tier Cloud)

**Version:** 1.0.0  
**Stack:** PostgreSQL 16 + Prisma ORM | Node.js / Express REST API | React / Vite Static SPA  

---

## 1. Environment Variables Matrix

### Backend (`backend/.env`)
| Variable | Local Development | Production (Cloud) | Notes |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | `development` | `production` | Enables strict stack-trace/detail suppression in `errorHandler` |
| `PORT` | `4000` | `10000` / `$PORT` | Provided automatically by Render / Railway |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/lankatrade_crm?schema=public` | Managed Postgres URI (`?sslmode=require`) | Neon or Supabase connection string |
| `JWT_SECRET` | 32+ char local string | 64-char cryptographically random secret | Never reuse dev secret in production |
| `JWT_EXPIRES_IN` | `8h` | `8h` | Session lifetime |
| `CORS_ORIGIN` | `http://localhost:5173` | `https://lankatrade-crm.vercel.app` | Comma-separated origin whitelist if multiple |
| `AI_PROVIDER` | `local` | `local` | Uses deterministic local template engine by default (`$0` cost) |
| `LLM_API_KEY` | `""` | Optional backend-only key | Leave empty for zero-cost offline mode |
| `LLM_MODEL` | `""` | Optional model ID | Ignored when `LLM_API_KEY` is unset |

### Frontend (`frontend/.env`)
| Variable | Local Development | Production (Cloud) | Notes |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `/api` | `https://lankatrade-api.onrender.com/api` | Points SPA to hosted Express backend |
| `VITE_APP_NAME` | `LankaTrade Solutions CRM` | `LankaTrade Solutions CRM` | Application title |
| `VITE_DEFAULT_CURRENCY` | `LKR` | `LKR` | Display formatting currency |

> **Security Rule:** Never place `JWT_SECRET`, `DATABASE_URL`, or `LLM_API_KEY` inside `frontend/.env` or any `VITE_*` variable.

---

## 2. Option A — Local Workstation Deployment (Docker Compose + Monorepo)

1. **Provision PostgreSQL 16 Container:**
   ```bash
   docker compose up -d
   ```
   Verify health:
   ```bash
   docker ps --filter name=lankatrade-postgres
   ```

2. **Install & Configure:**
   ```bash
   npm install
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

3. **Apply Prisma Schema & Seed Data:**
   ```bash
   npm --workspace=backend run prisma:generate
   npm --workspace=backend run prisma:migrate
   npm run prisma:seed
   ```

4. **Run Production-Compiled Build Locally:**
   ```bash
   npm run build
   # Backend serves compiled dist/index.js; Frontend serves dist/
   npm --workspace=backend run start
   npm --workspace=frontend run preview -- --port 5173
   ```

---

## 3. Option B — Free-Tier Cloud Deployment Blueprint

| Tier / Component | Recommended Free-Tier Provider | Purpose |
| :--- | :--- | :--- |
| **PostgreSQL 16 Database** | **Neon** (`neon.tech`) or **Supabase** | Serverless PostgreSQL with SSL (`sslmode=require`) |
| **Express REST Backend** | **Render** (Web Service) or **Railway** | Hosts compiled `backend/dist/index.js` |
| **React / Vite Frontend** | **Vercel** or **Render Static Site** / **Netlify** | Global CDN hosting for `frontend/dist` SPA with SPA rewrite rule |

### Step 1: Provision PostgreSQL (Neon / Supabase)
1. Create a PostgreSQL 16 project (`lankatrade_crm`).
2. Copy the pooled/direct connection URI with `?sslmode=require`.
3. From local CLI, run migrations & seed against the cloud `DATABASE_URL`:
   ```bash
   # PowerShell example
   $env:DATABASE_URL="postgresql://<user>:<pass>@<host>/lankatrade_crm?sslmode=require"
   npx --workspace=backend prisma migrate deploy
   npm run prisma:seed
   ```

### Step 2: Deploy Backend Service (Render / Railway)
- **Root Directory:** Repository root (or `backend` if configuring standalone build).
- **Build Command (from root):**
  ```bash
  npm install && npm --workspace=backend run prisma:generate && npm --workspace=backend run build
  ```
- **Start Command:**
  ```bash
  npm --workspace=backend run start
  ```
- **Environment Variables:** Set `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN=8h`, `CORS_ORIGIN=https://<your-frontend-domain>`, `AI_PROVIDER=local`.
- **Health Check Path:** `/api/health` (returns HTTP `200`).

### Step 3: Deploy Frontend Static SPA (Vercel / Render Static)
- **Root Directory:** `frontend` (or build from root with `--workspace=frontend`).
- **Build Command:**
  ```bash
  npm install && npm run build
  ```
- **Output Directory:** `dist`
- **Environment Variables:** `VITE_API_BASE_URL=https://<your-backend-domain>/api`, `VITE_DEFAULT_CURRENCY=LKR`.
- **SPA Rewrite Rule:** Route all non-file paths (`/*`) to `/index.html` with HTTP `200` (e.g., `vercel.json` rewrite) so deep links like `/leads` and `/companies/:id` reload cleanly.

---

## 4. Pre-Release Production Checklist & Backup Policy

1. **Rotate Secrets:** Ensure `JWT_SECRET` in cloud environment differs from `.env.example`.
2. **Verify CORS:** Confirm `CORS_ORIGIN` matches the exact HTTPS frontend domain (no trailing slash). Untrusted origins must receive `403 CORS_FORBIDDEN`.
3. **Database Backups:** Enable automated daily snapshots in Neon/Supabase or schedule `pg_dump` exports before running destructive schema changes.
4. **Post-Deploy Smoke Check:**
   - `GET https://<api-host>/api/health` -> HTTP `200`
   - Login at `https://<frontend-host>/login` as `kasun.admin@lankatrade.lk`
   - Confirm `/admin/audit-logs` loads and no console/network CORS errors occur.
