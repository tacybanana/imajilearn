create table schools (
  id                   uuid primary key default gen_random_uuid(),
  name                 text not null,
  npsn                 text unique check (npsn ~ '^[0-9]{8}$'),
  district             text not null default '',
  timezone             text not null default 'Asia/Jakarta' check (timezone in ('Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura')),
  academic_year        integer not null check (academic_year between 2000 and 2100),
  semester             smallint not null check (semester in (1, 2)),
  operator_sees_teachers boolean not null default false,
  -- Null follows the platform default, and zero closes new seats.
  seat_limit           integer check (seat_limit >= 0),
  version              integer not null default 1,
  created_at           timestamptz not null default now()
);

create table subscriptions (
  id           uuid primary key default gen_random_uuid(),
  account_id   uuid unique references accounts,
  school_id    uuid unique references schools,
  active_until timestamptz,
  created_at   timestamptz not null default now(),
  check (num_nonnulls(account_id, school_id) = 1)
);

create table invoices (
  id              uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references subscriptions,
  created_by      uuid not null references accounts,
  period_days     integer not null check (period_days > 0),
  amount          bigint,
  simulated       boolean not null,
  status          text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  provider_ref    text unique,
  paid_at         timestamptz,
  created_at      timestamptz not null default now(),
  check (simulated or amount > 0),
  check ((status = 'paid') = (paid_at is not null))
);
create unique index invoices_one_pending on invoices (subscription_id) where status = 'pending';

create table memberships (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null references schools,
  account_id      uuid not null references accounts,
  role            text not null check (role in ('ADMIN', 'OPERATOR', 'TEACHER')),
  consent_version text not null,
  consented_at    timestamptz not null default now(),
  joined_at       timestamptz not null default now(),
  ended_at        timestamptz,
  version         integer not null default 1,
  unique (id, school_id)
);
create unique index memberships_one_live_school on memberships (account_id) where ended_at is null;
create index memberships_live_by_school on memberships (school_id) where ended_at is null;

create table invitations (
  id         uuid primary key default gen_random_uuid(),
  school_id  uuid not null references schools,
  email      text not null check (email = lower(email)),
  role       text not null check (role in ('ADMIN', 'OPERATOR', 'TEACHER')),
  token_hash bytea not null unique,
  created_by uuid not null references accounts,
  expires_at timestamptz not null,
  claimed_by uuid references accounts,
  claimed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check ((claimed_by is null) = (claimed_at is null)),
  check (claimed_at is null or revoked_at is null)
);
create unique index invitations_one_open on invitations (school_id, email) where claimed_at is null and revoked_at is null;

create table school_events (
  id         bigint generated always as identity primary key,
  school_id  uuid not null references schools,
  actor_id   uuid not null references accounts,
  action     text not null,
  target_id  uuid,
  created_at timestamptz not null default now()
);
create index school_events_by_school on school_events (school_id, id desc);
