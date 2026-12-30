// =========================================================
// HIMPALUBI: Pengumuman Internal Admin
// Terpisah dari Chat dan dari ticker pengumuman publik.
// =========================================================
(function (global) {
  "use strict";

  const state = {
    items: [],
    reads: new Set(),
    readCount: new Map(),
    filter: "semua",
    userId: null,
    userEmail: "",
    migrasiAktif: true,
    channel: null,
  };

  function esc(val) {
    if (typeof escapeHtml === "function") return escapeHtml(String(val ?? ""));
    return String(val ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function formatTanggal(iso) {
    if (!iso) return "";
    try {
      return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
    } catch {
      return String(iso).slice(0, 10);
    }
  }

  function jumlahUnread() {
    return state.items.filter((it) => !state.reads.has(it.id)).length;
  }

  function badgePrioritas(p) {
    if (p === "mendesak") return `<span class="adm-pill adm-pill--danger">Mendesak</span>`;
    if (p === "penting") return `<span class="adm-pill adm-pill--warning">Penting</span>`;
    return `<span class="adm-pill adm-pill--info">Informasi</span>`;
  }

  function render() {
    const host = document.getElementById("daftar-pengumuman-internal");
    const banner = document.getElementById("banner-ann-migrasi");
    if (banner) banner.hidden = state.migrasiAktif;

    // Sinkronkan juga ringkasan pengumuman di dashboard utama
    const ringkasHost = document.getElementById("ringkasan-pengumuman-internal");
    if (ringkasHost) {
      const top = state.items.slice(0, 2);
      ringkasHost.innerHTML = top.length
        ? top.map((it) => `
            <div class="p-3 rounded-xl bg-surface-container-low border border-surface-container">
              <div class="flex items-center gap-2 mb-1">
                ${badgePrioritas(it.prioritas)}
                ${it.is_pinned ? `<span class="adm-pill adm-pill--brand">Disematkan</span>` : ""}
              </div>
              <strong class="block text-sm text-on-surface">${esc(it.judul)}</strong>
              <p class="text-xs text-secondary m-0 mt-1 line-clamp-2">${esc(it.isi)}</p>
            </div>
          `).join("")
        : `<p class="text-xs text-secondary m-0">Belum ada pengumuman internal terbaru.</p>`;
    }

    if (global.HimpalubiNotifications) {
      const chatUnread = global.HimpalubiChat ? global.HimpalubiChat.jumlahUnread() : 0;
      global.HimpalubiNotifications.perbaruiBadgeSidebarKomunikasi(chatUnread, jumlahUnread());
    }

    if (!host) return;
    if (!state.migrasiAktif) {
      host.innerHTML = `<div class="adm-notif-empty">Modul pengumuman internal siap diaktifkan setelah menjalankan SQL Tahap 33.</div>`;
      return;
    }

    const filtered = state.items.filter((it) => {
      if (state.filter === "pinned") return it.is_pinned === true;
      if (state.filter === "penting") return it.prioritas === "penting" || it.prioritas === "mendesak";
      if (state.filter === "unread") return !state.reads.has(it.id);
      return true;
    });

    if (!filtered.length) {
      host.innerHTML = `<div class="adm-notif-empty">Belum ada pengumuman internal pada filter ini.</div>`;
      return;
    }

    const bolehHapus = global.HimpalubiRbac ? global.HimpalubiRbac.punyaIzin("pengumuman", "delete") : true;

    host.innerHTML = filtered.map((it) => {
      const dibaca = state.reads.has(it.id);
      const jmlBaca = state.readCount.get(it.id) || 0;
      return `
        <article class="adm-ann-card ${it.is_pinned ? "is-pinned" : ""}">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              ${badgePrioritas(it.prioritas)}
              ${it.is_pinned ? `<span class="adm-pill adm-pill--brand"><span class="material-symbols-outlined text-[13px]" aria-hidden="true">push_pin</span>Disematkan</span>` : ""}
              ${!dibaca ? `<span class="adm-pill adm-pill--info">Belum Dibaca</span>` : ""}
            </div>
            ${bolehHapus ? `<button type="button" class="adm-link-btn" style="color:var(--adm-error);" data-hapus-ann="${esc(it.id)}">Hapus</button>` : ""}
          </div>
          <h3 class="text-base font-bold text-on-surface m-0">${esc(it.judul)}</h3>
          <p class="text-sm text-secondary m-0" style="white-space:pre-wrap;line-height:1.6;">${esc(it.isi)}</p>
          <div class="adm-ann-card__meta justify-between pt-2 border-t border-surface-container">
            <span>Oleh <strong>${esc(it.dibuat_oleh_email || "Admin")}</strong> &middot; ${esc(formatTanggal(it.created_at))} &middot; ${jmlBaca} sudah membaca</span>
            ${dibaca
              ? `<span class="text-xs font-semibold" style="color:#047857;">Sudah dibaca</span>`
              : `<button type="button" class="adm-btn-secondary" style="min-height:36px;padding:0 0.85rem;font-size:0.75rem;" data-baca-ann="${esc(it.id)}">Tandai Sudah Dibaca</button>`}
          </div>
        </article>
      `;
    }).join("");
  }

  async function muat() {
    if (typeof supabaseClient === "undefined") return;
    try {
      const { data: sesi } = await supabaseClient.auth.getSession();
      state.userId = sesi?.session?.user?.id || null;
      state.userEmail = sesi?.session?.user?.email || "";

      const { data, error } = await supabaseClient
        .from("admin_announcements")
        .select("*")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) {
        state.migrasiAktif = false;
        render();
        return;
      }

      state.migrasiAktif = true;
      state.items = Array.isArray(data) ? data : [];

      const { data: reads } = await supabaseClient.from("admin_announcement_reads").select("announcement_id, user_id");
      state.reads = new Set();
      state.readCount = new Map();
      (reads || []).forEach((r) => {
        state.readCount.set(r.announcement_id, (state.readCount.get(r.announcement_id) || 0) + 1);
        if (r.user_id === state.userId) state.reads.add(r.announcement_id);
      });

      render();
      langgananRealtime();
    } catch {
      state.migrasiAktif = false;
      render();
    }
  }

  function langgananRealtime() {
    if (state.channel || !supabaseClient.channel || !state.migrasiAktif) return;
    try {
      state.channel = supabaseClient
        .channel("himpalubi-admin-announcements")
        .on("postgres_changes", { event: "*", schema: "public", table: "admin_announcements" }, () => {
          void muat();
        })
        .subscribe();
    } catch {
      // ignore
    }
  }

  async function simpanBaru(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!state.migrasiAktif) {
      if (typeof tampilkanToast === "function") tampilkanToast("Jalankan migrasi SQL Tahap 33 terlebih dahulu.", "info");
      return;
    }
    const judul = (form.judul.value || "").trim();
    const isi = (form.isi.value || "").trim();
    const prioritas = form.prioritas.value || "info";
    const is_pinned = form.is_pinned?.checked === true;
    if (judul.length < 3 || isi.length < 5) {
      if (typeof tampilkanToast === "function") tampilkanToast("Judul minimal 3 karakter dan isi minimal 5 karakter.", "gagal");
      return;
    }
    const { data, error } = await supabaseClient
      .from("admin_announcements")
      .insert({
        judul,
        isi,
        prioritas,
        is_pinned,
        dibuat_oleh: state.userId,
        dibuat_oleh_email: state.userEmail,
      })
      .select()
      .single();
    if (error) {
      if (typeof tampilkanToast === "function") tampilkanToast("Gagal menerbitkan pengumuman: " + error.message, "gagal");
      return;
    }
    form.reset();
    if (global.HimpalubiAudit) {
      void global.HimpalubiAudit.catatAktivitas("pengumuman", "terbit_pengumuman", `Menerbitkan pengumuman internal: ${judul}`, data?.id);
    }
    if (global.HimpalubiNotifications) {
      void global.HimpalubiNotifications.buatNotifikasi("pengumuman", `Pengumuman: ${judul}`, isi.slice(0, 120), "pengumuman-internal");
    }
    if (typeof tampilkanToast === "function") tampilkanToast("Pengumuman internal berhasil diterbitkan.", "sukses");
    void muat();
  }

  function inisialisasi() {
    document.getElementById("form-pengumuman-internal")?.addEventListener("submit", simpanBaru);
    document.querySelectorAll("[data-filter-ann]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.filter = btn.dataset.filterAnn || "semua";
        document.querySelectorAll("[data-filter-ann]").forEach((b) => b.classList.toggle("aktif", b === btn));
        render();
      });
    });
    document.getElementById("daftar-pengumuman-internal")?.addEventListener("click", async (e) => {
      const btnBaca = e.target.closest("[data-baca-ann]");
      if (btnBaca) {
        const id = btnBaca.dataset.bacaAnn;
        state.reads.add(id);
        state.readCount.set(id, (state.readCount.get(id) || 0) + 1);
        render();
        await supabaseClient.from("admin_announcement_reads").upsert({ announcement_id: id, user_id: state.userId }, { onConflict: "announcement_id,user_id" });
        return;
      }
      const btnHapus = e.target.closest("[data-hapus-ann]");
      if (btnHapus) {
        const id = btnHapus.dataset.hapusAnn;
        const { error } = await supabaseClient.from("admin_announcements").delete().eq("id", id);
        if (error) {
          if (typeof tampilkanToast === "function") tampilkanToast("Gagal menghapus: " + error.message, "gagal");
          return;
        }
        if (typeof tampilkanToast === "function") tampilkanToast("Pengumuman dihapus.", "sukses");
        void muat();
      }
    });
    void muat();
  }

  global.HimpalubiAnnouncements = {
    inisialisasi,
    muat,
    jumlahUnread,
  };
})(typeof window !== "undefined" ? window : globalThis);
