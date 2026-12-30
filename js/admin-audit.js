// =========================================================
// HIMPALUBI: Audit Log Lintas Modul & Diagnostik Sistem
// Aman bila migrasi_tahap33 belum dijalankan di Supabase.
// =========================================================
(function (global) {
  "use strict";

  const state = {
    logs: [],
    filterModul: "semua",
    kataKunci: "",
    migrasiAktif: true,
  };

  function esc(val) {
    if (typeof escapeHtml === "function") return escapeHtml(String(val ?? ""));
    return String(val ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function formatWaktuWib(iso) {
    if (!iso) return "-";
    try {
      return new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(iso));
    } catch {
      return String(iso).slice(0, 16);
    }
  }

  async function catatAktivitas(modul, aksi, ringkasan, entitasId = null, metadata = {}) {
    if (typeof supabaseClient === "undefined" || !supabaseClient) return false;
    try {
      const { error } = await supabaseClient.rpc("catat_aktivitas_admin", {
        p_modul: String(modul || "sistem"),
        p_aksi: String(aksi || "aksi"),
        p_ringkasan: String(ringkasan || ""),
        p_entitas_id: entitasId ? String(entitasId) : null,
        p_metadata: metadata && typeof metadata === "object" ? metadata : {},
      });
      if (error) return false;
      return true;
    } catch {
      return false;
    }
  }

  function labelModul(m) {
    const peta = {
      sistem: "Sistem",
      admin: "Hak Akses",
      konten: "Konten",
      berita: "Berita",
      kegiatan: "Kegiatan",
      pengumuman: "Pengumuman",
      chat: "Chat Admin",
      handbook: "Handbook",
      pendaftaran: "Pendaftaran",
      oprec: "OPREC",
      kepanitiaan: "Kepanitiaan",
      anggota: "Anggota",
      pengaturan: "Pengaturan",
    };
    return peta[String(m || "").toLowerCase()] || (m || "Sistem");
  }

  function renderTabelAudit() {
    const tbody = document.getElementById("tabel-audit-log");
    const banner = document.getElementById("banner-audit-migrasi");
    if (banner) banner.hidden = state.migrasiAktif;
    if (!tbody) return;

    const kata = state.kataKunci.trim().toLowerCase();
    const list = state.logs.filter((row) => {
      const mod = String(row.modul || "sistem").toLowerCase();
      if (state.filterModul !== "semua" && mod !== state.filterModul) return false;
      if (!kata) return true;
      return `${row.dilakukan_oleh_email || ""} ${row.aksi || ""} ${row.modul || ""} ${row.ringkasan || ""} ${row.target_email || ""}`
        .toLowerCase()
        .includes(kata);
    });

    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="py-8 px-4 text-center text-secondary text-xs">Belum ada riwayat aktivitas yang sesuai filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map((r) => {
      const ringkas = r.ringkasan || (r.target_email ? `Target: ${r.target_email}` : "-");
      return `
        <tr class="hover:bg-surface-container-low/60 border-b border-surface-container/60 last:border-b-0">
          <td class="py-3 px-4 text-xs text-secondary whitespace-nowrap">${esc(formatWaktuWib(r.waktu))}</td>
          <td class="py-3 px-4"><span class="adm-pill adm-pill--info">${esc(labelModul(r.modul))}</span></td>
          <td class="py-3 px-4 text-xs font-semibold text-on-surface">${esc(r.aksi || "-")}</td>
          <td class="py-3 px-4 text-xs text-on-surface">${esc(ringkas)}</td>
          <td class="py-3 px-4 text-xs text-secondary">${esc(r.dilakukan_oleh_email || "-")}</td>
        </tr>
      `;
    }).join("");
  }

  async function muatAuditLog() {
    const tbody = document.getElementById("tabel-audit-log");
    if (!tbody || typeof supabaseClient === "undefined") return;
    tbody.innerHTML = `<tr><td colspan="5" class="py-6 px-4 text-center text-secondary text-xs">Memuat riwayat aktivitas...</td></tr>`;

    let res = await supabaseClient
      .from("admin_activity_log")
      .select("id, dilakukan_oleh_email, aksi, target_email, waktu, modul, entitas_id, ringkasan")
      .order("waktu", { ascending: false })
      .limit(100);

    if (res.error && /modul|ringkasan|42703|PGRST/i.test(res.error.message || "")) {
      state.migrasiAktif = false;
      res = await supabaseClient
        .from("admin_activity_log")
        .select("id, dilakukan_oleh_email, aksi, target_email, waktu")
        .order("waktu", { ascending: false })
        .limit(100);
    } else {
      state.migrasiAktif = !res.error;
    }

    if (res.error) {
      tbody.innerHTML = `<tr><td colspan="5" class="py-6 px-4 text-center text-secondary text-xs">Riwayat aktivitas hanya tersedia untuk Admin Utama atau akun dengan izin audit.</td></tr>`;
      return;
    }
    state.logs = Array.isArray(res.data) ? res.data : [];
    renderTabelAudit();
  }

  async function cekStatusTabel(namaTabel) {
    try {
      const { error } = await supabaseClient.from(namaTabel).select("*", { head: true, count: "exact" });
      if (!error) return { ok: true, pesan: "Tersedia & aktif" };
      if (/does not exist|schema cache|42P01|PGRST205/i.test(error.message || "")) {
        return { ok: false, pesan: "Belum dimigrasi" };
      }
      return { ok: false, pesan: error.message || "Akses terbatas" };
    } catch {
      return { ok: false, pesan: "Gagal memeriksa" };
    }
  }

  async function jalankanDiagnostikSistem() {
    const grid = document.getElementById("grid-diagnostik-tabel");
    const ringkas = document.getElementById("ringkasan-diagnostik-sistem");
    if (!grid || typeof supabaseClient === "undefined") return;

    const daftar = [
      { tabel: "pengaturan_rekrutmen_dinamis", label: "Pengaturan Dinamis OPREC", migrasi: "Tahap 31–32" },
      { tabel: "admin_roles", label: "RBAC Peran & Hak Akses", migrasi: "Tahap 33" },
      { tabel: "admin_chat_rooms", label: "Realtime Admin Chat", migrasi: "Tahap 33" },
      { tabel: "admin_announcements", label: "Pengumuman Internal", migrasi: "Tahap 33" },
      { tabel: "admin_handbook_chapters", label: "CMS Admin Handbook (14 Bab)", migrasi: "Tahap 33" },
      { tabel: "admin_notifications", label: "Pusat Notifikasi Admin", migrasi: "Tahap 33" },
    ];

    grid.innerHTML = daftar.map((d) => `
      <div class="adm-rbac-role-card">
        <div class="flex items-center justify-between gap-2">
          <strong class="text-sm text-on-surface">${esc(d.label)}</strong>
          <span class="adm-pill adm-pill--info">Cek...</span>
        </div>
        <span class="text-xs text-secondary">Tabel: <code>${esc(d.tabel)}</code> &middot; ${esc(d.migrasi)}</span>
      </div>
    `).join("");

    const hasil = await Promise.all(daftar.map(async (d) => ({ ...d, status: await cekStatusTabel(d.tabel) })));
    const siap = hasil.filter((h) => h.status.ok).length;

    grid.innerHTML = hasil.map((h) => `
      <div class="adm-rbac-role-card">
        <div class="flex items-center justify-between gap-2">
          <strong class="text-sm text-on-surface">${esc(h.label)}</strong>
          <span class="adm-pill ${h.status.ok ? "adm-pill--success" : "adm-pill--warning"}">
            <span class="material-symbols-outlined text-[14px]" aria-hidden="true">${h.status.ok ? "check_circle" : "pending"}</span>
            ${esc(h.status.pesan)}
          </span>
        </div>
        <span class="text-xs text-secondary">Tabel: <code>${esc(h.tabel)}</code> &middot; ${esc(h.migrasi)}</span>
      </div>
    `).join("");

    if (ringkas) {
      ringkas.textContent = siap === daftar.length
        ? "Seluruh tabel sistem admin modern sudah aktif dan siap digunakan."
        : `${siap} dari ${daftar.length} tabel modul baru aktif. Jalankan sql/migrasi_tahap33_admin_rbac_chat_handbook.sql di Supabase SQL Editor untuk mengaktifkan seluruh fitur.`;
    }
  }

  function inisialisasi() {
    document.getElementById("filter-audit-modul")?.addEventListener("change", (e) => {
      state.filterModul = e.target.value || "semua";
      renderTabelAudit();
    });
    document.getElementById("cari-audit-log")?.addEventListener("input", (e) => {
      state.kataKunci = e.target.value || "";
      renderTabelAudit();
    });
    document.getElementById("btn-muat-ulang-audit")?.addEventListener("click", () => {
      void muatAuditLog();
    });
    document.getElementById("btn-cek-diagnostik")?.addEventListener("click", () => {
      void jalankanDiagnostikSistem();
    });
  }

  const api = {
    inisialisasi,
    muatAuditLog,
    catatAktivitas,
    jalankanDiagnostikSistem,
  };

  global.HimpalubiAudit = api;
})(typeof window !== "undefined" ? window : globalThis);
