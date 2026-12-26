-- Ruang Kelas: students open one personal class of a teacher with a code and a PIN. They never get an account.
create table portals (
  classroom_id uuid primary key references classrooms on delete cascade,
  code         text not null unique check (code ~ '^[A-HJKMNP-Z2-9]{6}$'),
  open         boolean not null default true,
  -- When the teacher confirmed that school and parents know about the student sign-in.
  noticed_at   timestamptz not null default now()
);

create table student_pins (
  student_id   uuid primary key references students on delete cascade,
  hash         bytea not null,
  wrong        smallint not null default 0,
  locked_until timestamptz,
  -- Only the teacher can lift this one.
  blocked      boolean not null default false
);

create table student_sessions (
  token_hash   bytea primary key,
  student_id   uuid not null references students on delete cascade,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at   timestamptz not null
);
create index student_sessions_student on student_sessions (student_id);

create table class_assignments (
  id            uuid primary key,
  classroom_id  uuid not null references classrooms on delete cascade,
  source        text not null check (source in ('EXAM', 'LKPD', 'MATERIAL')),
  source_id     uuid not null,
  mode          text not null check (mode in ('BACA', 'LATIHAN', 'NILAI')),
  status        text not null default 'PUBLISHED' check (status in ('PUBLISHED', 'CLOSED', 'ARCHIVED')),
  title         text not null,
  instructions  text not null default '',
  place         text not null check (place in ('KELAS', 'RUMAH')),
  allow_late    boolean not null,
  reveal        text not null check (reveal in ('SETELAH_KIRIM', 'SETELAH_TENGGAT', 'SETELAH_APPROVE', 'TIDAK')),
  max_attempts  smallint not null check (max_attempts between 1 and 10),
  due_at        timestamptz,
  -- Questions or the worksheet as they were when shared, so later edits never change what students answered.
  content       jsonb,
  media_ids     uuid[] not null default '{}',
  -- Null in mode NILAI means the teacher deleted the column.
  assessment_id uuid references assessments on delete set null,
  created_at    timestamptz not null default now(),
  check ((source = 'EXAM') = (mode <> 'BACA')),
  check (mode = 'LATIHAN' or max_attempts = 1),
  check ((source = 'MATERIAL') = (content is null))
);
create index class_assignments_classroom on class_assignments (classroom_id, created_at);
create index class_assignments_assessment on class_assignments (assessment_id);

create table class_submissions (
  id             uuid primary key default gen_random_uuid(),
  assignment_id  uuid not null references class_assignments on delete cascade,
  student_id     uuid not null references students on delete cascade,
  attempt        smallint not null check (attempt > 0),
  status         text not null check (status in ('COMPLETED', 'AUTO_GRADED', 'NEEDS_REVIEW', 'REVIEWED', 'APPROVED', 'REGRADE_PENDING')),
  answers        jsonb not null default '{}',
  marks          jsonb not null default '{}',
  score          numeric(7, 1),
  max_score      numeric(7, 1),
  final_score    numeric(6, 2),
  late           boolean not null,
  submitted_at   timestamptz not null default now(),
  sync           text not null default 'NONE' check (sync in ('NONE', 'SYNCED', 'CONFLICT', 'KEPT', 'LINK_MISSING')),
  synced_score   numeric(6, 2),
  -- What the gradebook held when both scores disagreed. Null for an excused student.
  conflict_score numeric(6, 2),
  version        integer not null default 1,
  unique (assignment_id, student_id, attempt)
);
create index class_submissions_student on class_submissions (student_id);
