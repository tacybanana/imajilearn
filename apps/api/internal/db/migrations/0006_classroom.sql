-- Personal work of one teacher. Nothing here is visible to a school.
create table subjects (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references accounts,
  name        text not null,
  created_at  timestamptz not null default now(),
  unique (id, account_id)
);
create unique index subjects_name on subjects (account_id, lower(name));

create table classrooms (
  id            uuid primary key default gen_random_uuid(),
  account_id    uuid not null references accounts,
  name          text not null,
  grade         smallint not null check (grade between 1 and 6),
  academic_year integer not null check (academic_year between 2000 and 2100),
  version       integer not null default 1,
  created_at    timestamptz not null default now(),
  unique (id, account_id)
);
create unique index classrooms_name on classrooms (account_id, academic_year, lower(name));

create table students (
  id           uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references classrooms on delete cascade,
  name         text not null,
  roll_number  smallint not null check (roll_number between 1 and 60),
  nisn         text check (nisn ~ '^\d{10}$'),
  left_on      date,
  unique (id, classroom_id),
  -- Deferrable makes PostgreSQL check at the end of a statement, so one update can swap numbers.
  constraint students_roll unique (classroom_id, roll_number) deferrable initially immediate
);

create table gradebooks (
  id               uuid primary key default gen_random_uuid(),
  classroom_id     uuid not null references classrooms on delete cascade,
  subject_id       uuid not null references subjects,
  semester         smallint not null check (semester in (1, 2)),
  kktp             smallint not null default 75 check (kktp between 1 and 100),
  weight_formative smallint not null default 0 check (weight_formative >= 0),
  weight_task      smallint not null default 30 check (weight_task >= 0),
  weight_unit      smallint not null default 40 check (weight_unit >= 0),
  weight_midterm   smallint not null default 15 check (weight_midterm >= 0),
  weight_final     smallint not null default 15 check (weight_final >= 0),
  -- Null turns enrichment off.
  enrichment_min   smallint default 90 check (enrichment_min > kktp and enrichment_min <= 100),
  remedial_capped  boolean not null default true,
  -- Zero while the teacher still uses the defaults.
  version          integer not null default 0,
  unique (classroom_id, subject_id, semester),
  check (weight_formative + weight_task + weight_unit + weight_midterm + weight_final = 100)
);
create index gradebooks_subject on gradebooks (subject_id);

-- The client chooses the id, so a repeated request cannot add a second column.
create table assessments (
  id           uuid primary key,
  gradebook_id uuid not null references gradebooks on delete cascade,
  kind         text not null check (kind in ('FORMATIF', 'TUGAS_LKPD', 'SUMATIF_LM', 'PTS', 'PAS')),
  title        text not null,
  objective    text not null default '',
  max_score    smallint not null check (max_score between 1 and 1000),
  day          date not null,
  version      integer not null default 1
);
create index assessments_gradebook on assessments (gradebook_id);
create unique index assessments_single_exam on assessments (gradebook_id, kind) where kind in ('PTS', 'PAS');

create table scores (
  assessment_id uuid not null references assessments on delete cascade,
  student_id    uuid not null references students on delete cascade,
  score         numeric(6, 2) check (score >= 0),
  remedial      numeric(6, 2) check (remedial >= 0),
  excused       boolean not null default false,
  primary key (assessment_id, student_id),
  check (case when excused then score is null and remedial is null else score is not null end)
);
create index scores_student on scores (student_id);

create table score_descriptions (
  gradebook_id uuid not null references gradebooks on delete cascade,
  student_id   uuid not null references students on delete cascade,
  text         text not null,
  version      integer not null default 1,
  primary key (gradebook_id, student_id)
);

create table schedule_slots (
  id            uuid primary key default gen_random_uuid(),
  account_id    uuid not null references accounts,
  academic_year integer not null check (academic_year between 2000 and 2100),
  semester      smallint not null check (semester in (1, 2)),
  subject_id    uuid not null,
  class_name    text not null,
  classroom_id  uuid,
  weekday       smallint not null check (weekday between 1 and 6),
  start_minute  smallint not null check (start_minute >= 0),
  end_minute    smallint not null check (end_minute <= 1439),
  version       integer not null default 1,
  check (start_minute < end_minute),
  foreign key (subject_id, account_id) references subjects (id, account_id),
  foreign key (classroom_id, account_id) references classrooms (id, account_id)
);
create index schedule_slots_term on schedule_slots (account_id, academic_year, semester);

-- Class, subject and time are copied when the log is first written, so later timetable edits never rewrite the journal.
create table teaching_logs (
  id               uuid primary key default gen_random_uuid(),
  account_id       uuid not null references accounts,
  slot_id          uuid not null references schedule_slots,
  classroom_id     uuid references classrooms on delete set null,
  day              date not null,
  class_name       text not null,
  subject          text not null,
  weekday          smallint not null,
  start_minute     smallint not null,
  end_minute       smallint not null,
  status           text not null check (status in ('TAUGHT', 'NOT_TAUGHT', 'REPLACED')),
  reason           text not null default '',
  topic            text not null default '',
  implementation   text not null default '',
  reflection       text not null default '',
  share_reflection boolean not null default false,
  version          integer not null default 1,
  unique (slot_id, day),
  check ((status = 'TAUGHT') = (reason = ''))
);
create index teaching_logs_day on teaching_logs (account_id, day);

create table attendance_sheets (
  classroom_id uuid not null references classrooms on delete cascade,
  day          date not null,
  version      integer not null default 1,
  primary key (classroom_id, day)
);

create table attendance_marks (
  classroom_id uuid not null,
  day          date not null,
  student_id   uuid not null,
  status       char(1) not null check (status in ('H', 'S', 'I', 'A')),
  note         text not null default '',
  primary key (classroom_id, day, student_id),
  foreign key (classroom_id, day) references attendance_sheets on delete cascade,
  foreign key (student_id, classroom_id) references students (id, classroom_id) on delete cascade
);
create index attendance_marks_student on attendance_marks (student_id);

create table student_notes (
  id         uuid primary key,
  student_id uuid not null references students on delete cascade,
  day        date not null,
  category   text not null check (category in ('POSITIF', 'PERLU_BIMBINGAN', 'P5')),
  dimension  text check (dimension in ('BERIMAN', 'MANDIRI', 'GOTONG_ROYONG', 'BERNALAR_KRITIS', 'KREATIF', 'BERKEBINEKAAN')),
  level      text check (level in ('MB', 'B', 'BSH', 'SB')),
  text       text not null,
  -- Only shareable notes may reach print or a parent message.
  shareable  boolean not null,
  version    integer not null default 1,
  created_at timestamptz not null default now(),
  check ((category = 'P5') = (dimension is not null) and (category = 'P5') = (level is not null))
);
create index student_notes_student on student_notes (student_id, day desc);
