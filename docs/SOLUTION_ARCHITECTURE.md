# FinCore — Solution Architecture

FinCore is a multi-entity payments platform: card and mobile-money acceptance, customer wallets, payouts, merchant
financing, instalment lending, reconciliation and financial reporting, all built around one double-entry ledger.

This document explains how the system is put together and why. The editable diagram is
[`architecture/system-architecture.drawio`](architecture/system-architecture.drawio); the long-form design is
[`Solution-Architecture.docx`](Solution-Architecture.docx).

---

## 1. Goals and constraints

| Goal | How the design meets it |
|---|---|
| Money is never created or lost | Every balance lives in the ledger; every posting must balance per currency or it is rejected |
| Safe retries over unreliable networks | Idempotency keys on every money-moving request; idempotent event consumers |
| Each team owns its data | One service, one database, its own Flyway migrations; no shared tables |
| Tenants never see each other's data | Identity from a verified token; ownership enforced in every service |
| Auditable | Append-only journal, reversals instead of edits, request ids across every hop |
| Operable | Health endpoints, structured logs, Prometheus metrics, Kubernetes manifests, CI on every push |

Out of scope today: card data (no PCI scope; a rails simulator stands in for the card network, mobile money, the bank
and FX feeds) and real bank connectivity.

---

## 2. System context

![System architecture](architecture/system-architecture.png)

```
 Admin console ─┐
 Merchant portal ┼──► API gateway ──► payments ─┐
 Customer wallet ┘   (JWT, CORS,      accounts ─┤
 Merchant servers ──► API keys,        payouts ─┼──gRPC──► ledger ──► Postgres (ledger_db)
   (API keys)         rate limits)     lending ─┤
                                       pricing   reconciliation
                                          │
                     Kafka ◄── transactional outbox (every service)
```

| Component | Port | Responsibility |
|---|---|---|
| `api-gateway` | 8080 | Single entry point: JWT verification, role rules, API-key exchange, CORS, rate limiting, request ids, aggregated health |
| `ledger-service` | 8081 / 9091 gRPC | Legal entities, chart of accounts, journal, balances, statements, trial balance, period close, FX revaluation, consolidation |
| `pricing-service` | 8082 | Quotes: fees, VAT/GST/excise as versioned rules per jurisdiction, FX rates with spread, interest and day-count |
| `payments-service` | 8083 | Payment intents (authorize, capture, cancel, refund), disputes, network settlement, platform metrics, CSV reports |
| `accounts-service` | 8084 | Users and sign-in, merchants (rolling reserves), individuals and wallets, API keys, webhooks |
| `payouts-service` | 8085 | Money out to banks and mobile wallets as a saga: hold → send → post, or void |
| `lending-service` | 8086 | Merchant financing repaid from sales, instalment loans, daily interest, delinquency, IFRS 9 stages, collections |
| `reconciliation-service` | 8087 | Bank statement matching, suspense, safeguarding checks, optional AI mismatch explanations |
| `rails-simulator` | 8089 | The outside world (card network, mobile money, bank, FX) with configurable failure modes |

Front ends: three Next.js 15 apps (admin console, merchant portal, customer wallet) sharing a component library,
an API client and types in a pnpm/Turborepo workspace.

---

## 3. Service design

Each service has the same shape:

- `domain` — pure Java rules with unit tests (`JournalRules`, `PricingRules`, `InterestMath`, `LoanRules`, `PaymentStatus`)
- `application` — use cases and transactions
- `infrastructure` — JdbcTemplate repositories and adapters (HTTP, gRPC, Kafka)
- `api` — controllers and request records
- `db/migration` — Flyway, versioned with the code

**No ORM.** SQL is written by hand so locking, isolation and indexes are explicit.

**State machines.** A payment intent moves `AUTHORIZED → CAPTURED → PARTIALLY_REFUNDED → REFUNDED`, or to
`CANCELED`, `DISPUTED`, `CHARGED_BACK`. Illegal transitions throw before anything is written.

---

## 4. The ledger

The ledger is the only writer of balances. Every other service describes *what happened* as a posting and sends it
over the `ledger.v1` gRPC contract; the ledger checks it and records it atomically.

- **Double entry.** Debits equal credits per currency in every transaction, or the posting is rejected.
- **Append-only.** Entries are never updated; corrections are reversing entries.
- **Integer minor units.** `100000` = 1,000.00 KES. Rounding is half-even and stored per transaction.
- **Idempotent.** Each posting carries a business key (`settlement:<batch>`, `reserve:<payment>:hold`), so replays do nothing.
- **Sub-ledgers.** `2000:mer_abc` is one merchant's payable; `2010:wal_xyz` one wallet.
- **Per legal entity.** Each entity (`KE`, `UG`, …) has its own books and functional currency, consolidated at group level.

