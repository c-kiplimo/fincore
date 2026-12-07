-- V6: merchant API keys and webhook delivery.

-- Secret API keys. Only a SHA-256 hash is stored; the full key is shown once, at creation.
create table api_keys (
    id           varchar(40)  primary key,
    merchant_id  varchar(40)  not null references merchants (id),
    name         varchar(100) not null,
    key_prefix   varchar(20)  not null,
    key_hash     varchar(64)  not null unique,
    status       varchar(10)  not null default 'ACTIVE' check (status in ('ACTIVE', 'REVOKED')),
    created_at   timestamptz  not null default now(),
    last_used_at timestamptz,
    revoked_at   timestamptz
);
create index ix_api_keys_merchant on api_keys (merchant_id);

-- One webhook endpoint per merchant.
create table webhook_endpoints (
    merchant_id      varchar(40)  primary key references merchants (id),
    id               varchar(40)  not null unique,
    url              text         not null,
    events           text         not null default '',
    status           varchar(10)  not null default 'ACTIVE' check (status in ('ACTIVE', 'INACTIVE')),
    secret           varchar(80)  not null,
    created_at       timestamptz  not null default now(),
    updated_at       timestamptz  not null default now(),
    last_delivery_at timestamptz
);

-- Every delivery attempt series; retried with exponential backoff until delivered or given up.
create table webhook_deliveries (
    id              varchar(40)  primary key,
    merchant_id     varchar(40)  not null,
    event_id        varchar(60)  not null,
    event_type      varchar(60)  not null,
    url             text         not null,
    payload         text         not null,
    status          varchar(10)  not null default 'PENDING' check (status in ('PENDING', 'DELIVERED', 'FAILED')),
    attempts        int          not null default 0,
    next_attempt_at timestamptz  not null default now(),
    response_status int,
    response_body   text,
    failure_reason  text,
    delivered_at    timestamptz,
    created_at      timestamptz  not null default now(),
    unique (merchant_id, event_id)
);
create index ix_webhook_deliveries_due on webhook_deliveries (next_attempt_at) where status = 'PENDING';
create index ix_webhook_deliveries_merchant on webhook_deliveries (merchant_id, created_at desc);
