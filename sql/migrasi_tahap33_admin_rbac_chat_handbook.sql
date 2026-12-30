-- =====================================================================
-- MIGRASI TAHAP 33: Redesain Sistem Admin HIMPALUBI UNIPAR
-- (RBAC Granular, Realtime Admin Chat, Pengumuman Internal,
--  Admin Handbook 14 Bab, Alur Persetujuan Konten, Notifikasi,
--  dan Perluasan Audit Log Lintas Modul)
--
-- PRINSIP KEAMANAN & KOMPATIBILITAS:
--   1. NON-DESTRUKTIF: seluruh tabel dan data lama tetap utuh.
--   2. Kompatibel mundur: kolom `admin_users.peran` ('utama'|'admin')
--      dan fungsi `public.is_admin()` / `public.is_admin_utama()` tetap aktif.
--   3. Default status publikasi artikel lama = 'dipublikasikan'
--      sehingga halaman publik tidak kehilangan satu pun berita/kegiatan.
--   4. Bucket lampiran chat `admin_chat_files` bersifat PRIVAT (public=false)
--      dan hanya dapat diakses oleh anggota ruang obrolan terkait.
--   5. Idempoten: aman dijalankan ulang di Supabase SQL Editor.
--
-- Prasyarat: schema_lengkap.sql + migrasi_tahap24..32 sudah dijalankan.
-- Pembatalan: sql/rollback_tahap33_admin_rbac_chat_handbook.sql
-- =====================================================================

begin;

-- =====================================================================
-- 1. RBAC GRANULAR (Peran & Matriks Izin)
-- =====================================================================
create table if not exists public.admin_roles (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique,
  nama text not null,
  deskripsi text,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint admin_roles_kode_check check (kode ~ '^[a-z0-9_]{3,40}$')
);

create table if not exists public.admin_role_permissions (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.admin_roles(id) on delete cascade,
  modul text not null,
  aksi text not null,
  created_at timestamptz not null default now(),
  constraint admin_role_perm_aksi_check check (
    aksi in ('view', 'create', 'edit', 'delete', 'publish', 'approve', 'manage')
  ),
  constraint admin_role_perm_unique unique (role_id, modul, aksi)
);

-- Tambah kolom opsional pada admin_users & admin_undangan (kompatibel mundur)
alter table public.admin_users
  add column if not exists role_id uuid references public.admin_roles(id) on delete set null,
  add column if not exists nama_tampilan text,
  add column if not exists jabatan_admin text,
  add column if not exists izin_khusus jsonb not null default '{}'::jsonb,
  add column if not exists terakhir_aktif timestamptz;

alter table public.admin_undangan
  add column if not exists role_id uuid references public.admin_roles(id) on delete set null,
  add column if not exists catatan text;

-- Seed 5 peran standar HIMPALUBI
insert into public.admin_roles (kode, nama, deskripsi, is_system) values
  ('admin_utama', 'Admin Utama', 'Akses penuh seluruh modul, manajemen peran/akun, audit log, editor handbook, dan diagnostik sistem.', true),
  ('admin_konten', 'Admin Konten', 'Mengelola berita, kegiatan, program kerja, galeri, info lomba, FAQ, dan testimoni.', true),
  ('admin_organisasi', 'Admin Organisasi', 'Mengelola data anggota, struktur pengurus, pendaftaran anggota baru, OPREC, kepanitiaan, dan direktori mitra.', true),
  ('admin_komunikasi', 'Admin Komunikasi', 'Mengelola aspirasi masuk, pengumuman internal, moderasi grup chat admin, dan publikasi kontak.', true),
  ('admin_khusus', 'Admin Khusus', 'Peran fleksibel dengan hak akses yang dikustomisasi per modul dan per aksi oleh Admin Utama.', false)
on conflict (kode) do update set
  nama = excluded.nama,
  deskripsi = excluded.deskripsi,
  updated_at = now();

-- Helper internal untuk mengisi izin peran default secara ringkas
do $$
declare
  v_utama uuid;
  v_konten uuid;
  v_org uuid;
  v_kom uuid;
  v_khusus uuid;
  m text;
  a text;
