-- Lesson material a teacher uploads, and what the studio makes from it.
create table materials (
  id          uuid primary key,
  account_id  uuid not null references accounts,
  subject_id  uuid,
  title       text not null,
  -- The whole text, or empty while problem says why it cannot be used at once. Pages of a PDF can still be picked.
  text        text not null default '' check (char_length(text) <= 40000),
  problem     text not null default '' check (problem in ('', 'UNREADABLE', 'TOO_LONG', 'TOO_MANY_PAGES')),
  file_name   text,
  file_type   text check (file_type in ('application/pdf', 'text/plain')),
  file_size   integer,
  pages       integer not null default 0,
  sections    jsonb not null default '[]',
  pinned      boolean not null default false,
  archived    boolean not null default false,
  version     integer not null default 1,
  created_at  timestamptz not null default now(),
  unique (id, account_id),
  foreign key (subject_id, account_id) references subjects (id, account_id),
  check ((file_name is null) = (file_type is null) and (file_name is null) = (file_size is null))
);
create index materials_account on materials (account_id, created_at);
create index materials_subject on materials (subject_id);

create table material_files (
  material_id uuid primary key references materials on delete cascade,
  body        bytea not null,
  page_texts  text[] not null default '{}'
);

-- One result per material, kind and choice of pages. The row is also the job that makes it.
create table media (
  id           uuid primary key default gen_random_uuid(),
  account_id   uuid not null,
  material_id  uuid not null,
  kind         text not null check (kind in ('reading', 'slides', 'visual', 'song')),
  pages        integer[] not null default '{}',
  title        text not null,
  status       text not null default 'draft' check (status in ('draft', 'queued', 'running', 'ready', 'failed')),
  content      jsonb,
  -- Finished parts of the text, kept so that a restart does not pay for them again.
  work         jsonb,
  done         integer not null default 0,
  total        integer not null default 0,
  error        text not null default '',
  unit_id      uuid,
  tries        integer not null default 0,
  run_after    timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  generated_at timestamptz,
  unique (material_id, kind, pages),
  foreign key (material_id, account_id) references materials (id, account_id) on delete cascade
);
create index media_library on media (account_id, kind, updated_at);
create index media_queue on media (run_after) where status in ('queued', 'running');

create table media_pictures (
  media_id    uuid not null references media on delete cascade,
  position    integer not null,
  body        bytea,
  skipped     boolean not null default false,
  source_page integer,
  -- A paid background task that has not delivered its picture yet, and the painter that runs it.
  task        text not null default '',
  painter     integer not null default 0,
  primary key (media_id, position)
);

-- One unit is one generation a teacher starts. It counts against the day in Jakarta unless it is given back.
create table ai_units (
  id         uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts,
  school_id  uuid references schools,
  feature    text not null,
  day        date not null default (now() at time zone 'Asia/Jakarta')::date,
  released   boolean not null default false,
  created_at timestamptz not null default now()
);
create index ai_units_account on ai_units (account_id, day);
create index ai_units_school on ai_units (school_id, day) where school_id is not null;
alter table media add foreign key (unit_id) references ai_units;

-- What providers report about single requests. Nothing here holds lesson text.
create table ai_calls (
  id         bigint generated always as identity primary key,
  unit_id    uuid not null references ai_units,
  provider   text not null,
  model      text not null,
  task       text unique,
  tokens     integer,
  credits    numeric(18, 6),
  failed     boolean not null,
  created_at timestamptz not null default now()
);
create index ai_calls_created on ai_calls (created_at);

-- Null follows the default of the platform, and zero closes AI.
alter table schools
  add ai_school_limit integer check (ai_school_limit >= 0),
  add ai_member_limit integer check (ai_member_limit >= 0);

create table platform_settings (
  only_row         boolean primary key default true check (only_row),
  ai_teacher_limit integer check (ai_teacher_limit >= 0)
);
