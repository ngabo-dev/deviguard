# DEVIGUARD Technologies Ltd

**Every Device. One Identity. Greater Protection.**

Deviguard is a Rwanda-first device identity and ownership-verification product. This repository now contains a full-stack MVP: a React frontend, a FastAPI service, and a PostgreSQL-backed registry intended for Aiven.

## What works

- Public device check by IMEI or serial number. Responses disclose only a status and check time; owner details and report notes remain private.
- Email/password account creation and sign-in using short-lived bearer tokens.
- Authenticated device registration and private device lists.
- Owner-submitted theft reports that stay under review until an administrator confirms or rejects them.
- Role-based staff access: system administrators manage staff accounts, case reviewers process reports, device registrars add devices to owner accounts, and read-only auditors inspect reports.
- System administrators can create staff accounts with one-time temporary passwords and assign or change roles. New staff must set a personal password before using their role's permissions.
- Restricted administrator endpoints for reviewing reports. The first system administrator is provisioned from the backend CLI; public registration always creates a regular owner account.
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

## Render deployment

`render.yaml` defines one Docker web service that builds the React app and serves it from FastAPI on the same origin. Deploy it from the Render Blueprint dashboard, connected to the `main` branch.

Set `DATABASE_URL` in the Render environment to the **rotated** Aiven URL with `sslmode=require`; Render generates `JWT_SECRET_KEY`. The database password previously shared in chat must be rotated before adding the secret to Render.

Render Hobby workspaces do not support automatic PR preview environments. The deployed service provides a live app URL for changes merged to `main`; automatic per-PR URLs require a Render workspace plan that supports preview environments. A separate persistent staging service is another option, but test registrations and reports will be written to the configured `defaultdb`.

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

System administrators and case reviewers may move a report from `under_review` to `confirmed` or `rejected`, and from `confirmed` to `recovered`. Read-only auditors can list reports but cannot change them. Device registrars can add devices to an existing owner's account but cannot view or review reports. The public checker only returns `clear`, `reported_stolen`, or `recovered`, with no device, owner, or report details.

The staff roles are enforced by the API, not just hidden in the interface:

| Role | Permissions |
| --- | --- |
| `system_admin` | Create staff accounts, assign roles, review reports, and register devices for owners |
| `case_reviewer` | View report queues and confirm, reject, or mark reports recovered |
| `device_registrar` | Register devices to existing owner accounts |
| `read_only_auditor` | Read report records without changing them |
| `owner` | Manage their own device records and submit theft reports |

Use `python -m app.cli create-admin --email admin@example.com` to create the first system administrator. Sign in as that administrator and use **My account → User and role management** to create staff accounts. The generated temporary password is shown once; share it with the staff member securely. They must change it at first sign-in. Never create staff through the public registration form.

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