Core chart of accounts:

| Code | Account | Type | Meaning |
|---|---|---|---|
| 1000 | Cash at bank | Asset | Money in the platform's bank account |
| 1100 | Settlement receivable | Asset | Owed to us by the card network / mobile-money provider |
| 1230 | Loan receivable | Asset | Principal owed on instalment loans |
| 2000 | Merchant payable | Liability | Money we hold for a merchant |
| 2010 | Customer wallet | Liability | Money we hold for an individual |
| 2100 | Merchant reserve | Liability | Merchant money held back for risk |
| 2300 | Payout clearing | Liability | Payouts sent but not yet confirmed by the bank |
| 2510 | VAT / GST payable | Liability | Tax collected, owed to the authority |
| 2900 | Suspense | Liability | Money received that is not yet explained |
| 4000 | Payment fee revenue | Revenue | Our fee on payments |
| 4110 | Interest income | Revenue | Interest earned on loans |
| 5000 | Network fees expense | Expense | What the card network charges us |
| 5100 | Credit loss expense | Expense | Expected and actual loan losses |

Example — capturing a 1,000.00 KES card payment with a 2.9% fee and 16% VAT on the fee:

| Account | Debit | Credit |
|---|---:|---:|
| 1100 Settlement receivable | 1,000.00 | |
| 2000 Merchant payable:M1 | | 966.36 |
| 4000 Payment fee revenue | | 29.00 |
| 2510 VAT payable:KE | | 4.64 |

Reports: trial balance, balance sheet, income statement, statements per account, invariants check, month-end close
with locked periods, FX revaluation and group consolidation.

---

## 5. Key flows

**Card payment.** Create intent (network authorization, no posting) → capture (quote from pricing, posting above,
`PaymentCaptured` event) → network settlement (receivable becomes cash, network fee expensed) → optional refund or
dispute (funds moved to *disputed funds held*, dispute fee charged).

**Rolling reserve.** `accounts-service` consumes `PaymentCaptured`; for merchants with a reserve rule it moves that
share from *merchant payable* to *merchant reserve*, releasing it on schedule.

**Wallets.** Top-ups, P2P transfers, payments to merchants and FX conversions are ledger postings between wallet
sub-accounts; fees and excise come from pricing quotes.

**Payout saga.** Hold funds in *payout clearing* → send to the bank/mobile rail → on confirmation post the payout, on
failure void the hold and return the money. Retries are scheduled; every step is idempotent.

**Lending.** Disbursement, daily interest accrual, repayment waterfall (fees → interest → principal), delinquency,
IFRS 9 staging with an expected-loss allowance, write-off and collections that can recover from savings or sales.

**Reconciliation.** Bank statement lines are matched to ledger cash movements; unmatched items go to suspense with an
explanation; a safeguarding check compares customer liabilities with ring-fenced cash.

---

## 6. Consistency and reliability

| Concern | Mechanism |
|---|---|
| Retries from clients | `Idempotency-Key` header on every POST that moves money; same key + same body returns the first result, a different body is rejected |
| Database write + event | Transactional outbox: the event row is written in the same transaction and relayed to Kafka |
| Duplicate events | Consumers record processed event ids and skip repeats |
| Cross-service workflows | Sagas with compensation (payouts, loan disbursement, recoveries); no distributed transactions |
| Concurrency on balances | Row locks (`select … for update`) inside short transactions |
| Partial outages | Dashboards degrade per figure (a service that is down reports zero, not a page error) |

Kafka topics are versioned: `payments.payment-captured.v1`, `payouts.payout-completed.v1`, …

---

## 7. Security

**Authentication.** `accounts-service` signs HS256 access tokens on sign-in (60-minute lifetime) carrying the user's
role and the merchant or customer they act for. Passwords are stored with BCrypt. Wrong email and wrong password
return the same 401, so accounts cannot be enumerated. The first administrator is created from
`BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD`; after that, registration is admin-only.

**Gateway.** Every `/v1` call needs a valid token, verified with the shared secret (≥ 32 bytes). Role rules sit at the
edge: back-office APIs (ledger, reconciliation, lending operations, settlements, pricing rules, `/v1/admin/**`) need
`ADMIN`. Caller-supplied identity headers are stripped. CORS origins come from configuration. Requests are
rate-limited (in memory or Redis).

**Ownership in every service.** A shared `Access` guard checks the caller from the verified token: merchants only reach
their own payments, payouts, balances, reports and settings; customers only their own wallets and transfers; listing
endpoints are scoped to the caller. An invalid or expired token is rejected with 401 by each service as well.
Calls between services carry no user token and are trusted, so services must only be reachable through the gateway or
inside the cluster network.

