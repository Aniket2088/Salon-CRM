# SalonSuite — delivery roadmap

Phase 1 (this repository) deliberately builds the **foundation** — authentication, role and branch
scoping, the appointment aggregate with conflict rules, and the design system — because every later
module depends on those primitives. This document maps the full client requirement list onto the
next delivery slices.

---

## Phase 1 — Foundation & appointments (delivered)

| # | Requirement | Delivered as |
| --- | --- | --- |
| 1-A | Appointment page and its features | Day board with stylist columns, 15-min slots, booking modal, status lifecycle, detail drawer, filters, KPIs |
| 1-B | Holiday & weekly-off settings | Branch opening days, per-stylist offs, one-off holidays (management modal) |
| 1-C | Staff transfer between branches | Team & transfers tab on the appointment page |
| 1-D | Appointment register | Printable day register + on-screen register data |
| 1-E | Excel / PDF / print | CSV download (opens in Excel) + print-optimised register (browser → PDF) |
| — | Login, menu, role-based access | JWT + rotating refresh cookie, branch scoping, role-aware navigation |
| — | Multi-branch consolidation | Branch switcher; server-side scoping; per-branch data |

**Foundation already prepared for later phases:** `Branch`, `User`/`Role`, `Customer`, `Employee`,
`SalonService`, `Appointment`, `AppointmentItem`, audit timestamps, DTO boundaries, validation and
error envelope, OpenAPI docs, seeded demo, integration tests.

---

## Phase 2 — Masters (2–3 weeks)

Scope: replace every “Soon” master screen with full CRUD, import/export and audit history.

| # | Requirement | Design notes |
| --- | --- | --- |
| 2-A | Clients | List already supported by search API; add 360° profile (visits, spend, notes, photos), merge duplicates, advance/credit balance |
| 2-B | Products | New `Product` aggregate: SKU, brand, category, purchase/sale price, GST rate, stock per branch, reorder level |
| 2-C | Services | Extend catalogue: category, duration, price, commission %, active per branch |
| 2-D | Employees | Add employment data, skills/service mapping (already modelled), shift templates, documents |
| 2-E | Debtors | Ledger accounts for credit clients; opening balance + statement generation |
| 2-F | Suppliers | `Supplier` + purchase history + payables |
| 2-G | Gift vouchers | `GiftVoucher` (code, amount, expiry, redeem history), redemption on invoice |
| 2-H | Service rate list | Branch-specific price lists with effective dates; rate card print/PDF |
| 2-I | GST rate changes | `TaxRate` table with effective-from dates; snapshot rate on invoice lines |
| 2-J | Export everywhere | Shared export service: CSV/XLSX (Apache POI), PDF (OpenPDF), print layouts |
| 2-K | Staff branch transfer history | Transfer log with effective date and audit trail (transfer endpoint exists) |

**Backend additions:** generic `MasterDataService` pattern, Apache POI, OpenPDF, specification-based
filtering, optimistic locking on masters.
**Frontend additions:** data-table primitives (sort, filter, paginate, bulk actions), master forms,
shared export menu.

---

## Phase 3 — Billing, accounting & inventory (3–4 weeks)

| # | Requirement | Design notes |
| --- | --- | --- |
| 3-A | Sales / purchase / billing entry | Invoice + line items, discount, GST split (CGST/SGST/IGST), payments (cash/card/UPI), partial payment; appointment → invoice conversion |
| 3-B | Registers | Sales, purchase, sales-return, purchase-return, outstanding — filterable, exportable |
| 3-C | Closing stock statement | Per branch, per product, valuation at cost/sale, stock movement ledger |
| 3-D | Ledgers | Client, debtor, supplier, stock, employee — opening balance, running balance, date range |
| 3-E | GST working | Output/input tax registers, GSTR-ready summaries, HSN/SAC mapping |
| 3-F | Tally import | Export XML/CSV in Tally Prime format (vouchers, ledgers, masters) behind a mapping UI |
| 3-G | Invoice via WhatsApp/SMS | Document service + provider adapters (WhatsApp Business API, SMS gateway), signed PDF link, delivery log |
| 3-H | Bill cancel code | Per-branch cancel codes, role check, cancellation register, stock/ledger reversal |
| 3-I | Exports | Shared Excel/PDF/print pipeline, invoice PDF template |

**Key aggregates:** `Invoice`, `InvoiceLine`, `Payment`, `Purchase`, `PurchaseLine`, `StockMovement`,
`LedgerEntry`, `TaxRate`, `CancelCode`.
**Integrations:** payment gateway (optional), WhatsApp/SMS provider, Tally export adapter.

---

## Phase 4 — Employees & payroll (2–3 weeks)

