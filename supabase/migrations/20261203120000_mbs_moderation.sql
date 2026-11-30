-- Phase 6: moderation, anti-spam and reputation (docs/PLANO-MBS.md, 4.6).

-- --- Legal texts now live in code, with their version (D-90) -------------------------
delete from mbs.posts
where type = 'page' and slug in ('termos', 'privacidade', 'regras-do-forum', 'cookies');

-- --- The Ford-era area, with the engines Rafa listed (codes checked, D-91) ----------------
-- Only while it still has the original text, so an edit made in the panel stays.
update mbs.forum_categories
set description = '2.0 Duratec (B4204S3) do C30, S40 e V50; 1.6 turbo de 180 cv (B4164T) e 2.0 turbo de 240 cv (B4204T7) da linha 2011–2015, com o câmbio Powershift de dupla embreagem (MPS6).'
where slug = '4-cilindros-era-ford'
  and description = 'Os 4 cilindros da época em que a Volvo pertencia à Ford.';

-- --- Content waiting for the team ----------------------------------------------------------
-- "pending": a new member's first post, a post with a term under review, or one
-- held after reports. Nobody but the author and the team sees it.
alter table mbs.forum_topics drop constraint forum_topics_status_check;
alter table mbs.forum_topics add constraint forum_topics_status_check
  check (status in ('pending', 'open', 'closed', 'hidden'));
alter table mbs.forum_posts drop constraint forum_posts_status_check;
alter table mbs.forum_posts add constraint forum_posts_status_check
  check (status in ('pending', 'visible', 'deleted', 'hidden'));

alter table mbs.forum_topics
  add column held_reason text check (held_reason in ('first_post', 'term', 'reports'));
alter table mbs.forum_posts
  add column held_reason text check (held_reason in ('first_post', 'term', 'reports'));
create index forum_topics_pending_idx on mbs.forum_topics (created_at) where status = 'pending';
create index forum_posts_pending_idx on mbs.forum_posts (created_at) where status = 'pending';

drop policy "not hidden" on mbs.forum_topics;
create policy "public" on mbs.forum_topics for select to anon, authenticated
  using (status in ('open', 'closed'));
drop policy "visible" on mbs.forum_posts;
create policy "visible" on mbs.forum_posts for select to anon, authenticated
  using (status = 'visible' and exists (
    select 1 from mbs.forum_topics t where t.id = topic_id and t.status in ('open', 'closed')));

-- --- Reports ---------------------------------------------------------------------------------
create table mbs.reports (
  id bigint generated always as identity primary key,
  target_kind text not null check (target_kind in ('topic', 'post', 'profile')),
  target_id uuid not null,
  reporter_id uuid references mbs.profiles (id) on delete set null,
  reason text not null
    check (reason in ('spam', 'offensive', 'illegal', 'personal_data', 'off_topic', 'other')),
  details text check (details is null or length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolved_by uuid references mbs.profiles (id) on delete set null,
  resolved_at timestamptz,
  resolution text,
  created_at timestamptz not null default now()
);
-- one open report per person and target
create unique index reports_open_once on mbs.reports (target_kind, target_id, reporter_id)
  where status = 'open';
create index reports_status_idx on mbs.reports (status, created_at desc);
create index reports_target_idx on mbs.reports (target_kind, target_id);

-- --- Sanctions -------------------------------------------------------------------------------
create table mbs.member_sanctions (
  id bigint generated always as identity primary key,
  profile_id uuid not null references mbs.profiles (id) on delete cascade,
  kind text not null check (kind in ('warning', 'suspension', 'ban')),
  reason text not null check (length(reason) between 3 and 1000),
  -- end of a suspension
  ends_at timestamptz,
  created_by uuid references mbs.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references mbs.profiles (id) on delete set null,
  constraint member_sanctions_suspension check (kind <> 'suspension' or ends_at is not null)
);
create index member_sanctions_profile_idx on mbs.member_sanctions (profile_id, created_at desc);

-- --- Reputation (points for "useful" and accepted solutions) ----------------------------------
alter table mbs.profiles add column reputation int not null default 0;
grant select (reputation) on mbs.profiles to anon, authenticated;

create table mbs.reputation_events (
  id bigint generated always as identity primary key,
  profile_id uuid not null references mbs.profiles (id) on delete cascade,
  kind text not null check (kind in ('useful', 'solution')),
  points int not null,
  target_kind text not null check (target_kind in ('topic', 'post')),
  target_id uuid not null,
  actor_id uuid references mbs.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index reputation_events_once
  on mbs.reputation_events (kind, target_kind, target_id, actor_id);
create index reputation_events_profile_idx on mbs.reputation_events (profile_id);

-- --- Blocked terms and domains (edited in the panel) ------------------------------------------
create table mbs.blocked_terms (
  id bigint generated always as identity primary key,
  term text not null unique check (length(term) between 2 and 80),
  -- review: the post waits for the team; block: the post is refused
  action text not null default 'review' check (action in ('review', 'block')),
  created_at timestamptz not null default now()
);
create table mbs.blocked_domains (
  id bigint generated always as identity primary key,
  -- links to it are refused, and e-mails at it can't sign up
  domain text not null unique check (domain ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'),
  note text check (note is null or length(note) <= 200),
  created_at timestamptz not null default now()
);

-- --- Notices to the member (approved, moderation) --------------------------------------------
alter table mbs.notifications drop constraint notifications_kind_check;
alter table mbs.notifications add constraint notifications_kind_check
  check (kind in ('reply', 'mention', 'solution', 'new_topic', 'approved', 'moderation'));
alter table mbs.notifications
  add column message text check (message is null or length(message) <= 1000);

-- --- Settings ---------------------------------------------------------------------------------
-- How many first posts of a new member wait for the team (D-93).
insert into mbs.app_settings (key, value) values ('forum_review_first_posts', '1')
on conflict (key) do nothing;

-- --- Access: server only ----------------------------------------------------------------------
alter table mbs.reports enable row level security;
alter table mbs.member_sanctions enable row level security;
alter table mbs.reputation_events enable row level security;
alter table mbs.blocked_terms enable row level security;
alter table mbs.blocked_domains enable row level security;
revoke all on mbs.reports, mbs.member_sanctions, mbs.reputation_events, mbs.blocked_terms,
  mbs.blocked_domains from anon, authenticated;