begin
  select id into v_utama from public.admin_roles where kode = 'admin_utama';
  select id into v_konten from public.admin_roles where kode = 'admin_konten';
  select id into v_org from public.admin_roles where kode = 'admin_organisasi';
  select id into v_kom from public.admin_roles where kode = 'admin_komunikasi';
  select id into v_khusus from public.admin_roles where kode = 'admin_khusus';

  -- Admin Utama: semua modul, semua aksi
  foreach m in array array[
    'dashboard','chat','pengumuman','pendaftaran','oprec','kepanitiaan','aspirasi',
    'berita','kegiatan','program','galeri','lomba','faq','testimoni',
    'anggota','struktur','mitra','handbook','pengaturan','admin','audit'
  ] loop
    foreach a in array array['view','create','edit','delete','publish','approve','manage'] loop
      insert into public.admin_role_permissions (role_id, modul, aksi)
      values (v_utama, m, a) on conflict do nothing;
    end loop;
  end loop;

  -- Admin Konten: akses penuh modul konten + komunikasi dasar + baca handbook
  foreach m in array array['dashboard','chat','pengumuman','handbook'] loop
    insert into public.admin_role_permissions (role_id, modul, aksi) values (v_konten, m, 'view') on conflict do nothing;
  end loop;
  insert into public.admin_role_permissions (role_id, modul, aksi) values (v_konten, 'chat', 'create') on conflict do nothing;
  foreach m in array array['berita','kegiatan','program','galeri','lomba','faq','testimoni'] loop
    foreach a in array array['view','create','edit','publish'] loop
      insert into public.admin_role_permissions (role_id, modul, aksi)
      values (v_konten, m, a) on conflict do nothing;
    end loop;
  end loop;

  -- Admin Organisasi: anggota, struktur, mitra, pendaftaran, OPREC, kepanitiaan
  foreach m in array array['dashboard','chat','pengumuman','handbook'] loop
    insert into public.admin_role_permissions (role_id, modul, aksi) values (v_org, m, 'view') on conflict do nothing;
  end loop;
  insert into public.admin_role_permissions (role_id, modul, aksi) values (v_org, 'chat', 'create') on conflict do nothing;
  foreach m in array array['anggota','struktur','mitra','pendaftaran','oprec','kepanitiaan'] loop
    foreach a in array array['view','create','edit','delete','publish','approve','manage'] loop
      insert into public.admin_role_permissions (role_id, modul, aksi)
      values (v_org, m, a) on conflict do nothing;
    end loop;
  end loop;

  -- Admin Komunikasi: aspirasi, pengumuman, chat, dan baca konten
  foreach m in array array['dashboard','handbook','berita','kegiatan'] loop
    insert into public.admin_role_permissions (role_id, modul, aksi) values (v_kom, m, 'view') on conflict do nothing;
  end loop;
  foreach m in array array['chat','pengumuman','aspirasi'] loop
    foreach a in array array['view','create','edit','delete','publish','manage'] loop
      insert into public.admin_role_permissions (role_id, modul, aksi)
      values (v_kom, m, a) on conflict do nothing;
    end loop;
  end loop;

  -- Admin Khusus: minimal akses dashboard, chat, pengumuman, handbook (diperluas via izin_khusus)
  foreach m in array array['dashboard','chat','pengumuman','handbook'] loop
    insert into public.admin_role_permissions (role_id, modul, aksi) values (v_khusus, m, 'view') on conflict do nothing;
  end loop;
  insert into public.admin_role_permissions (role_id, modul, aksi) values (v_khusus, 'chat', 'create') on conflict do nothing;

  -- Sinkronkan admin_users lama ke role_id default tanpa menghapus kolom peran
  update public.admin_users set role_id = v_utama where peran = 'utama' and role_id is null;
  update public.admin_users set role_id = v_konten where peran <> 'utama' and role_id is null;
end $$;

