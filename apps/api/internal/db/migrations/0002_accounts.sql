create table accounts (
  id             uuid primary key default gen_random_uuid(),
  email          text not null unique check (email = lower(email)),
  name           text not null,
  -- Null for accounts that only use Google.
  password_hash  text,
  timezone       text not null default 'Asia/Jakarta' check (timezone in ('Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- Credentials wait here until the mailbox owner opens the link, so nobody can pre-claim another person's email.
create table registrations (
  id             uuid primary key default gen_random_uuid(),
  secret_hash    bytea not null unique,
  token_hash     bytea not null unique,
  email          text not null check (email = lower(email)),
  name           text not null,
  password_hash  text not null,
  surface        text not null,
  return_to      text not null,
  sent_count     integer not null default 1,
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null
);
create index registrations_email_idx on registrations (email);

create table password_resets (
  token_hash  bytea primary key,
  account_id  uuid not null references accounts on delete cascade,
  expires_at  timestamptz not null
);
create index password_resets_account_idx on password_resets (account_id);

create table google_identities (
  sub         text primary key,
  account_id  uuid not null unique references accounts on delete cascade,
  linked_at   timestamptz not null default now()
);

create table oauth_states (
  state_hash  bytea primary key,
  -- Set when a signed-in person connects Google from the account page.
  account_id  uuid references accounts on delete cascade,
  surface     text not null,
  nonce       text not null,
  verifier    text not null,
  return_to   text not null,
  expires_at  timestamptz not null
);

-- A Google sign-in that matched an existing password account and still needs proof of ownership.
create table google_links (
  token_hash  bytea primary key,
  sub         text not null,
  account_id  uuid not null references accounts on delete cascade,
  return_to   text not null,
  expires_at  timestamptz not null
);

create table sessions (
  token_hash    bytea primary key,
  account_id    uuid not null references accounts on delete cascade,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  expires_at    timestamptz not null
);
create index sessions_account_idx on sessions (account_id);
