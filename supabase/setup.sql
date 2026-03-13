-- =============================================================
-- strangercall.live — Supabase database setup
-- Run this in: Supabase Dashboard → SQL Editor → New Query
-- =============================================================

-- Reports table
-- Stores anonymized abuse reports from flagged calls.
-- No personally identifying information is stored.
create table if not exists reports (
  id            uuid        default gen_random_uuid() primary key,
  room_id       text        not null,          -- random UUID, not linked to users
  category      text        not null,          -- e.g. "harassment", "spam"
  reporter_hash text,                          -- 16-char SHA-256 of ephemeral session ID
  created_at    timestamptz default now()
);

-- Row-Level Security
-- Allow any anonymous user to INSERT reports (the app uses the anon key).
-- Only the Supabase service role (your dashboard) can SELECT/UPDATE/DELETE.
alter table reports enable row level security;

create policy "anon_insert_reports"
  on reports
  for insert
  to anon
  with check (true);

-- Optional: auto-purge reports older than 30 days
-- Uncomment if you have the pg_cron extension enabled (Supabase Pro):
--
-- select cron.schedule(
--   'purge-old-reports',
--   '0 3 * * *',
--   $$delete from reports where created_at < now() - interval '30 days'$$
-- );

-- =============================================================
-- No tables are required for signaling.
-- WebRTC SDP/ICE messages are sent via Supabase Realtime
-- broadcast channels and are never persisted to the database.
-- =============================================================
