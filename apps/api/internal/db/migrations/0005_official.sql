-- The school year starts in July. Both functions are shared by constraints and queries.
create function academic_year_of(d date) returns integer language sql immutable as
  $$ select extract(year from d)::integer - case when extract(month from d) < 7 then 1 else 0 end $$;
create function semester_of(d date) returns integer language sql immutable as
  $$ select case when extract(month from d) >= 7 then 1 else 2 end $$;

create table official_classes (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references schools,
  academic_year integer not null,
  name          text not null,
  homeroom_id   uuid,
  version       integer not null default 1,
  created_at    timestamptz not null default now(),
  unique (id, school_id),
  foreign key (homeroom_id, school_id) references memberships (id, school_id)
);
create unique index official_classes_name on official_classes (school_id, academic_year, lower(name));

create table official_students (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references official_classes,
  name        text not null,
  roll_number integer not null check (roll_number between 1 and 999),
  active      boolean not null default true,
  -- Both codes are private: the card is scanned by a teacher, the pass is typed by the student.
  card_code   text unique,
  pass_code   text unique,
  unique (id, class_id),
  constraint official_students_roll unique (class_id, roll_number)
);

create table timetables (
  id                uuid primary key default gen_random_uuid(),
  school_id         uuid not null references schools,
  academic_year     integer not null,
  semester          smallint not null check (semester in (1, 2)),
  version           integer not null default 1,
  published_version integer not null default 0,
  published_at      timestamptz,
  unique (school_id, academic_year, semester)
);

create table lessons (
  id           uuid primary key default gen_random_uuid(),
  timetable_id uuid not null references timetables,
  published    boolean not null,
  class_id     uuid not null references official_classes,
  teacher_id   uuid not null references memberships,
  weekday      smallint not null check (weekday between 0 and 6),
  start_minute smallint not null check (start_minute >= 0),
  end_minute   smallint not null check (end_minute <= 1439),
  subject      text not null,
  room         text not null default '',
  check (start_minute < end_minute)
);
create index lessons_by_timetable on lessons (timetable_id, published);
create index lessons_by_teacher on lessons (teacher_id) where published;

create table timetable_days_off (
  timetable_id uuid not null references timetables,
  published    boolean not null,
  day          date not null,
  primary key (timetable_id, published, day)
);

create table attendance_sessions (
  class_id          uuid primary key references official_classes,
  teacher_id        uuid not null references memberships,
  token_hash        bytea not null unique,
  timetable_version integer not null,
  lesson_id         uuid not null,
  expires_at        timestamptz not null
);

create table official_attendance (
  class_id    uuid not null,
  day         date not null,
  student_id  uuid not null,
  status      char(1) not null check (status in ('H', 'S', 'I', 'A')),
  source      text not null check (source in ('manual', 'card', 'qr')),
  recorded_by uuid not null references memberships,
  recorded_at timestamptz not null default now(),
  primary key (class_id, day, student_id),
  foreign key (student_id, class_id) references official_students (id, class_id)
);

create table official_assessments (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references official_classes,
  day         date not null,
  title       text not null,
  version     integer not null default 1,
  recorded_by uuid not null references memberships,
  updated_at  timestamptz not null default now()
);
create unique index official_assessments_title on official_assessments (class_id, day, lower(title));

create table official_scores (
  assessment_id uuid not null references official_assessments,
  student_id    uuid not null references official_students,
  value         numeric(5, 2) not null check (value between 0 and 100),
  primary key (assessment_id, student_id)
);

create table official_journals (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references official_classes,
  day         date not null,
  title       text not null,
  note        text not null,
  version     integer not null default 1,
  recorded_by uuid not null references memberships,
  updated_at  timestamptz not null default now()
);
create unique index official_journals_title on official_journals (class_id, day, lower(title));
