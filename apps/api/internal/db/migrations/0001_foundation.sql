create extension if not exists btree_gist;

-- Shared by every API process, so a restart or second instance cannot reset a limit.
create table rate_limits (
  key          text primary key,
  count        integer not null,
  window_ends  timestamptz not null
);
create index rate_limits_window_idx on rate_limits (window_ends);