| # | Requirement | Design notes |
| --- | --- | --- |
| 4-A | Commission on service/product sales | Rule engine: per-employee %, per-service override, product category %, slabs; computed per invoice line |
| 4-B | Salary statement | Salary components, attendance-linked deductions, monthly statement per employee |
| 4-C | Bank salary advice | Bank-specific CSV/XLSX export with account numbers and net pay |
| 4-D | Monthly business statement | Per-employee revenue, services, products, clients, targets |
| 4-E | Commission statement | Earned vs paid, period-wise, printable |
| 4-F | Loans & EMI | Loan schedule, EMI deduction from salary, outstanding statement |
| 4-G | Attendance | Shift templates, check-in/out, weekly offs (already modelled), leave types, monthly register |
| 4-H | Staff transfer between branches | Already available in Phase 1; add effective-dated history |
| 4-I | Exports | Salary advice, statements, registers in Excel/PDF/print |

---

## Phase 5 — Reports & analytics (2–3 weeks)

All reports share one framework: filters (date range, branch, stylist, service, product, client),
grouping, totals, drill-down, and Excel/PDF/print export.

| # | Report | Notes |
| --- | --- | --- |
| 5-A | Customer report | New vs repeat, visits, spend, dormant clients |
| 5-B | Daily cash collection | Tender-wise, stylist-wise, reconciliation |
| 5-C | Daily beautician work | Services, minutes, revenue, commission per stylist |
| 5-D | Daily summary | Bookings, revenue, collections, discounts, cancellations |
| 5-E | Outstanding | Clients & suppliers, aging buckets |
| 5-F | Cancelled invoices | Reason, user, value, cancel code audit |
| 5-G | Gift voucher usage | Issued, redeemed, expired, liability |
| 5-H | Daily service & product sales | Split by category and branch |
| 5-I | Dormant services | No-sale days, last sold date |
| 5-J | Slice-and-dice | Service / employee / date / product / client / amount / category |
| 5-K | Product purchase price increase | Supplier price history and margin impact |
| 5-L | GST report | Period summary, rate-wise, HSN/SAC |
| 5-M | Sales report | Daily / monthly / branch / stylist |
| 5-N | Comparison report | Employee, service, product, amount — period vs period |
| 5-O | Exports | Excel, PDF, print for every report |

**Implementation:** read-model queries + aggregation service; optional materialised daily summary
table once volume grows; chart library only where it clarifies (no chart-first dashboards).

---

## Cross-cutting workstreams (spread across phases)

| Workstream | Plan |
| --- | --- |
| **Exports** | One `ExportService` (CSV/XLSX/PDF/print) reused by every screen; templates live in one package |
| **Document storage** | S3-compatible/local storage for invoice PDFs, client photos, staff documents |
| **Notifications** | Provider adapter interface (WhatsApp, SMS, email) with delivery log and retries |
| **Audit & compliance** | `audit_log` table for critical writes; bill-cancel and discount approvals |
| **Security hardening** | Flyway migrations, secrets manager, rate limiting/lockout, password policy, optional MFA for owners |
| **Performance** | Index review, pagination everywhere, query budgets, caching of reference data |
| **Quality** | Expand integration tests per module, Playwright smoke suite, seed data per phase |
| **Deployment** | PostgreSQL, container images, CI pipeline, daily backups, staging + production profiles |

---

## Suggested delivery sequence

1. **Phase 2A (Masters core):** clients, services, employees, products, suppliers, rate lists, GST.
2. **Phase 3A (Money):** billing → payments → registers → GST → ledgers → stock.
3. **Phase 4A (People):** commission → attendance → salary → loans → statements.
4. **Phase 5A (Reports):** shared framework → the 15 report families → exports.
5. **Hardening:** migrations, audit, notifications, performance, UAT.

Each phase ships behind the existing navigation (removing “Soon” badges), with its own seed data,
tests and export coverage, so the client can review incrementally.

---

## Decisions needed from the client before Phase 2

1. **Tax model** — GST inclusive vs exclusive pricing; HSN/SAC codes; composition scheme?
2. **Tally version & export format** — Prime XML vs CSV, ledger mapping conventions.
3. **WhatsApp/SMS provider** — account ownership, template approval, sender IDs.
4. **Invoice numbering** — per branch or consolidated; financial-year prefix.
5. **Commission policy** — applicable on net or gross, product vs service, slabs, holdbacks.
6. **Attendance capture** — biometric device, mobile selfie, or front-desk marking.
7. **Payment modes & gateway** — cash/UPI/card only, or online payment links.
8. **Data migration** — existing client/staff/service data source and cleanup ownership.
