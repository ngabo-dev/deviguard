# DEVIGUARD Technologies Ltd

**Every Device. One Identity. Greater Protection.**

Deviguard is a Rwanda-first device identity and ownership-verification product. This repository now contains a full-stack MVP: a React frontend, a FastAPI service, and a PostgreSQL-backed registry intended for Aiven.

## What works

- Staff-only dashboard workspaces for system administrators, case reviewers, device registrars, and read-only auditors.
- Staff register devices with the owner's name and phone number; owners do not create accounts or sign in.
- Staff record cases after an owner contacts a branch by phone/text or visits in person. Case reviewers and administrators process reports.
- Staff sign in using administrator-provisioned accounts and short-lived bearer tokens.
- Role-based access: system administrators manage staff accounts, case reviewers record and process cases, device registrars register devices, and auditors inspect reports without owner contact details.
- System administrators can create staff accounts with one-time temporary passwords and assign or change roles. New staff must set a personal password before using their role's permissions.
- Restricted staff endpoints for registering devices and recording/reviewing cases. The first system administrator is provisioned from the backend CLI; there is no public account registration.
- SQLAlchemy models and Alembic migrations for PostgreSQL.

An unconfirmed report is not shown as a confirmed theft in public checks. A “no confirmed theft report” result is not proof of ownership, legitimacy, or a guarantee about a device. Deviguard does not track device location.

The interface separates connected workflows from planned modules. Features labeled **Backend work required** are design-ready screens, not simulated functionality.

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

Device owners contact their nearest branch by phone/text or in person to register a device or report a case. The workspace is for authorized Deviguard staff only. The public device-status endpoint remains privacy-limited and does not reveal owner information.

## API overview

All application routes are under `/api/v1`.

| Method | Route | Access |
| --- | --- | --- |
| `POST` | `/auth/login` | Staff |
| `GET` | `/auth/me` | Staff |
| `POST` | `/devices/check` | Public, minimal status only |
| `POST` | `/admin/devices` | Administrator or device registrar |
| `POST` / `GET` | `/admin/reports` | Administrator, case reviewer, or registrar to record; administrator/reviewer/auditor to list |
| `PATCH` | `/admin/reports/{report_id}` | Administrator or case reviewer |

System administrators, case reviewers, and device registrars can record reports received by phone, text, or at a branch. Administrators and case reviewers may move a report from `under_review` to `confirmed` or `rejected`, and from `confirmed` to `recovered`. Read-only auditors can list report records but cannot change them and do not receive owner contact details. Device registrars record a device with its owner's name and phone number, and may intake cases without seeing the report queue. The public checker only returns `clear`, `reported_stolen`, or `recovered`, with no device, owner, or report details. Legacy owner accounts from earlier versions can no longer sign in; staff can add missing contact details to their old device records by re-registering the identifier after verifying the owner.

The staff roles are enforced by the API, not just hidden in the interface:

| Role | Permissions |
| --- | --- |
| `system_admin` | Create staff accounts, assign roles, review reports, and register devices |
| `case_reviewer` | Record incoming cases, view report queues, and confirm, reject, or mark reports recovered |
| `device_registrar` | Register devices with owner contact details |
| `read_only_auditor` | Read report records without changing them |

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
  App.tsx              Staff-only dashboard entry point
```

## MVP boundaries before production

The MVP does not yet include email verification or password recovery, ownership transfers, account deletion, multi-factor authentication, rate limiting, or institutional integrations. Before real public launch, configure production HTTPS and secrets, add abuse controls and account recovery, define retention and dispute procedures, and complete legal/privacy review for Rwanda's data-protection requirements. Keep institutional and government partnerships as future goals, not existing commitments.

## Backend work identified by the dashboard

The dashboard includes role-specific entry points for the next product increments. These require backend work before the frontend can enable them:

| Area | Backend capability needed |
| --- | --- |
| Account lifecycle | Email verification, invitation delivery, password reset, account activation/suspension, session revocation, MFA, and profile updates |
| Admin operations | Paginated/searchable user and device lists, account status changes, admin password reset, scoped device lookup, and operational metrics |
| Auditability | Append-only audit events for role changes, account/device creation, registry checks, report decisions, and exports; actor, target, time, and before/after fields |
| Case follow-up | Evidence attachments, status notifications, dispute/appeal workflow, and recovery confirmation |
| Ownership transfers | Transfer request states, buyer/seller consent, identity checks, dispute handling, and auditable ownership history |
| Device registry | Search/filter/pagination, device provenance, make/model metadata, duplicate resolution, bulk registration/import, and registration history |
| Notifications and support | Email/SMS delivery, in-app notifications, support requests, and delivery/retry tracking |
| Reporting and exports | Permission-scoped aggregate metrics, CSV exports, retention controls, and privacy-safe aggregation |

Use backend authorization as the source of truth for every capability. UI role visibility is convenience only; it is not an access-control boundary.
