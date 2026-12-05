# DEVIGUARD Technologies Ltd

**Every Device. One Identity. Greater Protection.**

Deviguard is a Rwanda-first device identity and ownership-verification product. This repository now contains a full-stack MVP: a React frontend, a FastAPI service, and a PostgreSQL-backed registry intended for Aiven.

## What works

- Public device check by IMEI or serial number. Responses disclose only a status and check time; owner details and report notes remain private.
- Email/password account creation and sign-in using short-lived bearer tokens.
- Authenticated device registration and private device lists.
- Owner-submitted theft reports that stay under review until an administrator confirms or rejects them.
- Restricted administrator endpoints for reviewing reports. New administrators are provisioned from the backend CLI, never through public registration.
- SQLAlchemy models and Alembic migrations for PostgreSQL.

An unconfirmed report is not shown as a confirmed theft in public checks. A “no confirmed theft report” result is not proof of ownership, legitimacy, or a guarantee about a device. Deviguard does not track device location.

## Run locally

Requirements: Python 3.11+, Node.js 20.19+ (or 22.12+), npm, and a PostgreSQL database. The configured Aiven database can be used after rotating the credential that was shared in chat.

### Start the API

From the repository root:

```bash
cd backend
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` and set `DATABASE_URL` to the **rotated** Aiven connection URL, including `sslmode=require`. The backend accepts Aiven's `postgres://` URL and selects the psycopg driver. Percent-encode any reserved characters in the new password before placing it in the URL. Replace `JWT_SECRET_KEY` with a fresh random value (for example, `openssl rand -hex 32`). Never commit `.env` or paste database credentials into source files, issues, or pull requests.

Apply the schema and start the API:

```bash
alembic upgrade head
uvicorn app.main:app --reload
```

The API is at `http://localhost:8000`; interactive API documentation is at `http://localhost:8000/docs`. To provision an administrator account:

```bash
python -m app.cli create-admin --email admin@example.com
```

The command prompts for a password and does not print it.

### Start the frontend

In another terminal from the repository root:

```bash
npm install
npm run dev
```

During local development, the frontend sends API requests to the same origin and Vite proxies `/api/...` to `http://localhost:8000` without changing the route path. To use another API origin or bypass the development proxy, create a root `.env.local` with `VITE_API_BASE_URL=https://your-api.example`; restart Vite after changing it. The production frontend build can be checked with `npm run build`.

### Run tests

```bash
cd backend
source .venv/bin/activate
python -m pytest
```

Backend tests use an isolated in-memory SQLite database and do not touch the Aiven database.

## Render preview deployments

`render.yaml` defines one Docker web service that builds the React app and serves it from FastAPI on the same origin. Automatic Render preview environments are enabled for pull requests, so each PR can have a temporary, interactive full-stack URL.

To enable previews, connect the GitHub repository to Render and create the service from the Blueprint. Set `DATABASE_URL` in the Render environment to the **rotated** Aiven URL with `sslmode=require`; Render generates `JWT_SECRET_KEY`. If Render asks for environment values when creating a PR preview, provide the same `DATABASE_URL`. Preview registrations and reports will be written to the selected `defaultdb`, as requested. The database password previously shared in chat must be rotated before adding the secret to Render.

Once Render creates a PR preview, open the deployment link on the pull request to test the app. Preview services may take a short time to wake up on the free plan.

## API overview

All application routes are under `/api/v1`.

| Method | Route | Access |
| --- | --- | --- |
| `POST` | `/auth/register` | Public |
| `POST` | `/auth/login` | Public |
| `GET` | `/auth/me` | Signed in |
| `POST` | `/devices/check` | Public, minimal status only |
| `GET` / `POST` | `/devices` | Signed in, own devices |
| `POST` | `/devices/{device_id}/reports` | Signed in, own devices |
| `GET` | `/admin/reports` | Administrator |
| `PATCH` | `/admin/reports/{report_id}` | Administrator |

Administrators may move a report from `under_review` to `confirmed` or `rejected`, and from `confirmed` to `recovered`. The public checker only returns `clear`, `reported_stolen`, or `recovered`, with no device, owner, or report details.

## Technology

- React 19, TypeScript, Vite 8, and Lucide icons
- Python FastAPI, SQLAlchemy 2, Alembic, and PostgreSQL via psycopg
- Argon2 password hashes and signed bearer tokens

## Project structure

```text
backend/
  app/                 API routes, models, auth, and admin CLI
  migrations/          Alembic schema history
  tests/               API privacy, ownership, and workflow tests
Dockerfile             Build and serve the full-stack app
render.yaml            Render service and PR preview settings
src/
  components/          Account and device management UI
  lib/                 Typed backend client
  App.tsx              Public check and landing page
```

## MVP boundaries before production

The MVP does not yet include email verification or password recovery, ownership transfers, account deletion, multi-factor authentication, rate limiting, or institutional integrations. Before real public launch, configure production HTTPS and secrets, add abuse controls and account recovery, define retention and dispute procedures, and complete legal/privacy review for Rwanda's data-protection requirements. Keep institutional and government partnerships as future goals, not existing commitments.
