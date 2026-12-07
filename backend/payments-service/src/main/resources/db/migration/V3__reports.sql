-- V3: generated reports. Content is stored with the row so downloads need no file store.
create table reports (
    id            varchar(40)  primary key,
    merchant_id   varchar(40),
    type          varchar(20)  not null check (type in ('TRANSACTIONS', 'REVENUE', 'TAX', 'DISPUTES')),
    format        varchar(10)  not null default 'CSV' check (format in ('CSV')),
    status        varchar(12)  not null check (status in ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED')),
    start_date    date         not null,
    end_date      date         not null,
    row_count     int,
    content       text,
    error_message text,
    created_by    varchar(60),
    created_at    timestamptz  not null default now(),
    completed_at  timestamptz,
    check (end_date >= start_date)
);
create index ix_reports_merchant on reports (merchant_id, created_at desc);

create index if not exists ix_payment_intents_created on payment_intents (created_at desc);
