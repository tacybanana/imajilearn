alter table media
  add redraws integer not null default 0 check (redraws between 0 and 3),
  -- The paid order for a song: empty, 'sending' while its answer is unknown, or the number of the order.
  add task text not null default '',
  add task_at timestamptz;

-- The old picture stays visible until another one takes its place.
alter table media_pictures add redraw boolean not null default false;

-- One order brings more than one version of a song.
create table media_songs (
  media_id uuid not null references media on delete cascade,
  position integer not null,
  track    text not null,
  -- Set before the timing of the words is ordered, because that costs credits too.
  aligned  boolean not null default false,
  cues     jsonb not null default '[]',
  body     bytea,
  primary key (media_id, position)
);
