-- =========================================================
-- MIGRASI TAHAP 35 — Like, Dislike, dan Komentar untuk Berita & Dokumentasi (Galeri)
--
--   1. Tabel public.konten_reaksi: menyimpan suka (like) / tidak suka (dislike)
--      per konten (berita atau galeri) per voter_id anonim.
--   2. Tabel public.konten_komentar: menyimpan komentar pengunjung pada berita
--      atau dokumentasi galeri.
--   3. Fungsi RPC aman (SECURITY DEFINER):
--      - ambil_ringkasan_interaksi(p_tipe, p_ids)
--      - ubah_reaksi_konten(p_tipe, p_id, p_voter, p_reaksi)
--      - kirim_komentar_konten(p_tipe, p_id, p_nama, p_isi)
--
-- Aman dijalankan pada database yang sudah berjalan (non-destruktif, idempoten).
-- Pembatalan: sql/rollback_tahap35_interaksi_konten.sql
-- Jalankan di: Supabase > SQL Editor > New query > Run
-- =========================================================

begin;

create table if not exists public.konten_reaksi (
  id uuid primary key default gen_random_uuid(),
  target_tipe text not null check (target_tipe in ('berita', 'galeri')),
  target_id uuid not null,
  voter_id text not null check (char_length(voter_id) between 8 and 100),
  reaksi text not null check (reaksi in ('like', 'dislike')),
  diperbarui_pada timestamptz not null default now(),
  unique (target_tipe, target_id, voter_id)
);

create index if not exists idx_konten_reaksi_target
  on public.konten_reaksi (target_tipe, target_id);

alter table public.konten_reaksi enable row level security;

drop policy if exists "Admin boleh baca reaksi" on public.konten_reaksi;
create policy "Admin boleh baca reaksi"
  on public.konten_reaksi for select
  to authenticated
  using (exists (select 1 from public.admin_users where id = auth.uid()));

create table if not exists public.konten_komentar (
  id uuid primary key default gen_random_uuid(),
  target_tipe text not null check (target_tipe in ('berita', 'galeri')),
  target_id uuid not null,
  nama text not null check (char_length(btrim(nama)) between 2 and 80),
  isi text not null check (char_length(btrim(isi)) between 2 and 600),
  disetujui boolean not null default true,
  dibuat_pada timestamptz not null default now()
);

create index if not exists idx_konten_komentar_target
  on public.konten_komentar (target_tipe, target_id, dibuat_pada desc);

alter table public.konten_komentar enable row level security;

drop policy if exists "Publik boleh baca komentar disetujui" on public.konten_komentar;
create policy "Publik boleh baca komentar disetujui"
  on public.konten_komentar for select
  to anon, authenticated
  using (disetujui = true);

drop policy if exists "Admin boleh baca semua komentar" on public.konten_komentar;
create policy "Admin boleh baca semua komentar"
  on public.konten_komentar for select
  to authenticated
  using (exists (select 1 from public.admin_users where id = auth.uid()));

drop policy if exists "Admin boleh hapus komentar" on public.konten_komentar;
create policy "Admin boleh hapus komentar"
  on public.konten_komentar for delete
  to authenticated
  using (exists (select 1 from public.admin_users where id = auth.uid()));

grant select on public.konten_komentar to anon, authenticated;
grant delete on public.konten_komentar to authenticated;
grant select on public.konten_reaksi to authenticated;

-- Ambil ringkasan jumlah like, dislike, komentar, dan reaksi aktif pengunjung
create or replace function public.ambil_ringkasan_interaksi(
  p_tipe text,
  p_ids uuid[],
  p_voter text default ''
)
returns table (
  target_id uuid,
  likes bigint,
  dislikes bigint,
  komentar bigint,
  user_reaksi text
)
language sql
stable
security definer
set search_path = public
as $$
  with daftar as (
    select distinct unnest(coalesce(p_ids, array[]::uuid[])) as tid
  )
  select
    d.tid as target_id,
    coalesce((
      select count(*) from public.konten_reaksi r
      where r.target_tipe = p_tipe and r.target_id = d.tid and r.reaksi = 'like'
    ), 0) as likes,
    coalesce((
      select count(*) from public.konten_reaksi r
      where r.target_tipe = p_tipe and r.target_id = d.tid and r.reaksi = 'dislike'
    ), 0) as dislikes,
    coalesce((
      select count(*) from public.konten_komentar k
      where k.target_tipe = p_tipe and k.target_id = d.tid and k.disetujui = true
    ), 0) as komentar,
    coalesce((
      select r.reaksi from public.konten_reaksi r
      where r.target_tipe = p_tipe and r.target_id = d.tid and r.voter_id = p_voter
      limit 1
    ), '') as user_reaksi
  from daftar d
  where p_tipe in ('berita', 'galeri');
