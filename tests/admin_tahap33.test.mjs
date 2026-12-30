import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

test("SQL migrasi tahap 33 non-destruktif dan mengaktifkan RLS + bucket privat", () => {
  const sql = read("sql/migrasi_tahap33_admin_rbac_chat_handbook.sql");
  const rollback = read("sql/rollback_tahap33_admin_rbac_chat_handbook.sql");

  assert.doesNotMatch(sql, /\bDROP\s+TABLE\b/i, "Migrasi tidak boleh mengandung DROP TABLE");
  assert.match(sql, /admin_roles/);
  assert.match(sql, /admin_role_permissions/);
  assert.match(sql, /admin_chat_rooms/);
  assert.match(sql, /admin_chat_messages/);
  assert.match(sql, /admin_announcements/);
  assert.match(sql, /admin_handbook_chapters/);
  assert.match(sql, /admin_notifications/);
  assert.match(sql, /status_publikasi/);
  assert.match(sql, /ENABLE\s+ROW\s+LEVEL\s+SECURITY/i);
  assert.match(sql, /admin_chat_files/);
  assert.match(rollback, /admin_chat_messages/);
});

test("File PPT Admin Handbook ada, berukuran wajar, dan berformat ZIP/OOXML valid", () => {
  const pptxPath = path.join(ROOT, "unduhan/HIMPALUBI-Admin-Handbook.pptx");
  assert.equal(fs.existsSync(pptxPath), true, "File PPT harus tersedia di unduhan/");
  const buf = fs.readFileSync(pptxPath);
  assert.ok(buf.length > 20 * 1024, `Ukuran PPT terlalu kecil: ${buf.length} bytes`);
  assert.equal(buf[0], 0x50, "Header ZIP byte 0 harus 'P'");
  assert.equal(buf[1], 0x4b, "Header ZIP byte 1 harus 'K'");
  assert.equal(buf[2], 0x03, "Header ZIP byte 2 harus 0x03");
  assert.equal(buf[3], 0x04, "Header ZIP byte 3 harus 0x04");
});

test("Seluruh 7 modul JS baru dan skrip PPT valid sintaks", () => {
  const files = [
    "js/admin-audit.js",
    "js/admin-rbac.js",
    "js/admin-notifications.js",
    "js/admin-search.js",
    "js/admin-announcements.js",
    "js/admin-chat.js",
    "js/admin-handbook.js",
    "js/admin.js",
    "js/himpalubi-helpers.js",
    "scripts/bangun-halaman.mjs",
    "scripts/bangun-ppt-handbook.mjs",
  ];

  for (const rel of files) {
    assert.equal(fs.existsSync(path.join(ROOT, rel)), true, `File hilang: ${rel}`);
    execFileSync(process.execPath, ["--check", rel], { cwd: ROOT });
  }
});