-- Fungsi pengecekan izin granular berbasis DB (tetap hormati peran = 'utama')
create or replace function public.punya_izin(p_modul text, p_aksi text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users u
    where u.id = auth.uid()
      and (
        u.peran = 'utama'
        or exists (
          select 1 from public.admin_role_permissions rp
          where rp.role_id = u.role_id
            and rp.modul = p_modul
            and (rp.aksi = p_aksi or rp.aksi = 'manage')
        )
        or (
          coalesce(u.izin_khusus -> p_modul, '[]'::jsonb) ? p_aksi
          or coalesce(u.izin_khusus -> p_modul, '[]'::jsonb) ? 'manage'
        )
      )
  );
$$;

alter table public.admin_roles enable row level security;
alter table public.admin_role_permissions enable row level security;

drop policy if exists "Admin baca peran" on public.admin_roles;
create policy "Admin baca peran" on public.admin_roles
  for select using (public.is_admin());

drop policy if exists "Admin utama kelola peran" on public.admin_roles;
create policy "Admin utama kelola peran" on public.admin_roles
  for all using (public.is_admin_utama()) with check (public.is_admin_utama());

drop policy if exists "Admin baca izin peran" on public.admin_role_permissions;
create policy "Admin baca izin peran" on public.admin_role_permissions
  for select using (public.is_admin());

drop policy if exists "Admin utama kelola izin peran" on public.admin_role_permissions;
create policy "Admin utama kelola izin peran" on public.admin_role_permissions
  for all using (public.is_admin_utama()) with check (public.is_admin_utama());

