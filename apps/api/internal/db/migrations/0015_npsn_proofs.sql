-- Anyone can type a number, so only a checked one belongs to a single school.
alter table schools
  drop constraint schools_npsn_key,
  add npsn_verified_at timestamptz,
  add check (npsn_verified_at is null or npsn is not null);
create unique index schools_verified_npsn on schools (npsn) where npsn_verified_at is not null;

-- The latest proof of a school. The file only exists while somebody still has to look at it.
create table npsn_proofs (
  school_id    uuid primary key references schools,
  npsn         text not null,
  submitted_by uuid not null references accounts,
  submitted_at timestamptz not null default now(),
  status       text not null default 'pending' check (status in ('pending', 'rejected')),
  reason       text not null default '',
  file_name    text not null,
  type         text not null,
  body         bytea,
  check ((status = 'pending') = (body is not null))
);
create index npsn_proofs_waiting on npsn_proofs (submitted_at) where status = 'pending';