**API keys.** Merchants create secret keys (`sk_live_…`) for server-to-server use. Only a SHA-256 hash is stored and the
key is shown once. The gateway exchanges a key for a two-minute merchant token (cached about a minute), so revocation
takes effect within a minute and services only ever see JWTs. Keys cannot create other keys.

**Webhooks.** Events are signed: `FinCore-Signature: t=<unix>,v1=<hex>`, an HMAC-SHA256 of `"<t>.<body>"` with the
endpoint secret. Endpoint URLs must be HTTPS and must not resolve to loopback, private or link-local addresses (SSRF
protection). Deliveries retry with exponential backoff (up to 8 attempts) and are deduplicated per event.

**Reports.** CSV cells that a spreadsheet would evaluate as a formula are escaped (CSV injection).

**Front ends.** Auth.js sessions are encrypted and end when the backend token expires; a 401 signs the user out.
Sign-in redirects only follow same-site paths.

---

## 8. API conventions

```json
// request
{ "payload": { "merchantId": "mer_9f3k2m1x8z4q7t", "amountMinor": 100000, "currency": "KES", "method": "CARD" } }

// response
{ "meta": { "requestId": "7c1e…", "timestamp": "…", "status": "SUCCESS", "path": "/v1/payment-intents", "errors": [] },
  "payload": { "id": "pi_4n8x2k…", "status": "AUTHORIZED", "amountMinor": 100000, "currency": "KES" } }

// error
{ "meta": { "status": "ERROR", "errors": [ { "code": "INSUFFICIENT_FUNDS", "message": "…" } ] }, "payload": null }
```

- Money is an integer in minor units, never a float.
- `X-Request-Id` is propagated to every service and appears in every log line.
- `Platform-Version` selects a date-based API version (the gateway adds the default).
- HTTP status follows meaning: 401 unauthenticated, 403 not yours, 404 missing, 409 conflict, 422 business rule.

---

## 9. Front-end architecture

- **Next.js 15 App Router**, one app per audience, sharing `@fincore/ui`, `@fincore/api-client` and `@fincore/types`.
- **Design system** (`@fincore/ui`): tokens (emerald brand scale with WCAG AA contrast, slate neutrals, Inter), an
  `AppShell` with responsive navigation, and accessible components (labelled inputs, focus rings, dialogs, alerts,
  status badges, data tables with sorting and loading states).
- **Data**: TanStack Query hooks over typed API classes. The API client unwraps the `{meta, payload}` envelope,
  normalises identifiers and surfaces backend error messages.
- **Auth**: Auth.js credentials flow against the gateway, route protection in middleware.

---

## 10. Deployment and operations

| Environment | How |
|---|---|
| Local | `docker compose up --build` — Postgres, Kafka, every service and the gateway |
| Kubernetes | `deploy/k8s` — namespace, config and secrets, Postgres and Kafka StatefulSets, migration Jobs, Deployments, ingress, HPA |
| CI | GitHub Actions on every push: backend build and unit tests, front-end type-check and production builds, and a full Docker Compose end-to-end run that checks the books balance after every money flow |

Health: `/actuator/health` (liveness and readiness probes) on every service, aggregated by the gateway at
`/v1/admin/health`. Metrics: `/actuator/prometheus`. Database migrations run as Kubernetes Jobs before the apps start.

Configuration that must be set per environment: `JWT_SECRET`, `DB_PASSWORD`, `BOOTSTRAP_ADMIN_*`,
`CORS_ALLOWED_ORIGINS`, and `AUTH_SECRET` for each front end.

---

## 11. Quality

- Unit tests for the domain rules (journal, money, pricing, interest, lending), access control, webhook signing and
  SSRF rules, API-key hashing and CSV escaping.
- End-to-end script (`scripts/e2e-smoke.sh`) through the gateway: card capture with VAT, settlement, refunds,
  wallets with excise, FX conversion, payouts including a failing bank account, loans, merchant financing, a missed
  instalment with recovery, reconciliation, safeguarding and financial statements — asserting the trial balance after
  each scenario.

---

## 12. Constraints and next steps

- A payment's currency must equal the merchant's settlement currency (convert through a wallet otherwise).
- Scheduled jobs (lending day, payout retries, reserve release, webhook delivery) assume a single replica per
  service; add ShedLock or a leader lock before scaling those services horizontally.
- Postgres row-level-security policies exist, but services connect as the table owner, so ownership is enforced in
  application code; a dedicated non-owner database role would make RLS a second line of defence.
- Real-time updates over WebSocket are supported by the client but no server endpoint ships yet.
- A React Native customer app is in progress under `frontend/apps/customer-mobile` and is not part of the build.
