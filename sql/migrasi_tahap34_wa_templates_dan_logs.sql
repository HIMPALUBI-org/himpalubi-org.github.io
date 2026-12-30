-- =====================================================================
-- HIMPALUBI ADMIN 2.0 — MIGRASI TAHAP 34
-- Tabel Template & Riwayat Notifikasi WhatsApp Kelulusan OPREC / Panitia
-- Sifat: NON-DESTRUKTIF (CREATE TABLE IF NOT EXISTS, tanpa penghapusan tabel lama,
-- tanpa data dummy). Aman dijalankan ulang berkali-kali.
-- =====================================================================

create extension if not exists pgcrypto;

-- 1. Template Pengumuman Kelulusan WhatsApp (editable penuh oleh admin)
create table if not exists public.admin_wa_templates (
  id uuid primary key default gen_random_uuid(),
  kode_konteks text not null check (kode_konteks in ('oprec', 'kepanitiaan')),
  nama text not null check (char_length(trim(nama)) >= 2),
  jenis text not null default 'lolos' check (jenis in ('lolos', 'tidak_lolos', 'khusus')),
  kegiatan text not null default '',
  isi_pesan text not null check (char_length(trim(isi_pesan)) >= 5),
  link_grup text not null default '',
  aktif boolean not null default true,
  is_utama boolean not null default false,
  dibuat_oleh uuid references auth.users(id) on delete set null,
  dibuat_oleh_email text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_admin_wa_templates_konteks
  on public.admin_wa_templates (kode_konteks, jenis, aktif);

-- 2. Riwayat Tindakan Notifikasi WhatsApp (status akurat & teraudit)
create table if not exists public.admin_wa_logs (
  id uuid primary key default gen_random_uuid(),
  kode_konteks text not null check (kode_konteks in ('oprec', 'kepanitiaan')),
  pendaftar_id text not null,
  nama_peserta text not null default '',
  kegiatan text not null default '',
  template_id uuid references public.admin_wa_templates(id) on delete set null,
  template_nama text not null default '',
  status text not null check (status in ('dibuka', 'dikonfirmasi', 'dilewati')),
  catatan text not null default '',
  admin_id uuid references auth.users(id) on delete set null,
  admin_email text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_wa_logs_lookup
  on public.admin_wa_logs (kode_konteks, pendaftar_id, created_at desc);

-- Trigger updated_at otomatis untuk template
create or replace function public.set_updated_at_admin_wa_templates()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_admin_wa_templates_updated on public.admin_wa_templates;
create trigger trg_admin_wa_templates_updated
  before update on public.admin_wa_templates
  for each row execute function public.set_updated_at_admin_wa_templates();

-- Aktifkan Row Level Security (akses eksklusif admin terverifikasi)
alter table public.admin_wa_templates enable row level security;
alter table public.admin_wa_logs enable row level security;

drop policy if exists "admin_wa_templates_select" on public.admin_wa_templates;
create policy "admin_wa_templates_select"
  on public.admin_wa_templates for select
  using (public.is_admin());

drop policy if exists "admin_wa_templates_insert" on public.admin_wa_templates;
create policy "admin_wa_templates_insert"
  on public.admin_wa_templates for insert
  with check (public.is_admin() and (dibuat_oleh is null or dibuat_oleh = auth.uid()));

drop policy if exists "admin_wa_templates_update" on public.admin_wa_templates;
create policy "admin_wa_templates_update"
  on public.admin_wa_templates for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "admin_wa_templates_delete" on public.admin_wa_templates;
create policy "admin_wa_templates_delete"
  on public.admin_wa_templates for delete
  using (public.is_admin());

drop policy if exists "admin_wa_logs_select" on public.admin_wa_logs;
create policy "admin_wa_logs_select"
  on public.admin_wa_logs for select
  using (public.is_admin());

drop policy if exists "admin_wa_logs_insert" on public.admin_wa_logs;
create policy "admin_wa_logs_insert"
  on public.admin_wa_logs for insert
  with check (public.is_admin() and (admin_id is null or admin_id = auth.uid()));

-- Riwayat bersifat append-only (hanya Admin Utama yang boleh membersihkan jika diperlukan)
drop policy if exists "admin_wa_logs_delete_utama" on public.admin_wa_logs;
create policy "admin_wa_logs_delete_utama"
  on public.admin_wa_logs for delete
  using (public.is_admin_utama());
