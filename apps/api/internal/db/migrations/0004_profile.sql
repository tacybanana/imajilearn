-- Teachers may note their school and grade. Neither grants access, and grade 0 means not chosen.
alter table accounts
  add column school text not null default '' check (length(school) <= 100),
  add column grade smallint not null default 0 check (grade between 0 and 6);
