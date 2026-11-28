-- Phase 3: press release pipeline (docs/PLANO-MBS.md, 4.3).
-- An e-mail arrives in the releases mailbox -> inbound_emails (one row per
-- Message-ID) -> press_releases (one row per original URL) -> a draft post.
-- Nothing here is ever public: only the server reads these tables.
-- LGPD: the raw message is never stored (it carries the recipient's address and
-- personal tracking links); only what the review needs.

-- --- Sources ----------------------------------------------------------------------
-- Who may send releases. An e-mail is a release when its sender (From, or the
-- original sender of an auto-forwarded message) matches `from_pattern`.
create table mbs.release_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  -- an address ("mail@distribution.cision.com") or a domain ("@distribution.cision.com")
  from_pattern text not null
    check (from_pattern = lower(from_pattern) and length(from_pattern) between 3 and 254),
  -- optional: the subject must contain this text (case and accents ignored)
  subject_contains text,
  -- shown as the post's source; images get `credit`
  source_name text not null check (length(source_name) between 1 and 80),
  credit text not null default 'Foto: Volvo Cars / divulgação',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger release_sources_updated_at before update on mbs.release_sources
  for each row execute function mbs.set_updated_at();

insert into mbs.release_sources (name, from_pattern, source_name)
values ('Volvo Cars Global (Cision)', 'mail@distribution.cision.com', 'Volvo Cars Global');

-- --- Inbound e-mails ----------------------------------------------------------------
create table mbs.inbound_emails (
  id uuid primary key default gen_random_uuid(),
  message_id text not null unique,
  from_address text not null,
  subject text not null default '',
  received_at timestamptz,
  source_id uuid references mbs.release_sources (id) on delete set null,
  -- ignored: no source matched; release: became a press_releases row;
  -- duplicate: its original URL was already known; error: could not be read
  status text not null check (status in ('ignored', 'release', 'duplicate', 'error')),
  error text,
  created_at timestamptz not null default now()
);
create index inbound_emails_created_idx on mbs.inbound_emails (created_at desc);

-- --- Press releases -----------------------------------------------------------------
create table mbs.press_releases (
  id uuid primary key default gen_random_uuid(),
  inbound_email_id uuid references mbs.inbound_emails (id) on delete set null,
  source_id uuid references mbs.release_sources (id) on delete set null,
  -- the public page of the release (news.cision.com); null when the e-mail has none
  original_url text unique,
  title text not null check (length(title) between 1 and 300),
  released_at timestamptz,
  -- the original text in blocks: [{"kind": "paragraph"|"heading"|"quote", "text": "..."}]
  blocks jsonb not null default '[]',
  -- [{"url": "https://mb.cision.com/...", "caption": "..."}], fetched directly (never the tracking links)
  images jsonb not null default '[]',
  -- pending: waiting for translation; translating: a run holds it; drafted: the
  -- draft post exists; error: the last attempt failed; discarded: by an editor
  status text not null default 'pending'
    check (status in ('pending', 'translating', 'drafted', 'error', 'discarded')),
  attempts int not null default 0,
  error text,
  post_id uuid references mbs.posts (id) on delete set null,
  -- the model's answer, kept for the review screen (notes for the reviewer included)
  translation jsonb,
  model text,
  -- {"inputTokens", "outputTokens", "cacheWriteTokens", "cacheReadTokens"}
  usage jsonb,
  cost_usd numeric(10, 4),
  translated_at timestamptz,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger press_releases_updated_at before update on mbs.press_releases
  for each row execute function mbs.set_updated_at();
create index press_releases_status_idx on mbs.press_releases (status, created_at);
create index press_releases_post_idx on mbs.press_releases (post_id);

-- --- Glossary -----------------------------------------------------------------------
-- translation null = keep the term as it is (model names, technologies).
create table mbs.glossary_terms (
  id uuid primary key default gen_random_uuid(),
  term text not null check (length(term) between 1 and 80),
  translation text check (translation is null or length(translation) between 1 and 120),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger glossary_terms_updated_at before update on mbs.glossary_terms
  for each row execute function mbs.set_updated_at();
create unique index glossary_terms_term_idx on mbs.glossary_terms (lower(term));

-- The examples of the plan (4.3); the rest is edited in the panel.
insert into mbs.glossary_terms (term, translation, note) values
  ('Pilot Assist', null, 'Nome de tecnologia'),
  ('Google built-in', null, 'Nome de tecnologia'),
  ('Drive-E', null, 'Família de motores'),
  ('Recharge', null, 'Nome da linha eletrificada'),
  ('plug-in hybrid', 'híbrido plug-in', null),
  ('Volvo Cars', null, 'Nome da empresa'),
  ('Volvo Car Group', null, 'Nome da empresa');

-- --- Access -------------------------------------------------------------------------
alter table mbs.release_sources enable row level security;
alter table mbs.inbound_emails enable row level security;
alter table mbs.press_releases enable row level security;
alter table mbs.glossary_terms enable row level security;
revoke all on mbs.release_sources, mbs.inbound_emails, mbs.press_releases, mbs.glossary_terms
  from anon, authenticated;
