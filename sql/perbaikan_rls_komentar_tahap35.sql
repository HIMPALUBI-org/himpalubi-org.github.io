-- =========================================================
-- PERBAIKAN CEPAT RLS KOMENTAR (TAHAP 35)
-- Mengatasi error 401 / 42501 "permission denied for table admin_users"
-- saat pengunjung anonim membaca komentar berita atau dokumentasi.
--
-- Aman dijalankan ulang (idempoten, tidak menghapus data).
-- Jalankan di: Supabase > SQL Editor > New query > Run
-- =========================================================

begin;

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

grant select on public.konten_komentar to anon, authenticated;
grant delete on public.konten_komentar to authenticated;
grant select on public.konten_reaksi to authenticated;

commit;
