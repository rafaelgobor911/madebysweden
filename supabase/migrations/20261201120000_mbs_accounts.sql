-- Phase 4: member accounts (docs/PLANO-MBS.md, 4.4). Logins live in Supabase
-- Auth (auth.users, shared with Buy My Volvo, D-05); everything the MBS keeps
-- about a person lives here, in schema mbs, and goes away when the account is
-- deleted (LGPD).

-- --- Profiles: what a member edits ----------------------------------------------
alter table mbs.profiles
  add column avatar_photo_id uuid,
  add column onboarded_at timestamptz;

-- --- Member photos (avatar and garage) -------------------------------------------
-- Separate from the editorial media library. Processed like any upload (sizes,
-- no EXIF/GPS) and served from the same storage, under "membros/".
create table mbs.member_photos (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references mbs.profiles (id) on delete cascade,
  kind text not null check (kind in ('avatar', 'garage')),
  vehicle_id uuid,
  storage_key text not null,
  width int not null,
  height int not null,
  variants jsonb not null,
  alt text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index member_photos_profile_idx on mbs.member_photos (profile_id);
create index member_photos_vehicle_idx on mbs.member_photos (vehicle_id);

alter table mbs.profiles
  add constraint profiles_avatar_fk foreign key (avatar_photo_id)
  references mbs.member_photos (id) on delete set null;

-- --- Garage ------------------------------------------------------------------------
create table mbs.garage_vehicles (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references mbs.profiles (id) on delete cascade,
  model_id text not null references mbs.vehicle_models (id),
  generation_id text references mbs.vehicle_generations (id) on delete set null,
  year int not null check (year between 1927 and 2100),
  -- engine or version as the owner writes it ("T8 Inscription", "2.0 turbo")
  version text check (version is null or length(version) between 1 and 60),
  color text check (color is null or length(color) between 1 and 40),
  km int check (km is null or km between 0 and 2000000),
  -- own: "tenho"; owned: "já tive"
  ownership text not null default 'own' check (ownership in ('own', 'owned')),
  -- the car shown next to the member's name (one per member)
  is_primary boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger garage_vehicles_updated_at before update on mbs.garage_vehicles
  for each row execute function mbs.set_updated_at();
create index garage_vehicles_profile_idx on mbs.garage_vehicles (profile_id);
create unique index garage_vehicles_one_primary on mbs.garage_vehicles (profile_id) where is_primary;

alter table mbs.member_photos
  add constraint member_photos_vehicle_fk foreign key (vehicle_id)
  references mbs.garage_vehicles (id) on delete cascade;

-- --- Legal acceptances (which version of which document, when) --------------------
create table mbs.terms_acceptances (
  id bigint generated always as identity primary key,
  profile_id uuid not null references mbs.profiles (id) on delete cascade,
  document text not null check (document in ('termos', 'privacidade', 'regras-do-forum')),
  version text not null,
  accepted_at timestamptz not null default now()
);
create index terms_acceptances_profile_idx on mbs.terms_acceptances (profile_id);

-- --- E-mail preferences (transactional e-mails always go out) ---------------------
create table mbs.email_preferences (
  profile_id uuid primary key references mbs.profiles (id) on delete cascade,
  replies boolean not null default true,
  daily_digest boolean not null default false,
  newsletter boolean not null default false,
  updated_at timestamptz not null default now()
);

-- --- Outgoing e-mail log ------------------------------------------------------------
-- What was sent, to whom and whether it worked. The body (which can carry a
-- login link) is kept only in demo mode, for tests and the staging review.
create table mbs.email_outbox (
  id bigint generated always as identity primary key,
  to_address text not null,
  kind text not null,
  subject text not null,
  status text not null check (status in ('sent', 'failed', 'logged')),
  error text,
  body_text text,
  created_at timestamptz not null default now()
);
create index email_outbox_created_idx on mbs.email_outbox (created_at desc);

-- --- Rate limits (keys carry hashed IPs or e-mails, never the raw value) ----------
create table mbs.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 1,
  primary key (key, window_start)
);

-- --- Access -------------------------------------------------------------------------
alter table mbs.member_photos enable row level security;
alter table mbs.garage_vehicles enable row level security;
alter table mbs.terms_acceptances enable row level security;
alter table mbs.email_preferences enable row level security;
alter table mbs.email_outbox enable row level security;
alter table mbs.rate_limits enable row level security;
revoke all on mbs.member_photos, mbs.garage_vehicles, mbs.terms_acceptances,
  mbs.email_preferences, mbs.email_outbox, mbs.rate_limits from anon, authenticated;

-- The public profile shows the garage and the photos.
grant select (id, profile_id, model_id, generation_id, year, version, color, km, ownership,
  is_primary, sort_order) on mbs.garage_vehicles to anon, authenticated;
create policy "public" on mbs.garage_vehicles for select to anon, authenticated using (true);
grant select (id, profile_id, kind, vehicle_id, width, height, variants, alt, sort_order)
  on mbs.member_photos to anon, authenticated;
create policy "public" on mbs.member_photos for select to anon, authenticated using (true);
grant select (avatar_photo_id) on mbs.profiles to anon, authenticated;
