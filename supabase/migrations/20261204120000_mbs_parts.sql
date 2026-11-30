-- Phase 7: classified ads of parts and accessories (docs/PLANO-MBS.md, 4.7).
-- Cars are sold only on Buy My Volvo. The site doesn't broker or guarantee
-- anything: it puts members in touch.

create table mbs.part_categories (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  name text not null,
  sort_order int not null default 0
);
insert into mbs.part_categories (id, name, sort_order) values
  ('rodas-e-pneus', 'Rodas e pneus', 1),
  ('iluminacao', 'Iluminação', 2),
  ('carroceria', 'Carroceria e vidros', 3),
  ('interior', 'Interior e bancos', 4),
  ('motor-e-cambio', 'Motor e câmbio', 5),
  ('suspensao-e-freios', 'Suspensão e freios', 6),
  ('eletrica-e-eletronica', 'Elétrica e eletrônica', 7),
  ('acessorios', 'Acessórios', 8),
  ('manuais-e-literatura', 'Manuais e literatura', 9),
  ('outros', 'Outros', 10);

-- The number goes at the end of the address (/pecas/<slug>-<number>, D-10).
create sequence mbs.part_listing_number_seq start 2300;

create table mbs.part_listings (
  id uuid primary key default gen_random_uuid(),
  number int not null unique default nextval('mbs.part_listing_number_seq'),
  -- the ad goes with the account (it carries the seller's contact)
  seller_id uuid not null references mbs.profiles (id) on delete cascade,
  category_id text not null references mbs.part_categories (id),
  title text not null check (length(title) between 5 and 120),
  slug text not null check (slug ~ '^[a-z0-9-]*$'),
  description text not null check (length(description) between 10 and 4000),
  condition text not null check (condition in ('new', 'used', 'refurbished')),
  -- null: "a combinar"
  price_cents bigint check (price_cents is null or price_cents between 100 and 100000000),
  part_number text check (part_number is null or length(part_number) between 2 and 60),
  city text not null check (length(city) between 2 and 80),
  uf char(2) not null check (uf in (
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
    'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO')),
  -- contact: WhatsApp (E.164) and/or e-mail, shown only to signed-in members
  contact_whatsapp text check (contact_whatsapp is null or contact_whatsapp ~ '^\+55[1-9][0-9]{9,10}$'),
  contact_email text check (contact_email is null or contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  -- pending: a term under review or held by reports; removed: taken down by the team
  status text not null default 'active'
    check (status in ('pending', 'active', 'sold', 'expired', 'removed')),
  held_reason text check (held_reason in ('term', 'reports')),
  expires_at timestamptz not null,
  expiry_warned_at timestamptz,
  renewed_at timestamptz,
  sold_at timestamptz,
  views_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_vector tsvector generated always as (
    setweight(to_tsvector('mbs.pt_unaccent'::regconfig, title), 'A')
    || setweight(to_tsvector('mbs.pt_unaccent'::regconfig, coalesce(part_number, '')), 'A')
    || setweight(to_tsvector('mbs.pt_unaccent'::regconfig, description), 'C')
  ) stored,
  constraint part_listings_contact check (contact_whatsapp is not null or contact_email is not null)
);
create trigger part_listings_updated_at before update on mbs.part_listings
  for each row execute function mbs.set_updated_at();
create index part_listings_active_idx on mbs.part_listings (created_at desc) where status = 'active';
create index part_listings_seller_idx on mbs.part_listings (seller_id);
create index part_listings_category_idx on mbs.part_listings (category_id, created_at desc);
create index part_listings_expiry_idx on mbs.part_listings (expires_at) where status = 'active';
create index part_listings_search_idx on mbs.part_listings using gin (search_vector);
create index part_listings_pending_idx on mbs.part_listings (created_at) where status = 'pending';

-- Models (and years) a part fits.
create table mbs.part_listing_models (
  listing_id uuid not null references mbs.part_listings (id) on delete cascade,
  model_id text not null references mbs.vehicle_models (id),
  year_from int check (year_from is null or year_from between 1927 and 2100),
  year_to int check (year_to is null or year_to between 1927 and 2100),
  primary key (listing_id, model_id),
  check (year_from is null or year_to is null or year_to >= year_from)
);
create index part_listing_models_model_idx on mbs.part_listing_models (model_id);

-- Photos of an ad are member photos too (same processing: sizes, no EXIF/GPS).
alter table mbs.member_photos drop constraint member_photos_kind_check;
alter table mbs.member_photos add constraint member_photos_kind_check
  check (kind in ('avatar', 'garage', 'forum', 'part'));
alter table mbs.member_photos
  add column part_listing_id uuid references mbs.part_listings (id) on delete cascade;
create index member_photos_part_idx on mbs.member_photos (part_listing_id);
grant select (part_listing_id) on mbs.member_photos to anon, authenticated;

-- Ads can be reported; sellers hear about expiry in their notifications.
alter table mbs.reports drop constraint reports_target_kind_check;
alter table mbs.reports add constraint reports_target_kind_check
  check (target_kind in ('topic', 'post', 'profile', 'listing'));
alter table mbs.notifications drop constraint notifications_kind_check;
alter table mbs.notifications add constraint notifications_kind_check
  check (kind in ('reply', 'mention', 'solution', 'new_topic', 'approved', 'moderation', 'listing'));

-- Settings (panel): days an ad stays up, and the minimum level to sell (D-104).
insert into mbs.app_settings (key, value) values ('parts_days', '60'), ('parts_min_level', '0')
on conflict (key) do nothing;

-- --- Access -----------------------------------------------------------------------------------
alter table mbs.part_categories enable row level security;
alter table mbs.part_listings enable row level security;
alter table mbs.part_listing_models enable row level security;
revoke all on mbs.part_categories, mbs.part_listings, mbs.part_listing_models from anon, authenticated;

grant select on mbs.part_categories to anon, authenticated;
create policy "public" on mbs.part_categories for select to anon, authenticated using (true);

-- Public ads (active and sold), without the contact and internal fields.
grant select (id, number, seller_id, category_id, title, slug, description, condition, price_cents,
  part_number, city, uf, status, expires_at, sold_at, views_count, created_at, updated_at, search_vector)
  on mbs.part_listings to anon, authenticated;
create policy "public ads" on mbs.part_listings for select to anon, authenticated
  using (status in ('active', 'sold'));

grant select on mbs.part_listing_models to anon, authenticated;
create policy "of public ads" on mbs.part_listing_models for select to anon, authenticated
  using (exists (select 1 from mbs.part_listings l where l.id = listing_id and l.status in ('active', 'sold')));
