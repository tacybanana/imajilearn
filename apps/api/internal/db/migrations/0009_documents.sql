-- Papers a teacher writes with help of the studio. The body depends on the kind, and Go checks it before every write.
create table documents (
  id           uuid primary key,
  account_id   uuid not null references accounts,
  kind         text not null check (kind in ('exam', 'worksheet', 'lesson_plan')),
  title        text not null,
  subject      text not null,
  grade        smallint not null check (grade between 1 and 6),
  -- For the library: the variety within a kind, and how many questions or items there are.
  variety      text not null default '',
  items        integer not null default 0,
  body         jsonb not null,
  -- The text is copied, so a paper stays reproducible after its material changes or goes away.
  sources      jsonb not null default '[]',
  source_texts text[] not null default '{}',
  status       text not null default 'draft' check (status in ('draft', 'queued', 'running', 'ready', 'failed')),
  done         integer not null default 0,
  total        integer not null default 0,
  error        text not null default '',
  unit_id      uuid references ai_units,
  tries        integer not null default 0,
  run_after    timestamptz not null default now(),
  version      integer not null default 1,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  generated_at timestamptz
);
create index documents_library on documents (account_id, kind, updated_at);
create index documents_queue on documents (run_after) where status in ('queued', 'running');
