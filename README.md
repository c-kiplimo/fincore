<h1 align="center">FinCore</h1>

<p align="center">
  <strong>A multi-entity payments platform built around a double-entry ledger.</strong><br>
  Card and mobile-money acceptance, wallets, payouts, lending, reconciliation and financial reporting —<br>
  nine Spring Boot services, three Next.js apps, one ledger that always balances.
</p>

<p align="center">
  <a href="https://github.com/c-kiplimo/fincore/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/c-kiplimo/fincore/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Java 21" src="https://img.shields.io/badge/Java-21-blue">
  <img alt="Spring Boot 3.4" src="https://img.shields.io/badge/Spring%20Boot-3.4-6DB33F">
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-black">
  <img alt="gRPC" src="https://img.shields.io/badge/gRPC-ledger.v1-informational">
  <img alt="Kafka" src="https://img.shields.io/badge/Kafka-outbox%20events-231F20">
  <img alt="Kubernetes" src="https://img.shields.io/badge/Kubernetes-ready-326CE5">
  <img alt="License MIT" src="https://img.shields.io/badge/license-MIT-lightgrey">
</p>

<p align="center">
  <img src="docs/images/admin-overview.png" alt="Admin console: platform overview" width="900">
</p>

---

## Highlights

- **Ledger-first design.** Every balance lives in one double-entry ledger reached over gRPC. Postings must balance per
  currency, are append-only and idempotent. Trial balance, balance sheet, income statement, period close, FX
  revaluation and multi-entity consolidation come straight from the journal.
- **Real payment flows.** Payment intents with a state machine, captures priced by versioned fee and tax rules,
  network settlement, refunds, chargebacks, rolling reserves, wallets with FX conversion, a payout saga with
  compensation, merchant financing and instalment loans with IFRS 9 staging.
- **Built to be operated.** Transactional outbox to Kafka, idempotency keys on every money-moving call, request ids
  across services, health probes and Prometheus metrics, Kubernetes manifests with migration Jobs and autoscaling.
- **Secure by default.** JWT authentication at the gateway, role rules at the edge, ownership checks in every service,
  hashed API keys exchanged for short-lived tokens, HMAC-signed webhooks with SSRF protection, CSV-injection-safe exports.
- **Product-quality front ends.** Admin console, merchant portal and a mobile-first customer wallet on a shared design
  system, typed API client and TanStack Query.
- **Verified on every push.** CI builds and unit-tests the backend, type-checks and production-builds the front ends,
  and runs a full Docker Compose end-to-end suite that asserts the books balance after every scenario.

## Screenshots

| Merchant portal | Customer wallet |
|---|---|
| <img src="docs/images/merchant-overview.png" alt="Merchant overview" width="560"> | <img src="docs/images/customer-wallet.png" alt="Customer wallet" width="250"> |

| Developer webhooks | Service health | Sign-in |
|---|---|---|
| <img src="docs/images/merchant-webhooks.png" alt="Webhook settings and delivery log" width="300"> | <img src="docs/images/admin-system-health.png" alt="System health" width="300"> | <img src="docs/images/sign-in.png" alt="Sign-in" width="300"> |

## Architecture

<p align="center">
  <img src="docs/architecture/system-architecture.png" alt="System architecture" width="900">
</p>

| Service | Port | Owns |
|---|---|---|
| `api-gateway` | 8080 | Entry point: JWT verification, role rules, API-key exchange, CORS, rate limiting, request ids, aggregated health |
| `ledger-service` | 8081 · 9091 gRPC | Legal entities, chart of accounts, journal, balances, statements, close, revaluation, consolidation |
| `pricing-service` | 8082 | Quotes: fees, VAT/GST/excise per jurisdiction (versioned rules), FX with spread, interest |
| `payments-service` | 8083 | Payment intents, refunds, disputes, network settlement, platform metrics, CSV reports |
| `accounts-service` | 8084 | Users and sign-in, merchants and reserves, individuals and wallets, API keys, webhooks |
| `payouts-service` | 8085 | Money out to banks and mobile wallets as a saga (hold → send → post or void) |
| `lending-service` | 8086 | Merchant financing, instalment loans, daily interest, delinquency, IFRS 9, collections |
| `reconciliation-service` | 8087 | Statement matching, suspense, safeguarding, optional AI mismatch explanations |
| `rails-simulator` | 8089 | Card network, mobile money, bank and FX feed with failure modes |

| Front end | Port | For |
|---|---|---|
| `admin-dashboard` | 3000 | Platform operators: metrics, merchants, transactions, disputes, settlements, reports, service health |
| `merchant-portal` | 3001 | Businesses: balances, payments, payouts, disputes, analytics, reports, API keys, webhooks |
| `customer-web` | 3002 | Individuals: wallet, transfers, merchant payments, withdrawals |

The full design — ledger model, flows, consistency, security model and operations — is in
**[docs/SOLUTION_ARCHITECTURE.md](docs/SOLUTION_ARCHITECTURE.md)**.

## Tech stack

**Backend:** Java 21 · Spring Boot 3.4 · Spring Cloud Gateway · gRPC · PostgreSQL 16 · Flyway · Kafka · JdbcTemplate ·
JJWT · Micrometer/Prometheus · Spring AI (optional)
**Frontend:** Next.js 15 · React 18 · TypeScript · TanStack Query · Auth.js · Tailwind CSS · Radix UI · Recharts ·
pnpm workspaces · Turborepo
**Delivery:** Docker · Docker Compose · Kubernetes (Kustomize) · GitHub Actions

