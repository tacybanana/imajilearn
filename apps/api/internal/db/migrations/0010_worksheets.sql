-- The one picture a worksheet can have: the cover of a foldable, or the drawing whose parts get names.
create table document_pictures (
  document_id uuid primary key references documents on delete cascade,
  -- What to draw. A later try starts from here instead of paying for the text again.
  prompt      text not null,
  body        bytea,
  source_page integer,
  task        text not null default '',
  painter     integer not null default 0
);
