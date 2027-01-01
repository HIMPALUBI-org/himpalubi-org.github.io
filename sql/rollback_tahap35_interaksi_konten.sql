-- Rollback Migrasi Tahap 35 — Interaksi Konten (Like, Dislike, Komentar)
begin;
drop function if exists public.kirim_komentar_konten(text, uuid, text, text);
drop function if exists public.ubah_reaksi_konten(text, uuid, text, text);
drop function if exists public.ambil_ringkasan_interaksi(text, uuid[], text);
drop table if exists public.konten_komentar;
drop table if exists public.konten_reaksi;
commit;