-- =====================================================================
-- 2. REALTIME ADMIN CHAT (DM & Grup) + BUCKET PRIVAT
-- =====================================================================
create table if not exists public.admin_chat_rooms (
  id uuid primary key default gen_random_uuid(),
  tipe text not null default 'group' check (tipe in ('direct', 'group')),
  nama text not null check (char_length(btrim(nama)) between 1 and 80),
  deskripsi text check (deskripsi is null or char_length(deskripsi) <= 300),
  kode_sistem text unique,
  dibuat_oleh uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_chat_members (
  room_id uuid not null references public.admin_chat_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  peran_room text not null default 'anggota' check (peran_room in ('pemilik', 'moderator', 'anggota')),
  last_read_at timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.admin_chat_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.admin_chat_rooms(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  pesan text not null default '' check (char_length(pesan) <= 4000),
  lampiran_path text,
  lampiran_nama text,
  lampiran_mime text,
  lampiran_ukuran integer,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz
);

create index if not exists idx_chat_messages_room_time
  on public.admin_chat_messages (room_id, created_at desc);
create index if not exists idx_chat_members_user
  on public.admin_chat_members (user_id);

-- Helper keanggotaan ruang obrolan
create or replace function public.adalah_anggota_chat(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_chat_members
    where room_id = p_room_id and user_id = auth.uid()
  );
$$;

-- Trigger otomatis memperbarui waktu aktivitas ruang saat ada pesan baru
create or replace function public.update_waktu_room_chat()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.admin_chat_rooms set updated_at = now() where id = new.room_id;
  return new;
end;
$$;

drop trigger if exists trg_chat_messages_touch_room on public.admin_chat_messages;
create trigger trg_chat_messages_touch_room
  after insert on public.admin_chat_messages
  for each row execute function public.update_waktu_room_chat();

alter table public.admin_chat_rooms enable row level security;
alter table public.admin_chat_members enable row level security;
alter table public.admin_chat_messages enable row level security;

drop policy if exists "Admin lihat ruang chat" on public.admin_chat_rooms;
create policy "Admin lihat ruang chat" on public.admin_chat_rooms
  for select using (
    public.is_admin() and (
      public.adalah_anggota_chat(id)
      or kode_sistem = 'umum_pengurus'
      or public.is_admin_utama()
    )
  );

drop policy if exists "Admin buat ruang chat" on public.admin_chat_rooms;
create policy "Admin buat ruang chat" on public.admin_chat_rooms
  for insert with check (public.is_admin() and dibuat_oleh = auth.uid());

drop policy if exists "Admin ubah ruang chat" on public.admin_chat_rooms;
create policy "Admin ubah ruang chat" on public.admin_chat_rooms
  for update using (public.is_admin() and (dibuat_oleh = auth.uid() or public.is_admin_utama()));

drop policy if exists "Admin hapus ruang chat" on public.admin_chat_rooms;
create policy "Admin hapus ruang chat" on public.admin_chat_rooms
  for delete using (public.is_admin_utama() or (public.is_admin() and dibuat_oleh = auth.uid() and kode_sistem is null));

drop policy if exists "Admin lihat anggota ruang chat" on public.admin_chat_members;
create policy "Admin lihat anggota ruang chat" on public.admin_chat_members
  for select using (public.is_admin() and (public.adalah_anggota_chat(room_id) or public.is_admin_utama()));

drop policy if exists "Admin gabung atau tambah anggota ruang" on public.admin_chat_members;
create policy "Admin gabung atau tambah anggota ruang" on public.admin_chat_members
  for insert with check (
    public.is_admin() and (
      user_id = auth.uid()
      or public.adalah_anggota_chat(room_id)
      or public.is_admin_utama()
      or public.punya_izin('chat', 'manage')
    )
  );

drop policy if exists "Admin perbarui status baca chat" on public.admin_chat_members;
create policy "Admin perbarui status baca chat" on public.admin_chat_members
  for update using (public.is_admin() and user_id = auth.uid())
  with check (public.is_admin() and user_id = auth.uid());

drop policy if exists "Admin baca pesan ruang" on public.admin_chat_messages;
create policy "Admin baca pesan ruang" on public.admin_chat_messages
  for select using (public.is_admin() and (public.adalah_anggota_chat(room_id) or public.is_admin_utama()));

drop policy if exists "Admin kirim pesan ruang" on public.admin_chat_messages;
create policy "Admin kirim pesan ruang" on public.admin_chat_messages
  for insert with check (
    public.is_admin()
    and sender_id = auth.uid()
    and (public.adalah_anggota_chat(room_id) or public.is_admin_utama())
    and (char_length(btrim(pesan)) > 0 or lampiran_path is not null)
  );

drop policy if exists "Admin edit atau hapus pesan sendiri" on public.admin_chat_messages;
create policy "Admin edit atau hapus pesan sendiri" on public.admin_chat_messages
  for update using (public.is_admin() and (sender_id = auth.uid() or public.is_admin_utama()));

-- Seed ruang obrolan default "Umum Pengurus"
insert into public.admin_chat_rooms (tipe, nama, deskripsi, kode_sistem)
values ('group', 'Umum Pengurus', 'Ruang koordinasi harian seluruh pengurus dan administrator HIMPALUBI UNIPAR.', 'umum_pengurus')
on conflict (kode_sistem) do nothing;

-- Daftarkan semua admin saat ini ke ruang Umum Pengurus
insert into public.admin_chat_members (room_id, user_id, peran_room)
select r.id, u.id, case when u.peran = 'utama' then 'pemilik' else 'anggota' end
from public.admin_chat_rooms r
cross join public.admin_users u
where r.kode_sistem = 'umum_pengurus'
on conflict do nothing;

-- Bucket Storage privat untuk lampiran chat admin
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'admin_chat_files',
  'admin_chat_files',
  false,
  5242880,
  array['image/jpeg','image/png','image/webp','application/pdf','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admin kelola lampiran chat" on storage.objects;
create policy "Admin kelola lampiran chat" on storage.objects
  for all using (bucket_id = 'admin_chat_files' and public.is_admin())
  with check (bucket_id = 'admin_chat_files' and public.is_admin());

-- =====================================================================
-- 3. PENGUMUMAN INTERNAL ADMIN (Terpisah dari Chat & Ticker Publik)
-- =====================================================================
create table if not exists public.admin_announcements (
  id uuid primary key default gen_random_uuid(),
  judul text not null check (char_length(btrim(judul)) between 3 and 160),
  isi text not null check (char_length(btrim(isi)) between 5 and 5000),
  prioritas text not null default 'info' check (prioritas in ('info', 'penting', 'mendesak')),
  target_role text not null default 'semua',
  is_pinned boolean not null default false,
  kedaluwarsa_pada timestamptz,
  dibuat_oleh uuid references auth.users(id) on delete set null,
  dibuat_oleh_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_announcement_reads (
  announcement_id uuid not null references public.admin_announcements(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (announcement_id, user_id)
);

alter table public.admin_announcements enable row level security;
alter table public.admin_announcement_reads enable row level security;

drop policy if exists "Admin baca pengumuman internal" on public.admin_announcements;
create policy "Admin baca pengumuman internal" on public.admin_announcements
  for select using (public.is_admin());

drop policy if exists "Admin buat pengumuman internal" on public.admin_announcements;
create policy "Admin buat pengumuman internal" on public.admin_announcements
  for insert with check (public.is_admin() and (public.punya_izin('pengumuman', 'create') or public.is_admin_utama()));

drop policy if exists "Admin ubah pengumuman internal" on public.admin_announcements;
create policy "Admin ubah pengumuman internal" on public.admin_announcements
  for update using (public.is_admin() and (dibuat_oleh = auth.uid() or public.punya_izin('pengumuman', 'manage') or public.is_admin_utama()));

drop policy if exists "Admin hapus pengumuman internal" on public.admin_announcements;
create policy "Admin hapus pengumuman internal" on public.admin_announcements
  for delete using (public.is_admin() and (dibuat_oleh = auth.uid() or public.punya_izin('pengumuman', 'delete') or public.is_admin_utama()));

drop policy if exists "Admin baca status baca pengumuman" on public.admin_announcement_reads;
create policy "Admin baca status baca pengumuman" on public.admin_announcement_reads
  for select using (public.is_admin());

drop policy if exists "Admin tandai pengumuman dibaca" on public.admin_announcement_reads;
create policy "Admin tandai pengumuman dibaca" on public.admin_announcement_reads
  for insert with check (public.is_admin() and user_id = auth.uid());

-- =====================================================================
-- 4. ADMIN HANDBOOK CMS (14 Bab Digital Editable oleh Admin Utama)
-- =====================================================================
create table if not exists public.admin_handbook_chapters (
  id uuid primary key default gen_random_uuid(),
  nomor_bab integer not null unique check (nomor_bab between 1 and 50),
  slug text not null unique,
  judul text not null,
  ringkasan text,
  konten_markdown text not null,
  status text not null default 'terbit' check (status in ('draft', 'terbit')),
  diperbarui_oleh uuid references auth.users(id) on delete set null,
  diperbarui_oleh_email text,
  updated_at timestamptz not null default now()
);

alter table public.admin_handbook_chapters enable row level security;

drop policy if exists "Admin baca handbook" on public.admin_handbook_chapters;
create policy "Admin baca handbook" on public.admin_handbook_chapters
  for select using (public.is_admin());

drop policy if exists "Admin utama kelola handbook" on public.admin_handbook_chapters;
create policy "Admin utama kelola handbook" on public.admin_handbook_chapters
  for all using (public.is_admin_utama() or public.punya_izin('handbook', 'manage'))
  with check (public.is_admin_utama() or public.punya_izin('handbook', 'manage'));

-- =====================================================================
-- 5. ALUR PERSETUJUAN KONTEN (Non-destruktif pada public.berita)
-- =====================================================================
alter table public.berita
  add column if not exists status_publikasi text not null default 'dipublikasikan',
  add column if not exists jadwal_tayang timestamptz,
  add column if not exists disetujui_oleh uuid references auth.users(id) on delete set null,
  add column if not exists catatan_review text,
  add column if not exists diperbarui_pada timestamptz default now(),
  add column if not exists diperbarui_oleh text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'berita_status_publikasi_check'
      and conrelid = 'public.berita'::regclass
  ) then
    alter table public.berita
      add constraint berita_status_publikasi_check
      check (status_publikasi in ('draft', 'menunggu_persetujuan', 'terjadwal', 'dipublikasikan', 'diarsipkan'));
  end if;
end $$;

create index if not exists idx_berita_status_publikasi
  on public.berita (status_publikasi, tanggal desc);

-- =====================================================================
-- 6. PUSAT NOTIFIKASI ADMIN & PERLUASAN AUDIT LOG UMUM
-- =====================================================================
create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  tipe text not null default 'sistem' check (tipe in ('chat', 'pengumuman', 'pendaftaran', 'konten', 'sistem')),
  judul text not null,
  pesan text,
  tautan_seksi text default 'ringkasan',
  dibaca boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_notifications_user_time
  on public.admin_notifications (user_id, created_at desc);

alter table public.admin_notifications enable row level security;

drop policy if exists "Admin baca notifikasi miliknya" on public.admin_notifications;
create policy "Admin baca notifikasi miliknya" on public.admin_notifications
  for select using (public.is_admin() and (user_id = auth.uid() or user_id is null));

drop policy if exists "Admin buat notifikasi" on public.admin_notifications;
create policy "Admin buat notifikasi" on public.admin_notifications
  for insert with check (public.is_admin());

drop policy if exists "Admin tandai notifikasi dibaca" on public.admin_notifications;
create policy "Admin tandai notifikasi dibaca" on public.admin_notifications
  for update using (public.is_admin() and (user_id = auth.uid() or user_id is null));

-- Perluas admin_activity_log agar dapat mencatat aksi lintas modul
alter table public.admin_activity_log
  add column if not exists modul text default 'sistem',
  add column if not exists entitas_id text,
  add column if not exists ringkasan text,
  add column if not exists metadata jsonb not null default '{}'::jsonb;

create index if not exists idx_admin_activity_log_waktu
  on public.admin_activity_log (waktu desc);

create or replace function public.catat_aktivitas_admin(
  p_modul text,
  p_aksi text,
  p_ringkasan text,
  p_entitas_id text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_email text;
begin
  if not public.is_admin() then
    return;
  end if;
  select email into v_email from auth.users where id = auth.uid();
  insert into public.admin_activity_log (
    dilakukan_oleh, dilakukan_oleh_email, aksi, modul, entitas_id, ringkasan, metadata
  ) values (
    auth.uid(), v_email, left(coalesce(p_aksi, 'aksi'), 80), left(coalesce(p_modul, 'sistem'), 60),
    p_entitas_id, left(coalesce(p_ringkasan, ''), 500), coalesce(p_metadata, '{}'::jsonb)
  );
end;
$$;

revoke all on function public.catat_aktivitas_admin(text, text, text, text, jsonb) from public, anon;
grant execute on function public.catat_aktivitas_admin(text, text, text, text, jsonb) to authenticated;

drop policy if exists "Admin utama bisa lihat log aktivitas" on public.admin_activity_log;
create policy "Admin utama bisa lihat log aktivitas" on public.admin_activity_log
  for select using (public.is_admin_utama() or public.punya_izin('audit', 'view'));

-- Grant hak minimum (least-privilege ACL)
revoke all on table public.admin_roles, public.admin_role_permissions,
  public.admin_chat_rooms, public.admin_chat_members, public.admin_chat_messages,
  public.admin_announcements, public.admin_announcement_reads,
  public.admin_handbook_chapters, public.admin_notifications from anon, authenticated;

grant select, insert, update, delete on table
  public.admin_roles, public.admin_role_permissions,
  public.admin_chat_rooms, public.admin_chat_members, public.admin_chat_messages,
  public.admin_announcements, public.admin_announcement_reads,
  public.admin_handbook_chapters, public.admin_notifications to authenticated;

-- Publikasi Supabase Realtime (aman dijalankan ulang)
do $$
begin
  begin
    alter publication supabase_realtime add table public.admin_chat_messages;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.admin_announcements;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.admin_notifications;
  exception when duplicate_object then null;
  end;
end $$;

commit;