test("dashboard.html memuat seluruh seksi baru, skrip modul, alur status, dan tautan PPT", () => {
  const html = read("admin/dashboard.html");

  for (const id of [
    "chat-admin",
    "pengumuman-internal",
    "handbook-admin",
    "audit-log",
    "diagnostik-sistem",
    "ringkasan-pengumuman-internal",
    "admin-hero-role-badge",
    "status_publikasi",
    "status_publikasi-kegiatan",
  ]) {
    assert.match(html, new RegExp(`id="${id}"`), `Elemen #${id} harus ada di dashboard.html`);
  }

  for (const mod of [
    "admin-audit.js",
    "admin-rbac.js",
    "admin-notifications.js",
    "admin-search.js",
    "admin-announcements.js",
    "admin-chat.js",
    "admin-handbook.js",
  ]) {
    assert.match(html, new RegExp(`src="\\.\\./js/${mod}`), `Script ${mod} harus dimuat di dashboard.html`);
  }

  assert.match(html, /\.\.\/unduhan\/HIMPALUBI-Admin-Handbook\.pptx/);
  assert.doesNotMatch(html, /#0369A1|#38BDF8|#1E40AF|#C7D2FE/i, "Warna lama di luar DESIGN.MD dilarang");
});

test("admin-handbook.js memiliki lengkap 14 bab", () => {
  const src = read("js/admin-handbook.js");
  for (let i = 1; i <= 14; i += 1) {
    assert.match(src, new RegExp(`nomor:\\s*${i}\\b`), `Bab ${i} harus ada di admin-handbook.js`);
  }
});

test("PETA_GRUP_SIDEBAR_ADMIN memetakan 5 seksi baru", () => {
  const helpers = read("js/himpalubi-helpers.js");
  for (const [sec, grp] of [
    ["chat-admin", "komunikasi"],
    ["pengumuman-internal", "komunikasi"],
    ["handbook-admin", "panduan"],
    ["audit-log", "sistem"],
    ["diagnostik-sistem", "sistem"],
  ]) {
    assert.match(helpers, new RegExp(`"${sec}":\\s*"${grp}"`), `${sec} -> ${grp}`);
  }
});

test("Admin 2.0: studio pengaturan, fix savebar vs a11y FAB, dan pemindahan divisi/sie teraudit", () => {
  const studio = read("js/admin-studio.js");
  const css = read("css/admin.css");
  const html = read("admin/dashboard.html");
  const rek = read("js/admin-rekrutmen.js");

  execFileSync(process.execPath, ["--check", "js/admin-studio.js"], { cwd: ROOT });
  execFileSync(process.execPath, ["--check", "js/admin-rekrutmen.js"], { cwd: ROOT });

  assert.match(html, /src="\.\.\/js\/admin-studio\.js/);
  assert.match(studio, /studio-oprec-unified/, "OPREC harus punya kendali 3-mode terpadu");
  assert.match(studio, /studio-panitia-conflict/, "Kepanitiaan harus mendeteksi konflik jadwal vs status Nonaktif");
  assert.match(studio, /studio-preview-pendaftaran/, "Pendaftaran harus punya pratinjau langsung");
  assert.match(studio, /studio-preview-beranda/, "Pengaturan website harus punya pratinjau kartu beranda");
  assert.match(css, /\.admin-shell \.set-savebar[\s\S]*padding-right:\s*5\.75rem/, "Savebar wajib diberi offset aman dari tombol aksesibilitas");
  assert.match(css, /\.admin-section:not\(#ringkasan\) > \.mb-6:first-child/, "Seluruh halaman admin harus memakai hero header terpadu");

  assert.match(rek, /oprec_sel_alasan_pindah/, "Modal OPREC wajib punya alasan pemindahan divisi");
  assert.match(rek, /panitia_sel_alasan_pindah/, "Modal Kepanitiaan wajib punya alasan pemindahan Sie");
  assert.match(rek, /perubahan_penempatan/, "Riwayat status wajib menyimpan objek terstruktur perubahan penempatan");
  assert.match(rek, /pindah_divisi/, "Audit log wajib membedakan aksi pindah_divisi");
  assert.match(rek, /pindah_sie/, "Audit log wajib membedakan aksi pindah_sie");
});

test("Admin 2.1: panduan ramah pemula, papan tugas prioritas, akordeon bernomor, dan pesan SQL sederhana", () => {
  const guided = read("js/admin-guided.js");
  const css = read("css/admin.css");
  const html = read("admin/dashboard.html");

  execFileSync(process.execPath, ["--check", "js/admin-guided.js"], { cwd: ROOT });

  const idxStudioScript = html.indexOf('src="../js/admin-studio.js');
  const idxGuidedScript = html.indexOf('src="../js/admin-guided.js');
  assert.ok(idxStudioScript > 0 && idxGuidedScript > idxStudioScript, "admin-guided.js harus dimuat setelah admin-studio.js");

  const idxStudioInit = html.indexOf("HimpalubiStudio.inisialisasi()");
  const idxGuidedInit = html.indexOf("HimpalubiGuided.inisialisasi()");
  assert.ok(idxStudioInit > 0 && idxGuidedInit > idxStudioInit, "HimpalubiGuided.inisialisasi() harus dipanggil setelah HimpalubiStudio.inisialisasi()");

  assert.match(html, /css\/admin\.css\?v=4\.1/, "Versi cache css/admin.css harus dinaikkan ke 4.1");
  assert.match(guided, /adm-today-board/, "Harus menyediakan papan Tugas Prioritas di dashboard");
  assert.match(guided, /adm-guide-card/, "Harus menyediakan kartu Cara Pakai Halaman Ini");
  assert.match(guided, /adm-step-fold/, "Harus melipat form panjang menjadi akordeon bernomor");
  assert.match(guided, /sederhanakanPesanSql/, "Harus menyederhanakan pesan teknis SQL bagi pengurus baru");
  assert.match(guided, /adm-subnav-pills \[data-jump-el\]/, "Subnav pill harus otomatis membuka akordeon tujuan");
  assert.match(css, /\.adm-guide-card/, "CSS wajib memuat gaya .adm-guide-card");
  assert.match(css, /\.adm-today-card/, "CSS wajib memuat gaya .adm-today-card");
  assert.match(css, /\.adm-step-fold/, "CSS wajib memuat gaya .adm-step-fold");
});
