// =========================================================
// HIMPALUBI: RBAC Granular & Manajemen Peran Admin
// Kompatibel mundur dengan admin_users.peran ('utama'|'admin')
// =========================================================
(function (global) {
  "use strict";

  const SEKSI_KE_MODUL = {
    "ringkasan": "dashboard",
    "chat-admin": "chat",
    "pengumuman-internal": "pengumuman",
    "kelola-pendaftaran": "pendaftaran",
    "kelola-oprec": "oprec",
    "kelola-kepanitiaan": "kepanitiaan",
    "kelola-aspirasi": "aspirasi",
    "kelola-konten": "berita",
    "kelola-galeri": "galeri",
    "kelola-lomba": "lomba",
    "kelola-faq": "faq",
    "kelola-testimoni": "testimoni",
    "kelola-anggota": "anggota",
    "kelola-struktur": "struktur",
    "kelola-mitra": "mitra",
    "handbook-admin": "handbook",
    "kelola-pengaturan": "pengaturan",
    "kelola-admin": "admin",
    "audit-log": "audit",
    "diagnostik-sistem": "admin",
  };

  const MODUL_MATRIKS = [
    { kode: "chat", label: "Chat Admin" },
    { kode: "pengumuman", label: "Pengumuman Internal" },
    { kode: "pendaftaran", label: "Anggota Baru" },
    { kode: "oprec", label: "OPREC Pengurus" },
    { kode: "kepanitiaan", label: "Kepanitiaan" },
    { kode: "aspirasi", label: "Aspirasi Masuk" },
    { kode: "berita", label: "Berita & Artikel" },
    { kode: "kegiatan", label: "Kegiatan" },
    { kode: "program", label: "Program Kerja" },
    { kode: "galeri", label: "Galeri" },
    { kode: "lomba", label: "Info Lomba" },
    { kode: "faq", label: "FAQ" },
    { kode: "testimoni", label: "Testimoni" },
    { kode: "anggota", label: "Data Anggota" },
    { kode: "struktur", label: "Struktur Pengurus" },
    { kode: "mitra", label: "Direktori & Mitra" },
    { kode: "handbook", label: "Admin Handbook" },
    { kode: "pengaturan", label: "Pengaturan Website" },
    { kode: "audit", label: "Riwayat Aktivitas" },
    { kode: "admin", label: "Hak Akses Admin" },
  ];

  const AKSI_LIST = ["view", "create", "edit", "delete", "publish", "approve", "manage"];

  const GRUP_RBAC_SEDERHANA = [
    {
      kode: "komunikasi",
      nama: "Komunikasi",
      ikon: "forum",
      ringkas: "Chat antar-admin & pengumuman internal pengurus.",
      modul: ["chat", "pengumuman"],
    },
    {
      kode: "pendaftaran",
      nama: "Pendaftaran & Rekrutmen",
      ikon: "how_to_reg",
      ringkas: "Anggota baru, OPREC pengurus, kepanitiaan, dan aspirasi masuk.",
      modul: ["pendaftaran", "oprec", "kepanitiaan", "aspirasi"],
    },
    {
      kode: "konten",
      nama: "Konten Website",
      ikon: "article",
      ringkas: "Berita, kegiatan, program kerja, galeri, info lomba, FAQ, dan testimoni.",
      modul: ["berita", "kegiatan", "program", "galeri", "lomba", "faq", "testimoni"],
    },
    {
      kode: "organisasi",
      nama: "Organisasi",
      ikon: "groups",
      ringkas: "Database anggota, struktur pengurus, direktori mitra, dan panduan admin.",
      modul: ["anggota", "struktur", "mitra", "handbook"],
    },
    {
      kode: "sistem",
      nama: "Sistem & Pengaturan",
      ikon: "settings",
      ringkas: "Pengaturan website, riwayat aktivitas admin, dan pengaturan hak akses.",
      modul: ["pengaturan", "audit", "admin"],
    },
  ];

  const LABEL_LEVEL_GRUP = {
    none: "Tidak Ada",
    view: "Lihat Saja",
    full: "Kelola Penuh",
    custom: "Sebagian (Kustom)",
  };

  const REKOMENDASI_PERAN = {
    admin_utama: {
      catatan: "Akses penuh ke seluruh menu untuk penanggung jawab utama website.",
      grup: { komunikasi: "full", pendaftaran: "full", konten: "full", organisasi: "full", sistem: "full" },
    },
    admin_organisasi: {
      catatan: "Pas untuk pengurus inti/PSDM: kelola anggota baru, OPREC, kepanitiaan, dan data organisasi.",
      grup: { komunikasi: "full", pendaftaran: "full", konten: "view", organisasi: "full", sistem: "none" },
    },
    admin_konten: {
      catatan: "Pas untuk humas/media: bebas menulis & menerbitkan berita, kegiatan, galeri, dan info lomba.",
      grup: { komunikasi: "full", pendaftaran: "none", konten: "full", organisasi: "view", sistem: "none" },
    },
    admin_komunikasi: {
      catatan: "Pas untuk sekretaris/admin layanan: kelola chat, pengumuman, aspirasi, dan pantau konten.",
      grup: { komunikasi: "full", pendaftaran: "view", konten: "full", organisasi: "view", sistem: "none" },
    },
    admin_khusus: {
      catatan: "Mulai dari akses minimal. Aktifkan hanya bagian yang memang dibutuhkan petugas tersebut.",
      grup: { komunikasi: "full", pendaftaran: "none", konten: "none", organisasi: "view", sistem: "none" },
    },
  };

  const LABEL_PERAN_SINGKAT = {
    admin_utama: "Semua Akses",
    admin_organisasi: "Organisasi & OPREC",
    admin_konten: "Konten & Publikasi",
    admin_komunikasi: "Komunikasi & Humas",
    admin_khusus: "Akses Kustom",
  };

  const state = {
    peranDasar: "admin",
    roleKode: "admin_standar",
    roleNama: "Admin",
    isUtama: false,
    izinPeta: new Map(), // modul -> Set(aksi)
    roles: [],
    migrasiAktif: false,
    userId: null,
  };

  function esc(val) {
    if (typeof escapeHtml === "function") return escapeHtml(String(val ?? ""));
    return String(val ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function punyaSetAksi(permMap, key) {
    if (!permMap || typeof permMap.get !== "function") return new Set();
    return permMap.get(key) || new Set();
  }

  function statusGrupDariIzin(grupKode, modulKeAksi) {
    const grup = GRUP_RBAC_SEDERHANA.find((g) => g.kode === grupKode);
    if (!grup) return "none";
    let semuaKosong = true;
    let semuaLihatSaja = true;
    let semuaPenuh = true;

    grup.modul.forEach((mod) => {
      const set = modulKeAksi && typeof modulKeAksi.get === "function"
        ? (modulKeAksi.get(mod) || new Set())
        : new Set(Array.isArray(modulKeAksi?.[mod]) ? modulKeAksi[mod] : []);
      const jml = set && typeof set.size === "number" ? set.size : 0;
      const hasView = set && typeof set.has === "function" && set.has("view");
      const isFull = AKSI_LIST.every((a) => set && typeof set.has === "function" && set.has(a));

      if (jml > 0) semuaKosong = false;
      if (!(jml === 1 && hasView)) semuaLihatSaja = false;
      if (!isFull) semuaPenuh = false;
    });

    if (semuaKosong) return "none";
    if (semuaPenuh) return "full";
    if (semuaLihatSaja) return "view";
    return "custom";
  }

  function bangunIzinDariGrup(levelPerGrup, roleId) {
    const hasil = [];
    GRUP_RBAC_SEDERHANA.forEach((grup) => {
      const lvl = levelPerGrup?.[grup.kode] || "none";
      const aksiList = lvl === "full" ? AKSI_LIST : lvl === "view" ? ["view"] : [];
      if (!aksiList.length) return;
      grup.modul.forEach((mod) => {
        aksiList.forEach((aksi) => {
          const item = { modul: mod, aksi };
          if (roleId !== undefined) item.role_id = roleId;
          hasil.push(item);
        });
      });
    });
    return hasil;
  }

  function punyaIzin(modul, aksi = "view") {
    if (state.isUtama) return true;
    if (modul === "dashboard" || modul === "handbook") return true;
    if (!state.migrasiAktif) {
      // Kompatibilitas mundur penuh saat tabel RBAC belum dimigrasi
      if (modul === "admin" || modul === "audit") return false;
      return true;
    }
    const set = state.izinPeta.get(modul);
    if (!set) return false;
    return set.has(aksi) || set.has("manage");
  }

  function bolehLihatSeksi(sectionId) {
    const modul = SEKSI_KE_MODUL[sectionId];
    if (!modul) return true;
    return punyaIzin(modul, "view");
  }

  function perbaruiLabelPeranUI() {
    const navRole = document.getElementById("admin-navbar-role");
    const dropRole = document.getElementById("admin-dropdown-role");
    const heroRole = document.getElementById("admin-hero-role-badge");
    const label = state.roleNama || (state.isUtama ? "Admin Utama" : "Admin");
    if (navRole) navRole.textContent = label;
    if (dropRole) dropRole.textContent = label;
    if (heroRole) heroRole.textContent = label;
  }

  function terapkanFilterSidebar() {
    document.querySelectorAll("[data-rbac-modul]").forEach((el) => {
      const modul = el.getAttribute("data-rbac-modul");
      if (!modul) return;
      const boleh = punyaIzin(modul, "view");
      // Jangan sembunyikan grup komunikasi jika pengumuman diizinkan meski chat tidak
      if (el.matches(".admin-nav-accordion[data-nav-group='komunikasi']")) {
        el.hidden = !(punyaIzin("chat", "view") || punyaIzin("pengumuman", "view"));
        return;
      }
      el.hidden = !boleh;
    });
  }

  async function muatProfilRbac() {
    if (typeof supabaseClient === "undefined") return state;
    try {
      const { data: sesi } = await supabaseClient.auth.getSession();
      const uid = sesi?.session?.user?.id;
      if (!uid) return state;
      state.userId = uid;

      // Coba ambil kolom RBAC tahap 33
      let res = await supabaseClient
        .from("admin_users")
        .select("id, email, peran, role_id, nama_tampilan, izin_khusus")
        .eq("id", uid)
        .maybeSingle();

      if (res.error && /role_id|izin_khusus|42703|PGRST/i.test(res.error.message || "")) {
        res = await supabaseClient
          .from("admin_users")
          .select("id, email, peran")
          .eq("id", uid)
          .maybeSingle();
        state.migrasiAktif = false;
      }

      const row = res.data || {};
      state.peranDasar = row.peran || "admin";
      state.isUtama = state.peranDasar === "utama";
      state.roleNama = state.isUtama ? "Admin Utama" : "Admin Pengurus";
      state.izinPeta = new Map();

      if (row.izin_khusus && typeof row.izin_khusus === "object") {
        Object.entries(row.izin_khusus).forEach(([mod, aksiArr]) => {
          if (Array.isArray(aksiArr)) {
            state.izinPeta.set(mod, new Set(aksiArr));
          }
        });
      }

      if (row.role_id) {
        const [{ data: roleRow }, { data: perms }] = await Promise.all([
          supabaseClient.from("admin_roles").select("id, kode, nama").eq("id", row.role_id).maybeSingle(),
          supabaseClient.from("admin_role_permissions").select("modul, aksi").eq("role_id", row.role_id),
        ]);
        if (roleRow) {
          state.roleKode = roleRow.kode;
          state.roleNama = roleRow.nama;
          state.migrasiAktif = true;
          if (roleRow.kode === "admin_utama") state.isUtama = true;
        }
        if (Array.isArray(perms)) {
          perms.forEach((p) => {
            if (!state.izinPeta.has(p.modul)) state.izinPeta.set(p.modul, new Set());
            state.izinPeta.get(p.modul).add(p.aksi);
          });
        }
      }

      // Perbarui jejak waktu terakhir aktif secara senyap
      if (state.migrasiAktif) {
        void supabaseClient.from("admin_users").update({ terakhir_aktif: new Date().toISOString() }).eq("id", uid);
      }

      perbaruiLabelPeranUI();
      terapkanFilterSidebar();
      if (state.isUtama) void renderPanelMatriksRbac();
    } catch {
      perbaruiLabelPeranUI();
    }
    return state;
  }

  function bacaPetaCheckbox(host) {
    const peta = new Map();
    host.querySelectorAll(".rbac-perm-chk:checked").forEach((c) => {
      const mod = c.dataset.modul;
      const aksi = c.dataset.aksi;
      if (!mod || !aksi) return;
      if (!peta.has(mod)) peta.set(mod, new Set());
      peta.get(mod).add(aksi);
    });
    return peta;
  }

  function sinkronKartuDariCheckbox(host) {
    const peta = bacaPetaCheckbox(host);
    GRUP_RBAC_SEDERHANA.forEach((g) => {
      const status = statusGrupDariIzin(g.kode, peta);
      const card = host.querySelector(`[data-rbac-group-card="${g.kode}"]`);
      if (!card) return;
      card.dataset.status = status;
      const badge = card.querySelector("[data-rbac-group-badge]");
      if (badge) {
        badge.textContent = LABEL_LEVEL_GRUP[status] || "Tidak Ada";
        badge.className = `adm-rbac-level-badge is-${status}`;
      }
      card.querySelectorAll("[data-rbac-set-group]").forEach((btn) => {
        const aktif = btn.dataset.level === status;
        btn.classList.toggle("is-active", aktif);
        btn.setAttribute("aria-pressed", String(aktif));
      });
    });
  }

  function terapkanLevelKeCheckbox(host, grupKode, level) {
    const grup = GRUP_RBAC_SEDERHANA.find((g) => g.kode === grupKode);
    if (!grup) return;
    grup.modul.forEach((mod) => {
      host.querySelectorAll(`.rbac-perm-chk[data-modul="${mod}"]`).forEach((chk) => {
        if (level === "full") chk.checked = true;
        else if (level === "view") chk.checked = chk.dataset.aksi === "view";
        else chk.checked = false;
      });
    });
    sinkronKartuDariCheckbox(host);
  }

  async function renderPanelMatriksRbac() {
    const host = document.getElementById("panel-matriks-rbac");
    if (!host || !state.isUtama || typeof supabaseClient === "undefined") return;

    const { data: roles, error } = await supabaseClient
      .from("admin_roles")
      .select("id, kode, nama, deskripsi, is_system")
      .order("is_system", { ascending: false })
      .order("nama", { ascending: true });

    if (error || !Array.isArray(roles) || !roles.length) {
      host.innerHTML = `
        <div class="adm-notice-banner adm-notice-banner--warn">
          <span class="material-symbols-outlined text-[20px]" aria-hidden="true">info</span>
          <div>
            <strong>Mode Peran Dasar Aktif (Admin Utama / Admin Biasa).</strong>
            Jalankan <code>sql/migrasi_tahap33_admin_rbac_chat_handbook.sql</code> di Supabase SQL Editor untuk mengaktifkan 5 peran &amp; pengaturan izin per bagian menu.
          </div>
        </div>
      `;
      return;
    }

    state.roles = roles;
    const { data: allPerms } = await supabaseClient.from("admin_role_permissions").select("role_id, modul, aksi");
    const permByRole = new Map();
    const permByRoleModul = new Map();
    (allPerms || []).forEach((p) => {
      const key = `${p.role_id}:${p.modul}`;
      if (!permByRole.has(key)) permByRole.set(key, new Set());
      permByRole.get(key).add(p.aksi);
      if (!permByRoleModul.has(p.role_id)) permByRoleModul.set(p.role_id, new Map());
      const rm = permByRoleModul.get(p.role_id);
      if (!rm.has(p.modul)) rm.set(p.modul, new Set());
      rm.get(p.modul).add(p.aksi);
    });

    const selectedId = host.dataset.roleTerpilih || roles[0].id;
    host.dataset.roleTerpilih = selectedId;
    const activeRole = roles.find((x) => x.id === selectedId) || roles[0];
    const activeMap = permByRoleModul.get(activeRole.id) || new Map();
    const rekom = REKOMENDASI_PERAN[activeRole.kode] || null;
    const terkunciUtama = activeRole.kode === "admin_utama";

    host.innerHTML = `
      <div class="adm-rbac-grid mb-5">
        ${roles.map((r) => {
          const dipilih = r.id === selectedId;
          const labelRingkas = LABEL_PERAN_SINGKAT[r.kode] || "Peran";
          return `
            <button type="button" class="adm-rbac-role-card${dipilih ? " is-selected" : ""}" data-pilih-role-rbac="${esc(r.id)}" aria-pressed="${dipilih}">
              <div class="flex items-center justify-between gap-2 w-full">
                <strong class="text-sm text-on-surface text-left">${esc(r.nama)}</strong>
                <span class="adm-pill ${r.kode === "admin_utama" ? "adm-pill--brand" : "adm-pill--info"}">${esc(labelRingkas)}</span>
              </div>
              <p class="text-xs text-secondary m-0 text-left">${esc(r.deskripsi || "")}</p>
              <span class="adm-rbac-role-card__status">${dipilih ? "Sedang Diatur" : "Klik untuk Mengatur"}</span>
            </button>
          `;
        }).join("")}
      </div>

      <div class="bg-surface-container-lowest rounded-2xl border border-surface-container overflow-hidden shadow-sm">
        <div class="px-5 py-4 border-b border-surface-container flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="text-base font-bold text-on-surface m-0">Atur Akses: ${esc(activeRole.nama)}</h3>
            <p class="text-xs text-secondary m-0 mt-1">Pilih cukup 1 dari 3 tingkat akses untuk tiap bagian menu di samping kiri: <strong>Tidak Ada</strong>, <strong>Lihat Saja</strong>, atau <strong>Kelola Penuh</strong>.</p>
          </div>
          <button type="button" id="btn-simpan-matriks-rbac" class="adm-btn-primary"${terkunciUtama ? " disabled" : ""}>Simpan Izin Peran</button>
        </div>

        ${rekom ? `
          <div class="adm-rbac-rekom">
            <div class="flex items-start gap-2.5 min-w-0">
              <span class="material-symbols-outlined text-[20px] text-primary shrink-0" aria-hidden="true">lightbulb</span>
              <div class="text-xs leading-relaxed text-on-surface">
                <strong>Saran Pengaturan:</strong> ${esc(rekom.catatan)}
              </div>
            </div>
            ${!terkunciUtama ? `
              <button type="button" id="btn-terapkan-rekom-rbac" class="adm-btn-secondary shrink-0">
                Terapkan Rekomendasi
              </button>
            ` : `<span class="adm-pill adm-pill--brand shrink-0">Selalu Akses Penuh</span>`}
          </div>
        ` : ""}

        <div class="adm-rbac-simple-list">
          ${GRUP_RBAC_SEDERHANA.map((g) => {
            const status = terkunciUtama ? "full" : statusGrupDariIzin(g.kode, activeMap);
            return `
              <div class="adm-rbac-simple-card" data-rbac-group-card="${esc(g.kode)}" data-status="${esc(status)}">
                <div class="adm-rbac-simple-card__info">
                  <span class="adm-rbac-simple-card__icon" aria-hidden="true">
                    <span class="material-symbols-outlined text-[20px]">${esc(g.ikon)}</span>
                  </span>
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <strong class="text-sm text-on-surface">${esc(g.nama)}</strong>
                      <span class="adm-rbac-level-badge is-${esc(status)}" data-rbac-group-badge>${esc(LABEL_LEVEL_GRUP[status])}</span>
                    </div>
                    <p class="text-xs text-secondary m-0 mt-0.5">${esc(g.ringkas)}</p>
                  </div>
                </div>
                <div class="adm-rbac-seg" role="group" aria-label="Tingkat akses untuk ${esc(g.nama)}">
                  ${[
                    { kode: "none", label: "Tidak Ada" },
                    { kode: "view", label: "Lihat Saja" },
                    { kode: "full", label: "Kelola Penuh" },
                  ].map((opt) => `
                    <button
                      type="button"
                      class="adm-rbac-seg__btn${status === opt.kode ? " is-active" : ""}"
                      data-rbac-set-group="${esc(g.kode)}"
                      data-level="${esc(opt.kode)}"
                      aria-pressed="${status === opt.kode}"
                      ${terkunciUtama ? "disabled" : ""}
                    >${esc(opt.label)}</button>
                  `).join("")}
                </div>
              </div>
            `;
          }).join("")}
        </div>

        <details class="adm-rbac-advanced">
          <summary>
            <span class="inline-flex items-center gap-2">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">tune</span>
              <span>Mode Lanjutan (Atur Detail Per Modul)</span>
            </span>
            <span class="adm-rbac-advanced__hint">Opsional — untuk pengaturan khusus</span>
          </summary>
          <div class="overflow-x-auto border-t border-surface-container">
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="bg-surface-container-low border-b border-surface-container text-[11px] font-semibold text-secondary uppercase tracking-wider">
                  <th class="py-3 px-4">Modul</th>
                  ${AKSI_LIST.map((a) => `<th class="py-3 px-2 text-center">${esc(a)}</th>`).join("")}
                </tr>
              </thead>
              <tbody class="divide-y divide-surface-container">
                ${MODUL_MATRIKS.map((m) => {
                  const set = punyaSetAksi(permByRole, `${selectedId}:${m.kode}`);
                  return `
                    <tr>
                      <td class="py-2.5 px-4 font-semibold text-on-surface whitespace-nowrap">${esc(m.label)}</td>
                      ${AKSI_LIST.map((a) => `
                        <td class="py-2.5 px-2 text-center">
                          <input type="checkbox" class="rbac-perm-chk w-4 h-4 accent-primary cursor-pointer" data-modul="${esc(m.kode)}" data-aksi="${esc(a)}" ${terkunciUtama || set.has(a) ? "checked" : ""} ${terkunciUtama ? "disabled" : ""} aria-label="${esc(m.label)} - ${esc(a)}">
                        </td>
                      `).join("")}
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    `;

    host.querySelectorAll("[data-pilih-role-rbac]").forEach((btn) => {
      btn.addEventListener("click", () => {
        host.dataset.roleTerpilih = btn.dataset.pilihRoleRbac;
        void renderPanelMatriksRbac();
      });
    });

    host.querySelectorAll("[data-rbac-set-group]").forEach((btn) => {
      btn.addEventListener("click", () => {
        terapkanLevelKeCheckbox(host, btn.dataset.rbacSetGroup, btn.dataset.level);
      });
    });

    host.querySelector("#btn-terapkan-rekom-rbac")?.addEventListener("click", () => {
      if (!rekom) return;
      GRUP_RBAC_SEDERHANA.forEach((g) => {
        terapkanLevelKeCheckbox(host, g.kode, rekom.grup[g.kode] || "none");
      });
      if (typeof tampilkanToast === "function") {
        tampilkanToast("Rekomendasi akses diterapkan. Klik 'Simpan Izin Peran' untuk menyimpan.", "info");
      }
    });

    host.querySelectorAll(".rbac-perm-chk").forEach((chk) => {
      chk.addEventListener("change", () => sinkronKartuDariCheckbox(host));
    });

    host.querySelector("#btn-simpan-matriks-rbac")?.addEventListener("click", async () => {
      const btn = host.querySelector("#btn-simpan-matriks-rbac");
      if (btn) btn.disabled = true;
      const roleTarget = roles.find((x) => x.id === selectedId);
      const checked = Array.from(host.querySelectorAll(".rbac-perm-chk:checked")).map((c) => ({
        role_id: selectedId,
        modul: c.dataset.modul,
        aksi: c.dataset.aksi,
      }));
      const { error: delErr } = await supabaseClient.from("admin_role_permissions").delete().eq("role_id", selectedId);
      if (delErr) {
        if (typeof tampilkanToast === "function") tampilkanToast("Gagal memperbarui izin: " + delErr.message, "gagal");
        if (btn) btn.disabled = false;
        return;
      }
      if (checked.length) {
        const { error: insErr } = await supabaseClient.from("admin_role_permissions").insert(checked);
        if (insErr) {
          if (typeof tampilkanToast === "function") tampilkanToast("Gagal menyimpan izin baru: " + insErr.message, "gagal");
          if (btn) btn.disabled = false;
          return;
        }
      }
      if (global.HimpalubiAudit) {
        void global.HimpalubiAudit.catatAktivitas("admin", "ubah_matriks_izin", `Memperbarui izin peran ${roleTarget?.nama || selectedId}`, selectedId, { total_izin: checked.length });
      }
      if (typeof tampilkanToast === "function") tampilkanToast("Hak akses peran berhasil disimpan.", "sukses");
      if (btn) btn.disabled = false;
    });
  }

  global.HimpalubiRbac = {
    GRUP_RBAC_SEDERHANA,
    REKOMENDASI_PERAN,
    MODUL_MATRIKS,
    AKSI_LIST,
    statusGrupDariIzin,
    bangunIzinDariGrup,
    muatProfilRbac,
    punyaIzin,
    bolehLihatSeksi,
    terapkanFilterSidebar,
    renderPanelMatriksRbac,
    infoPeran: () => ({ ...state }),
  };
})(typeof window !== "undefined" ? window : globalThis);
