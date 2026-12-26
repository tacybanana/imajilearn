alter table platform_settings
  add kie_idr_per_credit numeric(12, 4) check (kie_idr_per_credit >= 0),
  add version integer not null default 1;
insert into platform_settings default values on conflict do nothing;

-- Apart from the version of the profile, so a school that edits its name never blocks the platform.
alter table schools add limits_version integer not null default 1;

-- What Super Admins changed. It holds numbers only, never school content.
create table platform_events (
  id         bigint generated always as identity primary key,
  actor_id   uuid not null references accounts,
  school_id  uuid references schools,
  action     text not null,
  before     jsonb not null,
  after      jsonb not null,
  created_at timestamptz not null default now()
);

-- One row per billing email. The key names the plan, its end date, the stage and the reader, so a renewal starts a new series.
create table billing_mails (
  key        text primary key,
  created_at timestamptz not null default now(),
  tried_at   timestamptz not null default now(),
  sent_at    timestamptz
);
