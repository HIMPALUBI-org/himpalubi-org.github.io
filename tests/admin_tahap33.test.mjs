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

  assert.match(html, /css\/admin\.css\?v=4\.\d+/, "Versi cache css/admin.css harus minimal 4.1");
  assert.match(guided, /adm-today-board/, "Harus menyediakan papan Tugas Prioritas di dashboard");
  assert.match(guided, /adm-guide-card/, "Harus menyediakan kartu Cara Pakai Halaman Ini");
  assert.match(guided, /adm-step-fold/, "Harus melipat form panjang menjadi akordeon bernomor");
  assert.match(guided, /sederhanakanPesanSql/, "Harus menyederhanakan pesan teknis SQL bagi pengurus baru");
  assert.match(guided, /adm-subnav-pills \[data-jump-el\]/, "Subnav pill harus otomatis membuka akordeon tujuan");
  assert.match(css, /\.adm-guide-card/, "CSS wajib memuat gaya .adm-guide-card");
  assert.match(css, /\.adm-today-card/, "CSS wajib memuat gaya .adm-today-card");
  assert.match(css, /\.adm-step-fold/, "CSS wajib memuat gaya .adm-step-fold");
});

test("Kirim Pengumuman ke WhatsApp: formatter, normalisasi nomor, tanpa window.open, dan tombol terpasang", async () => {
  const vm = await import("node:vm");
  const ann = read("js/admin-announcements.js");
  const html = read("admin/dashboard.html");
  const css = read("css/admin.css");

  execFileSync(process.execPath, ["--check", "js/admin-announcements.js"], { cwd: ROOT });

  assert.doesNotMatch(ann, /\bwindow\.open\s*\(/, "Tidak boleh memakai window.open agar tidak diblokir iFrame/popup blocker");
  assert.doesNotMatch(ann, /\bwindow\.alert\s*\(/, "Tidak boleh memakai window.alert");
  assert.match(ann, /https:\/\/api\.whatsapp\.com\/send\?text=/);
  assert.match(ann, /https:\/\/wa\.me\/\$\{nomor\}\?text=/);
  assert.match(ann, /belum_dibaca/, "Filter Belum Dibaca harus selaras dengan dashboard.html");
  assert.match(ann, /disematkan/, "Filter Disematkan harus selaras dengan dashboard.html");

  for (const id of ["ann-kirim-wa", "btn-kirim-wa-pub-oprec", "btn-kirim-wa-pub-panitia"]) {
    assert.match(html, new RegExp(`id="${id}"`), `Elemen #${id} harus ada di dashboard.html`);
  }
  assert.match(html, /admin-announcements\.js\?v=1\.\d+/);
  assert.match(ann, /bukaModalShareWeb/, "Pengumuman internal wajib punya fitur Share ke Web");
  assert.match(ann, /teks_berjalan/, "Share ke Web wajib mendukung pembaruan teks berjalan beranda");
  assert.match(ann, /from\("berita"\)\.insert/, "Share ke Web wajib mendukung penerbitan Berita Publik");
  assert.match(css, /\.adm-btn-wa/);
  assert.match(css, /\.adm-wa-modal/);

  // Jalankan modul di sandbox untuk menguji fungsi murni normalisasiNomorWa & susunPesanWa
  const sandbox = { window: {}, globalThis: {} };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(ann, sandbox);
  const api = sandbox.HimpalubiAnnouncements;
  assert.equal(api.normalisasiNomorWa("0812-3456-7890"), "6281234567890");
  assert.equal(api.normalisasiNomorWa("81234567890"), "6281234567890");
  assert.equal(api.normalisasiNomorWa("+62 812 3456 7890"), "6281234567890");
  assert.equal(api.normalisasiNomorWa("12345"), "");

  const msgInternal = api.susunPesanWa({
    judul: "Rapat Koordinasi",
    isi: "Besok jam 19.00 WIB di sekretariat.",
    prioritas: "mendesak",
    tanggal: "29 Desember 2026",
    tautan: "https://himpalubi-org.github.io/admin/dashboard.html#pengumuman-internal",
    konteks: "internal",
  });
  assert.match(msgInternal, /MENDESAK/);
  assert.match(msgInternal, /\*Rapat Koordinasi\*/);
  assert.match(msgInternal, /HIMPALUBI UNIPAR Jember/);

  const msgOprec = api.susunPesanWa({
    judul: "Hasil OPREC 2026",
    isi: "Selamat kepada peserta yang lolos.",
    tautan: "https://himpalubi-org.github.io/pengumuman-oprec.html?jenis=oprec",
    konteks: "oprec",
  });
  assert.match(msgOprec, /PENGUMUMAN HASIL SELEKSI OPREC PENGURUS/);
  assert.match(msgOprec, /pengumuman-oprec\.html\?jenis=oprec/);
});

test("Google Sheets Direct Sync & Notifikasi WA Kelulusan OPREC/Kepanitiaan", async () => {
  const vm = await import("node:vm");
  const sheets = read("js/admin-sheets-sync.js");
  const waOprec = read("js/admin-wa-oprec.js");
  const sql = read("sql/migrasi_tahap34_wa_templates_dan_logs.sql");
  const server = read("server.js");
  const html = read("admin/dashboard.html");

  execFileSync(process.execPath, ["--check", "js/admin-sheets-sync.js"], { cwd: ROOT });
  execFileSync(process.execPath, ["--check", "js/admin-wa-oprec.js"], { cwd: ROOT });

  // CSP harus mengizinkan Google Sheets & Firebase Auth
  assert.match(server, /https:\/\/sheets\.googleapis\.com/);
  assert.match(server, /https:\/\/identitytoolkit\.googleapis\.com/);
  assert.match(server, /https:\/\/accounts\.google\.com/);

  // SQL migrasi tahap 34 non-destruktif & ber-RLS
  assert.doesNotMatch(sql, /\bDROP\s+TABLE\b/i);
  assert.match(sql, /admin_wa_templates/);
  assert.match(sql, /admin_wa_logs/);
  assert.match(sql, /ENABLE\s+ROW\s+LEVEL\s+SECURITY/i);

  // Google Sheets: token HANYA di memori (tidak ada setItem token) + semua 5 scopes
  assert.doesNotMatch(sheets, /localStorage\.setItem\([^)]*token/i);
  assert.doesNotMatch(sheets, /sessionStorage\.setItem/i);
  for (const sc of ["drive", "drive.file", "drive.readonly", "spreadsheets", "spreadsheets.readonly"]) {
    assert.match(sheets, new RegExp(`https://www\\.googleapis\\.com/auth/${sc.replace(".", "\\.")}"`));
  }
  assert.match(sheets, /gsi-material-button/, "Wajib memakai tombol resmi Sign in with Google");
  assert.match(sheets, /mintaKonfirmasi/, "Wajib meminta konfirmasi eksplisit sebelum menulis ke Google Sheets");

  // WA OPREC: Click-to-Chat resmi tanpa window.open / window.alert
  assert.doesNotMatch(waOprec, /\bwindow\.open\s*\(/);
  assert.doesNotMatch(waOprec, /\bwindow\.alert\s*\(/);
  assert.match(html, /src="\.\.\/js\/admin-sheets-sync\.js/);
  assert.match(html, /src="\.\.\/js\/admin-wa-oprec\.js/);

  // Uji fungsi murni Google Sheets & WA OPREC
  const sbSheet = { window: {}, globalThis: {} };
  sbSheet.window = sbSheet;
  sbSheet.globalThis = sbSheet;
  vm.runInNewContext(sheets, sbSheet);
  assert.equal(sbSheet.HimpalubiSheetsSync.ekstrakSpreadsheetId("https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz_123456/edit#gid=0"), "1AbCdEfGhIjKlMnOpQrStUvWxYz_123456");
  assert.equal(sbSheet.HimpalubiSheetsSync.netralisasiSel("=SUM(A1:A2)"), "'=SUM(A1:A2)");

  const sbWa = { window: {}, globalThis: {} };
  sbWa.window = sbWa;
  sbWa.globalThis = sbWa;
  vm.runInNewContext(waOprec, sbWa);
  const waApi = sbWa.HimpalubiWaOprec;
  assert.equal(waApi.normalisasiNomorWa("0812-3456-7890"), "6281234567890");
  assert.equal(waApi.normalisasiNomorWa("+62 857 1111 2222"), "6285711112222");
  assert.equal(waApi.normalisasiNomorWa("abc"), "");

  const valMiss = waApi.validasiTemplateWa({
    nama: "Lolos 2026",
    isi_pesan: "Halo {nama}, gabung ke {link_grup} ya! {salah_key}",
    link_grup: "",
  });
  assert.equal(valMiss.valid, true);
  assert.equal(valMiss.unknown.includes("{salah_key}"), true);
  assert.ok(valMiss.warnings.some((w) => /link_grup/i.test(w)));

  const pesan = waApi.susunPesanPeserta(
    {
      nama: "Lolos",
      isi_pesan: "Halo {nama}, status {status}, divisi {divisi}, {jabatan}, {tidak_ada}, {link_grup}",
      link_grup: "https://chat.whatsapp.com/ABC123",
      kegiatan: "OPREC 2026",
    },
    {
      nama: "Budi Santoso",
      status: "Diterima",
      bidang_utama: "Humas (Pilihan Awal)",
      penempatan_akhir: "PSDM",
      jabatan_penempatan: "Staf",
      no_wa: "081234567890",
    }
  );
  assert.match(pesan.teks, /Budi Santoso/);
  assert.match(pesan.teks, /LOLOS/);
  assert.match(pesan.teks, /PSDM/, "Harus memakai penempatan_akhir, bukan pilihan awal");
  assert.doesNotMatch(pesan.teks, /Pilihan Awal/);
  assert.doesNotMatch(pesan.teks, /undefined|null|\{tidak_ada\}/);
  assert.match(pesan.url, /^https:\/\/wa\.me\/6281234567890\?text=/);
});

test("Kontrak metode navigasi tampilkanBagianAdmin cocok dengan API modul admin", () => {
  const ann = read("js/admin-announcements.js");
  const chat = read("js/admin-chat.js");
  const handbook = read("js/admin-handbook.js");
  const audit = read("js/admin-audit.js");
  const adminJs = read("js/admin.js");

  assert.match(ann, /muatUlang\s*:\s*muat/, "HimpalubiAnnouncements wajib mengekspor muatUlang");
  assert.match(chat, /muatUlang\s*:\s*muatDataChat/, "HimpalubiChat wajib mengekspor muatUlang");
  assert.match(handbook, /\bmuatUlang\b/, "HimpalubiHandbook wajib mengekspor muatUlang");
  assert.match(audit, /\bmuatAuditLog\b/, "HimpalubiAudit wajib mengekspor muatAuditLog");
  assert.match(audit, /\bjalankanDiagnostikSistem\b/, "HimpalubiAudit wajib mengekspor jalankanDiagnostikSistem");
  assert.match(adminJs, /typeof window\.HimpalubiAnnouncements\.muatUlang === "function"/);
  assert.match(adminJs, /typeof window\.HimpalubiChat\.muatUlang === "function"/);
});

test("Chat Antar-Admin 2.0: fix bubble whitespace, clearance a11y FAB, tanpa window.open, dan helper murni", async () => {
  const vm = await import("node:vm");
  const chat = read("js/admin-chat.js");
  const css = read("css/admin.css");
  const html = read("admin/dashboard.html");

  execFileSync(process.execPath, ["--check", "js/admin-chat.js"], { cwd: ROOT });

  assert.doesNotMatch(chat, /\bwindow\.open\s*\(/, "Chat tidak boleh memakai window.open");
  assert.doesNotMatch(chat, /\bwindow\.alert\s*\(/, "Chat tidak boleh memakai window.alert");
  assert.match(chat, /adm-chat-msg__text/, "Teks pesan harus dibungkus .adm-chat-msg__text agar spasi template literal tidak jadi tinggi kosong");
  assert.match(chat, /adm-chat-date-sep/, "Chat harus mendukung pemisah tanggal");
  assert.match(css, /\.adm-chat-msg__text\s*\{[\s\S]*white-space:\s*pre-wrap/, "white-space: pre-wrap hanya boleh pada .adm-chat-msg__text");
  assert.doesNotMatch(css, /\.adm-chat-msg__bubble\s*\{[^}]*white-space:\s*pre-wrap/, ".adm-chat-msg__bubble tidak boleh memakai white-space: pre-wrap");
  assert.match(css, /\.adm-chat-composer\s*\{[\s\S]*padding:\s*0\.85rem\s+5\.5rem/, "Composer harus memberi jarak kanan aman dari tombol aksesibilitas");

  for (const id of [
    "chat-online-count",
    "btn-chat-new-room-side",
    "chat-active-avatar",
    "chat-active-status",
    "chat-file-chip",
    "btn-chat-clear-file",
    "btn-chat-send",
  ]) {
    assert.match(html, new RegExp(`id="${id}"`), `Elemen #${id} harus ada di dashboard.html`);
  }
  assert.match(html, /css\/admin\.css\?v=4\.\d+/);
  assert.match(html, /admin-chat\.js\?v=1\.\d+/);

  const sb = { window: {}, globalThis: {} };
  sb.window = sb;
  sb.globalThis = sb;
  vm.runInNewContext(chat, sb);
  const api = sb.HimpalubiChat;

  assert.equal(api.bersihkanTeksPesan("  \r\n  Halo pengurus  \r\n  "), "Halo pengurus");
  assert.equal(api.inisialAvatar("Umum Pengurus", "group"), "#");
  assert.equal(api.inisialAvatar("Budi Santoso", "direct"), "BS");
  assert.equal(api.inisialAvatar("areklongorbanget", "direct"), "A");

  const ref = new Date("2026-12-30T10:00:00.000Z");
  assert.equal(api.formatTanggalSeparator("2026-12-30T02:00:00.000Z", ref), "Hari Ini");
  assert.equal(api.formatTanggalSeparator("2026-12-29T10:00:00.000Z", ref), "Kemarin");

  assert.equal(
    api.apakahPesanBerdekatan(
      { sender_id: "u1", created_at: "2026-12-30T10:00:00.000Z" },
      { sender_id: "u1", created_at: "2026-12-30T10:02:00.000Z" }
    ),
    true
  );
  assert.equal(
    api.apakahPesanBerdekatan(
      { sender_id: "u1", created_at: "2026-12-30T10:00:00.000Z" },
      { sender_id: "u2", created_at: "2026-12-30T10:01:00.000Z" }
    ),
    false
  );
  assert.equal(
    api.apakahPesanBerdekatan(
      { sender_id: "u1", created_at: "2026-12-30T10:00:00.000Z" },
      { sender_id: "u1", created_at: "2026-12-30T10:20:00.000Z" }
    ),
    false
  );
});

test("Admin 2.2: presence real-time ketat (tidak ada titik hijau jika offline) & grid statistik seimbang", async () => {
  const vm = await import("node:vm");
  const chat = read("js/admin-chat.js");
  const adminJs = read("js/admin.js");
  const css = read("css/admin.css");
  const html = read("admin/dashboard.html");

  execFileSync(process.execPath, ["--check", "js/admin-chat.js"], { cwd: ROOT });
  execFileSync(process.execPath, ["--check", "js/admin.js"], { cwd: ROOT });

  assert.doesNotMatch(css, /\.adm-chat-live-pill::before/, "Pill live chat tidak boleh menampilkan titik hijau permanen tanpa kelas .is-online");
  assert.match(css, /\.adm-chat-live-pill\.is-online::before/, "Titik hijau hanya boleh muncul saat .is-online");
  assert.match(css, /\.admin-stat-grid\s*\{\s*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/, "Grid 6 kartu statistik harus seimbang 3x2 di desktop");
  assert.match(html, /id="ringkasan-admin-presence"/);
  assert.match(html, /id="ringkasan-admin-online-pill"/);
  assert.match(html, /id="chat-admin-presence-strip"/);
  assert.match(adminJs, /id="badge-admin-online-tabel"/);
  assert.match(adminJs, /himpalubi:presence-change/);
  assert.match(html, /css\/admin\.css\?v=4\.(?:[5-9]|\d{2,})/);
  assert.match(html, /admin-chat\.js\?v=1\.3/);
  assert.match(html, /admin\.js\?v=10\.(?:[3-9]|\d{2,})/);

  const sb = { window: {}, globalThis: {} };
  sb.window = sb;
  sb.globalThis = sb;
  vm.runInNewContext(chat, sb);
  const api = sb.HimpalubiChat;

  const admins = [
    { id: "self", email: "me@himpalubi.or.id", nama_tampilan: "Saya", peran: "utama" },
    { id: "p1", email: "budi@himpalubi.or.id", nama_tampilan: "Budi", peran: "admin" },
    { id: "p2", email: "siti@himpalubi.or.id", nama_tampilan: "Siti", peran: "admin" },
  ];
  const membersByRoom = new Map([
    ["dm-budi", new Set(["self", "p1"])],
    ["dm-siti", new Set(["self", "p2"])],
    ["grp-umum", new Set(["self", "p1", "p2"])],
  ]);

  // Hanya diri sendiri online -> rekan DM dan grup harus offline (NO green dot!)
  const onlySelf = new Set(["self"]);
  assert.equal(api.apakahAdminOnline("p1", onlySelf), false);
  assert.equal(api.hitungRekanOnline(onlySelf, "self"), 0);
  assert.equal(api.hitungStatusRuang({ id: "dm-budi", tipe: "direct", nama: "Budi" }, { userId: "self", onlineIds: onlySelf, membersByRoom, admins }).isOnline, false);
  assert.equal(api.hitungStatusRuang({ id: "grp-umum", tipe: "group", nama: "Umum" }, { userId: "self", onlineIds: onlySelf, membersByRoom, admins }).isOnline, false);

  // Budi online, Siti offline -> hanya Budi yang aktif!
  const withBudi = new Set(["self", "p1"]);
  assert.equal(api.hitungStatusRuang({ id: "dm-budi", tipe: "direct", nama: "Budi" }, { userId: "self", onlineIds: withBudi, membersByRoom, admins }).isOnline, true);
  assert.equal(api.hitungStatusRuang({ id: "dm-siti", tipe: "direct", nama: "Siti" }, { userId: "self", onlineIds: withBudi, membersByRoom, admins }).isOnline, false);
  const grpStatus = api.hitungStatusRuang({ id: "grp-umum", tipe: "group", nama: "Umum" }, { userId: "self", onlineIds: withBudi, membersByRoom, admins });
  assert.equal(grpStatus.isOnline, true);
  assert.equal(grpStatus.rekanOnline, 1);

  // Urutan presence: online dulu (self ditandai), offline terakhir
  const sorted = api.urutkanAdminPresence(admins, withBudi, "self");
  assert.equal(sorted[0].id, "self");
  assert.equal(sorted[0].isOnline, true);
  assert.equal(sorted[1].id, "p1");
  assert.equal(sorted[1].isOnline, true);
  assert.equal(sorted[2].id, "p2");
  assert.equal(sorted[2].isOnline, false);
});

test("Admin 2.3: dropdown 5 peran RBAC di form undangan & tabel akun admin + SEO internasional", () => {
  const adminJs = read("js/admin.js");
  const indexHtml = read("index.html");
  const sitemap = read("sitemap.xml");
  const robots = read("robots.txt");

  // 5 peran RBAC tersedia di form undangan & tabel Daftar Akun Admin
  for (const kode of ["admin_utama", "admin_organisasi", "admin_konten", "admin_komunikasi", "admin_khusus"]) {
    assert.match(adminJs, new RegExp(kode), `Peran ${kode} harus tersedia di js/admin.js`);
  }
  assert.match(adminJs, /name="role_kode"/);
  assert.match(adminJs, /data-aksi-admin="ubah-role-rbac"/);
  assert.match(adminJs, /function ubahRoleRbacAdmin/);

  // SEO & akses internasional
  assert.match(indexHtml, /name="robots"\s+content="index, follow/);
  assert.match(indexHtml, /name="application-name"\s+content="HIMPALUBI UNIPAR Jember"/);
  assert.match(indexHtml, /hreflang="id"/);
  assert.match(indexHtml, /hreflang="x-default"/);
  assert.match(indexHtml, /SiteNavigationElement/);
  assert.match(indexHtml, /og:locale:alternate"\s+content="en_US"/);
  assert.match(indexHtml, /href="tentang\.html"/);
  assert.match(indexHtml, /href="berita\.html"/);
  assert.match(indexHtml, /href="kegiatan\.html"/);
  assert.match(sitemap, /xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/);
  assert.match(sitemap, /hreflang="x-default"/);
  assert.match(robots, /Allow:\s*\//);
  assert.match(robots, /Disallow:\s*\/admin\//);
});

test("Alih bahasa bendera ID/EN tersedia di header, komponen, dan beranda", async () => {
  const vm = await import("node:vm");
  const langJs = read("js/lang-switcher.js");
  const header = read("partials/header.html");
  const components = read("js/components.js");
  const indexHtml = read("index.html");
  const styleCss = read("css/style.css");

  execFileSync(process.execPath, ["--check", "js/lang-switcher.js"], { cwd: ROOT });
  execFileSync(process.execPath, ["--check", "js/components.js"], { cwd: ROOT });

  assert.match(header, /data-lang-choice="id"/);
  assert.match(header, /data-lang-choice="en"/);
  assert.match(header, /lang-switch--mobile/);
  assert.match(header, /<svg class="lang-switch__flag"/);
  assert.match(components, /HimpalubiLang/);
  assert.match(components, /partials\/header\.html\?v=6\.6/);
  assert.match(indexHtml, /js\/lang-switcher\.js\?v=2\.0/);
  assert.match(components, /pastikanLangSwitcher/);
  assert.match(langJs, /translate\.google\.com\/translate_a\/element\.js/);
  assert.match(read("server.js"), /https:\/\/translate\.google\.com/);
  assert.match(styleCss, /\.goog-te-banner-frame/);
  assert.match(styleCss, /\.lang-switch__btn\.is-active/);

  const sb = { window: {}, globalThis: {} };
  sb.window = sb;
  sb.globalThis = sb;
  vm.runInNewContext(langJs, sb);
  assert.equal(sb.HimpalubiLang.KAMUS_ID_EN["Beranda"], "Home");
  assert.equal(sb.HimpalubiLang.KAMUS_ID_EN["Tentang Kami"], "About Us");
  assert.equal(sb.HimpalubiLang.KAMUS_ID_EN["Bergerak Bersama, Peduli untuk Semua"], "Moving Together, Caring for All");
  assert.equal(sb.HimpalubiLang.KAMUS_ID_EN["Daftar Anggota Baru"], "Register as New Member");
  assert.equal(sb.HimpalubiLang.KAMUS_ID_EN["Warta dan Berita HIMPALUBI"], "HIMPALUBI News & Stories");
  assert.equal(sb.HimpalubiLang.KAMUS_ID_EN["Agenda dan Kegiatan Mahasiswa"], "Student Events & Agenda");
  assert.equal(sb.HimpalubiLang.KAMUS_ID_EN["Tentang HIMPALUBI UNIPAR"], "About HIMPALUBI UNIPAR");
  assert.equal(sb.HimpalubiLang.ambilBahasaTersimpan(), "id");
});

test("RBAC Mode Sederhana: 5 grup menu sidebar, rekomendasi peran, dan sinkronisasi penuh ke 20 modul", async () => {
  const vm = await import("node:vm");
  const rbacJs = read("js/admin-rbac.js");
  const dashHtml = read("admin/dashboard.html");
  const adminCss = read("css/admin.css");

  execFileSync(process.execPath, ["--check", "js/admin-rbac.js"], { cwd: ROOT });

  assert.match(dashHtml, /admin-rbac\.js\?v=1\.1/);
  assert.match(dashHtml, /css\/admin\.css\?v=4\.(?:[6-9]|\d{2,})/);
  assert.match(rbacJs, /Mode Lanjutan \(Atur Detail Per Modul\)/);
  assert.match(rbacJs, /btn-terapkan-rekom-rbac/);
  assert.match(adminCss, /\.adm-rbac-simple-card/);
  assert.match(adminCss, /\.adm-rbac-seg__btn/);

  const sb = { window: {}, globalThis: {} };
  sb.window = sb;
  sb.globalThis = sb;
  vm.runInNewContext(rbacJs, sb);
  const api = sb.HimpalubiRbac;

  assert.equal(api.GRUP_RBAC_SEDERHANA.length, 5);
  const covered = new Set(api.GRUP_RBAC_SEDERHANA.flatMap((g) => g.modul));
  assert.equal(covered.size, api.MODUL_MATRIKS.length, "Seluruh 20 modul harus tercakup dalam 5 grup sederhana");
  for (const m of api.MODUL_MATRIKS) {
    assert.equal(covered.has(m.kode), true, `Modul ${m.kode} belum masuk grup sederhana`);
  }

  for (const kode of ["admin_utama", "admin_organisasi", "admin_konten", "admin_komunikasi", "admin_khusus"]) {
    assert.ok(api.REKOMENDASI_PERAN[kode], `Rekomendasi ${kode} wajib tersedia`);
  }

  assert.equal(api.statusGrupDariIzin("konten", new Map()), "none");
  assert.equal(api.statusGrupDariIzin("komunikasi", new Map([["chat", new Set(["view"])], ["pengumuman", new Set(["view"])]])), "view");
  assert.equal(api.statusGrupDariIzin("komunikasi", new Map([
    ["chat", new Set(api.AKSI_LIST)],
    ["pengumuman", new Set(api.AKSI_LIST)],
  ])), "full");
  assert.equal(api.statusGrupDariIzin("komunikasi", new Map([["chat", new Set(["view", "create"])]])), "custom");

  const rows = api.bangunIzinDariGrup({ komunikasi: "full", pendaftaran: "view", konten: "none", organisasi: "none", sistem: "none" }, "r1");
  assert.equal(rows.length, 2 * api.AKSI_LIST.length + 4 * 1);
  assert.equal(rows.every((r) => r.role_id === "r1"), true);
});

test("Footer publik modern: hak cipta terkunci 2025, semua ID dinamis terjaga, dan aman dari FAB aksesibilitas", () => {
  const footer = read("partials/footer.html");
  const components = read("js/components.js");
  const styleCss = read("css/style.css");
  const langJs = read("js/lang-switcher.js");

  assert.match(footer, /<span id="tahun">2025<\/span>/, "Tahun hak cipta di partials/footer.html wajib 2025");
  assert.doesNotMatch(footer, /<span id="tahun">2026<\/span>/);
  assert.match(footer, /Pengurus Periode 2025–2026/);
  assert.match(components, /partials\/footer\.html\?v=6\.4/);
  assert.match(components, /if \(elTahun\) elTahun\.textContent = "2025";/);
  assert.doesNotMatch(components, /elTahun\.textContent = new Date\(\)\.getFullYear\(\)/);

  for (const id of [
    "footer-deskripsi",
    "footer-sosial-label",
    "footer-sosial-grup",
    "footer-instagram",
    "footer-youtube",
    "footer-tiktok",
    "footer-layanan",
    "footer-layanan-daftar",
    "footer-alamat",
    "footer-email",
    "footer-telepon-baris",
    "footer-telepon",
    "tahun",
  ]) {
    assert.match(footer, new RegExp(`id="${id}"`), `ID dinamis #${id} wajib tetap ada di partials/footer.html`);
  }

  assert.match(footer, /class="hf-social-icon"/);
  assert.match(styleCss, /\.hf-bottom\s*\{[\s\S]*padding-right:\s*5rem/);
  assert.match(langJs, /"Pengurus Periode 2025–2026":\s*"Board Term 2025–2026"/);
  assert.match(langJs, /"Media sosial":\s*"Social Media"/);
});

test("Galeri modern (judul selalu tampil) & multi-foto berita (urutan + posisi atas/tengah/bawah)", async () => {
  const vm = await import("node:vm");
  const helpersSrc = read("js/himpalubi-helpers.js");
  const galeriHtml = read("galeri.html");
  const styleCss = read("css/style.css");
  const publicJs = read("js/public.js");
  const adminHtml = read("admin/dashboard.html");
  const adminJs = read("js/admin.js");
  const adminCss = read("css/admin.css");
  const langJs = read("js/lang-switcher.js");

  execFileSync(process.execPath, ["--check", "js/himpalubi-helpers.js"], { cwd: ROOT });
  execFileSync(process.execPath, ["--check", "js/public.js"], { cwd: ROOT });
  execFileSync(process.execPath, ["--check", "js/admin.js"], { cwd: ROOT });
  execFileSync(process.execPath, ["--check", "js/lang-switcher.js"], { cwd: ROOT });

  const sb = { window: {}, globalThis: {} };
  sb.window = sb;
  sb.globalThis = sb;
  vm.runInNewContext(helpersSrc, sb);
  const H = sb.HimpalubiHelpers;

  // Test round-trip multi-foto berita + pembersihan XSS
  const fotoInput = [
    { url: "https://example.com/a.jpg", posisi: "atas", caption: "Foto A" },
    { url: "https://example.com/b.jpg", posisi: "tengah", caption: "Foto B" },
    { url: "https://example.com/c.jpg", posisi: "bawah", caption: "Foto C" },
    { url: "javascript:alert(1)", posisi: "atas", caption: "Jahil" },
    { url: "data:text/html,<script>x</script>", posisi: "tengah", caption: "Jahil 2" },
  ];
  const isiAsli = "Paragraf 1 pembuka berita.\n\nParagraf 2 isi utama berita.\n\nParagraf 3 penutup berita.";
  const hasilSusun = H.susunIsiDenganMediaBerita(isiAsli, fotoInput);
  const isiTersimpan = hasilSusun.isiFinal;
  assert.equal(hasilSusun.fotoUtamaUrl, "https://example.com/a.jpg", "Sampul utama mengikuti foto pertama posisi atas");
  assert.match(isiTersimpan, /\[\[HIMPALUBI_FOTO:/, "Penanda foto berita harus tersimpan rapi");

  const hasilEkstrak = H.ekstrakMediaBerita(isiTersimpan, hasilSusun.fotoUtamaUrl);
  assert.equal(hasilEkstrak.teksBersih, isiAsli);
  assert.equal(hasilEkstrak.fotoList.length, 3, "URL berbahaya (javascript:/data:) wajib dibuang");
  assert.deepEqual(
    JSON.parse(JSON.stringify(hasilEkstrak.fotoList.map((f) => [f.url, f.posisi, f.caption]))),
    [
      ["https://example.com/a.jpg", "atas", "Foto A"],
      ["https://example.com/b.jpg", "tengah", "Foto B"],
      ["https://example.com/c.jpg", "bawah", "Foto C"],
    ]
  );

  // Caption dengan karakter kurung siku ganda tidak boleh merusak ekstraksi atau teks
  const bracketTest = H.susunIsiDenganMediaBerita("Berita utama.", [
    { url: "https://example.com/x.jpg", posisi: "tengah", caption: "Juara [2025]]" },
  ]);
  const bracketRes = H.ekstrakMediaBerita(bracketTest.isiFinal, bracketTest.fotoUtamaUrl);
  assert.equal(bracketRes.teksBersih, "Berita utama.");
  assert.equal(bracketRes.fotoList[0].caption, "Juara [2025]]");

  // Test pemindahan urutan foto (B ke #1, A ke #3)
  const pindah1 = H.pindahUrutanFotoBerita(hasilEkstrak.fotoList, 1, 0);
  assert.equal(pindah1[0].caption, "Foto B");
  assert.equal(pindah1[1].caption, "Foto A");
  const pindah2 = H.pindahUrutanFotoBerita(pindah1, 1, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(pindah2.map((f) => f.caption))), ["Foto B", "Foto C", "Foto A"]);

  // Test distribusi paragraf & posisi foto
  const slot = H.bagiParagrafDenganFoto(isiAsli.split(/\n\n+/), hasilEkstrak.fotoList);
  assert.equal(slot.atas.length, 1);
  assert.equal(slot.atas[0].caption, "Foto A");
  assert.equal(slot.sebelumTengah.length, 2);
  assert.equal(slot.tengah.length, 1);
  assert.equal(slot.tengah[0].caption, "Foto B");
  assert.equal(slot.sesudahTengah.length, 1);
  assert.equal(slot.bawah.length, 1);
  assert.equal(slot.bawah[0].caption, "Foto C");

  // Test metadata foto tidak bocor ke ringkasan / teks bersih
  assert.equal(H.bersihkanPenandaMediaBerita(isiTersimpan), isiAsli);
  assert.doesNotMatch(H.bersihkanPenandaTebal(isiTersimpan), /HIMPALUBI_FOTO/);
  assert.doesNotMatch(H.ringkasTeksDenganTebalHtml(isiTersimpan, 200), /HIMPALUBI_FOTO/);

  // Fallback artikel lama (tanpa penanda, hanya foto_url)
  const lama = H.ekstrakMediaBerita("Berita lama.", "https://example.com/lama.jpg");
  assert.equal(lama.fotoList.length, 1);
  assert.equal(lama.fotoList[0].url, "https://example.com/lama.jpg");
  assert.equal(lama.fotoList[0].posisi, "atas");

  // Galeri modern: toolbar, judul selalu tampil, lightbox detail
  assert.match(galeriHtml, /id="galeri-toolbar"/);
  assert.match(galeriHtml, /id="galeri-count"/);
  assert.match(galeriHtml, /id="galeri-filter-grup"/);
  assert.match(galeriHtml, /id="galeri-cari"/);
  assert.match(galeriHtml, /css\/style\.css\?v=8\.(?:[5-9]|\d{2,})/);
  assert.match(galeriHtml, /js\/himpalubi-helpers\.js\?v=2\.(?:[2-9]|\d{2,})/);
  assert.match(galeriHtml, /js\/public\.js\?v=8\.(?:[1-9]|\d{2,})/);
  assert.match(styleCss, /\.gal-card__title\s*\{/);
  assert.match(styleCss, /\.gal-card--featured/);
  assert.match(styleCss, /\.gal-card__img\.is-contain/);
  assert.match(styleCss, /\.lb-title/);
  assert.match(publicJs, /gal-card__title/);
  assert.match(publicJs, /Dokumentasi Lainnya/);
  assert.match(publicJs, /ekstrakMediaBerita/);
  assert.match(langJs, /"Dokumentasi Lainnya":\s*"More Documentation"/);
  assert.match(langJs, /"Perbesar Foto":\s*"Enlarge Photo"/);

  // Admin multi-foto berita
  assert.match(adminHtml, /id="berita-media-manager"/);
  assert.match(adminHtml, /id="foto_url"[^>]*multiple/);
  assert.match(adminHtml, /id="berita-foto-list"/);
  assert.match(adminHtml, /admin\.css\?v=4\.(?:[7-9]|\d{2,})/);
  assert.match(adminHtml, /admin\.js\?v=10\.(?:[4-9]|\d{2,})/);
  assert.match(adminJs, /data-media-order/);
  assert.match(adminJs, /data-media-pos/);
  assert.match(adminJs, /data-media-up/);
  assert.match(adminJs, /data-media-down/);
  assert.match(adminJs, /data-media-caption/);
  assert.match(adminJs, /data-media-del/);
  assert.match(adminCss, /\.adm-media-card/);
});

test("Drawer navigasi mobile/tablet tidak terjepit, bebas duplikasi tombol, dan bebas tumpang-tindih FAB aksesibilitas", () => {
  const styleCss = read("css/style.css");
  const a11yCss = read("css/accessibility.css");
  const componentsJs = read("js/components.js");
  const galeriHtml = read("galeri.html");

  assert.match(styleCss, /\.nav-capsule__mobile-link\s*\{[\s\S]*?flex-shrink:\s*0;/);
  assert.match(styleCss, /\.nav-capsule__mobile-group\s*\{[\s\S]*?flex-shrink:\s*0;/);
  assert.match(styleCss, /\.nav-capsule__mobile-trigger\s*\{[\s\S]*?flex-shrink:\s*0;/);
  assert.match(styleCss, /\.nav-capsule__mobile-scroll\s*\{[\s\S]*?overscroll-behavior:\s*contain;/);
  assert.match(styleCss, /@media\s*\(min-width:\s*768px\)\s*\{\s*\.nav-capsule__mobile-actions\s*\{\s*display:\s*none;/);
  assert.match(styleCss, /@media\s*\(min-width:\s*640px\)\s*\{\s*\.nav-capsule__mobile-actions\s+\.lang-switch--mobile\s*\{\s*display:\s*none;/);
  assert.match(a11yCss, /body\.nav-drawer-open\s+\.a11y-fab-wrap/);
  assert.match(componentsJs, /nav-drawer-open/);
  assert.match(galeriHtml, /css\/style\.css\?v=8\.(?:[6-9]|\d{2,})/);
  assert.match(galeriHtml, /css\/accessibility\.css\?v=1\.1/);
  assert.match(galeriHtml, /js\/components\.js\?v=6\.7/);
});

test("Tahap 35: Like/Dislike/Komentar/Unduh berita & galeri, hapus share FB/IG/TikTok, dan dropdown penulis divisi", () => {
  const sql = read("sql/migrasi_tahap35_interaksi_konten.sql");
  const rollback = read("sql/rollback_tahap35_interaksi_konten.sql");
  const publicJs = read("js/public.js");
  const styleCss = read("css/style.css");
  const adminHtml = read("admin/dashboard.html");
  const adminJs = read("js/admin.js");
  const langJs = read("js/lang-switcher.js");

  // SQL migrasi & rollback aman
  assert.doesNotMatch(sql, /\bDROP\s+TABLE\b/i);
  assert.match(sql, /public\.konten_reaksi/);
  assert.match(sql, /public\.konten_komentar/);
  assert.match(sql, /ENABLE\s+ROW\s+LEVEL\s+SECURITY/i);
  assert.match(sql, /ambil_ringkasan_interaksi/);
  assert.match(sql, /ubah_reaksi_konten/);
  assert.match(sql, /kirim_komentar_konten/);
  assert.match(rollback, /konten_komentar/);

  // Share bar bersih dari Facebook, Instagram, TikTok
  assert.doesNotMatch(publicJs, /shareLinks\.facebook/);
  assert.doesNotMatch(publicJs, /shareLinks\.instagram/);
  assert.doesNotMatch(publicJs, /shareLinks\.tiktok/);
  assert.match(publicJs, /shareLinks\.whatsapp/);
  assert.match(publicJs, /shareLinks\.twitter/);

  // Like, Dislike, Komentar, Unduh di berita, galeri, dan lightbox
  for (const sym of [
    "interaksi-bar",
    "komentar-box",
    "bukaModalKomentarGaleri",
    "unduhFotoLangsung",
    "unduhArtikelBerita",
    "lb-download",
    "gal-card__actions",
  ]) {
    assert.match(publicJs, new RegExp(sym), `js/public.js wajib memiliki ${sym}`);
  }
  assert.match(styleCss, /\.interaksi-bar\s*\{/);
  assert.match(styleCss, /\.komentar-modal\s*\{/);
  assert.match(styleCss, /\.gal-card__actions\s*\{/);
  assert.match(styleCss, /\.lb-download\s*\{/);

  // Dropdown Penulis / Redaksi berbasis divisi di admin
  assert.match(adminHtml, /<select[^>]*id="penulis"/);
  assert.match(adminHtml, /id="penulis-manual"/);
  assert.match(adminJs, /muatOpsiPenulisBerita/);
  assert.match(adminJs, /ambilNilaiPenulisForm/);

  // Terjemahan EN untuk label interaksi baru
  assert.match(langJs, /"Suka":\s*"Like"/);
  assert.match(langJs, /"Tidak Suka":\s*"Dislike"/);
  assert.match(langJs, /"Unduh Foto":\s*"Download Photo"/);
  assert.match(langJs, /"Kirim Komentar":\s*"Post Comment"/);
});

test("Tahap 36: panduan ukuran foto berita, metadata fit/focusX/focusY, editor crop & frame portrait buram", async () => {
  const vm = await import("node:vm");
  const helpersSrc = read("js/himpalubi-helpers.js");
  const adminHtml = read("admin/dashboard.html");
  const adminJs = read("js/admin.js");
  const adminCss = read("css/admin.css");
  const publicJs = read("js/public.js");
  const styleCss = read("css/style.css");

  const sb = { window: {}, globalThis: {} };
  sb.window = sb;
  sb.globalThis = sb;
  vm.runInNewContext(helpersSrc, sb);
  const H = sb.HimpalubiHelpers;

  // Single photo with fit/focusX/focusY must keep HIMPALUBI_FOTO tag so framing survives reload
  const single = H.susunIsiDenganMediaBerita("Berita singkat.", [
    { url: "https://example.com/kolase.jpg", posisi: "atas", caption: "Kolase", fit: "cover", focusX: 50, focusY: 12 },
  ]);
  assert.match(single.isiFinal, /\[\[HIMPALUBI_FOTO:/);
  const extracted = H.ekstrakMediaBerita(single.isiFinal, single.fotoUtamaUrl);
  assert.equal(extracted.fotoList[0].fit, "cover");
  assert.equal(extracted.fotoList[0].focusX, 50);
  assert.equal(extracted.fotoList[0].focusY, 12);

  // Clamp & sanitize invalid fit/focus values
  const clamped = H.normalisasiListFotoBerita([
    { url: "https://example.com/a.jpg", fit: "hack", focusX: -20, focusY: 180 },
    { url: "https://example.com/b.jpg", fit: "contain", focusX: 42.6, focusY: 88.2 },
  ]);
  assert.equal(clamped[0].fit, undefined);
  assert.equal(clamped[0].focusX, 0);
  assert.equal(clamped[0].focusY, 100);
  assert.equal(clamped[1].fit, "contain");
  assert.equal(clamped[1].focusX, 43);
  assert.equal(clamped[1].focusY, 88);

  // Admin size guide & crop modal
  assert.match(adminHtml, /adm-media-guide/);
  assert.match(adminHtml, /1200\s*&times;\s*675\s*px\s*\(16:9\)/);
  assert.match(adminHtml, /1200\s*&times;\s*900\s*px\s*\(4:3\)/);
  assert.match(adminHtml, /admin\.css\?v=4\.(?:[8-9]|\d{2,})/);
  assert.match(adminHtml, /admin\.js\?v=10\.(?:[6-9]|\d{2,})/);
  assert.match(adminJs, /data-media-crop/);
  assert.match(adminJs, /data-media-dim/);
  assert.match(adminJs, /data-media-warn/);
  assert.match(adminJs, /function bukaModalCropFotoBerita/);
  assert.match(adminJs, /PRESET_CROP_BERITA/);
  assert.match(adminJs, /setPointerCapture/);
  assert.match(adminCss, /\.adm-media-guide\s*\{/);
  assert.match(adminCss, /\.adm-crop-overlay\s*\{/);
  assert.match(adminCss, /\.adm-crop-viewport\s*\{/);

  // Public detail page blurred portrait backdrop & framing
  assert.match(publicJs, /hitungAtributGayaFoto/);
  assert.match(publicJs, /artikel-foto__backdrop/);
  assert.match(publicJs, /is-portrait/);
  assert.match(styleCss, /\.artikel-foto__frame\.is-portrait\s*\{/);
  assert.match(styleCss, /\.artikel-foto__backdrop\s*\{/);
  assert.match(styleCss, /\.artikel-foto__frame img\.artikel-foto__main\.is-contain\s*\{/);

  // Keamanan repo publik (.gitignore) & perbaikan RLS komentar anonim
  const gitignore = read(".gitignore");
  assert.match(gitignore, /^firebase-applet-config\.json$/m);
  const migrasi35 = read("sql/migrasi_tahap35_interaksi_konten.sql");
  const hotfix35 = read("sql/perbaikan_rls_komentar_tahap35.sql");
  assert.match(migrasi35, /Admin boleh baca semua komentar/);
  assert.doesNotMatch(migrasi35, /to anon, authenticated\s+using \([^;]*admin_users/i);
  assert.match(hotfix35, /grant select on public\.konten_komentar to anon, authenticated;/i);
});
