# SalonSuite — Salon & Spa Management

Phase 1 delivery: a production-shaped **React + Spring Boot** workspace for a multi-branch salon,
with a premium sign-in experience and a conflict-aware, multi-stylist appointment desk.

![Sign in](frontend/shots/01-login.png)

![Appointments](frontend/shots/02-appointments.png)

---

## What Phase 1 delivers

| Area | Delivered |
| --- | --- |
| **Authentication** | Email/password sign-in, BCrypt hashing, short-lived JWT access token, rotating refresh token in an `HttpOnly` cookie, silent session restore, sign-out revocation, role-aware UI |
| **Appointment desk** | Day calendar with one column per stylist, 15-minute slot grid, branch opening hours, live “now” line, weekly-off columns, holiday banner, stylist filter, keyboard day navigation |
| **Booking** | Click any empty slot (or **New appointment**) to book; client search / quick client creation / walk-in guests; multi-service bookings with duration + pricing; discount; booking source; server-side conflict, closing-hours and closed-day validation |
| **Appointment lifecycle** | Detail drawer with services, totals, notes and audit trail; Confirm → Check in → Complete → No-show → Cancel; delete (manager+); completed visits counted on the client |
| **Schedule settings** | Branch opening days, per-stylist weekly offs, one-off holidays, and staff branch transfers — all from the appointment page |
| **Exports** | Excel-ready CSV of the day register, and a print-optimised appointment register (browser print → PDF) |
| **Multi-branch** | Owner sees every branch and can switch; managers/reception are scoped to their branch on the server, not just in the UI |
| **Foundation** | Role-based method security, validation, centralised error envelope, DTO boundaries, seeded demo data, API docs, integration tests |

The remaining modules (masters, billing/accounting, payroll, reports) are visible in the navigation
with an explicit **Soon** badge and a roadmap page — so the client can see the delivery plan without
being shown fake screens.

---

## Demo accounts

| Role | Email | Password | Scope |
| --- | --- | --- | --- |
| Owner | `admin@salonsuite.app` | `Admin@123` | All branches |
| Manager | `manager@salonsuite.app` | `Manager@123` | Koregaon Park |
| Reception | `reception@salonsuite.app` | `Reception@123` | Koregaon Park |
| Manager | `baner@salonsuite.app` | `Manager@123` | Baner |

Demo data seeds automatically on first start: **3 branches, 18 team members, 20 services, 10 clients**
and a full day of appointments in every status.

---

## Tech stack

**Backend** — Java 21 · Spring Boot 3.4 · Spring Security 6 · Spring Data JPA · H2 (dev) / PostgreSQL (prod-ready config) · JJWT · Bean Validation · springdoc OpenAPI · Maven

**Frontend** — React 19 · TypeScript · Vite 6 · React Router 7 · date-fns · lucide-react · hand-built design system (no heavyweight UI kit)

---

## Run it locally

Prerequisites: **Java 21**, **Maven 3.9+**, **Node 20+**.

```bash
# 1 — API on http://localhost:8080
cd backend
mvn spring-boot:run

# 2 — Web app on http://localhost:5173 (proxies /api to :8080)
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>, sign in with the demo owner account, or press **Sign in with demo account**.

- API docs: <http://localhost:8080/swagger-ui.html>
- H2 console (dev): <http://localhost:8080/h2-console> — JDBC URL `jdbc:h2:file:./data/salonsuite`
- Backend tests: `cd backend && mvn test`
- Frontend type-check: `cd frontend && npx tsc --noEmit`
- Production bundle: `cd frontend && npm run build`

### Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8080` | API port |
| `DB_URL` | `jdbc:h2:file:./data/salonsuite;MODE=PostgreSQL;…` | JDBC URL |
| `DB_USERNAME` / `DB_PASSWORD` | `sa` / empty | Database credentials |
| `DB_DRIVER` | `org.h2.Driver` | Use `org.postgresql.Driver` with Postgres |
| `JWT_SECRET` | dev-only default | **Set a 32+ byte secret in production** |
| `JWT_ACCESS_MINUTES` | `60` | Access-token lifetime |
| `JWT_REFRESH_DAYS` | `14` | Refresh-token lifetime |
| `JWT_SECURE_COOKIE` | `false` | Set `true` behind HTTPS |
| `CORS_ORIGINS` | localhost dev origins | Comma-separated allowlist |
| `DEMO_SEED` | `true` | Seed demo data on an empty database |

For PostgreSQL, set the variables above and switch `JPA_DDL_AUTO` to `validate` once schema
migrations (Flyway) are introduced before go-live.

