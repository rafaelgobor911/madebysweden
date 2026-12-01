-- Phase 9: server errors, grouped (same route + message = one line with a counter).
-- Written by instrumentation (onRequestError), read by the panel and the
-- report-errors job. No personal data: the path is stored without the query
-- string and no headers, IPs or bodies are kept. Server only (no anon access).
create table mbs.error_events (
  fingerprint text primary key,
  message text not null,
  digest text,
  route_path text,
  route_type text,
  method text,
  path text,
  count int not null default 1,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  notified_at timestamptz
);
create index error_events_last_seen_idx on mbs.error_events (last_seen_at desc);
alter table mbs.error_events enable row level security;
