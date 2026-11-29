-- LOCAL ONLY (development, tests, CI). A stand-in for the parts of Supabase Auth
-- the account flows use (passwords, e-mail confirmation, one-time links), so
-- sign-up, login and password reset run end to end without a Supabase project
-- (D-73). Applied by `npm run db:migrate` only on the local bootstrap; never in
-- a Supabase project, and the app uses it only in demo mode without Supabase.
create schema if not exists mbs_local;

create table if not exists mbs_local.logins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  password_hash text,
  confirmed_at timestamptz,
  name text
);

create table if not exists mbs_local.tokens (
  token_hash text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('signup', 'magiclink', 'recovery')),
  expires_at timestamptz not null,
  used_at timestamptz
);