$$;

-- Toggle like / dislike per voter_id (klik ulang = batalkan reaksi)
create or replace function public.ubah_reaksi_konten(
  p_tipe text,
  p_id uuid,
  p_voter text,
  p_reaksi text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ada text;
  v_likes bigint;
  v_dislikes bigint;
  v_aktif text := '';
begin
  if p_tipe not in ('berita', 'galeri') then
    raise exception 'Tipe konten tidak valid';
  end if;
  if p_reaksi not in ('like', 'dislike') then
    raise exception 'Reaksi tidak valid';
  end if;
  if p_voter is null or char_length(btrim(p_voter)) < 8 or char_length(p_voter) > 100 then
    raise exception 'Identitas perangkat tidak valid';
  end if;

  select reaksi into v_ada
  from public.konten_reaksi
  where target_tipe = p_tipe and target_id = p_id and voter_id = btrim(p_voter);

  if v_ada = p_reaksi then
    delete from public.konten_reaksi
    where target_tipe = p_tipe and target_id = p_id and voter_id = btrim(p_voter);
    v_aktif := '';
  else
    insert into public.konten_reaksi (target_tipe, target_id, voter_id, reaksi, diperbarui_pada)
    values (p_tipe, p_id, btrim(p_voter), p_reaksi, now())
    on conflict (target_tipe, target_id, voter_id)
    do update set reaksi = excluded.reaksi, diperbarui_pada = now();
    v_aktif := p_reaksi;
  end if;

  select
    count(*) filter (where reaksi = 'like'),
    count(*) filter (where reaksi = 'dislike')
  into v_likes, v_dislikes
  from public.konten_reaksi
  where target_tipe = p_tipe and target_id = p_id;

  return jsonb_build_object(
    'likes', coalesce(v_likes, 0),
    'dislikes', coalesce(v_dislikes, 0),
    'user_reaksi', v_aktif
  );
end;
$$;

-- Kirim komentar baru tervalidasi
create or replace function public.kirim_komentar_konten(
  p_tipe text,
  p_id uuid,
  p_nama text,
  p_isi text
)
returns public.konten_komentar
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nama text := regexp_replace(btrim(coalesce(p_nama, '')), '\s+', ' ', 'g');
  v_isi text := btrim(coalesce(p_isi, ''));
  v_baris public.konten_komentar;
begin
  if p_tipe not in ('berita', 'galeri') then
    raise exception 'Tipe konten tidak valid';
  end if;
  if char_length(v_nama) < 2 or char_length(v_nama) > 80 then
    raise exception 'Nama wajib 2 sampai 80 karakter';
  end if;
  if char_length(v_isi) < 2 or char_length(v_isi) > 600 then
    raise exception 'Komentar wajib 2 sampai 600 karakter';
  end if;

  insert into public.konten_komentar (target_tipe, target_id, nama, isi, disetujui)
  values (p_tipe, p_id, v_nama, v_isi, true)
  returning * into v_baris;

  return v_baris;
end;
$$;

revoke all on function public.ambil_ringkasan_interaksi(text, uuid[], text) from public;
grant execute on function public.ambil_ringkasan_interaksi(text, uuid[], text) to anon, authenticated;

revoke all on function public.ubah_reaksi_konten(text, uuid, text, text) from public;
grant execute on function public.ubah_reaksi_konten(text, uuid, text, text) to anon, authenticated;

revoke all on function public.kirim_komentar_konten(text, uuid, text, text) from public;
grant execute on function public.kirim_komentar_konten(text, uuid, text, text) to anon, authenticated;

commit;
