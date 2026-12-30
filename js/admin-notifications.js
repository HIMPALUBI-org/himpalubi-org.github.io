// =========================================================
// HIMPALUBI: Pusat Notifikasi Admin & Sinkronisasi Badge
// =========================================================
(function (global) {
  "use strict";

  const state = {
    items: [],
    channel: null,
    userId: null,
    terbuka: false,
  };

  function esc(val) {
    if (typeof escapeHtml === "function") return escapeHtml(String(val ?? ""));
    return String(val ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function ikonTipe(tipe) {
    switch (tipe) {
      case "chat": return "forum";
      case "pengumuman": return "campaign";
      case "pendaftaran": return "how_to_reg";
      case "konten": return "article";
      default: return "notifications";
    }
  }

  function formatRingkasWaktu(iso) {
    if (!iso) return "";
    try {
      const diffMenit = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
      if (diffMenit < 1) return "Baru saja";
      if (diffMenit < 60) return `${diffMenit} menit lalu`;
      const diffJam = Math.floor(diffMenit / 60);
      if (diffJam < 24) return `${diffJam} jam lalu`;
      return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(new Date(iso));
    } catch {
      return "";
    }
  }

  function perbaruiBadgeSidebarKomunikasi(chatUnread, pengumumanUnread) {
    const bChat = document.getElementById("badge-chat");
    const bAnn = document.getElementById("badge-pengumuman");
    const bGrup = document.getElementById("badge-grup-komunikasi");
    const navDotChat = document.getElementById("nav-badge-chat");

    const setBadge = (el, n) => {
      if (!el) return;
      if (n > 0) {
        el.textContent = n > 99 ? "99+" : String(n);
        el.hidden = false;
      } else {
        el.hidden = true;
      }
    };

    setBadge(bChat, chatUnread);
    setBadge(bAnn, pengumumanUnread);
    setBadge(bGrup, chatUnread + pengumumanUnread);
    if (navDotChat) navDotChat.hidden = !(chatUnread > 0);
  }

  function render() {
    const list = document.getElementById("daftar-notif-navbar");
    const dot = document.getElementById("nav-badge-notif");
    const label = document.getElementById("notif-unread-label");
    const unread = state.items.filter((i) => !i.dibaca).length;

    if (dot) dot.hidden = unread === 0;
    if (label) label.textContent = unread > 0 ? `${unread} belum dibaca` : "Semua sudah dibaca";
    if (!list) return;

    if (!state.items.length) {
      list.innerHTML = `<div class="adm-notif-empty">Belum ada notifikasi baru.</div>`;
      return;
    }

    list.innerHTML = state.items.slice(0, 15).map((n) => `
      <button type="button" class="adm-notif-item ${n.dibaca ? "" : "is-unread"}" data-notif-id="${esc(n.id)}" data-notif-seksi="${esc(n.tautan_seksi || "ringkasan")}">
        <span class="adm-notif-item__icon"><span class="material-symbols-outlined text-[16px]" aria-hidden="true">${ikonTipe(n.tipe)}</span></span>
        <span class="min-w-0 flex-1">
          <span class="adm-notif-item__title">${esc(n.judul || "Notifikasi")}</span>
          ${n.pesan ? `<p class="adm-notif-item__desc">${esc(n.pesan)}</p>` : ""}
          <span class="adm-notif-item__time">${esc(formatRingkasWaktu(n.created_at))}</span>
        </span>
      </button>
    `).join("");
  }

  async function muat() {
    if (typeof supabaseClient === "undefined") return;
    try {
      const { data: sesi } = await supabaseClient.auth.getSession();
      state.userId = sesi?.session?.user?.id || null;
      if (!state.userId) return;

      const { data, error } = await supabaseClient
        .from("admin_notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) {
        // Fallback aman: ambil ringkasan aspirasi belum dibaca bila tabel baru belum ada
        const { data: asp } = await supabaseClient
          .from("aspirasi")
          .select("id, nama, kategori, created_at")
          .eq("dibaca", false)
          .order("created_at", { ascending: false })
          .limit(5);
        state.items = (asp || []).map((a) => ({
          id: `asp-${a.id}`,
          tipe: "pendaftaran",
          judul: `Aspirasi baru dari ${a.nama || "Mahasiswa"}`,
          pesan: `Kategori: ${a.kategori || "umum"}`,
          tautan_seksi: "kelola-aspirasi",
          dibaca: false,
          created_at: a.created_at,
          _lokal: true,
        }));
      } else {
        state.items = Array.isArray(data) ? data : [];
      }
      render();
      langgananRealtime();
    } catch {
      render();
    }
  }

  function langgananRealtime() {
    if (state.channel || typeof supabaseClient === "undefined" || !supabaseClient.channel || !state.userId) return;
    try {
      state.channel = supabaseClient
        .channel("himpalubi-admin-notifications")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "admin_notifications" }, (payload) => {
          const row = payload.new;
          if (!row || (row.user_id && row.user_id !== state.userId)) return;
          state.items.unshift(row);
          render();
        })
        .subscribe();
    } catch {
      // Realtime opsional jika migrasi belum dijalankan
    }
  }

  async function tandaiSemuaDibaca() {
    state.items.forEach((i) => { i.dibaca = true; });
    render();
    const ids = state.items.filter((i) => !i._lokal && i.id).map((i) => i.id);
    if (!ids.length || typeof supabaseClient === "undefined") return;
    try {
      await supabaseClient.from("admin_notifications").update({ dibaca: true }).in("id", ids);
    } catch {
      // ignore
    }
  }

  async function buatNotifikasi(tipe, judul, pesan, tautanSeksi = "ringkasan", targetUserId = null) {
    if (typeof supabaseClient === "undefined") return;
    try {
      await supabaseClient.from("admin_notifications").insert({
        user_id: targetUserId,
        tipe,
        judul: String(judul || "").slice(0, 140),
        pesan: String(pesan || "").slice(0, 280),
        tautan_seksi: tautanSeksi,
      });
    } catch {
      // Non-blocking
    }
  }

  function tutupPopover() {
    const panel = document.getElementById("panel-notif-navbar");
    const btn = document.getElementById("btn-notif-navbar");
    if (panel) panel.classList.add("hidden");
    if (btn) btn.setAttribute("aria-expanded", "false");
    state.terbuka = false;
  }

  function inisialisasi() {
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("#btn-notif-navbar");
      if (btn) {
        e.preventDefault();
        const panel = document.getElementById("panel-notif-navbar");
        if (!panel) return;
        state.terbuka = panel.classList.contains("hidden");
        panel.classList.toggle("hidden", !state.terbuka);
        btn.setAttribute("aria-expanded", state.terbuka ? "true" : "false");
        if (state.terbuka) void muat();
        return;
      }
      if (e.target.closest("#btn-tandai-semua-notif")) {
        e.preventDefault();
        void tandaiSemuaDibaca();
        return;
      }
      const item = e.target.closest(".adm-notif-item");
      if (item) {
        const id = item.dataset.notifId;
        const seksi = item.dataset.notifSeksi || "ringkasan";
        const found = state.items.find((i) => String(i.id) === String(id));
        if (found) {
          found.dibaca = true;
          if (!found._lokal && typeof supabaseClient !== "undefined") {
            void supabaseClient.from("admin_notifications").update({ dibaca: true }).eq("id", found.id);
          }
          render();
        }
        tutupPopover();
        if (typeof tampilkanBagianAdmin === "function") tampilkanBagianAdmin(seksi);
        return;
      }
      if (!e.target.closest("#container-notif-navbar")) tutupPopover();
    });

    void muat();
  }

  global.HimpalubiNotifications = {
    inisialisasi,
    muat,
    buatNotifikasi,
    perbaruiBadgeSidebarKomunikasi,
  };
})(typeof window !== "undefined" ? window : globalThis);
