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
            Jalankan <code>sql/migrasi_tahap33_admin_rbac_chat_handbook.sql</code> di Supabase SQL Editor untuk mengaktifkan 5 peran granular &amp; matriks izin per modul.
          </div>
        </div>
      `;
      return;
    }

    state.roles = roles;
    const { data: allPerms } = await supabaseClient.from("admin_role_permissions").select("role_id, modul, aksi");
    const permByRole = new Map();
    (allPerms || []).forEach((p) => {
      const key = `${p.role_id}:${p.modul}`;
      if (!permByRole.has(key)) permByRole.set(key, new Set());
      permByRole.get(key).add(p.aksi);
    });

    const selectedId = host.dataset.roleTerpilih || roles[0].id;
    host.dataset.roleTerpilih = selectedId;

    host.innerHTML = `
      <div class="adm-rbac-grid mb-5">
        ${roles.map((r) => `
          <div class="adm-rbac-role-card" style="${r.id === selectedId ? "border-color: var(--adm-primary);" : ""}">
            <div class="flex items-center justify-between gap-2">
              <strong class="text-sm text-on-surface">${esc(r.nama)}</strong>
              <span class="adm-pill ${r.kode === "admin_utama" ? "adm-pill--brand" : "adm-pill--info"}">${esc(r.kode)}</span>
            </div>
            <p class="text-xs text-secondary m-0">${esc(r.deskripsi || "")}</p>
            <div class="pt-1">
              <button type="button" class="adm-btn-secondary" style="min-height:36px;padding:0 0.85rem;font-size:0.75rem;" data-pilih-role-rbac="${esc(r.id)}">
                ${r.id === selectedId ? "Sedang Diedit" : "Atur Matriks Izin"}
              </button>
            </div>
          </div>
        `).join("")}
      </div>

      <div class="bg-surface-container-lowest rounded-2xl border border-surface-container overflow-hidden shadow-sm">
        <div class="px-5 py-4 border-b border-surface-container flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 class="text-sm font-bold text-on-surface m-0">Matriks Izin: ${esc(roles.find((x) => x.id === selectedId)?.nama || "")}</h3>
            <p class="text-xs text-secondary m-0 mt-0.5">Centang aksi yang diizinkan untuk peran ini. Perubahan berlaku segera bagi pengguna peran tersebut.</p>
          </div>
          <button type="button" id="btn-simpan-matriks-rbac" class="adm-btn-primary">Simpan Izin Peran</button>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="bg-surface-container-low border-b border-surface-container text-[11px] font-semibold text-secondary uppercase tracking-wider">
                <th class="py-3 px-4">Modul</th>
                ${AKSI_LIST.map((a) => `<th class="py-3 px-2 text-center">${esc(a)}</th>`).join("")}
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-container">
              ${MODUL_MATRIKS.map((m) => {
                const set = permByRole.get(`${selectedId}:${m.kode}`) || new Set();
                return `
                  <tr>
                    <td class="py-2.5 px-4 font-semibold text-on-surface whitespace-nowrap">${esc(m.label)}</td>
                    ${AKSI_LIST.map((a) => `
                      <td class="py-2.5 px-2 text-center">
                        <input type="checkbox" class="rbac-perm-chk w-4 h-4 accent-primary cursor-pointer" data-modul="${esc(m.kode)}" data-aksi="${esc(a)}" ${set.has(a) ? "checked" : ""} aria-label="${esc(m.label)} - ${esc(a)}">
                      </td>
                    `).join("")}
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    host.querySelectorAll("[data-pilih-role-rbac]").forEach((btn) => {
      btn.addEventListener("click", () => {
        host.dataset.roleTerpilih = btn.dataset.pilihRoleRbac;
        void renderPanelMatriksRbac();
      });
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
      if (typeof tampilkanToast === "function") tampilkanToast("Matriks izin peran berhasil disimpan.", "sukses");
      if (btn) btn.disabled = false;
    });
  }

  global.HimpalubiRbac = {
    muatProfilRbac,
    punyaIzin,
    bolehLihatSeksi,
    terapkanFilterSidebar,
    renderPanelMatriksRbac,
    infoPeran: () => ({ ...state }),
  };
})(typeof window !== "undefined" ? window : globalThis);
