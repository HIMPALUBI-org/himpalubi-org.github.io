-- =====================================================================
-- ROLLBACK TAHAP 33: Membatalkan perubahan migrasi_tahap33
-- PERHATIAN: Jalankan hanya bila benar-benar ingin menghapus modul baru
-- (RBAC granular, chat, pengumuman internal, handbook, notifikasi).
-- Data lama (anggota, berita, pendaftaran, OPREC, kepanitiaan, dll.)
-- TIDAK dihapus.
-- =====================================================================

begin;

alter table public.admin_users drop column if exists role_id;
alter table public.admin_users drop column if exists nama_tampilan;
alter table public.admin_users drop column if exists jabatan_admin;
alter table public.admin_users drop column if exists izin_khusus;
alter table public.admin_users drop column if exists terakhir_aktif;

alter table public.admin_undangan drop column if exists role_id;
alter table public.admin_undangan drop column if exists catatan;

alter table public.berita drop constraint if exists berita_status_publikasi_check;
alter table public.berita drop column if exists status_publikasi;
alter table public.berita drop column if exists jadwal_tayang;
alter table public.berita drop column if exists disetujui_oleh;
alter table public.berita drop column if exists catatan_review;
alter table public.berita drop column if exists diperbarui_pada;
alter table public.berita drop column if exists diperbarui_oleh;

alter table public.admin_activity_log drop column if exists modul;
alter table public.admin_activity_log drop column if exists entitas_id;
alter table public.admin_activity_log drop column if exists ringkasan;
alter table public.admin_activity_log drop column if exists metadata;

drop function if exists public.catat_aktivitas_admin(text, text, text, text, jsonb);
drop function if exists public.punya_izin(text, text);
drop function if exists public.adalah_anggota_chat(uuid);
drop function if exists public.update_waktu_room_chat();

drop table if exists public.admin_notifications;
drop table if exists public.admin_handbook_chapters;
drop table if exists public.admin_announcement_reads;
drop table if exists public.admin_announcements;
drop table if exists public.admin_chat_messages;
drop table if exists public.admin_chat_members;
drop table if exists public.admin_chat_rooms;
drop table if exists public.admin_role_permissions;
drop table if exists public.admin_roles;

delete from storage.objects where bucket_id = 'admin_chat_files';
delete from storage.buckets where id = 'admin_chat_files';

commit;
