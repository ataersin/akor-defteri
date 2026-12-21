-- Akor Defteri bulut kayıt tablosu.
-- Supabase panosu → SQL Editor → bu dosyanın tamamını yapıştır → Run.

create table if not exists public.songs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  doc jsonb not null,
  updated bigint not null default 0,
  primary key (user_id, id)
);

alter table public.songs enable row level security;

-- Herkes yalnızca kendi şarkılarını görür ve değiştirir.
drop policy if exists "kendi şarkılarım: oku" on public.songs;
drop policy if exists "kendi şarkılarım: ekle" on public.songs;
drop policy if exists "kendi şarkılarım: güncelle" on public.songs;
drop policy if exists "kendi şarkılarım: sil" on public.songs;
create policy "kendi şarkılarım: oku" on public.songs for select to authenticated using (user_id = (select auth.uid()));
create policy "kendi şarkılarım: ekle" on public.songs for insert to authenticated with check (user_id = (select auth.uid()));
create policy "kendi şarkılarım: güncelle" on public.songs for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "kendi şarkılarım: sil" on public.songs for delete to authenticated using (user_id = (select auth.uid()));
