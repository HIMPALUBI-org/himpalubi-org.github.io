// =========================================================
// HIMPALUBI: Realtime Admin Chat (DM & Grup)
// Menggunakan Supabase Realtime + Presence + Storage Privat
// =========================================================
(function (global) {
  "use strict";

  const state = {
    userId: null,
    userEmail: "",
    rooms: [],
    admins: [],
    activeRoomId: null,
    messages: [],
    onlineIds: new Set(),
    unreadByRoom: new Map(),
    memberReadByRoom: new Map(),
    channelMsg: null,
    channelPresence: null,
    migrasiAktif: true,
    searchQuery: "",
  };

  function esc(val) {
    if (typeof escapeHtml === "function") return escapeHtml(String(val ?? ""));
    return String(val ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function formatJam(iso) {
    if (!iso) return "";
    try {
      return new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
    } catch {
      return "";
    }
  }

  function namaAdmin(userId) {
    if (userId === state.userId) return "Anda";
    const found = state.admins.find((a) => a.id === userId);
    if (!found) return "Pengurus";
    return found.nama_tampilan || (found.email ? found.email.split("@")[0] : "Pengurus");
  }

  function hitungTotalUnread() {
    let total = 0;
    state.unreadByRoom.forEach((n) => { total += n; });
    return total;
  }

  function sinkronBadge() {
    if (global.HimpalubiNotifications) {
      const annUnread = global.HimpalubiAnnouncements ? global.HimpalubiAnnouncements.jumlahUnread() : 0;
      global.HimpalubiNotifications.perbaruiBadgeSidebarKomunikasi(hitungTotalUnread(), annUnread);
    }
  }

  function renderRooms() {
    const host = document.getElementById("chat-room-list");
    if (!host) return;
    const q = state.searchQuery.trim().toLowerCase();
    const list = state.rooms.filter((r) => !q || `${r.nama} ${r.deskripsi || ""}`.toLowerCase().includes(q));

    if (!list.length) {
      host.innerHTML = `<div class="adm-notif-empty">${state.migrasiAktif ? "Belum ada ruang obrolan." : "Aktifkan migrasi SQL Tahap 33 untuk mulai mengobrol."}</div>`;
      return;
    }

    host.innerHTML = list.map((r) => {
      const aktif = r.id === state.activeRoomId;
      const unread = state.unreadByRoom.get(r.id) || 0;
      const inisial = r.tipe === "group" ? "#" : (r.nama || "A").charAt(0).toUpperCase();
      return `
        <button type="button" class="adm-chat-room-btn ${aktif ? "is-active" : ""}" data-room-id="${esc(r.id)}">
          <span class="adm-chat-room-avatar">
            ${esc(inisial)}
            ${r.tipe === "direct" && r._peerOnline ? `<span class="adm-presence-dot" aria-label="Online"></span>` : ""}
          </span>
          <span class="min-w-0 flex-1">
            <strong class="block text-sm font-semibold text-on-surface truncate">${esc(r.nama)}</strong>
            <span class="block text-[11px] text-secondary truncate">${esc(r.deskripsi || (r.tipe === "group" ? "Grup pengurus" : "Pesan pribadi"))}</span>
          </span>
          ${unread > 0 ? `<span class="admin-nav-badge">${unread > 99 ? "99+" : unread}</span>` : ""}
        </button>
      `;
    }).join("");
  }

  function renderMessages() {
    const host = document.getElementById("chat-messages-box");
    const judul = document.getElementById("chat-active-title");
    const sub = document.getElementById("chat-active-sub");
    const room = state.rooms.find((r) => r.id === state.activeRoomId);

    if (judul) judul.textContent = room ? room.nama : "Pilih percakapan";
    if (sub) {
      const jmlOnline = state.onlineIds.size;
      sub.textContent = room
        ? `${room.tipe === "group" ? "Grup pengurus" : "Obrolan pribadi"} • ${jmlOnline} admin online`
        : "Mulai komunikasi antar pengurus secara realtime";
    }
    if (!host) return;

    if (!state.activeRoomId) {
      host.innerHTML = `<div class="adm-notif-empty">Pilih ruang obrolan di sebelah kiri atau buat obrolan baru.</div>`;
      return;
    }

    if (!state.messages.length) {
      host.innerHTML = `<div class="adm-notif-empty">Belum ada pesan di ruang ini. Sapa rekan pengurus sekarang!</div>`;
      return;
    }

    host.innerHTML = state.messages.map((m) => {
      const mine = m.sender_id === state.userId;
      const terhapus = Boolean(m.deleted_at);
      const lampiran = m.lampiran_path && !terhapus
        ? `<button type="button" class="mt-1.5 inline-flex items-center gap-1.5 text-xs underline cursor-pointer" style="color:inherit;background:transparent;border:0;padding:0;" data-unduh-lampiran="${esc(m.lampiran_path)}" data-nama-lampiran="${esc(m.lampiran_nama || "lampiran")}">
             <span class="material-symbols-outlined text-[15px]" aria-hidden="true">attach_file</span>
             <span>${esc(m.lampiran_nama || "Lihat lampiran")}</span>
           </button>`
        : "";
      return `
        <div class="adm-chat-msg ${mine ? "is-mine" : ""}">
          ${!mine ? `<span class="adm-chat-msg__sender">${esc(namaAdmin(m.sender_id))}</span>` : ""}
          <div class="adm-chat-msg__bubble">
            ${terhapus ? `<em>Pesan telah dihapus</em>` : esc(m.pesan || "")}
            ${lampiran}
          </div>
          <span class="adm-chat-msg__time">${esc(formatJam(m.created_at))}${m.edited_at ? " (diedit)" : ""}</span>
        </div>
      `;
    }).join("");

    host.scrollTop = host.scrollHeight;
  }

  async function tandaiRuangDibaca(roomId) {
    if (!roomId || !state.userId) return;
    state.unreadByRoom.set(roomId, 0);
    sinkronBadge();
    renderRooms();
    try {
      await supabaseClient
        .from("admin_chat_members")
        .upsert({ room_id: roomId, user_id: state.userId, last_read_at: new Date().toISOString() }, { onConflict: "room_id,user_id" });
    } catch {
      // ignore
    }
  }

  async function bukaRuang(roomId) {
    state.activeRoomId = roomId;
    document.getElementById("adm-chat-shell")?.classList.add("show-thread");
    const box = document.getElementById("chat-messages-box");
    if (box) box.innerHTML = `<div class="adm-notif-empty">Memuat pesan...</div>`;

    const { data, error } = await supabaseClient
      .from("admin_chat_messages")
      .select("*")
      .eq("room_id", roomId)
      .order("created_at", { ascending: true })
      .limit(120);

    if (error) {
      if (box) box.innerHTML = `<div class="adm-notif-empty">Gagal memuat pesan: ${esc(error.message)}</div>`;
      return;
    }
    state.messages = Array.isArray(data) ? data : [];
    renderMessages();
    void tandaiRuangDibaca(roomId);
  }

  async function muatDataChat() {
    const banner = document.getElementById("banner-chat-migrasi");
    if (typeof supabaseClient === "undefined") return;
    try {
      const { data: sesi } = await supabaseClient.auth.getSession();
      state.userId = sesi?.session?.user?.id || null;
      state.userEmail = sesi?.session?.user?.email || "";
      if (!state.userId) return;

      const { data: rooms, error } = await supabaseClient
        .from("admin_chat_rooms")
        .select("*")
        .order("updated_at", { ascending: false });

      if (error) {
        state.migrasiAktif = false;
        if (banner) banner.hidden = false;
        renderRooms();
        renderMessages();
        return;
      }

      state.migrasiAktif = true;
      if (banner) banner.hidden = true;
      state.rooms = Array.isArray(rooms) ? rooms : [];

      // Pastikan user otomatis bergabung ke ruang sistem umum_pengurus
      const umum = state.rooms.find((r) => r.kode_sistem === "umum_pengurus");
      if (umum) {
        await supabaseClient
          .from("admin_chat_members")
          .upsert({ room_id: umum.id, user_id: state.userId }, { onConflict: "room_id,user_id", ignoreDuplicates: true });
      }

      const { data: admins } = await supabaseClient
        .from("admin_users")
        .select("id, email, nama_tampilan, peran");
      state.admins = Array.isArray(admins) ? admins : [];

      renderRooms();
      if (!state.activeRoomId && state.rooms.length) {
        if (window.innerWidth >= 900) {
          void bukaRuang(state.rooms[0].id);
        }
      }
      langgananRealtime();
      sinkronBadge();
    } catch {
      state.migrasiAktif = false;
      if (banner) banner.hidden = false;
    }
  }

  function langgananRealtime() {
    if (state.channelMsg || typeof supabaseClient === "undefined" || !supabaseClient.channel || !state.migrasiAktif) return;
    try {
      state.channelMsg = supabaseClient
        .channel("himpalubi-admin-chat-messages")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "admin_chat_messages" }, (payload) => {
          const msg = payload.new;
          if (!msg) return;
          if (msg.room_id === state.activeRoomId) {
            if (!state.messages.some((m) => m.id === msg.id)) {
              state.messages.push(msg);
              renderMessages();
            }
            if (msg.sender_id !== state.userId) void tandaiRuangDibaca(msg.room_id);
          } else if (msg.sender_id !== state.userId) {
            state.unreadByRoom.set(msg.room_id, (state.unreadByRoom.get(msg.room_id) || 0) + 1);
            renderRooms();
            sinkronBadge();
          }
        })
        .subscribe();

      state.channelPresence = supabaseClient.channel("himpalubi-admin-presence", {
        config: { presence: { key: state.userId } },
      });
      state.channelPresence
        .on("presence", { event: "sync" }, () => {
          const ps = state.channelPresence.presenceState();
          state.onlineIds = new Set(Object.keys(ps || {}));
          renderMessages();
        })
        .subscribe(async (status) => {
          if (status === "SUBSCRIBED") {
            await state.channelPresence.track({ email: state.userEmail, online_at: new Date().toISOString() });
          }
        });
    } catch {
      // Realtime fallback gracefully
    }
  }

  async function kirimPesan(e) {
    if (e) e.preventDefault();
    if (!state.activeRoomId || !state.migrasiAktif) return;
    const input = document.getElementById("chat-message-input");
    const fileInput = document.getElementById("chat-file-input");
    const teks = (input?.value || "").trim();
    const file = fileInput?.files?.[0] || null;
    if (!teks && !file) return;

    const btn = document.getElementById("btn-chat-send");
    if (btn) btn.disabled = true;

    let lampiranPath = null;
    let lampiranNama = null;
    let lampiranMime = null;
    let lampiranUkuran = null;

    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        if (typeof tampilkanToast === "function") tampilkanToast("Ukuran lampiran maksimal 5 MB.", "gagal");
        if (btn) btn.disabled = false;
        return;
      }
      const bersihNama = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
      const path = `${state.activeRoomId}/${Date.now()}-${bersihNama}`;
      const { error: upErr } = await supabaseClient.storage.from("admin_chat_files").upload(path, file, { upsert: false });
      if (upErr) {
        if (typeof tampilkanToast === "function") tampilkanToast("Gagal mengunggah lampiran: " + upErr.message, "gagal");
        if (btn) btn.disabled = false;
        return;
      }
      lampiranPath = path;
      lampiranNama = file.name;
      lampiranMime = file.type;
      lampiranUkuran = file.size;
    }

    const { data, error } = await supabaseClient
      .from("admin_chat_messages")
      .insert({
        room_id: state.activeRoomId,
        sender_id: state.userId,
        pesan: teks,
        lampiran_path: lampiranPath,
        lampiran_nama: lampiranNama,
        lampiran_mime: lampiranMime,
        lampiran_ukuran: lampiranUkuran,
      })
      .select()
      .single();

    if (btn) btn.disabled = false;
    if (error) {
      if (typeof tampilkanToast === "function") tampilkanToast("Gagal mengirim pesan: " + error.message, "gagal");
      return;
    }

    if (input) input.value = "";
    if (fileInput) fileInput.value = "";
    const labelFile = document.getElementById("chat-file-label");
    if (labelFile) labelFile.textContent = "";

    if (data && !state.messages.some((m) => m.id === data.id)) {
      state.messages.push(data);
      renderMessages();
    }
  }

  function bukaModalRuangBaru() {
    if (!state.migrasiAktif) {
      if (typeof tampilkanToast === "function") tampilkanToast("Jalankan migrasi SQL Tahap 33 terlebih dahulu.", "info");
      return;
    }
    const overlay = document.createElement("div");
    overlay.className = "adm-modal-backdrop";
    overlay.innerHTML = `
      <div class="adm-search-dialog p-5 gap-4" style="max-width:28rem;">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-bold text-on-surface m-0">Mulai Obrolan Baru</h3>
          <button type="button" id="btn-tutup-modal-room" class="adm-btn-secondary" style="min-height:36px;padding:0 0.75rem;">Tutup</button>
        </div>
        <form id="form-ruang-chat-baru" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold text-on-surface mb-1">Jenis Obrolan</label>
            <select name="tipe" id="chat-new-tipe" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-sm min-h-[44px]">
              <option value="group">Grup Pengurus / Divisi</option>
              <option value="direct">Pesan Pribadi (DM)</option>
            </select>
          </div>
          <div id="wrap-chat-nama-grup">
            <label class="block text-xs font-semibold text-on-surface mb-1">Nama Grup</label>
            <input type="text" name="nama" maxlength="80" placeholder="Contoh: Divisi Kominfo" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-sm min-h-[44px]">
          </div>
          <div id="wrap-chat-target-dm" hidden>
            <label class="block text-xs font-semibold text-on-surface mb-1">Pilih Rekan Admin</label>
            <select name="target_user" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-sm min-h-[44px]">
              ${state.admins.filter((a) => a.id !== state.userId).map((a) => `<option value="${esc(a.id)}">${esc(a.nama_tampilan || a.email)}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-on-surface mb-1">Deskripsi (Opsional)</label>
            <input type="text" name="deskripsi" maxlength="200" placeholder="Topik koordinasi singkat" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-sm min-h-[44px]">
          </div>
          <button type="submit" class="adm-btn-primary w-full">Buat &amp; Mulai Obrolan</button>
        </form>
      </div>
    `;
    document.body.appendChild(overlay);
    const tutup = () => overlay.remove();
    overlay.addEventListener("click", (ev) => { if (ev.target === overlay) tutup(); });
    overlay.querySelector("#btn-tutup-modal-room")?.addEventListener("click", tutup);
    const selTipe = overlay.querySelector("#chat-new-tipe");
    selTipe?.addEventListener("change", () => {
      const isDm = selTipe.value === "direct";
      overlay.querySelector("#wrap-chat-nama-grup").hidden = isDm;
      overlay.querySelector("#wrap-chat-target-dm").hidden = !isDm;
    });
    overlay.querySelector("#form-ruang-chat-baru")?.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const form = ev.currentTarget;
      const tipe = form.tipe.value;
      const deskripsi = (form.deskripsi.value || "").trim();
      let nama = (form.nama.value || "").trim();
      const targetId = form.target_user?.value || "";
      if (tipe === "direct") {
        if (!targetId) return;
        const peer = state.admins.find((a) => a.id === targetId);
        nama = peer ? (peer.nama_tampilan || peer.email.split("@")[0]) : "Obrolan Pribadi";
      } else if (!nama) {
        if (typeof tampilkanToast === "function") tampilkanToast("Nama grup wajib diisi.", "gagal");
        return;
      }
      const { data: room, error } = await supabaseClient
        .from("admin_chat_rooms")
        .insert({ tipe, nama, deskripsi, dibuat_oleh: state.userId })
        .select()
        .single();
      if (error) {
        if (typeof tampilkanToast === "function") tampilkanToast("Gagal membuat ruang: " + error.message, "gagal");
        return;
      }
      const members = [{ room_id: room.id, user_id: state.userId, peran_room: "pemilik" }];
      if (tipe === "direct" && targetId) members.push({ room_id: room.id, user_id: targetId, peran_room: "anggota" });
      await supabaseClient.from("admin_chat_members").insert(members);
      state.rooms.unshift(room);
      tutup();
      renderRooms();
      void bukaRuang(room.id);
    });
  }

  function inisialisasi() {
    document.getElementById("chat-room-search")?.addEventListener("input", (e) => {
      state.searchQuery = e.target.value || "";
      renderRooms();
    });
    document.getElementById("chat-room-list")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-room-id]");
      if (btn) void bukaRuang(btn.dataset.roomId);
    });
    document.getElementById("btn-chat-back")?.addEventListener("click", () => {
      document.getElementById("adm-chat-shell")?.classList.remove("show-thread");
    });
    document.getElementById("btn-chat-new-room")?.addEventListener("click", bukaModalRuangBaru);
    document.getElementById("form-chat-composer")?.addEventListener("submit", kirimPesan);
    document.getElementById("chat-message-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        void kirimPesan();
      }
    });
    document.getElementById("chat-file-input")?.addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      const lbl = document.getElementById("chat-file-label");
      if (lbl) lbl.textContent = f ? f.name : "";
    });
    document.getElementById("chat-messages-box")?.addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-unduh-lampiran]");
      if (!btn) return;
      const path = btn.dataset.unduhLampiran;
      const { data, error } = await supabaseClient.storage.from("admin_chat_files").createSignedUrl(path, 120);
      if (error || !data?.signedUrl) {
        if (typeof tampilkanToast === "function") tampilkanToast("Gagal membuka tautan lampiran.", "gagal");
        return;
      }
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    });
    void muatDataChat();
  }

  global.HimpalubiChat = {
    inisialisasi,
    muatDataChat,
    bukaRuang,
    jumlahUnread: hitungTotalUnread,
  };
})(typeof window !== "undefined" ? window : globalThis);