---

## Project structure

```
salon-suite/
├── backend/
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/salonsuite/
│       │   ├── appointment/      # Appointment aggregate, service, controller, conflict rules
│       │   ├── auth/             # Login / refresh / logout, refresh-token persistence
│       │   ├── branch/           # Multi-branch model + branch endpoints
│       │   ├── catalog/          # Services catalogue
│       │   ├── common/           # Base entity, API exception, global error envelope
│       │   ├── customer/         # Client search & quick create
│       │   ├── employee/         # Stylists, skills, weekly offs, transfers
│       │   ├── schedule/         # Branch opening days + holidays
│       │   ├── security/         # JWT filter, branch scoping, CORS, method security
│       │   ├── seed/             # Idempotent demo data
│       │   └── user/             # Accounts & roles
│       └── test/java/…           # MockMvc integration tests
└── frontend/
    ├── src/
    │   ├── components/           # Modal, drawer, avatar, badges, confirm dialog…
    │   ├── features/appointments # Calendar board, booking modal, drawer, schedule settings
    │   ├── layouts/AppShell.tsx  # Sidebar, top bar, branch switcher
    │   ├── lib/                  # API client, auth context, workspace, formatters, toasts
    │   ├── pages/                # Login, appointments, roadmap
    │   └── index.css             # Design tokens + all component styles
    └── scripts/                  # Sandbox-only static build + preview helpers
```

---

## API surface (Phase 1)

| Method | Endpoint | Notes |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Returns access token + user, sets refresh cookie |
| `POST` | `/api/auth/refresh` | Rotates refresh token, returns new access token |
| `POST` | `/api/auth/logout` | Revokes refresh token, clears cookie |
| `GET` | `/api/auth/me` | Current user, role and branch |
| `GET` | `/api/branches` | Branches visible to the signed-in user |
| `GET` | `/api/employees?branchId=` | Stylists, skills, weekly offs |
| `PATCH` | `/api/employees/{id}/branch` | Branch transfer (manager+) |
| `PUT` | `/api/employees/{id}/weekly-off` | Per-stylist off days (manager+) |
| `GET` | `/api/services` | Service catalogue |
| `GET` | `/api/customers?q=&branchId=` | Client search / recent clients |
| `POST` | `/api/customers` | Quick client creation |
| `GET` | `/api/schedule?branchId=` | Opening days + holidays + per-stylist offs |
| `PUT` | `/api/schedule/weekly-off` | Branch opening days (manager+) |
| `POST/DELETE` | `/api/schedule/holidays…` | Holiday management (manager+) |
| `GET` | `/api/appointments?branchId=&from=&to=` | Day/range register |
| `GET` | `/api/appointments/summary?branchId=&date=` | KPI summary |
| `POST` | `/api/appointments` | Create booking (conflict-aware) |
| `PUT` | `/api/appointments/{id}` | Reschedule / edit |
| `PATCH` | `/api/appointments/{id}/status` | Confirm, check-in, complete, cancel, no-show |
| `DELETE` | `/api/appointments/{id}` | Delete (manager+) |

Errors use a single envelope: `{ timestamp, status, error, code, message, path, fieldErrors? }`.

---

## Security model

- **Passwords** — BCrypt (strength 10), never returned by the API.
- **Access tokens** — HS256 JWT, 60 minutes, sent as `Authorization: Bearer …`; the SPA keeps it in
  memory/localStorage and transparently refreshes on `401`.
- **Refresh tokens** — 48-byte random values, stored **SHA-256 hashed** in the database, delivered in
  an `HttpOnly`, `SameSite=Lax` cookie scoped to `/api/auth`, rotated on every refresh. Reuse of a
  consumed token is rejected.
- **Authorization** — URL-level authentication plus `@PreAuthorize` for manager-only operations.
  Branch scoping is enforced in `BranchAccess` on every branch-bound read/write, so a manager cannot
  query another branch by editing a request.
- **Validation & errors** — Jakarta Validation on request records; a global handler prevents stack
  traces reaching the client.
- **CORS** — explicit origin allowlist with credentials; CSRF disabled only because the API is
  stateless JWT + SameSite cookie.
- **Secret hygiene** — no production secret in source; the dev default is documented and overridable.

---

## Data model (Phase 1)

```
Branch 1─* Employee *─* SalonService
  │ 1─* Holiday
  │ 1─* Appointment *─1 Customer
  │        │ 1─* AppointmentItem *─1 SalonService
  └─* User
```

