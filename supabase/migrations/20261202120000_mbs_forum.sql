-- Phase 5: forum core (docs/PLANO-MBS.md, 4.5; structure in ARQUITETURA.md, 8).
-- What a topic is about (model, generation, year, engine, km) is data on the
-- topic, not the category (D-18): hubs and filters read it, and categories can
-- be merged or split without losing anything.

-- --- Structure ------------------------------------------------------------------------
create table mbs.forum_sections (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  name text not null,
  description text,
  sort_order int not null default 0
);

create table mbs.forum_categories (
  id uuid primary key default gen_random_uuid(),
  section_id text not null references mbs.forum_sections (id),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (length(name) between 1 and 80),
  description text,
  -- models this category is about (the model hubs list it)
  model_ids text[] not null default '{}',
  -- only the team opens topics here (Avisos); everyone can still reply
  staff_only boolean not null default false,
  active boolean not null default true,
  sort_order int not null default 0,
  topics_count int not null default 0,
  posts_count int not null default 0,
  last_post_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger forum_categories_updated_at before update on mbs.forum_categories
  for each row execute function mbs.set_updated_at();

-- --- Topics -------------------------------------------------------------------------
-- The number goes at the end of the address (/forum/t/<slug>-<number>, D-10):
-- renaming a topic never breaks its link.
create sequence mbs.forum_topic_number_seq start 1100;

create table mbs.forum_topics (
  id uuid primary key default gen_random_uuid(),
  number int not null unique default nextval('mbs.forum_topic_number_seq'),
  category_id uuid not null references mbs.forum_categories (id),
  -- null after the author deletes the account ("usuário removido")
  author_id uuid references mbs.profiles (id) on delete set null,
  kind text not null default 'discussion' check (kind in ('discussion', 'question', 'project', 'event')),
  title text not null check (length(title) between 5 and 150),
  slug text not null check (slug ~ '^[a-z0-9-]*$'),
  -- the opening post (TipTap JSON, D-37) and its plain text
  body jsonb not null,
  body_text text not null default '',
  status text not null default 'open' check (status in ('open', 'closed', 'hidden')),
  pinned boolean not null default false,
  solution_post_id uuid,
  -- the car the topic is about (filled from the garage)
  model_id text references mbs.vehicle_models (id) on delete set null,
  generation_id text references mbs.vehicle_generations (id) on delete set null,
  year int check (year is null or year between 1927 and 2100),
  engine text check (engine is null or length(engine) between 1 and 60),
  km int check (km is null or km between 0 and 2000000),
  -- events
  event_starts_at timestamptz,
  event_place text check (event_place is null or length(event_place) between 1 and 160),
  -- the article this topic discusses (article ↔ topic)
  article_post_id uuid references mbs.posts (id) on delete set null,
  replies_count int not null default 0,
  views_count int not null default 0,
  last_post_at timestamptz not null default now(),
  last_post_author_id uuid references mbs.profiles (id) on delete set null,
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_vector tsvector generated always as (
    setweight(to_tsvector('mbs.pt_unaccent'::regconfig, title), 'A')
    || setweight(to_tsvector('mbs.pt_unaccent'::regconfig, coalesce(engine, '')), 'B')
    || setweight(to_tsvector('mbs.pt_unaccent'::regconfig, body_text), 'C')
  ) stored,
  constraint forum_topics_event check (kind <> 'event' or event_starts_at is not null)
);
create trigger forum_topics_updated_at before update on mbs.forum_topics
  for each row execute function mbs.set_updated_at();
create index forum_topics_category_idx on mbs.forum_topics (category_id, pinned desc, last_post_at desc);
create index forum_topics_model_idx on mbs.forum_topics (model_id, last_post_at desc);
create index forum_topics_author_idx on mbs.forum_topics (author_id);
create index forum_topics_last_idx on mbs.forum_topics (last_post_at desc);
create index forum_topics_search_idx on mbs.forum_topics using gin (search_vector);
create index forum_topics_title_trgm_idx on mbs.forum_topics using gin (mbs.normalize_text(title) extensions.gin_trgm_ops);

-- --- Replies ------------------------------------------------------------------------
create table mbs.forum_posts (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references mbs.forum_topics (id) on delete cascade,
  author_id uuid references mbs.profiles (id) on delete set null,
  body jsonb not null,
  body_text text not null default '',
  quote_post_id uuid references mbs.forum_posts (id) on delete set null,
  -- deleted: by the author (shown as "resposta removida"); hidden: by the team (Phase 6)
  status text not null default 'visible' check (status in ('visible', 'deleted', 'hidden')),
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  search_vector tsvector generated always as (to_tsvector('mbs.pt_unaccent'::regconfig, body_text)) stored
);
create index forum_posts_topic_idx on mbs.forum_posts (topic_id, created_at);
create index forum_posts_author_idx on mbs.forum_posts (author_id, created_at desc);
create index forum_posts_search_idx on mbs.forum_posts using gin (search_vector);

alter table mbs.forum_topics
  add constraint forum_topics_solution_fk foreign key (solution_post_id)
  references mbs.forum_posts (id) on delete set null;

-- --- Edit history (the version before each edit) ------------------------------------
create table mbs.forum_edits (
  id bigint generated always as identity primary key,
  topic_id uuid references mbs.forum_topics (id) on delete cascade,
  post_id uuid references mbs.forum_posts (id) on delete cascade,
  editor_id uuid references mbs.profiles (id) on delete set null,
  title text,
  body jsonb not null,
  created_at timestamptz not null default now(),
  constraint forum_edits_target check ((topic_id is null) <> (post_id is null))
);
create index forum_edits_topic_idx on mbs.forum_edits (topic_id);
create index forum_edits_post_idx on mbs.forum_edits (post_id);

-- --- Reactions ----------------------------------------------------------------------
create table mbs.forum_reactions (
  target_kind text not null check (target_kind in ('topic', 'post')),
  target_id uuid not null,
  profile_id uuid not null references mbs.profiles (id) on delete cascade,
  kind text not null check (kind in ('like', 'useful')),
  created_at timestamptz not null default now(),
  primary key (target_kind, target_id, profile_id, kind)
);
create index forum_reactions_target_idx on mbs.forum_reactions (target_kind, target_id);

-- --- Following and notifications -----------------------------------------------------
create table mbs.forum_subscriptions (
  id bigint generated always as identity primary key,
  profile_id uuid not null references mbs.profiles (id) on delete cascade,
  topic_id uuid references mbs.forum_topics (id) on delete cascade,
  category_id uuid references mbs.forum_categories (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint forum_subscriptions_target check ((topic_id is null) <> (category_id is null))
);
create unique index forum_subscriptions_topic_idx on mbs.forum_subscriptions (profile_id, topic_id) where topic_id is not null;
create unique index forum_subscriptions_category_idx on mbs.forum_subscriptions (profile_id, category_id) where category_id is not null;
create index forum_subscriptions_topic_lookup on mbs.forum_subscriptions (topic_id);
create index forum_subscriptions_category_lookup on mbs.forum_subscriptions (category_id);

create table mbs.notifications (
  id bigint generated always as identity primary key,
  profile_id uuid not null references mbs.profiles (id) on delete cascade,
  kind text not null check (kind in ('reply', 'mention', 'solution', 'new_topic')),
  topic_id uuid references mbs.forum_topics (id) on delete cascade,
  post_id uuid references mbs.forum_posts (id) on delete cascade,
  actor_id uuid references mbs.profiles (id) on delete set null,
  read_at timestamptz,
  -- instant e-mail sent / included in a daily digest
  emailed_at timestamptz,
  digested_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_profile_idx on mbs.notifications (profile_id, created_at desc);
create index notifications_unread_idx on mbs.notifications (profile_id) where read_at is null;
create index notifications_email_idx on mbs.notifications (created_at) where emailed_at is null;

-- Forum images are member photos too (same processing: sizes, no EXIF/GPS).
alter table mbs.member_photos drop constraint member_photos_kind_check;
alter table mbs.member_photos add constraint member_photos_kind_check
  check (kind in ('avatar', 'garage', 'forum'));

-- --- Access ---------------------------------------------------------------------------
alter table mbs.forum_sections enable row level security;
alter table mbs.forum_categories enable row level security;
alter table mbs.forum_topics enable row level security;
alter table mbs.forum_posts enable row level security;
alter table mbs.forum_edits enable row level security;
alter table mbs.forum_reactions enable row level security;
alter table mbs.forum_subscriptions enable row level security;
alter table mbs.notifications enable row level security;
revoke all on mbs.forum_sections, mbs.forum_categories, mbs.forum_topics, mbs.forum_posts,
  mbs.forum_edits, mbs.forum_reactions, mbs.forum_subscriptions, mbs.notifications
  from anon, authenticated;

grant select on mbs.forum_sections to anon, authenticated;
create policy "public" on mbs.forum_sections for select to anon, authenticated using (true);

grant select on mbs.forum_categories to anon, authenticated;
create policy "active" on mbs.forum_categories for select to anon, authenticated using (active);

grant select (id, number, category_id, author_id, kind, title, slug, body, body_text, status, pinned,
  solution_post_id, model_id, generation_id, year, engine, km, event_starts_at, event_place,
  article_post_id, replies_count, views_count, last_post_at, last_post_author_id, edited_at,
  created_at, search_vector)
  on mbs.forum_topics to anon, authenticated;
create policy "not hidden" on mbs.forum_topics for select to anon, authenticated
  using (status <> 'hidden');

grant select (id, topic_id, author_id, body, body_text, quote_post_id, status, edited_at, created_at,
  search_vector)
  on mbs.forum_posts to anon, authenticated;
create policy "visible" on mbs.forum_posts for select to anon, authenticated
  using (status = 'visible' and exists (
    select 1 from mbs.forum_topics t where t.id = topic_id and t.status <> 'hidden'));

-- Counts are public; who reacted is not.
grant select (target_kind, target_id, kind) on mbs.forum_reactions to anon, authenticated;
create policy "public" on mbs.forum_reactions for select to anon, authenticated using (true);

-- forum_edits, forum_subscriptions, notifications: server only.