## Getting started

### Run everything with Docker Compose

Requirements: Docker with Compose.

```bash
docker compose up --build      # Postgres, Kafka, all services and the gateway on http://localhost:8080
```

A platform administrator is created on first start (`admin@fincore.test` / `Admin-pass-2026` by default — override
`BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` and `JWT_SECRET` for any shared environment).

Run the end-to-end suite (needs `curl` and `jq`):

```bash
./scripts/e2e-smoke.sh
```

### Run the web apps

Requirements: Node.js 20+ and pnpm 9.

```bash
cd frontend
pnpm install
pnpm --filter @fincore/types build && pnpm --filter @fincore/ui build && pnpm --filter @fincore/api-client build
cp apps/admin-dashboard/.env.example apps/admin-dashboard/.env.local      # repeat for merchant-portal and customer-web
pnpm --filter admin-dashboard dev                                          # http://localhost:3000
pnpm --filter merchant-portal dev                                          # http://localhost:3001
pnpm --filter customer-web dev                                             # http://localhost:3002
```

Merchant and customer users are linked to a merchant or wallet holder when an administrator creates them
(`POST /v1/auth/register` with `role` and `partyId`).

### Develop a service in your IDE

1. Open the repository root as a Maven project (Java 21).
2. Start infrastructure: `docker compose up postgres kafka rails-simulator`.
3. Run `mvn install` once (generates the gRPC classes in `ledger-api`).
4. Start `LedgerApplication` and `PricingApplication`, then the other `*Application` classes. Defaults point at `localhost`.

## API at a glance

```bash
GW=http://localhost:8080
TOKEN=$(curl -s -X POST $GW/v1/auth/login -H 'Content-Type: application/json' \
  -d '{"payload":{"email":"admin@fincore.test","password":"Admin-pass-2026"}}' | jq -r .payload.accessToken)

MER=$(curl -s -X POST $GW/v1/merchants -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"payload":{"entityId":"KE","name":"Duka","country":"KE","settlementCurrency":"KES","reservePercentBp":0,"reserveDays":0}}' \
  | jq -r .payload.merchantId)

PI=$(curl -s -X POST $GW/v1/payment-intents -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -H "Idempotency-Key: $(uuidgen)" \
  -d "{\"payload\":{\"merchantId\":\"$MER\",\"amountMinor\":100000,\"currency\":\"KES\",\"method\":\"CARD\"}}" | jq -r .payload.id)

curl -s -X POST $GW/v1/payment-intents/$PI/capture -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"payload":{}}' | jq .payload
curl -s $GW/v1/entities/KE/reports/trial-balance -H "Authorization: Bearer $TOKEN" | jq .payload.totals
```

- Requests carry data under `payload`; responses are `{ meta, payload }` with stable error codes.
- Money is an integer in minor units. Money-moving POSTs require an `Idempotency-Key`.
- Merchant servers can authenticate with an API key: `Authorization: Bearer sk_live_…`.
- Webhooks are signed with `FinCore-Signature: t=…,v1=HMAC-SHA256(secret, "t.body")`.

## Deploy to Kubernetes

```bash
REGISTRY=registry.example.com TAG=1.0.0 PUSH=1 ./scripts/build-images.sh   # build and push images
# set real values in deploy/k8s/01-config.yaml (database password, JWT secret, bootstrap admin)
REGISTRY=registry.example.com TAG=1.0.0 ./scripts/deploy-k8s.sh            # namespace, data stores, migrations, services, ingress, HPA
kubectl -n fincore port-forward svc/api-gateway 8080:8080
```

Database migrations run as Kubernetes Jobs before the services start.

## Configuration

| Variable | Used by | Purpose |
|---|---|---|
| `JWT_SECRET` | accounts-service, api-gateway, all services | Shared HS256 signing secret (32+ bytes) |
| `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` | accounts-service | First administrator, created when none exists |
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | services with a database | Postgres connection |
| `KAFKA_BOOTSTRAP` | all services | Kafka brokers |
| `CORS_ALLOWED_ORIGINS` | api-gateway | Comma-separated front-end origins |
| `GATEWAY_SECURITY_ENABLED` | api-gateway | `true` by default |
| `RATE_LIMIT_TYPE`, `RATE_LIMIT_RPS` | api-gateway | `memory` or `redis`, requests per second |
| `AI_CHAT_MODEL_PROVIDER`, `OPENAI_API_KEY` | reconciliation-service | Optional AI explanations for mismatches |
| `AUTH_SECRET`, `NEXT_PUBLIC_API_URL` | web apps | Session encryption, gateway URL |

## Project structure

```
fincore/
├── backend/
│   ├── commons/                 envelope, errors, Money, idempotency, outbox, access control, REST clients
│   ├── ledger-api/              ledger.v1 protobuf contract + Java client
│   ├── ledger-service/  pricing-service/  payments-service/  accounts-service/
│   ├── payouts-service/  lending-service/  reconciliation-service/
│   ├── rails-simulator/         external rails with failure modes
│   └── api-gateway/             Spring Cloud Gateway
├── frontend/
│   ├── apps/                    admin-dashboard, merchant-portal, customer-web
│   └── packages/                ui (design system), api-client, types, utils
├── deploy/                      Docker init scripts, Kubernetes manifests
├── docs/                        solution architecture, diagrams, screenshots
├── scripts/                     image build, Kubernetes deploy, end-to-end suite
├── .github/workflows/ci.yml
└── docker-compose.yml
```

## License

MIT — see [LICENSE](LICENSE).