`Employee.weeklyOffDays` and `Branch.weeklyOffDays` are day-of-week sets. Appointments store a
snapshot of service name, price and duration so historic bills never change. Overlap validation
ignores cancelled / no-show appointments and is enforced for every create and reschedule.

---

## Requirement coverage & roadmap

| Client requirement | Phase | Status |
| --- | --- | --- |
| 1-A Appointment page & features | 1 | ✅ Day board, booking, statuses, filters |
| 1-B Holidays & weekly-off settings | 1 | ✅ Branch + per-stylist |
| 1-C Staff transfer between branches | 1 | ✅ From appointment page → settings |
| 1-D Appointment register | 1 | ✅ On-screen + printable register |
| 1-E Excel / PDF / print | 1 (partial) | ✅ CSV (Excel) + print/PDF via browser; native PDF service in reports phase |
| 2 Masters (clients, products, services, staff, debtors, suppliers, vouchers, rate list, GST rates) | 2 | ⏳ Navigation prepared |
| 3 Accounting (sales/purchases, registers, stock, ledgers, GST, Tally import, WhatsApp invoice, bill cancel) | 3 | ⏳ |
| 4 Employees (commission, salary, advice, business statements, loans/EMI, attendance, transfers) | 4 | ⏳ Transfers already live |
| 5 Reports (all 15 report families) | 5 | ⏳ |
| Inventory & supplier management | 3 | ⏳ |
| Multi-branch consolidation + per-branch views | 1 (foundation) | ✅ Server-side scoping, branch switcher |

The detailed phase-by-phase plan — including data model additions, integration decisions and open
questions for the client — lives in [`docs/ROADMAP.md`](docs/ROADMAP.md).

---

## Verification

- `backend`: 6 MockMvc integration tests covering login/401, role scoping (403 across branches),
  booking creation + overlap conflict (409), closed-day rejection, validation envelope, and refresh
  token rotation + reuse rejection — all green.
- `frontend`: strict TypeScript check, production bundle, and a headless-Chrome pass over the login,
  calendar, booking modal, appointment drawer, schedule settings and branch switcher with zero
  runtime exceptions.
- Captured screens in [`frontend/shots/`](frontend/shots).

### Sandbox note

This repository was built inside a restricted sandbox where Vite's esbuild service cannot spawn.
`scripts/build-static.cmd` and `scripts/preview-server.mjs` are verification helpers for that
environment only. On a normal machine use the standard `npm run dev` / `npm run build`.
`scripts/capture.mjs` drives headless Chrome over the DevTools protocol for regression screenshots.

### Demo data

The seed is **date-aware**: stylist weekly offs and holidays are chosen so the first calendar you
open is fully staffed and open, whichever weekday the database is first created on. Appointment
times are relative to the seed date. Delete `backend/data/` (or your configured database) and restart
to regenerate the demo.

If the project lives in a OneDrive-synced folder, the H2 file can be transiently locked by the sync
client, which makes H2 open read-only. Point the dev database outside the synced folder:

```powershell
$env:DB_URL = "jdbc:h2:file:C:/salonsuite-data/salonsuite;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE"
```

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `Database is read only` | Another instance is still running, or OneDrive holds a lock. Stop the other JVM, or move `DB_URL` outside OneDrive. |
| Port 8080 in use | `PORT=8081 mvn spring-boot:run` and update the Vite proxy target. |
| Port 5173 in use | Stop the other dev server; the script uses `--strictPort` on purpose. |
| Login returns 401 right after startup | The demo seed is still running; retry after a second. |
| Refresh cookie not stored | Use `localhost`/`127.0.0.1` over HTTP in dev; set `JWT_SECURE_COOKIE=true` only with HTTPS. |
| CORS error | Add your origin to `CORS_ORIGINS` (comma-separated). |

---

## Known limits / before go-live

1. **Migrations** — development uses Hibernate `ddl-auto=update`; add Flyway and `validate` for production.
2. **PDF service** — print-to-PDF works today; a server-rendered PDF pipeline belongs with the reports module.
3. **Notifications** — WhatsApp/SMS invoice delivery is Phase 3; no fake integrations are shipped.
4. **Audit** — appointment `createdBy` and timestamps are captured; a full audit log table is planned with accounting.
5. **Rate limiting / lockout** — recommended at the gateway or via Bucket4j before public exposure.
6. **Payments** — Phase 1 records amounts and statuses; payment capture and reconciliation arrive with billing.
7. **Demo card** — remove the “Client preview” block from the login screen (or gate it behind a build
   flag) before handing the production build to the salon team.
