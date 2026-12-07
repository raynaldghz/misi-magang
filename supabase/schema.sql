-- Misi Magang · skema database Supabase
-- Jalankan sekali di Supabase: SQL Editor → New query → tempel → Run.
-- Satu baris per user: seluruh isi tracker (lamaran + setelan) disimpan sebagai JSON.

create table if not exists public.trackers (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb       not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Row Level Security: tanpa policy, tidak ada yang bisa akses sama sekali.
alter table public.trackers enable row level security;
alter table public.trackers force row level security;

-- Hapus policy lama kalau skrip dijalankan ulang
drop policy if exists "trackers_select_own" on public.trackers;
drop policy if exists "trackers_insert_own" on public.trackers;
drop policy if exists "trackers_update_own" on public.trackers;
drop policy if exists "trackers_delete_own" on public.trackers;

-- Hanya user yang login dan pemilik baris yang boleh baca/tulis barisnya sendiri
create policy "trackers_select_own" on public.trackers
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "trackers_insert_own" on public.trackers
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "trackers_update_own" on public.trackers
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "trackers_delete_own" on public.trackers
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Role anon (belum login) tidak diberi akses apa pun
revoke all on public.trackers from anon;
grant select, insert, update, delete on public.trackers to authenticated;

-- ---------------------------------------------------------------
-- OPSIONAL (disarankan): kunci tabel hanya untuk email kamu.
-- Ganti email di bawah, hapus tanda "--" di depannya, lalu Run.
-- Ini lapisan tambahan selain mematikan pendaftaran user baru.
-- ---------------------------------------------------------------
-- drop policy if exists "trackers_only_owner_email" on public.trackers;
-- create policy "trackers_only_owner_email" on public.trackers
--   as restrictive for all to authenticated
--   using ((auth.jwt() ->> 'email') = 'email-kamu@contoh.com')
--   with check ((auth.jwt() ->> 'email') = 'email-kamu@contoh.com');
