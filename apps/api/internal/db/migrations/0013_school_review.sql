-- What a member hands to the school: a frozen copy, so the school never reads the teacher's own work and later edits change nothing.
create table frozen_copies (
  id         uuid primary key,
  school_id  uuid not null references schools,
  owner_id   uuid not null,
  kind       text not null check (kind in ('MATERIAL', 'LKPD', 'EXAM')),
  title      text not null,
  subject    text not null default '',
  -- Zero when the source has no grade.
  grade      smallint not null default 0 check (grade between 0 and 6),
  content    jsonb not null,
  created_at timestamptz not null default now(),
  foreign key (owner_id, school_id) references memberships (id, school_id)
);
create index frozen_copies_owner on frozen_copies (owner_id);

create table frozen_files (
  copy_id uuid not null references frozen_copies on delete cascade,
  name    text not null,
  body    bytea not null,
  primary key (copy_id, name)
);

create table submissions (
  id            uuid primary key references frozen_copies,
  school_id     uuid not null references schools,
  academic_year integer not null check (academic_year between 2000 and 2100),
  semester      smallint not null check (semester in (1, 2)),
  -- How many media the copy holds, and whether the blueprint of an exam is complete. Reports count these.
  media         integer not null default 0,
  blueprint     boolean not null default false,
  withdrawn_at  timestamptz
);
create index submissions_term on submissions (school_id, academic_year, semester);

create table library_items (
  id          uuid primary key references frozen_copies,
  school_id   uuid not null references schools,
  description text not null default '',
  copies      integer not null default 0,
  revoked_at  timestamptz
);
create index library_items_school on library_items (school_id) where revoked_at is null;

create table supervision_notes (
  id              uuid primary key,
  school_id       uuid not null references schools,
  teacher_id      uuid not null,
  author_id       uuid not null,
  submission_id   uuid references submissions,
  academic_year   integer not null,
  semester        smallint not null check (semester in (1, 2)),
  focus           text not null check (focus in ('PLANNING', 'DELIVERY', 'ASSESSMENT')),
  findings        text not null,
  follow_up       text not null default '',
  reply           text not null default '',
  created_at      timestamptz not null default now(),
  -- A draft belongs to its author alone. Once shared, the text never changes again.
  shared_at       timestamptz,
  acknowledged_at timestamptz check (acknowledged_at is null or shared_at is not null),
  foreign key (teacher_id, school_id) references memberships (id, school_id),
  foreign key (author_id, school_id) references memberships (id, school_id)
);
create index supervision_notes_school on supervision_notes (school_id, created_at);

create table school_reports (
  id            uuid primary key,
  school_id     uuid not null references schools,
  academic_year integer not null check (academic_year between 2000 and 2100),
  semester      smallint not null check (semester in (1, 2)),
  title         text not null,
  note          text not null default '',
  created_by    uuid not null,
  created_at    timestamptz not null default now(),
  version       integer not null default 1,
  -- A locked report is only ever read back from here.
  figures       jsonb,
  locked_by     uuid,
  locked_at     timestamptz,
  foreign key (created_by, school_id) references memberships (id, school_id),
  foreign key (locked_by, school_id) references memberships (id, school_id),
  check (num_nonnulls(figures, locked_by, locked_at) in (0, 3))
);
create index school_reports_school on school_reports (school_id, created_at);
