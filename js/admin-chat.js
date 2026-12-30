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
    membersByRoom: new Map(), // room_id -> Set(user_id)
    activeRoomId: null,
    messages: [],
    onlineIds: new Set(),
    presenceTerhubung: false,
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

  function bersihkanTeksPesan(val) {
    return String(val ?? "").replace(/\r\n/g, "\n").trim();
  }

  function kunciTanggal(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function formatTanggalSeparator(iso, referensi = new Date()) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const key = kunciTanggal(d.toISOString());
    const todayKey = kunciTanggal(referensi.toISOString());
    const kemarinDate = new Date(referensi);
    kemarinDate.setDate(kemarinDate.getDate() - 1);
    const yesterdayKey = kunciTanggal(kemarinDate.toISOString());
    if (key === todayKey) return "Hari Ini";
    if (key === yesterdayKey) return "Kemarin";
    try {
      return new Intl.DateTimeFormat("id-ID", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: d.getFullYear() !== referensi.getFullYear() ? "numeric" : undefined,
      }).format(d);
    } catch {
      return key;
    }
  }

  function formatJam(iso) {
    if (!iso) return "";
    try {
      return new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
    } catch {
      return "";
    }
  }

  function inisialAvatar(nama, tipe) {
    if (tipe === "group") return "#";
    const bersih = String(nama || "A").trim();
    if (!bersih) return "A";
    const kata = bersih.split(/\s+/).filter(Boolean);
    if (kata.length >= 2) return (kata[0][0] + kata[1][0]).toUpperCase();
    return bersih.slice(0, 1).toUpperCase();
  }

  function labelAdmin(admin) {
    if (!admin) return "Pengurus";
    return admin.nama_tampilan || (admin.email ? admin.email.split("@")[0] : "Pengurus");
  }

  function namaAdmin(userId) {
    if (userId === state.userId) return "Anda";
    const found = state.admins.find((a) => a.id === userId);
    return labelAdmin(found);
  }

  function apakahAdminOnline(adminId, onlineIds = state.onlineIds) {
    if (!adminId || !onlineIds) return false;
    if (typeof onlineIds.has === "function") return onlineIds.has(adminId);
    return Array.isArray(onlineIds) && onlineIds.includes(adminId);
  }

  function hitungRekanOnline(onlineIds = state.onlineIds, selfId = state.userId) {
    if (!onlineIds) return 0;
    const iter = typeof onlineIds.forEach === "function" ? onlineIds : new Set(Array.isArray(onlineIds) ? onlineIds : []);
    let count = 0;
    iter.forEach((id) => {
      if (id && id !== selfId) count += 1;
    });
    return count;
  }

  function cariPeerRuangDirect(room, ctx = {}) {
    if (!room || room.tipe !== "direct") return null;
    const selfId = ctx.userId ?? state.userId;
    const membersMap = ctx.membersByRoom ?? state.membersByRoom;
    const admins = ctx.admins ?? state.admins;
    const setMember = membersMap && typeof membersMap.get === "function" ? membersMap.get(room.id) : null;
    if (setMember && (setMember.size || setMember.length)) {
      for (const uid of setMember) {
        if (uid && uid !== selfId) return uid;
      }
    }
    const namaLower = String(room.nama || "").trim().toLowerCase();
    if (namaLower && Array.isArray(admins)) {
      const cocok = admins.filter((a) => {
        if (!a || a.id === selfId) return false;
        const nama = String(a.nama_tampilan || "").trim().toLowerCase();
        const prefix = String(a.email || "").split("@")[0].trim().toLowerCase();
        const email = String(a.email || "").trim().toLowerCase();
        return namaLower === nama || namaLower === prefix || namaLower === email;
      });
      if (cocok.length === 1) return cocok[0].id;
    }
    return null;
  }

  function hitungStatusRuang(room, ctx = {}) {
    const selfId = ctx.userId ?? state.userId;
    const onlineIds = ctx.onlineIds ?? state.onlineIds;
    const membersMap = ctx.membersByRoom ?? state.membersByRoom;
    const admins = ctx.admins ?? state.admins;
    if (!room) {
      return { isOnline: false, peerId: null, rekanOnline: 0, onlineCount: 0, statusLabel: "Tidak ada ruang dipilih" };
    }
    if (room.tipe === "direct") {
      const peerId = cariPeerRuangDirect(room, { userId: selfId, membersByRoom: membersMap, admins });
      const online = apakahAdminOnline(peerId, onlineIds);
      return {
        isOnline: online,
        peerId,
        rekanOnline: online ? 1 : 0,
        onlineCount: online ? 1 : 0,
        statusLabel: online ? "Aktif sekarang" : "Tidak aktif",
      };
    }
    let anggota = membersMap && typeof membersMap.get === "function" ? membersMap.get(room.id) : null;
    if ((!anggota || !anggota.size) && room.kode_sistem === "umum_pengurus" && Array.isArray(admins)) {
      anggota = new Set(admins.map((a) => a.id).filter(Boolean));
    }
    let rekanOnline = 0;
    let totalOnline = 0;
    if (anggota && anggota.size) {
      anggota.forEach((uid) => {
        if (apakahAdminOnline(uid, onlineIds)) {
          totalOnline += 1;
          if (uid !== selfId) rekanOnline += 1;
        }
      });
    } else {
      rekanOnline = hitungRekanOnline(onlineIds, selfId);
      totalOnline = onlineIds && typeof onlineIds.size === "number" ? onlineIds.size : 0;
    }
    return {
      isOnline: rekanOnline > 0,
      peerId: null,
      rekanOnline,
      onlineCount: totalOnline,
      statusLabel: rekanOnline > 0 ? `${rekanOnline} rekan aktif` : "Belum ada rekan aktif",
    };
  }

  function urutkanAdminPresence(admins = state.admins, onlineIds = state.onlineIds, selfId = state.userId) {
    const daftar = Array.isArray(admins) ? admins.slice() : [];
    return daftar
      .map((a) => ({
        ...a,
        isSelf: Boolean(selfId && a.id === selfId),
        isOnline: apakahAdminOnline(a.id, onlineIds),
        namaLabel: labelAdmin(a),
      }))
      .sort((a, b) => {
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
        return a.namaLabel.localeCompare(b.namaLabel, "id");
      });
  }

  function apakahPesanBerdekatan(prev, curr) {
    if (!prev || !curr) return false;
    if (prev.sender_id !== curr.sender_id) return false;
    if (kunciTanggal(prev.created_at) !== kunciTanggal(curr.created_at)) return false;
    const t1 = new Date(prev.created_at).getTime();
    const t2 = new Date(curr.created_at).getTime();
    if (Number.isNaN(t1) || Number.isNaN(t2)) return false;
    return Math.abs(t2 - t1) <= 5 * 60 * 1000;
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

  function siarkanPerubahanPresence() {
    renderStripAdminChat();
    renderPanelPresenceRingkasan();
    if (typeof document !== "undefined" && typeof CustomEvent === "function") {
      document.dispatchEvent(new CustomEvent("himpalubi:presence-change", {
        detail: {
          onlineIds: Array.from(state.onlineIds),
          admins: state.admins.slice(),
          userId: state.userId,
          presenceTerhubung: state.presenceTerhubung,
        },
      }));
    }
  }

  function renderStripAdminChat() {
    const strip = document.getElementById("chat-admin-presence-strip");
    if (!strip) return;
    const daftar = urutkanAdminPresence(state.admins, state.onlineIds, state.userId);
    const rekanAktif = daftar.filter((a) => !a.isSelf && a.isOnline).length;
    if (!daftar.length) {
      strip.hidden = true;
      strip.innerHTML = "";
      return;
    }
    strip.hidden = false;
    strip.innerHTML = `<div class="adm-presence-strip__head"><span>Status Admin</span><span class="adm-presence-strip__count ${rekanAktif > 0 ? "is-online" : ""}">${rekanAktif > 0 ? `${rekanAktif} rekan aktif` : "Belum ada rekan aktif"}</span></div><div class="adm-presence-strip__list">${daftar.map((a) => {
      const nama = a.isSelf ? "Anda" : a.namaLabel;
      const inisial = esc(inisialAvatar(a.namaLabel, "direct"));
      const kelasStatus = a.isOnline ? "is-online" : "is-offline";
      const tag = a.isSelf ? "span" : "button";
      const attrAksi = a.isSelf ? "" : `type="button" data-dm-admin-id="${esc(a.id)}"`;
      const titleText = `${a.namaLabel}${a.isSelf ? " (Anda)" : ""} — ${a.isOnline ? "Aktif sekarang" : "Tidak aktif"}`;
      return `<${tag} ${attrAksi} class="adm-presence-chip ${kelasStatus}" title="${esc(titleText)}" aria-label="${esc(titleText)}"><span class="adm-presence-chip__avatar">${inisial}${a.isOnline ? '<span class="adm-presence-dot" aria-hidden="true"></span>' : ""}</span><span class="adm-presence-chip__name">${esc(nama)}</span></${tag}>`;
    }).join("")}</div>`;
  }

  function renderPanelPresenceRingkasan() {
    const host = document.getElementById("ringkasan-admin-presence");
    const pill = document.getElementById("ringkasan-admin-online-pill");
    if (!host && !pill) return;
    const daftar = urutkanAdminPresence(state.admins, state.onlineIds, state.userId);
    const totalAktif = daftar.filter((a) => a.isOnline).length;

    if (pill) {
      pill.classList.toggle("adm-status-badge--online", totalAktif > 0);
      pill.classList.toggle("adm-status-badge--offline", totalAktif === 0);
      pill.classList.toggle("is-online", totalAktif > 0);
      pill.innerHTML = `${totalAktif > 0 ? '<span class="adm-status-dot" aria-hidden="true"></span>' : ""}<span>${totalAktif > 0 ? `${totalAktif} aktif` : "Tidak ada yang aktif"}</span>`;
    }
    if (!host) return;
    if (!daftar.length) {
      host.innerHTML = `<p class="text-xs text-secondary m-0">Memuat daftar akun admin...</p>`;
      return;
    }
    host.innerHTML = daftar.map((a) => {
      const peranLabel = a.peran === "utama" ? "Admin Utama" : "Admin";
      const badge = a.isOnline
        ? `<span class="adm-status-badge adm-status-badge--online"><span class="adm-status-dot" aria-hidden="true"></span>Aktif</span>`
        : `<span class="adm-status-badge adm-status-badge--offline">Tidak aktif</span>`;
      return `<div class="adm-presence-row ${a.isOnline ? "is-online" : "is-offline"}"><span class="adm-presence-row__avatar">${esc(inisialAvatar(a.namaLabel, "direct"))}${a.isOnline ? '<span class="adm-presence-dot" aria-hidden="true"></span>' : ""}</span><div class="adm-presence-row__info"><strong class="adm-presence-row__name">${esc(a.namaLabel)}${a.isSelf ? ' <span class="text-[11px] font-semibold text-primary">(Anda)</span>' : ""}</strong><span class="adm-presence-row__role">${esc(peranLabel)}</span></div>${badge}</div>`;
    }).join("");
  }

  function perbaruiChipFile(file) {
    const chip = document.getElementById("chat-file-chip");
    const lbl = document.getElementById("chat-file-label");
    if (lbl) lbl.textContent = file ? file.name : "";
    if (chip) {
      chip.classList.toggle("hidden", !file);
      chip.hidden = !file;
    } else if (lbl) {
      lbl.classList.toggle("hidden", !file);
    }
  }

  function aturTinggiTextarea(el) {
    if (!el) return;
    el.style.height = "auto";
    const maxPx = 128;
    el.style.height = `${Math.min(el.scrollHeight, maxPx)}px`;
  }

  function perbaruiHeaderRuang(room) {
    const judul = document.getElementById("chat-active-title");
    const sub = document.getElementById("chat-active-sub");
    const avatar = document.getElementById("chat-active-avatar");
    const badgeOnline = document.getElementById("chat-active-status");
    const status = hitungStatusRuang(room);

    if (judul) judul.textContent = room ? room.nama : "Pilih percakapan";
    if (avatar) {
      if (room) {
        const isGroup = room.tipe === "group";
        avatar.classList.toggle("is-group", isGroup);
        avatar.classList.toggle("is-offline", !isGroup && !status.isOnline);
        avatar.innerHTML = `${isGroup ? '<span class="material-symbols-outlined text-[19px]" aria-hidden="true">tag</span>' : esc(inisialAvatar(room.nama, room.tipe))}${!isGroup && status.isOnline ? '<span class="adm-presence-dot" aria-label="Aktif"></span>' : ""}`;
      } else {
        avatar.classList.remove("is-group", "is-offline");
        avatar.innerHTML = `<span class="material-symbols-outlined text-[19px]" aria-hidden="true">forum</span>`;
      }
    }
    if (sub) {
      if (room) {
        const jenis = room.tipe === "group" ? "Grup pengurus" : "Obrolan pribadi";
        sub.textContent = `${jenis} • ${status.statusLabel}`;
      } else {
        sub.textContent = "Pilih ruang di sebelah kiri untuk mulai berdiskusi.";
      }
    }
    if (badgeOnline) {
      badgeOnline.hidden = !room;
      badgeOnline.classList.toggle("is-online", status.isOnline);
      badgeOnline.classList.toggle("is-offline", !status.isOnline);
      const dot = badgeOnline.querySelector(".adm-chat-status-dot");
      if (dot) dot.hidden = !status.isOnline;
      const teks = badgeOnline.querySelector("[data-status-text]");
      if (teks) {
        if (room && room.tipe === "direct") {
          teks.textContent = status.isOnline ? "Aktif" : "Tidak aktif";
        } else {
          teks.textContent = status.isOnline ? `${status.rekanOnline} aktif` : "Tidak aktif";
        }
      }
    }
  }

  function renderRooms() {
    const host = document.getElementById("chat-room-list");
    const countEl = document.getElementById("chat-online-count");
    if (countEl) {
      const rekanAktif = hitungRekanOnline(state.onlineIds, state.userId);
      countEl.classList.toggle("is-online", rekanAktif > 0);
      countEl.textContent = rekanAktif > 0 ? `${rekanAktif} aktif` : "0 rekan aktif";
    }
    if (!host) return;
    const q = state.searchQuery.trim().toLowerCase();
    const list = state.rooms.filter((r) => !q || `${r.nama} ${r.deskripsi || ""}`.toLowerCase().includes(q));

    if (!list.length) {
      const pesan = q
        ? "Tidak ada ruang atau admin yang cocok dengan pencarian."
        : (state.migrasiAktif ? "Belum ada ruang obrolan. Tekan tombol tulis untuk memulai." : "Aktifkan migrasi SQL Tahap 33 untuk mulai mengobrol.");
      host.innerHTML = `<div class="adm-chat-empty-side"><span class="material-symbols-outlined" aria-hidden="true">${q ? "search_off" : "chat_bubble_outline"}</span><p>${esc(pesan)}</p></div>`;
      return;
    }

    host.innerHTML = list.map((r) => {
      const aktif = r.id === state.activeRoomId;
      const unread = state.unreadByRoom.get(r.id) || 0;
      const isGroup = r.tipe === "group";
      const status = hitungStatusRuang(r);
      const avatarKonten = isGroup
        ? `<span class="material-symbols-outlined text-[18px]" aria-hidden="true">tag</span>`
        : esc(inisialAvatar(r.nama, r.tipe));
      const waktu = formatJam(r.updated_at || r.created_at);
      const subTeks = isGroup
        ? (r.deskripsi || (status.rekanOnline > 0 ? `${status.rekanOnline} rekan aktif` : "Grup koordinasi pengurus"))
        : (status.isOnline ? "Aktif sekarang" : "Tidak aktif");
      const tampilDot = !isGroup && status.isOnline;
      return `<button type="button" role="listitem" class="adm-chat-room-btn ${aktif ? "is-active" : ""}" data-room-id="${esc(r.id)}" aria-current="${aktif ? "true" : "false"}"><span class="adm-chat-room-avatar ${isGroup ? "is-group" : ""} ${!isGroup && !status.isOnline ? "is-offline" : ""}">${avatarKonten}${tampilDot ? '<span class="adm-presence-dot" aria-label="Aktif"></span>' : ""}</span><span class="adm-chat-room-meta"><span class="adm-chat-room-row"><strong class="adm-chat-room-name">${esc(r.nama)}</strong>${waktu ? `<time class="adm-chat-room-time">${esc(waktu)}</time>` : ""}</span><span class="adm-chat-room-row"><span class="adm-chat-room-desc ${!isGroup && status.isOnline ? "is-online-text" : ""}">${esc(subTeks)}</span>${unread > 0 ? `<span class="adm-chat-unread">${unread > 99 ? "99+" : unread}</span>` : ""}</span></span></button>`;
    }).join("");
  }

  function renderMessages() {
    const host = document.getElementById("chat-messages-box");
    const room = state.rooms.find((r) => r.id === state.activeRoomId);
    perbaruiHeaderRuang(room);
    if (!host) return;

    if (!state.activeRoomId) {
      host.innerHTML = `<div class="adm-chat-empty"><span class="adm-chat-empty__icon"><span class="material-symbols-outlined" aria-hidden="true">forum</span></span><h3>Mulai Koordinasi Pengurus</h3><p>Pilih salah satu ruang di sebelah kiri atau buat obrolan baru untuk berdiskusi secara realtime.</p></div>`;
      return;
    }

    if (!state.messages.length) {
      host.innerHTML = `<div class="adm-chat-empty"><span class="adm-chat-empty__icon"><span class="material-symbols-outlined" aria-hidden="true">waving_hand</span></span><h3>Ruang masih kosong</h3><p>Sapa rekan pengurus atau bagikan informasi singkat untuk memulai percakapan.</p></div>`;
      return;
    }

    let lastDateKey = "";
    const parts = [];
    for (let i = 0; i < state.messages.length; i += 1) {
      const m = state.messages[i];
      const prev = i > 0 ? state.messages[i - 1] : null;
      const next = i < state.messages.length - 1 ? state.messages[i + 1] : null;
      const dateKey = kunciTanggal(m.created_at);
      if (dateKey && dateKey !== lastDateKey) {
        lastDateKey = dateKey;
        parts.push(`<div class="adm-chat-date-sep" role="separator"><span>${esc(formatTanggalSeparator(m.created_at))}</span></div>`);
      }

      const mine = m.sender_id === state.userId;
      const terhapus = Boolean(m.deleted_at);
      const groupedTop = apakahPesanBerdekatan(prev, m);
      const groupedBottom = apakahPesanBerdekatan(m, next);
      const pengirim = namaAdmin(m.sender_id);
      const isiBersih = terhapus ? "<em>Pesan telah dihapus</em>" : esc(bersihkanTeksPesan(m.pesan));
      const hasTeks = terhapus || Boolean(bersihkanTeksPesan(m.pesan));
      const lampiran = m.lampiran_path && !terhapus
        ? `<button type="button" class="adm-chat-attach-chip" data-unduh-lampiran="${esc(m.lampiran_path)}" data-nama-lampiran="${esc(m.lampiran_nama || "lampiran")}"><span class="material-symbols-outlined text-[16px]" aria-hidden="true">attach_file</span><span class="truncate">${esc(m.lampiran_nama || "Lihat lampiran")}</span><span class="material-symbols-outlined text-[15px] opacity-75" aria-hidden="true">open_in_new</span></button>`
        : "";
      const jam = esc(formatJam(m.created_at));
      const labelEdit = m.edited_at ? '<span class="adm-chat-msg__edited">diedit</span>' : "";
      const centang = mine
        ? `<span class="material-symbols-outlined adm-chat-msg__check" aria-hidden="true">done_all</span>`
        : "";
      const avatarKecil = !mine
        ? (groupedTop ? '<span class="adm-chat-msg__avatar-spacer" aria-hidden="true"></span>' : `<span class="adm-chat-msg__avatar" aria-hidden="true">${esc(inisialAvatar(pengirim, "direct"))}</span>`)
        : "";
      const metaPengirim = !mine && !groupedTop
        ? `<span class="adm-chat-msg__sender">${esc(pengirim)}</span>`
        : "";

      const classes = ["adm-chat-msg"];
      if (mine) classes.push("is-mine");
      if (groupedTop) classes.push("is-grouped-top");
      if (groupedBottom) classes.push("is-grouped-bottom");
      if (terhapus) classes.push("is-deleted");

      parts.push(`<div class="${classes.join(" ")}">${avatarKecil}<div class="adm-chat-msg__col">${metaPengirim}<div class="adm-chat-msg__bubble">${hasTeks ? `<span class="adm-chat-msg__text">${isiBersih}</span>` : ""}${lampiran}<span class="adm-chat-msg__meta">${labelEdit}<time datetime="${esc(m.created_at || "")}">${jam}</time>${centang}</span></div></div></div>`);
    }

    host.innerHTML = parts.join("");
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
    const room = state.rooms.find((r) => r.id === roomId);
    perbaruiHeaderRuang(room);
    renderRooms();
    if (box) {
      box.innerHTML = `<div class="adm-chat-empty"><span class="adm-chat-empty__icon is-loading"><span class="material-symbols-outlined" aria-hidden="true">sync</span></span><p>Memuat percakapan...</p></div>`;
    }

    const { data, error } = await supabaseClient
      .from("admin_chat_messages")
      .select("*")
      .eq("room_id", roomId)
      .order("created_at", { ascending: true })
      .limit(120);

    if (error) {
      if (box) {
        box.innerHTML = `<div class="adm-chat-empty"><span class="adm-chat-empty__icon"><span class="material-symbols-outlined" aria-hidden="true">error</span></span><h3>Gagal memuat pesan</h3><p>${esc(error.message)}</p></div>`;
      }
      return;
    }
    state.messages = Array.isArray(data) ? data : [];
    renderMessages();
    void tandaiRuangDibaca(roomId);
  }

  async function mulaiDmDenganAdmin(targetId) {
    if (!targetId || targetId === state.userId || !state.migrasiAktif) return;
    // Cek apakah sudah ada ruang DM dengan targetId
    const ruangAda = state.rooms.find((r) => {
      if (r.tipe !== "direct") return false;
      const peer = cariPeerRuangDirect(r);
      return peer === targetId;
    });
    if (ruangAda) {
      void bukaRuang(ruangAda.id);
      return;
    }
    const peer = state.admins.find((a) => a.id === targetId);
    const nama = peer ? labelAdmin(peer) : "Obrolan Pribadi";
    const { data: room, error } = await supabaseClient
      .from("admin_chat_rooms")
      .insert({ tipe: "direct", nama, deskripsi: "Pesan pribadi", dibuat_oleh: state.userId })
      .select()
      .single();
    if (error) {
      if (typeof tampilkanToast === "function") tampilkanToast("Gagal membuka obrolan: " + error.message, "gagal");
      return;
    }
    const members = [
      { room_id: room.id, user_id: state.userId, peran_room: "pemilik" },
      { room_id: room.id, user_id: targetId, peran_room: "anggota" },
    ];
    await supabaseClient.from("admin_chat_members").insert(members);
    state.membersByRoom.set(room.id, new Set([state.userId, targetId]));
    state.rooms.unshift(room);
    renderRooms();
    void bukaRuang(room.id);
  }

  async function muatDaftarAdmin() {
    let res = await supabaseClient
      .from("admin_users")
      .select("id, email, nama_tampilan, peran, terakhir_aktif");
    if (res.error && /nama_tampilan|terakhir_aktif|42703|PGRST/i.test(res.error.message || "")) {
      res = await supabaseClient
        .from("admin_users")
        .select("id, email, peran");
    }
    state.admins = Array.isArray(res.data) ? res.data : [];
  }

  async function muatAnggotaRuang(rooms) {
    state.membersByRoom = new Map();
    if (!Array.isArray(rooms) || !rooms.length) return;
    const ids = rooms.map((r) => r.id).filter(Boolean);
    if (!ids.length) return;
    try {
      const { data } = await supabaseClient
        .from("admin_chat_members")
        .select("room_id, user_id")
        .in("room_id", ids);
      if (Array.isArray(data)) {
        data.forEach((m) => {
          if (!state.membersByRoom.has(m.room_id)) state.membersByRoom.set(m.room_id, new Set());
          state.membersByRoom.get(m.room_id).add(m.user_id);
        });
      }
    } catch {
      // ignore gracefully
    }
  }

  function langgananPresence() {
    if (state.channelPresence || typeof supabaseClient === "undefined" || !supabaseClient.channel || !state.userId) return;
    try {
      state.channelPresence = supabaseClient.channel("himpalubi-admin-presence", {
        config: { presence: { key: state.userId } },
      });
      state.channelPresence
        .on("presence", { event: "sync" }, () => {
          const ps = state.channelPresence.presenceState();
          state.onlineIds = new Set(Object.keys(ps || {}).filter(Boolean));
          state.presenceTerhubung = true;
          renderRooms();
          perbaruiHeaderRuang(state.rooms.find((r) => r.id === state.activeRoomId));
          siarkanPerubahanPresence();
        })
        .subscribe(async (status) => {
          if (status === "SUBSCRIBED") {
            state.presenceTerhubung = true;
            await state.channelPresence.track({ email: state.userEmail, online_at: new Date().toISOString() });
          } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
            state.presenceTerhubung = false;
            siarkanPerubahanPresence();
          }
        });

      const lepasPresence = () => {
        if (state.channelPresence) {
          try { void state.channelPresence.untrack(); } catch { /* ignore */ }
        }
      };
      window.addEventListener("pagehide", lepasPresence);
      window.addEventListener("beforeunload", lepasPresence);
    } catch {
      // Presence fallback gracefully
    }
  }

  function langgananRealtimePesan() {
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
    } catch {
      // Realtime fallback gracefully
    }
  }

  async function muatDataChat() {
    const banner = document.getElementById("banner-chat-migrasi");
    if (typeof supabaseClient === "undefined") return;
    try {
      const { data: sesi } = await supabaseClient.auth.getSession();
      state.userId = sesi?.session?.user?.id || null;
      state.userEmail = sesi?.session?.user?.email || "";
      if (!state.userId) return;

      await muatDaftarAdmin();
      langgananPresence();
      siarkanPerubahanPresence();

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

      const umum = state.rooms.find((r) => r.kode_sistem === "umum_pengurus");
      if (umum) {
        await supabaseClient
          .from("admin_chat_members")
          .upsert({ room_id: umum.id, user_id: state.userId }, { onConflict: "room_id,user_id", ignoreDuplicates: true });
      }

      await muatAnggotaRuang(state.rooms);

      renderRooms();
      if (!state.activeRoomId && state.rooms.length) {
        if (window.innerWidth >= 900) {
          void bukaRuang(state.rooms[0].id);
        }
      } else {
        perbaruiHeaderRuang(state.rooms.find((r) => r.id === state.activeRoomId));
      }
      langgananRealtimePesan();
      sinkronBadge();
      siarkanPerubahanPresence();
    } catch {
      state.migrasiAktif = false;
      if (banner) banner.hidden = false;
    }
  }

  async function kirimPesan(e) {
    if (e) e.preventDefault();
    if (!state.activeRoomId || !state.migrasiAktif) return;
    const input = document.getElementById("chat-message-input");
    const fileInput = document.getElementById("chat-file-input");
    const teks = bersihkanTeksPesan(input?.value || "");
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

    if (input) {
      input.value = "";
      aturTinggiTextarea(input);
    }
    if (fileInput) fileInput.value = "";
    perbaruiChipFile(null);

    if (data && !state.messages.some((m) => m.id === data.id)) {
      state.messages.push(data);
      renderMessages();
    }
  }

  function bukaTautanAman(url) {
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function bukaModalRuangBaru() {
    if (!state.migrasiAktif) {
      if (typeof tampilkanToast === "function") tampilkanToast("Jalankan migrasi SQL Tahap 33 terlebih dahulu.", "info");
      return;
    }
    const overlay = document.createElement("div");
    overlay.className = "adm-modal-backdrop";
    overlay.innerHTML = `<div class="adm-search-dialog p-5 gap-4" style="max-width:28rem;">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="adm-chat-modal-icon"><span class="material-symbols-outlined text-[18px]" aria-hidden="true">add_comment</span></span>
          <h3 class="text-base font-bold text-on-surface m-0">Mulai Obrolan Baru</h3>
        </div>
        <button type="button" id="btn-tutup-modal-room" class="adm-btn-secondary" style="min-height:38px;padding:0 0.85rem;">Tutup</button>
      </div>
      <form id="form-ruang-chat-baru" class="space-y-3">
        <div>
          <label for="chat-new-tipe" class="block text-xs font-semibold text-on-surface mb-1">Jenis Obrolan</label>
          <select name="tipe" id="chat-new-tipe" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-sm min-h-[44px]">
            <option value="group">Grup Pengurus / Divisi</option>
            <option value="direct">Pesan Pribadi (DM)</option>
          </select>
        </div>
        <div id="wrap-chat-nama-grup">
          <label for="chat-new-nama" class="block text-xs font-semibold text-on-surface mb-1">Nama Grup</label>
          <input id="chat-new-nama" type="text" name="nama" maxlength="80" placeholder="Contoh: Divisi Kominfo" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-sm min-h-[44px]">
        </div>
        <div id="wrap-chat-target-dm" hidden>
          <label for="chat-new-target" class="block text-xs font-semibold text-on-surface mb-1">Pilih Rekan Admin</label>
          <select id="chat-new-target" name="target_user" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-sm min-h-[44px]">
            ${state.admins.filter((a) => a.id !== state.userId).map((a) => {
              const st = apakahAdminOnline(a.id) ? " (Aktif)" : " (Tidak aktif)";
              return `<option value="${esc(a.id)}">${esc(labelAdmin(a))}${st}</option>`;
            }).join("")}
          </select>
        </div>
        <div>
          <label for="chat-new-desc" class="block text-xs font-semibold text-on-surface mb-1">Deskripsi (Opsional)</label>
          <input id="chat-new-desc" type="text" name="deskripsi" maxlength="200" placeholder="Topik koordinasi singkat" class="w-full px-3 py-2.5 bg-surface rounded-xl border border-surface-container text-sm min-h-[44px]">
        </div>
        <button type="submit" class="adm-btn-primary w-full">Buat &amp; Mulai Obrolan</button>
      </form>
    </div>`;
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
        nama = peer ? labelAdmin(peer) : "Obrolan Pribadi";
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
      const memberSet = new Set([state.userId]);
      if (tipe === "direct" && targetId) {
        members.push({ room_id: room.id, user_id: targetId, peran_room: "anggota" });
        memberSet.add(targetId);
      }
      await supabaseClient.from("admin_chat_members").insert(members);
      state.membersByRoom.set(room.id, memberSet);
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
    document.getElementById("chat-admin-presence-strip")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-dm-admin-id]");
      if (btn) void mulaiDmDenganAdmin(btn.dataset.dmAdminId);
    });
    document.getElementById("btn-chat-back")?.addEventListener("click", () => {
      document.getElementById("adm-chat-shell")?.classList.remove("show-thread");
    });
    document.getElementById("btn-chat-new-room")?.addEventListener("click", bukaModalRuangBaru);
    document.getElementById("btn-chat-new-room-side")?.addEventListener("click", bukaModalRuangBaru);
    document.getElementById("form-chat-composer")?.addEventListener("submit", kirimPesan);
    const inputMsg = document.getElementById("chat-message-input");
    inputMsg?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        void kirimPesan();
      }
    });
    inputMsg?.addEventListener("input", () => aturTinggiTextarea(inputMsg));
    document.getElementById("chat-file-input")?.addEventListener("change", (e) => {
      const f = e.target.files?.[0] || null;
      perbaruiChipFile(f);
    });
    document.getElementById("btn-chat-clear-file")?.addEventListener("click", () => {
      const fileInput = document.getElementById("chat-file-input");
      if (fileInput) fileInput.value = "";
      perbaruiChipFile(null);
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
      bukaTautanAman(data.signedUrl);
    });
    void muatDataChat();
  }

  global.HimpalubiChat = {
    inisialisasi,
    muatDataChat,
    muatUlang: muatDataChat,
    bukaRuang,
    jumlahUnread: hitungTotalUnread,
    isOnline: (uid) => apakahAdminOnline(uid, state.onlineIds),
    onlineIds: () => Array.from(state.onlineIds),
    daftarAdminPresence: () => urutkanAdminPresence(state.admins, state.onlineIds, state.userId),
    bersihkanTeksPesan,
    formatTanggalSeparator,
    inisialAvatar,
    apakahPesanBerdekatan,
    apakahAdminOnline,
    hitungRekanOnline,
    cariPeerRuangDirect,
    hitungStatusRuang,
    urutkanAdminPresence,
  };
})(typeof window !== "undefined" ? window : globalThis);
