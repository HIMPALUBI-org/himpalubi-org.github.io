// =========================================================
// HIMPALUBI: Pencarian Global Admin (Ctrl+K)
// Mencari cepat lintas menu, berita, anggota, pengumuman,
// dan bab Admin Handbook.
// =========================================================
(function (global) {
  "use strict";

  const MENU_STATIS = [
    { judul: "Dashboard Ringkasan", sub: "KPI, statistik, & tugas mendesak", section: "ringkasan", icon: "dashboard" },
    { judul: "Chat Admin", sub: "Obrolan DM & grup realtime pengurus", section: "chat-admin", icon: "forum" },
    { judul: "Pengumuman Internal", sub: "Papan informasi khusus pengurus", section: "pengumuman-internal", icon: "campaign" },
    { judul: "Manajemen Anggota Baru", sub: "Verifikasi & ekspor pendaftar anggota", section: "kelola-pendaftaran", icon: "group_add" },
    { judul: "Manajemen OPREC Pengurus", sub: "Seleksi, penempatan, & Google Sheets", section: "kelola-oprec", icon: "badge" },
    { judul: "Manajemen Kepanitiaan", sub: "Pendaftaran panitia per kegiatan", section: "kelola-kepanitiaan", icon: "event_available" },
    { judul: "Aspirasi Masuk", sub: "Pesan & masukan mahasiswa", section: "kelola-aspirasi", icon: "inbox" },
    { judul: "Berita & Artikel", sub: "Tulis, tinjau, & publikasikan warta", section: "kelola-konten", tab: "tab-berita", icon: "newspaper" },
    { judul: "Agenda Kegiatan", sub: "Publikasi kegiatan organisasi", section: "kelola-konten", tab: "tab-kegiatan", icon: "event" },
    { judul: "Program Kerja", sub: "Daftar proker per divisi", section: "kelola-konten", tab: "tab-program", icon: "checklist" },
    { judul: "Galeri Dokumentasi", sub: "Album foto kegiatan", section: "kelola-galeri", icon: "photo_library" },
    { judul: "Info Lomba", sub: "Agenda kompetisi & kategori", section: "kelola-lomba", icon: "emoji_events" },
    { judul: "Tanya Jawab (FAQ)", sub: "Pertanyaan yang sering diajukan", section: "kelola-faq", icon: "quiz" },
    { judul: "Testimoni", sub: "Testimoni sivitas & alumni", section: "kelola-testimoni", icon: "format_quote" },
    { judul: "Data Anggota", sub: "Direktori anggota & impor Excel", section: "kelola-anggota", icon: "groups" },
    { judul: "Struktur Pengurus", sub: "Kepengurusan per periode", section: "kelola-struktur", icon: "account_tree" },
    { judul: "Direktori & Lokasi", sub: "Mitra, kampus, & tautan resmi", section: "kelola-mitra", icon: "hub" },
    { judul: "Admin Handbook (14 Bab)", sub: "Panduan lengkap pengelolaan website", section: "handbook-admin", icon: "menu_book" },
    { judul: "Pengaturan Website", sub: "Identitas, kontak, & media sosial", section: "kelola-pengaturan", icon: "tune" },
    { judul: "Hak Akses Admin & Peran", sub: "Undangan, peran RBAC, & reset sandi", section: "kelola-admin", icon: "admin_panel_settings" },
    { judul: "Riwayat Aktivitas", sub: "Audit log perubahan lintas modul", section: "audit-log", icon: "history" },
    { judul: "Diagnostik Sistem", sub: "Pemeriksaan tabel database & migrasi", section: "diagnostik-sistem", icon: "monitor_heart" },
  ];

  let timerDebounce = null;
  let lastTrigger = null;

  function esc(val) {
    if (typeof escapeHtml === "function") return escapeHtml(String(val ?? ""));
    return String(val ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function pastikanModal() {
    let backdrop = document.getElementById("adm-global-search-modal");
    if (backdrop) return backdrop;

    backdrop = document.createElement("div");
    backdrop.id = "adm-global-search-modal";
    backdrop.className = "adm-modal-backdrop";
    backdrop.hidden = true;
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", "Pencarian global admin");
    backdrop.innerHTML = `
      <div class="adm-search-dialog">
        <div class="adm-search-input-row">
          <span class="material-symbols-outlined text-[20px] text-secondary" aria-hidden="true">search</span>
          <input type="search" id="adm-global-search-input" placeholder="Cari menu, berita, anggota, panduan bab..." autocomplete="off" aria-label="Kata kunci pencarian global">
          <button type="button" id="adm-global-search-close" class="adm-btn-secondary" style="min-height:36px;padding:0 0.85rem;">Tutup</button>
        </div>
        <div id="adm-global-search-results" class="adm-search-results" aria-live="polite"></div>
      </div>
    `;
    document.body.appendChild(backdrop);

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) tutup();
    });
    backdrop.querySelector("#adm-global-search-close")?.addEventListener("click", tutup);
    backdrop.querySelector("#adm-global-search-input")?.addEventListener("input", (e) => {
      const q = e.target.value || "";
      clearTimeout(timerDebounce);
      timerDebounce = setTimeout(() => void cari(q), 180);
    });
    backdrop.querySelector("#adm-global-search-results")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-gs-section]");
      if (!btn) return;
      const section = btn.dataset.gsSection;
      const tab = btn.dataset.gsTab || "";
      const bab = btn.dataset.gsBab;
      tutup();
      if (typeof tampilkanBagianAdmin === "function") tampilkanBagianAdmin(section, tab);
      if (bab && global.HimpalubiHandbook && typeof global.HimpalubiHandbook.bukaBab === "function") {
        global.HimpalubiHandbook.bukaBab(Number(bab));
      }
    });
    return backdrop;
  }

  function renderGrup(label, items) {
    if (!items.length) return "";
    return `
      <div class="adm-search-group-label">${esc(label)}</div>
      ${items.map((it) => `
        <button type="button" class="adm-search-item" data-gs-section="${esc(it.section)}" ${it.tab ? `data-gs-tab="${esc(it.tab)}"` : ""} ${it.bab ? `data-gs-bab="${esc(it.bab)}"` : ""}>
          <span class="adm-search-item__icon"><span class="material-symbols-outlined text-[18px]" aria-hidden="true">${esc(it.icon || "arrow_forward")}</span></span>
          <span class="min-w-0 flex-1">
            <strong class="block text-sm font-semibold text-on-surface truncate">${esc(it.judul)}</strong>
            <span class="adm-search-item__meta truncate">${esc(it.sub || "")}</span>
          </span>
        </button>
      `).join("")}
    `;
  }

  async function cari(rawQuery) {
    const box = document.getElementById("adm-global-search-results");
    if (!box) return;
    const q = String(rawQuery || "").trim().toLowerCase();

    const menuCocok = MENU_STATIS.filter((m) => {
      if (global.HimpalubiRbac && !global.HimpalubiRbac.bolehLihatSeksi(m.section)) return false;
      if (!q) return true;
      return `${m.judul} ${m.sub}`.toLowerCase().includes(q);
    }).slice(0, q ? 8 : 7);

    const handbookCocok = (global.HimpalubiHandbook && Array.isArray(global.HimpalubiHandbook.daftarBab()))
      ? global.HimpalubiHandbook.daftarBab()
          .filter((b) => q && `${b.judul} ${b.ringkasan}`.toLowerCase().includes(q))
          .slice(0, 4)
          .map((b) => ({
            judul: `Bab ${b.nomor_bab}: ${b.judul}`,
            sub: b.ringkasan || "Panduan Admin Handbook",
            section: "handbook-admin",
            bab: b.nomor_bab,
            icon: "auto_stories",
          }))
      : [];

    let html = renderGrup("Navigasi Cepat", menuCocok) + renderGrup("Admin Handbook", handbookCocok);
    box.innerHTML = html || `<div class="adm-notif-empty">Mencari data...</div>`;

    if (q.length >= 2 && typeof supabaseClient !== "undefined") {
      try {
        const pola = `%${q.replace(/[%_,()]/g, "")}%`;
        const [resBerita, resAnggota] = await Promise.all([
          supabaseClient.from("berita").select("id, judul, kategori, tanggal").ilike("judul", pola).limit(4),
          supabaseClient.from("anggota").select("id, nama, nim, angkatan").ilike("nama", pola).limit(4),
        ]);
        const beritaItems = (resBerita.data || []).map((b) => ({
          judul: b.judul,
          sub: `${b.kategori || "Berita"} • ${b.tanggal || ""}`,
          section: "kelola-konten",
          tab: b.kategori === "Kegiatan" ? "tab-kegiatan" : "tab-berita",
          icon: b.kategori === "Kegiatan" ? "event" : "newspaper",
        }));
        const anggotaItems = (resAnggota.data || []).map((a) => ({
          judul: a.nama,
          sub: `Anggota${a.nim ? " • NIM " + a.nim : ""}${a.angkatan ? " • " + a.angkatan : ""}`,
          section: "kelola-anggota",
          icon: "person",
        }));
        html += renderGrup("Berita & Kegiatan", beritaItems) + renderGrup("Data Anggota", anggotaItems);
      } catch {
        // Biarkan hasil lokal tetap tampil
      }
      box.innerHTML = html || `<div class="adm-notif-empty">Tidak ditemukan hasil untuk "${esc(rawQuery)}".</div>`;
    } else if (!html) {
      box.innerHTML = `<div class="adm-notif-empty">Tidak ada menu yang cocok dengan "${esc(rawQuery)}".</div>`;
    }
  }

  function buka() {
    lastTrigger = document.activeElement;
    const modal = pastikanModal();
    modal.hidden = false;
    const input = modal.querySelector("#adm-global-search-input");
    if (input) {
      input.value = "";
      setTimeout(() => input.focus(), 20);
    }
    void cari("");
  }

  function tutup() {
    const modal = document.getElementById("adm-global-search-modal");
    if (modal) modal.hidden = true;
    if (lastTrigger && typeof lastTrigger.focus === "function") lastTrigger.focus();
  }

  function inisialisasi() {
    document.addEventListener("click", (e) => {
      if (e.target.closest("#btn-global-search")) {
        e.preventDefault();
        buka();
      }
    });
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        const modal = document.getElementById("adm-global-search-modal");
        if (modal && !modal.hidden) tutup();
        else buka();
      } else if (e.key === "Escape") {
        const modal = document.getElementById("adm-global-search-modal");
        if (modal && !modal.hidden) tutup();
      }
    });
  }

  global.HimpalubiSearch = { inisialisasi, buka, tutup };
})(typeof window !== "undefined" ? window : globalThis);
