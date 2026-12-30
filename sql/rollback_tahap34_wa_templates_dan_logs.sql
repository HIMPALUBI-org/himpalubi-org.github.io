-- Rollback Tahap 34: Template & Riwayat Notifikasi WhatsApp
-- HANYA jalankan jika Anda benar-benar ingin menghapus fitur riwayat WA.

drop trigger if exists trg_admin_wa_templates_updated on public.admin_wa_templates;
drop function if exists public.set_updated_at_admin_wa_templates();
drop table if exists public.admin_wa_logs;
drop table if exists public.admin_wa_templates;
