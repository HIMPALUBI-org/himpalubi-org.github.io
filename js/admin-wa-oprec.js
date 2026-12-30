// =========================================================
// HIMPALUBI ADMIN 2.0 — NOTIFIKASI WHATSAPP KELULUSAN
// Terintegrasi langsung ke #kelola-oprec & #kelola-kepanitiaan.
// Metode resmi: WhatsApp Click-to-Chat (https://wa.me/62...?text=...)
// Tanpa bot / WhatsApp Business API / penyimpanan kredensial WA.
//
// Alur wajib:
//   Seleksi -> Simpan Template (+ link grup) -> Pilih Peserta ->
//   Pratinjau & Edit -> Buka WhatsApp & Kirim -> Konfirmasi Manual -> Riwayat
// =========================================================
(function (global) {
  "use strict";

  const PLACEHOLDERS = [
    { key: "{nama}", label: "Nama Lengkap" },
    { key: "{kegiatan}", label: "Nama Kegiatan / OPREC" },
    { key: "{status}", label: "Status Kelulusan" },
    { key: "{divisi}", label: "Divisi / Sie Akhir" },
    { key: "{jabatan}", label: "Jabatan / Posisi" },
    { key: "{periode}", label: "Periode" },
    { key: "{link_grup}", label: "Tautan Grup WA" },
  ];
  const PLACEHOLDER_SET = new Set(PLACEHOLDERS.map((p) => p.key));

  const CONTOH_TEMPLATE = {
    lolos: [
      "Halo, {nama}!",
      "",
      "Selamat! Kami informasikan bahwa kamu dinyatakan *LOLOS* dalam proses Open Recruitment {kegiatan} HIMPALUBI.",
      "",
      "Kamu ditempatkan pada divisi *{divisi}*.",
      "",
      "Selanjutnya, silakan bergabung ke grup WhatsApp melalui tautan berikut:",
      "",
      "{link_grup}",
      "",
      "Mohon segera bergabung dan mengikuti informasi selanjutnya di dalam grup.",
      "",
      "Selamat bergabung dan sampai bertemu di HIMPALUBI!",
      "",
      "Salam,",
      "Pengurus HIMPALUBI UNIPAR Jember.",
    ].join("\n"),
    tidak_lolos: [
      "Halo, {nama}!",
      "",
      "Terima kasih telah berpartisipasi dalam proses Open Recruitment {kegiatan} HIMPALUBI.",
      "",
      "Setelah melalui proses seleksi, kami informasikan bahwa kamu belum dinyatakan lolos pada kesempatan kali ini.",
      "",
      "Kami sangat menghargai waktu, usaha, dan antusiasme yang telah kamu berikan.",
      "",
      "Semoga kesempatan berikutnya dapat mempertemukan kita kembali.",
      "",
      "Salam,",
      "Pengurus HIMPALUBI UNIPAR Jember.",
    ].join("\n"),
  };

  const LS_TPL_PREFIX = "himpalubi_wa_tpl_v1_";
  const LS_LOG_PREFIX = "himpalubi_wa_log_v1_";

  const state = {
    userId: null,
    userEmail: "Admin",
    oprec: buatStateKonteks("oprec"),
    kepanitiaan: buatStateKonteks("kepanitiaan"),
    queue: null, // { jenis, items[], index, templateId, edits: Map }
  };

  function buatStateKonteks(jenis) {
    return {
      jenis,
      templates: [],
      logs: [],
      peserta: [],
      dbReady: true,
      editingId: null,
      selectedIds: new Set(),
      filters: {
        status: "diterima",
        kegiatan: "",
        divisi: "",
        notif: "",
        cari: "",
      },
      activeTplId: "",
      loading: false,
    };
  }

  function esc(val) {
    if (typeof escapeHtml === "function") return escapeHtml(String(val ?? ""));
    return String(val ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function toast(msg, tipe = "info") {
    if (typeof tampilkanToast === "function") tampilkanToast(msg, tipe);
  }

  // ---------- Helper Murni (Dapat diuji unit tanpa DOM) ----------
  function normalisasiNomorWa(nomor) {
    let d = String(nomor || "").replace(/\D/g, "");
    if (!d) return "";
    if (d.startsWith("0")) d = "62" + d.slice(1);
    else if (d.startsWith("8")) d = "62" + d;
    else if (d.startsWith("620")) d = "62" + d.slice(3);
    if (!d.startsWith("62")) return "";
    return d.length >= 10 && d.length <= 15 ? d : "";
  }

  function ekstrakPlaceholder(teks) {
    const matches = String(teks || "").match(/\{[a-zA-Z0-9_]+\}/g) || [];
    return Array.from(new Set(matches));
  }

  function validasiTemplateWa(tpl) {
    const errors = [];
    const warnings = [];
    const nama = String(tpl?.nama || "").trim();
    const isi = String(tpl?.isi_pesan || "").trim();
    const link = String(tpl?.link_grup || "").trim();

    if (nama.length < 2) errors.push("Nama template wajib diisi (minimal 2 karakter).");
    if (isi.length < 5) errors.push("Isi pesan template tidak boleh kosong.");

    const used = ekstrakPlaceholder(isi);
    const unknown = used.filter((p) => !PLACEHOLDER_SET.has(p));
    if (unknown.length) {
      warnings.push(`Placeholder tidak dikenal: ${unknown.join(", ")}. Periksa penulisan agar tidak tampil mentah di pesan.`);
    }
    if (used.includes("{link_grup}") && !link) {
      warnings.push("Template memakai {link_grup}, tetapi kolom Tautan Grup WhatsApp masih kosong.");
    }
    if (link && !/^https?:\/\/(chat\.whatsapp\.com|wa\.me|whatsapp\.com)\//i.test(link)) {
      warnings.push("Tautan grup sebaiknya diawali https://chat.whatsapp.com/...");
    }

    return { valid: errors.length === 0, errors, warnings, used, unknown };
  }

  function susunPesanPeserta(tpl, peserta, defaultKegiatan = "") {
    const raw = String(tpl?.isi_pesan || "");
    const statusRaw = String(peserta?.status || "").trim();
    const statusLabel = /diterima/i.test(statusRaw)
      ? "LOLOS"
      : /tidak/i.test(statusRaw)
        ? "TIDAK LOLOS"
        : (statusRaw || "Belum Diseleksi");

    // Utamakan penempatan akhir, bukan pilihan awal pendaftaran!
    const divisiAkhir = String(peserta?.penempatan_akhir || "").trim();
    const jabatan = String(peserta?.jabatan_penempatan || "").trim();
    const kegiatan = String(peserta?.kegiatan || tpl?.kegiatan || defaultKegiatan || "").trim();
    const periode = String(peserta?.periode || "").trim();
    const linkGrup = String(tpl?.link_grup || "").trim();
    const nama = String(peserta?.nama || "").trim();

    const peta = {
      "{nama}": nama,
      "{kegiatan}": kegiatan,
      "{status}": statusLabel,
      "{divisi}": divisiAkhir,
      "{jabatan}": jabatan,
      "{periode}": periode,
      "{link_grup}": linkGrup,
    };

    const peringatan = [];
    const used = ekstrakPlaceholder(raw);
    if (used.includes("{nama}") && !nama) peringatan.push("Nama peserta kosong.");
    if (used.includes("{divisi}") && !divisiAkhir) peringatan.push("Divisi / Sie penempatan akhir belum ditetapkan (tidak otomatis memakai pilihan awal).");
    if (used.includes("{jabatan}") && !jabatan) peringatan.push("Jabatan penempatan belum diisi.");
    if (used.includes("{link_grup}") && !linkGrup) peringatan.push("Tautan grup WhatsApp belum diisi pada template.");
    if (used.includes("{kegiatan}") && !kegiatan) peringatan.push("Nama kegiatan belum tersedia.");

    let teks = raw.replace(/\{[a-zA-Z0-9_]+\}/g, (tok) => {
      if (Object.prototype.hasOwnProperty.call(peta, tok)) {
        return peta[tok] || "";
      }
      return ""; // Jangan pernah tampilkan placeholder mentah / undefined / null
    });
    // Rapikan spasi ganda/baris kosong berlebih jika ada field kosong
    teks = teks.replace(/\bundefined\b|\bnull\b/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

    const nomor = normalisasiNomorWa(peserta?.no_wa);
    if (!nomor) peringatan.push("Nomor WhatsApp peserta kosong atau tidak valid.");

    return {
      teks,
      nomor,
      peringatan,
      url: nomor ? `https://wa.me/${nomor}?text=${encodeURIComponent(teks)}` : "",
    };
  }

  function formatWaktu(iso) {
    if (!iso) return "-";
    try {
      return new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(iso)) + " WIB";
    } catch {
      return String(iso).slice(0, 16);
    }
  }

  function statusTerakhirPeserta(jenis, pendaftarId) {
    const logs = state[jenis].logs;
    const hit = logs.find((l) => String(l.pendaftar_id) === String(pendaftarId));
    return hit ? hit.status : "belum";
  }

  function badgeStatusNotif(st) {
    if (st === "dikonfirmasi") return `<span class="adm-pill adm-pill--success">Dikonfirmasi Terkirim</span>`;
    if (st === "dibuka") return `<span class="adm-pill adm-pill--info">Tautan WA Dibuka</span>`;
    if (st === "dilewati") return `<span class="adm-pill adm-pill--warning">Dilewati</span>`;
    return `<span class="adm-pill adm-pill--neutral">Belum Diproses</span>`;
  }

  function badgeStatusSeleksi(stRaw) {
    const s = String(stRaw || "").toLowerCase();
    if (s === "diterima") return `<span class="adm-pill adm-pill--success">Lolos</span>`;
    if (s.includes("tidak")) return `<span class="adm-pill adm-pill--danger">Tidak Lolos</span>`;
    if (s.includes("cadangan")) return `<span class="adm-pill adm-pill--warning">Cadangan</span>`;
    return `<span class="adm-pill adm-pill--neutral">${esc(stRaw || "Belum Diseleksi")}</span>`;
  }

  // ---------- Penyimpanan Supabase + Fallback Aman ----------
  function bacaLokal(key) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function simpanLokal(key, arr) {
    try { localStorage.setItem(key, JSON.stringify(arr)); } catch {}
  }

  async function muatSesi() {
    try {
      if (typeof supabaseClient === "undefined") return;
      const { data } = await supabaseClient.auth.getSession();
      state.userId = data?.session?.user?.id || null;
      state.userEmail = data?.session?.user?.email || "Admin";
    } catch {}
  }

  async function muatDataKonteks(jenis) {
    const ctx = state[jenis];
    ctx.loading = true;
    renderKonteks(jenis);
    const tablePeserta = jenis === "oprec" ? "oprec_pengurus" : "pendaftaran_kepanitiaan";
    try {
      await muatSesi();
      const [resP, resT, resL] = await Promise.all([
        supabaseClient.from(tablePeserta).select("*").order("created_at", { ascending: false }),
        supabaseClient.from("admin_wa_templates").select("*").eq("kode_konteks", jenis).order("is_utama", { ascending: false }).order("updated_at", { ascending: false }),
        supabaseClient.from("admin_wa_logs").select("*").eq("kode_konteks", jenis).order("created_at", { ascending: false }).limit(200),
      ]);

      ctx.peserta = Array.isArray(resP.data) ? resP.data : [];

      if (resT.error || resL.error) {
        ctx.dbReady = false;
        ctx.templates = bacaLokal(LS_TPL_PREFIX + jenis);
        ctx.logs = bacaLokal(LS_LOG_PREFIX + jenis);
      } else {
        ctx.dbReady = true;
        ctx.templates = Array.isArray(resT.data) ? resT.data : [];
        ctx.logs = Array.isArray(resL.data) ? resL.data : [];
      }

      if (!ctx.activeTplId || !ctx.templates.some((t) => String(t.id) === String(ctx.activeTplId))) {
        const utama = ctx.templates.find((t) => t.aktif && t.is_utama) || ctx.templates.find((t) => t.aktif);
        ctx.activeTplId = utama ? String(utama.id) : "";
      }
    } catch (err) {
      console.warn("Muat WA OPREC:", err);
      ctx.dbReady = false;
      ctx.templates = bacaLokal(LS_TPL_PREFIX + jenis);
      ctx.logs = bacaLokal(LS_LOG_PREFIX + jenis);
    } finally {
      ctx.loading = false;
      renderKonteks(jenis);
    }
  }

  async function simpanTemplate(jenis, payload) {
    const ctx = state[jenis];
    const check = validasiTemplateWa(payload);
    if (!check.valid) {
      toast(check.errors[0], "gagal");
      return false;
    }

    const nowIso = new Date().toISOString();
    const record = {
      kode_konteks: jenis,
      nama: payload.nama.trim(),
      jenis: payload.jenis || "lolos",
      kegiatan: String(payload.kegiatan || "").trim(),
      isi_pesan: payload.isi_pesan.trim(),
      link_grup: String(payload.link_grup || "").trim(),
      aktif: payload.aktif !== false,
      is_utama: payload.is_utama === true,
      dibuat_oleh: state.userId,
      dibuat_oleh_email: state.userEmail,
      updated_at: nowIso,
    };

    if (ctx.dbReady) {
      if (record.is_utama) {
        await supabaseClient
          .from("admin_wa_templates")
          .update({ is_utama: false })
          .eq("kode_konteks", jenis)
          .eq("jenis", record.jenis);
      }
      let res;
      if (ctx.editingId) {
        res = await supabaseClient
          .from("admin_wa_templates")
          .update(record)
          .eq("id", ctx.editingId)
          .select()
          .single();
      } else {
        res = await supabaseClient
          .from("admin_wa_templates")
          .insert(record)
          .select()
          .single();
      }
      if (res.error) {
        toast("Gagal menyimpan template: " + res.error.message, "gagal");
        return false;
      }
      ctx.activeTplId = String(res.data?.id || ctx.activeTplId);
    } else {
      const list = [...ctx.templates];
      if (record.is_utama) {
        list.forEach((t) => { if (t.jenis === record.jenis) t.is_utama = false; });
      }
      if (ctx.editingId) {
        const idx = list.findIndex((t) => String(t.id) === String(ctx.editingId));
        if (idx >= 0) list[idx] = { ...list[idx], ...record };
      } else {
        const id = "tpl-" + Date.now();
        list.unshift({ id, created_at: nowIso, ...record });
        ctx.activeTplId = id;
      }
      ctx.templates = list;
      simpanLokal(LS_TPL_PREFIX + jenis, list);
    }

    if (global.HimpalubiAudit && typeof global.HimpalubiAudit.catatAktivitas === "function") {
      void global.HimpalubiAudit.catatAktivitas(
        jenis,
        ctx.editingId ? "edit_template_wa" : "buat_template_wa",
        `${ctx.editingId ? "Memperbarui" : "Membuat"} template WA: ${record.nama}`,
        ctx.editingId || ""
      );
    }

    toast(
      check.warnings.length
        ? `Template disimpan dengan catatan: ${check.warnings[0]}`
        : "Template pengumuman WhatsApp berhasil disimpan.",
      check.warnings.length ? "info" : "sukses"
    );
    ctx.editingId = null;
    if (ctx.dbReady) await muatDataKonteks(jenis);
    else renderKonteks(jenis);
    return true;
  }

  async function hapusTemplate(jenis, id) {
    const ctx = state[jenis];
    if (ctx.dbReady) {
      const { error } = await supabaseClient.from("admin_wa_templates").delete().eq("id", id);
      if (error) { toast("Gagal menghapus template.", "gagal"); return; }
      await muatDataKonteks(jenis);
    } else {
      ctx.templates = ctx.templates.filter((t) => String(t.id) !== String(id));
      simpanLokal(LS_TPL_PREFIX + jenis, ctx.templates);
      renderKonteks(jenis);
    }
    if (String(ctx.activeTplId) === String(id)) {
      const first = ctx.templates.find((t) => t.aktif);
      ctx.activeTplId = first ? String(first.id) : "";
    }
    toast("Template berhasil dihapus.", "sukses");
  }

  async function catatLogWa(jenis, peserta, tpl, status, catatan = "") {
    const ctx = state[jenis];
    const nowIso = new Date().toISOString();
    const row = {
      kode_konteks: jenis,
      pendaftar_id: String(peserta.id),
      nama_peserta: String(peserta.nama || "-"),
      kegiatan: String(peserta.kegiatan || tpl?.kegiatan || (jenis === "oprec" ? "OPREC Pengurus" : "Kepanitiaan")),
      template_id: tpl?.id && /^[0-9a-f-]{36}$/i.test(String(tpl.id)) ? tpl.id : null,
      template_nama: String(tpl?.nama || "-"),
      status,
      catatan: String(catatan || "").slice(0, 300),
      admin_id: state.userId,
      admin_email: state.userEmail || "Admin",
      created_at: nowIso,
    };

    if (ctx.dbReady) {
      const { data, error } = await supabaseClient.from("admin_wa_logs").insert(row).select().single();
      if (!error && data) ctx.logs.unshift(data);
      else ctx.logs.unshift({ id: "log-" + Date.now(), ...row });
    } else {
      ctx.logs.unshift({ id: "log-" + Date.now(), ...row });
      simpanLokal(LS_LOG_PREFIX + jenis, ctx.logs.slice(0, 200));
    }

    if (global.HimpalubiAudit && typeof global.HimpalubiAudit.catatAktivitas === "function") {
      const labelAksi = status === "dibuka"
        ? "wa_tautan_dibuka"
        : status === "dikonfirmasi"
          ? "wa_dikonfirmasi_terkirim"
          : "wa_dilewati";
      void global.HimpalubiAudit.catatAktivitas(jenis, labelAksi, `${row.nama_peserta} (${labelAksi}) via template "${row.template_nama}"`, String(peserta.id));
    }
    renderKonteks(jenis);
  }

  // ---------- Filter Peserta ----------
  function ambilPesertaTerfilter(jenis) {
    const ctx = state[jenis];
    const f = ctx.filters;
    const q = f.cari.trim().toLowerCase();
    return ctx.peserta.filter((p) => {
      const st = String(p.status || "").toLowerCase();
      if (f.status === "diterima" && st !== "diterima") return false;
      if (f.status === "tidak" && !st.includes("tidak")) return false;
      if (f.status === "cadangan" && !st.includes("cadangan")) return false;
      if (f.kegiatan && String(p.kegiatan || "") !== f.kegiatan) return false;
      if (f.divisi && String(p.penempatan_akhir || "") !== f.divisi) return false;
      if (f.notif) {
        const sn = statusTerakhirPeserta(jenis, p.id);
        if (sn !== f.notif) return false;
      }
      if (q) {
        const hay = `${p.nama || ""} ${p.nim || ""} ${p.penempatan_akhir || ""} ${p.bidang_utama || ""} ${p.divisi_utama || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function cariTemplateTerpilih(jenis) {
    const ctx = state[jenis];
    const aktif = ctx.templates.filter((t) => t.aktif !== false);
    if (!aktif.length) return null;
    return aktif.find((t) => String(t.id) === String(ctx.activeTplId)) || aktif[0];
  }

  // ---------- Render Antarmuka ----------
  function renderKonteks(jenis) {
    const host = document.getElementById(`wa-panel-root-${jenis}`);
    if (!host) return;
    const ctx = state[jenis];
    const isOprec = jenis === "oprec";
    const labelJenis = isOprec ? "OPREC Pengurus" : "Kepanitiaan";
    const labelDivisi = isOprec ? "Divisi" : "Sie";

    const lolosAll = ctx.peserta.filter((p) => String(p.status || "").toLowerCase() === "diterima");
    const tidakAll = ctx.peserta.filter((p) => String(p.status || "").toLowerCase().includes("tidak"));
    const stat = { dibuka: 0, dikonfirmasi: 0, dilewati: 0, belum: 0 };
    ctx.peserta.forEach((p) => { stat[statusTerakhirPeserta(jenis, p.id)] += 1; });

    const tplAktif = cariTemplateTerpilih(jenis);
    const tplCount = ctx.templates.filter((t) => t.aktif !== false).length;
    const pesertaRows = ambilPesertaTerfilter(jenis);
    const editingTpl = ctx.editingId ? ctx.templates.find((t) => String(t.id) === String(ctx.editingId)) : null;

    const daftarKegiatan = Array.from(new Set(ctx.peserta.map((p) => p.kegiatan).filter(Boolean))).sort();
    const daftarDivisi = Array.from(new Set(ctx.peserta.map((p) => p.penempatan_akhir).filter(Boolean))).sort();

    const bannerDb = ctx.dbReady ? "" : `
      <div class="adm-notice" role="status">
        <span class="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">info</span>
        <div>Template &amp; riwayat sementara disimpan di browser ini. Agar tersinkron antar-pengurus, jalankan <code>sql/migrasi_tahap34_wa_templates_dan_logs.sql</code> sekali di Supabase SQL Editor.</div>
      </div>
    `;

    const tplCards = ctx.templates.length
      ? ctx.templates.map((t) => {
          const v = validasiTemplateWa(t);
          const isSelected = tplAktif && String(tplAktif.id) === String(t.id);
          return `
            <div class="adm-wa-tpl-card ${isSelected ? "is-selected" : ""} ${t.aktif === false ? "is-inactive" : ""}">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="adm-pill ${t.jenis === "lolos" ? "adm-pill--success" : t.jenis === "tidak_lolos" ? "adm-pill--danger" : "adm-pill--info"}">${t.jenis === "lolos" ? "Peserta Lolos" : t.jenis === "tidak_lolos" ? "Tidak Lolos" : "Khusus"}</span>
                  ${t.is_utama ? `<span class="adm-pill adm-pill--brand">Utama</span>` : ""}
                  ${t.aktif === false ? `<span class="adm-pill adm-pill--neutral">Nonaktif</span>` : ""}
                </div>
                <span class="text-[11px] text-secondary">${esc(formatWaktu(t.updated_at || t.created_at))}</span>
              </div>
              <strong class="block text-sm text-on-surface mt-1.5">${esc(t.nama)}</strong>
              ${t.kegiatan ? `<p class="text-[11px] text-secondary m-0">Kegiatan: ${esc(t.kegiatan)}</p>` : ""}
              <p class="text-xs text-secondary m-0 mt-1 line-clamp-2" style="white-space:pre-line;">${esc(t.isi_pesan)}</p>
              ${v.warnings.length ? `<p class="text-[11px] font-medium m-0 mt-1.5" style="color:#9E001F;">Peringatan: ${esc(v.warnings[0])}</p>` : ""}
              <div class="flex flex-wrap items-center gap-2 mt-3 pt-2.5 border-t border-surface-container">
                ${t.aktif !== false ? `<button type="button" class="adm-btn-secondary" style="min-height:36px;padding:0 0.75rem;font-size:0.72rem;" data-wa-use-tpl="${esc(t.id)}">${isSelected ? "Dipakai" : "Pilih Template"}</button>` : ""}
                <button type="button" class="adm-link-btn" data-wa-edit-tpl="${esc(t.id)}">Edit</button>
                <button type="button" class="adm-link-btn" style="color:var(--adm-error);" data-wa-del-tpl="${esc(t.id)}">Hapus</button>
              </div>
            </div>
          `;
        }).join("")
      : `<div class="p-4 rounded-xl bg-surface border border-dashed border-surface-container text-xs text-secondary">Belum ada template tersimpan. Buat dan simpan minimal 1 template di formulir di atas sebelum memulai pengiriman WhatsApp.</div>`;

    const tableRowsHtml = pesertaRows.length
      ? pesertaRows.map((p) => {
          const stNotif = statusTerakhirPeserta(jenis, p.id);
          const noValid = normalisasiNomorWa(p.no_wa);
          const pilihanAwal = isOprec ? (p.bidang_utama || "-") : (p.divisi_utama || "-");
          const akhir = p.penempatan_akhir || "";
          const jab = p.jabatan_penempatan || "";
          const checked = ctx.selectedIds.has(String(p.id)) ? "checked" : "";
          return `
            <tr>
              <td class="py-3 px-3"><input type="checkbox" class="w-4 h-4 accent-primary" data-wa-chk="${esc(p.id)}" ${checked} aria-label="Pilih ${esc(p.nama || "peserta")}"></td>
              <td class="py-3 px-3">
                <strong class="block text-sm text-on-surface">${esc(p.nama || "-")}</strong>
                <span class="block text-[11px] text-secondary">${noValid ? `+${esc(noValid)}` : `<span style="color:#9E001F;">No. WA belum valid</span>`}</span>
              </td>
              ${!isOprec ? `<td class="py-3 px-3 text-xs text-secondary">${esc(p.kegiatan || "-")}</td>` : ""}
              <td class="py-3 px-3">${badgeStatusSeleksi(p.status)}</td>
              <td class="py-3 px-3 text-xs">
                <span class="block text-secondary">Awal: ${esc(pilihanAwal)}</span>
                <strong class="block text-on-surface">${akhir ? esc(akhir) : "Belum ditetapkan"}${jab ? ` • ${esc(jab)}` : ""}</strong>
              </td>
              <td class="py-3 px-3">${badgeStatusNotif(stNotif)}</td>
              <td class="py-3 px-3 text-right">
                <div class="inline-flex flex-wrap justify-end gap-1.5">
                  <button type="button" class="adm-btn-wa" style="min-height:38px;padding:0 0.75rem;" data-wa-send-one="${esc(p.id)}" ${tplCount === 0 ? "disabled title='Simpan template terlebih dahulu'" : ""}>
                    <span class="material-symbols-outlined text-[15px]" aria-hidden="true">chat</span>
                    <span>Pratinjau &amp; WA</span>
                  </button>
                  <button type="button" class="adm-link-btn" data-wa-mark-ok="${esc(p.id)}" title="Tandai sudah dikonfirmasi terkirim">Terkirim</button>
                </div>
              </td>
            </tr>
          `;
        }).join("")
      : `<tr><td colspan="${isOprec ? 6 : 7}" class="py-8 text-center text-xs text-secondary">Tidak ada peserta yang cocok dengan filter saat ini.</td></tr>`;

    const logsHtml = ctx.logs.length
      ? ctx.logs.slice(0, 30).map((l) => `
          <tr>
            <td class="py-2.5 px-3 text-xs font-semibold text-on-surface">${esc(l.nama_peserta || "-")}</td>
            <td class="py-2.5 px-3 text-xs text-secondary">${esc(l.kegiatan || "-")}</td>
            <td class="py-2.5 px-3 text-xs text-secondary">${esc(l.template_nama || "-")}</td>
            <td class="py-2.5 px-3">${badgeStatusNotif(l.status)}</td>
            <td class="py-2.5 px-3 text-xs text-secondary">${esc(l.admin_email || "-")}</td>
            <td class="py-2.5 px-3 text-xs text-secondary whitespace-nowrap">${esc(formatWaktu(l.created_at))}</td>
          </tr>
        `).join("")
      : `<tr><td colspan="6" class="py-6 text-center text-xs text-secondary">Belum ada riwayat tindakan notifikasi WhatsApp.</td></tr>`;

    host.innerHTML = `
      <div class="space-y-6">
        ${bannerDb}

        <!-- Statistik Notifikasi -->
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center">
          <div class="adm-wa-kpi"><strong>${ctx.peserta.length}</strong><span>Total Peserta</span></div>
          <div class="adm-wa-kpi is-ok"><strong>${lolosAll.length}</strong><span>Lolos</span></div>
          <div class="adm-wa-kpi is-bad"><strong>${tidakAll.length}</strong><span>Tidak Lolos</span></div>
          <div class="adm-wa-kpi is-info"><strong>${stat.dibuka}</strong><span>Tautan Dibuka</span></div>
          <div class="adm-wa-kpi is-ok"><strong>${stat.dikonfirmasi}</strong><span>Terkirim</span></div>
          <div class="adm-wa-kpi"><strong>${stat.belum}</strong><span>Belum Diproses</span></div>
        </div>

        <!-- BAGIAN 1: TEMPLATE PENGUMUMAN KELULUSAN -->
        <div class="bg-surface-container-lowest rounded-2xl p-5 sm:p-6 border border-surface-container shadow-sm space-y-4">
          <div class="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-surface-container">
            <div>
              <h2 class="text-lg font-bold text-on-surface m-0">Template Pengumuman Kelulusan (${labelJenis})</h2>
              <p class="text-xs text-secondary m-0 mt-1">Wajib buat dan simpan minimal 1 template terlebih dahulu sebelum memulai pengiriman WhatsApp. Semua teks bebas Anda ubah.</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <button type="button" class="adm-btn-secondary" style="min-height:40px;font-size:0.75rem;" data-wa-sample="lolos">Isi Contoh Lolos</button>
              <button type="button" class="adm-btn-secondary" style="min-height:40px;font-size:0.75rem;" data-wa-sample="tidak_lolos">Isi Contoh Tidak Lolos</button>
            </div>
          </div>

          <form id="form-wa-tpl-${jenis}" class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1">Nama Template</label>
              <input type="text" name="nama" required maxlength="120" value="${esc(editingTpl?.nama || "")}" placeholder="Mis. Lolos OPREC Pengurus 2026" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface min-h-[44px]">
            </div>
            <div>
              <label class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1">Jenis Pengumuman</label>
              <select name="jenis" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface min-h-[44px]">
                <option value="lolos" ${(!editingTpl || editingTpl.jenis === "lolos") ? "selected" : ""}>Pengumuman Peserta Lolos</option>
                <option value="tidak_lolos" ${editingTpl?.jenis === "tidak_lolos" ? "selected" : ""}>Pengumuman Peserta Tidak Lolos</option>
                <option value="khusus" ${editingTpl?.jenis === "khusus" ? "selected" : ""}>Pengumuman Khusus / Lanjutan</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1">Nama Kegiatan / OPREC</label>
              <input type="text" name="kegiatan" maxlength="120" value="${esc(editingTpl?.kegiatan || "")}" placeholder="${isOprec ? "Mis. Pengurus HIMPALUBI 2026" : "Mis. Dies Natalis HIMPALUBI"}" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface min-h-[44px]">
            </div>
            <div>
              <label class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1">Tautan Grup WhatsApp</label>
              <input type="url" name="link_grup" maxlength="250" value="${esc(editingTpl?.link_grup || "")}" placeholder="https://chat.whatsapp.com/..." class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface min-h-[44px]">
            </div>
            <div class="md:col-span-2">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label class="text-xs font-semibold text-on-surface uppercase tracking-wider">Isi Pesan WhatsApp</label>
                <span class="text-[11px] text-secondary">Klik chip di bawah untuk menyisipkan data peserta otomatis:</span>
              </div>
              <div class="flex flex-wrap gap-1.5 mb-2">
                ${PLACEHOLDERS.map((ph) => `<button type="button" class="adm-ph-chip" data-wa-insert="${ph.key}" title="Sisipkan ${esc(ph.label)}">${ph.key} <small>${esc(ph.label)}</small></button>`).join("")}
              </div>
              <textarea name="isi_pesan" rows="7" required placeholder="Tulis pesan pengumuman lengkap dengan salam pembuka, informasi kelulusan, {divisi}, {link_grup}, dan salam penutup..." class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface" style="font-family:inherit;line-height:1.55;">${esc(editingTpl?.isi_pesan || "")}</textarea>
            </div>
            <div class="md:col-span-2 flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-4">
                <label class="inline-flex items-center gap-2 text-xs font-medium text-on-surface min-h-[44px] cursor-pointer">
                  <input type="checkbox" name="aktif" ${editingTpl?.aktif === false ? "" : "checked"} class="w-4 h-4 accent-primary">
                  <span>Template Aktif</span>
                </label>
                <label class="inline-flex items-center gap-2 text-xs font-medium text-on-surface min-h-[44px] cursor-pointer">
                  <input type="checkbox" name="is_utama" ${editingTpl?.is_utama ? "checked" : ""} class="w-4 h-4 accent-primary">
                  <span>Jadikan Template Utama</span>
                </label>
              </div>
              <div class="flex flex-wrap gap-2">
                <button type="button" class="adm-btn-secondary" data-wa-preview-tpl="1">Pratinjau</button>
                <button type="button" class="adm-btn-secondary" data-wa-reset-tpl="1">${editingTpl ? "Batal Edit" : "Reset"}</button>
                <button type="submit" class="adm-btn-primary">
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">save</span>
                  <span>${editingTpl ? "Simpan Perubahan" : "Simpan Template"}</span>
                </button>
              </div>
            </div>
          </form>

          <div class="pt-3 border-t border-surface-container">
            <p class="text-xs font-bold text-on-surface uppercase tracking-wider mb-2.5">Daftar Template Tersimpan (${ctx.templates.length})</p>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">${tplCards}</div>
          </div>
        </div>

        <!-- BAGIAN 2: NOTIFIKASI WHATSAPP & ANTREAN PESERTA -->
        <div class="bg-surface-container-lowest rounded-2xl border border-surface-container overflow-hidden shadow-sm">
          <div class="p-4 sm:p-5 bg-surface-container-low border-b border-surface-container space-y-3">
            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 class="text-base font-bold text-on-surface m-0">Notifikasi WhatsApp — Antrean Peserta</h2>
                <p class="text-xs text-secondary m-0 mt-0.5">Click-to-Chat resmi (<code>wa.me</code>): pesan disiapkan otomatis per peserta, lalu Anda membuka WhatsApp dan menekan kirim sendiri.</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" class="adm-btn-wa adm-btn-wa--solid" data-wa-batch-lolos="1" ${tplCount === 0 ? "disabled" : ""}>
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">playlist_play</span>
                  <span>Kirim Semua Peserta Lolos (${lolosAll.length})</span>
                </button>
                ${ctx.selectedIds.size ? `
                  <button type="button" class="adm-btn-secondary" data-wa-batch-selected="1" ${tplCount === 0 ? "disabled" : ""}>
                    <span>Proses Terpilih (${ctx.selectedIds.size})</span>
                  </button>
                ` : ""}
              </div>
            </div>

            ${tplCount === 0 ? `
              <div class="adm-notice" role="status">
                <span class="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">warning</span>
                <span><strong>Simpan minimal 1 template di atas</strong> untuk mengaktifkan tombol Pratinjau &amp; Kirim WhatsApp.</span>
              </div>
            ` : `
              <div class="text-xs text-secondary">Template aktif saat ini: <strong class="text-on-surface">${esc(tplAktif?.nama || "-")}</strong> ${tplAktif?.link_grup ? `• Grup: <span style="color:#047857;">Terisi</span>` : ""}</div>
            `}

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <input type="search" data-wa-filter="cari" value="${esc(ctx.filters.cari)}" placeholder="Cari nama / NIM..." class="px-3.5 py-2 bg-white rounded-xl border border-surface-container text-xs min-h-[44px]">
              <select data-wa-filter="status" class="px-3 py-2 bg-white rounded-xl border border-surface-container text-xs min-h-[44px]">
                <option value="diterima" ${ctx.filters.status === "diterima" ? "selected" : ""}>Filter: Peserta Lolos</option>
                <option value="tidak" ${ctx.filters.status === "tidak" ? "selected" : ""}>Filter: Tidak Lolos</option>
                <option value="cadangan" ${ctx.filters.status === "cadangan" ? "selected" : ""}>Filter: Cadangan</option>
                <option value="" ${ctx.filters.status === "" ? "selected" : ""}>Filter: Semua Status</option>
              </select>
              ${!isOprec ? `
                <select data-wa-filter="kegiatan" class="px-3 py-2 bg-white rounded-xl border border-surface-container text-xs min-h-[44px]">
                  <option value="">Semua Kegiatan</option>
                  ${daftarKegiatan.map((k) => `<option value="${esc(k)}" ${ctx.filters.kegiatan === k ? "selected" : ""}>${esc(k)}</option>`).join("")}
                </select>
              ` : ""}
              <select data-wa-filter="divisi" class="px-3 py-2 bg-white rounded-xl border border-surface-container text-xs min-h-[44px]">
                <option value="">Semua ${labelDivisi} Akhir</option>
                ${daftarDivisi.map((d) => `<option value="${esc(d)}" ${ctx.filters.divisi === d ? "selected" : ""}>${esc(d)}</option>`).join("")}
              </select>
              <select data-wa-filter="notif" class="px-3 py-2 bg-white rounded-xl border border-surface-container text-xs min-h-[44px]">
                <option value="">Semua Status Notifikasi</option>
                <option value="belum" ${ctx.filters.notif === "belum" ? "selected" : ""}>Belum Diproses</option>
                <option value="dibuka" ${ctx.filters.notif === "dibuka" ? "selected" : ""}>Tautan Dibuka</option>
                <option value="dikonfirmasi" ${ctx.filters.notif === "dikonfirmasi" ? "selected" : ""}>Dikonfirmasi Terkirim</option>
                <option value="dilewati" ${ctx.filters.notif === "dilewati" ? "selected" : ""}>Dilewati</option>
              </select>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-sm">
              <thead>
                <tr class="bg-surface border-b border-surface-container text-[11px] font-bold text-secondary uppercase tracking-wider">
                  <th class="py-3 px-3 w-10"><span class="sr-only">Pilih</span></th>
                  <th class="py-3 px-3">Peserta &amp; No. WA</th>
                  ${!isOprec ? `<th class="py-3 px-3">Kegiatan</th>` : ""}
                  <th class="py-3 px-3">Status</th>
                  <th class="py-3 px-3">Awal &amp; ${labelDivisi} Akhir</th>
                  <th class="py-3 px-3">Status Notifikasi</th>
                  <th class="py-3 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-surface-container">${tableRowsHtml}</tbody>
            </table>
          </div>
        </div>

        <!-- BAGIAN 3: RIWAYAT TINDAKAN NOTIFIKASI -->
        <div class="bg-surface-container-lowest rounded-2xl border border-surface-container overflow-hidden shadow-sm">
          <div class="p-4 bg-surface-container-low border-b border-surface-container flex items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-bold text-on-surface m-0">Riwayat Tindakan Notifikasi WhatsApp</h3>
              <p class="text-[11px] text-secondary m-0">Status "Tautan Dibuka" dicatat saat WhatsApp dibuka; "Dikonfirmasi Terkirim" hanya setelah admin menekan konfirmasi manual.</p>
            </div>
            <button type="button" class="adm-btn-secondary" style="min-height:38px;font-size:0.72rem;" data-wa-refresh="1">Segarkan</button>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="bg-surface border-b border-surface-container text-[11px] font-bold text-secondary uppercase tracking-wider">
                  <th class="py-2.5 px-3">Peserta</th>
                  <th class="py-2.5 px-3">Kegiatan</th>
                  <th class="py-2.5 px-3">Template</th>
                  <th class="py-2.5 px-3">Status</th>
                  <th class="py-2.5 px-3">Admin</th>
                  <th class="py-2.5 px-3">Waktu</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-surface-container">${logsHtml}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // ---------- Modal Pratinjau & Pengiriman Bertahap ----------
  function pastikanModalAntrean() {
    let modal = document.getElementById("modal-wa-antrean");
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "modal-wa-antrean";
    modal.className = "adm-wa-modal";
    modal.hidden = true;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.innerHTML = `
      <div class="adm-wa-backdrop" data-q-close="1"></div>
      <div class="adm-wa-panel" style="max-width:40rem;">
        <div class="adm-wa-panel__head">
          <div>
            <h2 class="text-base sm:text-lg font-bold text-on-surface m-0" id="wa-q-title">Pratinjau &amp; Kirim WhatsApp</h2>
            <p class="text-xs text-secondary m-0 mt-1" id="wa-q-progress"></p>
          </div>
          <button type="button" class="adm-wa-close" data-q-close="1" aria-label="Tutup antrean"><span class="material-symbols-outlined">close</span></button>
        </div>

        <div class="adm-wa-panel__body">
          <div id="wa-q-recipient" class="p-3.5 rounded-xl bg-surface border border-surface-container text-xs grid grid-cols-1 sm:grid-cols-2 gap-2"></div>
          <div id="wa-q-warnings" class="adm-notice" hidden role="status"></div>
          <div>
            <div class="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label for="wa-q-msg" class="text-xs font-semibold text-on-surface uppercase tracking-wider">Pesan (bisa diedit khusus peserta ini)</label>
              <span class="text-[11px] text-secondary" id="wa-q-tpl-name"></span>
            </div>
            <textarea id="wa-q-msg" rows="9" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface" style="font-family:inherit;line-height:1.55;"></textarea>
          </div>
          <div class="text-[11px] text-secondary">
            Catatan jujur: sistem tidak mengirim pesan otomatis tanpa tindakan Anda. Tekan <strong>Buka WhatsApp dan Kirim</strong>, lalu tekan kirim di WhatsApp Anda, kemudian klik <strong>Tandai Terkirim</strong>.
          </div>
        </div>

        <div class="adm-wa-actions justify-between">
          <div class="flex flex-wrap gap-2">
            <button type="button" class="adm-btn-secondary" id="wa-q-prev">Kembali</button>
            <button type="button" class="adm-btn-secondary" id="wa-q-skip">Lewati</button>
            <button type="button" class="adm-btn-secondary" id="wa-q-next">Berikutnya</button>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="adm-btn-secondary" id="wa-q-confirm">Tandai Terkirim</button>
            <a id="wa-q-open-wa" href="#" target="_blank" rel="noopener noreferrer" class="adm-btn-wa adm-btn-wa--solid no-underline">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">send</span>
              <span>Buka WhatsApp dan Kirim</span>
            </a>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const tutup = () => {
      modal.hidden = true;
      document.body.style.overflow = "";
      state.queue = null;
    };
    modal.querySelectorAll("[data-q-close]").forEach((el) => el.addEventListener("click", tutup));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) tutup(); });

    modal.querySelector("#wa-q-msg").addEventListener("input", () => {
      const q = state.queue;
      if (!q) return;
      const p = q.items[q.index];
      q.edits.set(String(p.id), modal.querySelector("#wa-q-msg").value);
      segarkanLinkAntrean();
    });

    modal.querySelector("#wa-q-prev").addEventListener("click", () => {
      if (!state.queue || state.queue.index <= 0) return;
      state.queue.index -= 1;
      renderModalAntrean();
    });
    modal.querySelector("#wa-q-next").addEventListener("click", () => {
      if (!state.queue || state.queue.index >= state.queue.items.length - 1) return;
      state.queue.index += 1;
      renderModalAntrean();
    });
    modal.querySelector("#wa-q-skip").addEventListener("click", async () => {
      const q = state.queue;
      if (!q) return;
      await catatLogWa(q.jenis, q.items[q.index], q.tpl, "dilewati");
      if (q.index < q.items.length - 1) { q.index += 1; renderModalAntrean(); }
      else { toast("Seluruh peserta dalam antrean telah diproses.", "sukses"); tutup(); }
    });
    modal.querySelector("#wa-q-confirm").addEventListener("click", async () => {
      const q = state.queue;
      if (!q) return;
      await catatLogWa(q.jenis, q.items[q.index], q.tpl, "dikonfirmasi");
      toast("Ditandai dikonfirmasi terkirim.", "sukses");
      if (q.index < q.items.length - 1) { q.index += 1; renderModalAntrean(); }
      else { renderModalAntrean(); }
    });
    modal.querySelector("#wa-q-open-wa").addEventListener("click", async (e) => {
      const q = state.queue;
      if (!q) return;
      const p = q.items[q.index];
      const no = normalisasiNomorWa(p.no_wa);
      if (!no) {
        e.preventDefault();
        toast("Nomor WhatsApp peserta ini tidak valid. Tidak bisa membuka tautan wa.me.", "gagal");
        return;
      }
      await catatLogWa(q.jenis, p, q.tpl, "dibuka");
      toast("WhatsApp dibuka. Setelah mengirim, klik 'Tandai Terkirim'.", "info");
    });

    return modal;
  }

  function segarkanLinkAntrean() {
    const q = state.queue;
    const modal = document.getElementById("modal-wa-antrean");
    if (!q || !modal) return;
    const p = q.items[q.index];
    const teks = modal.querySelector("#wa-q-msg").value || "";
    const no = normalisasiNomorWa(p.no_wa);
    const link = modal.querySelector("#wa-q-open-wa");
    if (no) {
      link.href = `https://wa.me/${no}?text=${encodeURIComponent(teks)}`;
      link.removeAttribute("aria-disabled");
      link.style.opacity = "";
      link.style.pointerEvents = "";
    } else {
      link.href = "#";
      link.setAttribute("aria-disabled", "true");
      link.style.opacity = "0.5";
      link.style.pointerEvents = "none";
    }
  }

  function renderModalAntrean() {
    const q = state.queue;
    if (!q) return;
    const modal = pastikanModalAntrean();
    const p = q.items[q.index];
    const hasil = susunPesanPeserta(q.tpl, p, q.jenis === "oprec" ? "OPREC Pengurus" : "Kepanitiaan");
    const customMsg = q.edits.has(String(p.id)) ? q.edits.get(String(p.id)) : hasil.teks;

    let dibuka = 0; let dikonfirmasi = 0; let dilewati = 0;
    q.items.forEach((it) => {
      const s = statusTerakhirPeserta(q.jenis, it.id);
      if (s === "dibuka") dibuka += 1;
      else if (s === "dikonfirmasi") dikonfirmasi += 1;
      else if (s === "dilewati") dilewati += 1;
    });
    const belum = Math.max(0, q.items.length - dibuka - dikonfirmasi - dilewati);

    modal.querySelector("#wa-q-title").textContent = q.items.length > 1
      ? `Antrean Notifikasi WhatsApp (${q.index + 1} dari ${q.items.length})`
      : "Pratinjau & Kirim WhatsApp";
    modal.querySelector("#wa-q-progress").textContent = `${dibuka} dibuka • ${dikonfirmasi} dikonfirmasi terkirim • ${dilewati} dilewati • ${belum} belum diproses`;
    modal.querySelector("#wa-q-tpl-name").textContent = `Template: ${q.tpl.nama}`;
    modal.querySelector("#wa-q-recipient").innerHTML = `
      <div><span class="text-secondary">Penerima:</span> <strong class="block text-on-surface">${esc(p.nama || "-")}</strong></div>
      <div><span class="text-secondary">No. WhatsApp:</span> <strong class="block text-on-surface">${hasil.nomor ? `+${esc(hasil.nomor)}` : `<span style="color:#9E001F;">Tidak valid (${esc(p.no_wa || "kosong")})</span>`}</strong></div>
      <div><span class="text-secondary">Penempatan Akhir:</span> <strong class="block text-on-surface">${esc([p.penempatan_akhir, p.jabatan_penempatan].filter(Boolean).join(" • ") || "Belum ditetapkan")}</strong></div>
      <div><span class="text-secondary">Status Saat Ini:</span> <div class="mt-0.5">${badgeStatusNotif(statusTerakhirPeserta(q.jenis, p.id))}</div></div>
    `;

    const elWarn = modal.querySelector("#wa-q-warnings");
    if (hasil.peringatan.length) {
      elWarn.hidden = false;
      elWarn.innerHTML = `<span class="material-symbols-outlined text-[18px] shrink-0">warning</span><div><strong>Periksa sebelum kirim:</strong> ${esc(hasil.peringatan.join(" "))}</div>`;
    } else {
      elWarn.hidden = true;
    }

    modal.querySelector("#wa-q-msg").value = customMsg;
    modal.querySelector("#wa-q-prev").disabled = q.index <= 0;
    modal.querySelector("#wa-q-next").disabled = q.index >= q.items.length - 1;
    segarkanLinkAntrean();
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function mulaiAntrean(jenis, items) {
    const tpl = cariTemplateTerpilih(jenis);
    if (!tpl) {
      toast("Buat dan simpan minimal 1 template pengumuman terlebih dahulu sebelum mengirim WhatsApp.", "gagal");
      return;
    }
    if (!items.length) {
      toast("Tidak ada peserta untuk diproses.", "info");
      return;
    }
    state.queue = { jenis, items, index: 0, tpl, edits: new Map() };
    renderModalAntrean();
  }

  // ---------- Suntik Tab Ke-3 di #kelola-oprec & #kelola-kepanitiaan ----------
  function suntikTabNotifikasi(jenis) {
    const isOprec = jenis === "oprec";
    const sec = document.getElementById(isOprec ? "kelola-oprec" : "kelola-kepanitiaan");
    if (!sec || document.getElementById(`tab-wa-${jenis}`)) return;

    const tabSwitch = sec.querySelector(".tab-switch");
    if (!tabSwitch) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tab-btn";
    btn.dataset.tabTarget = `tab-wa-${jenis}`;
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", "false");
    btn.innerHTML = `<span class="material-symbols-outlined text-[18px]" aria-hidden="true">chat</span><span>Notifikasi WhatsApp</span>`;
    tabSwitch.appendChild(btn);

    const panel = document.createElement("div");
    panel.className = "tab-panel space-y-6";
    panel.id = `tab-wa-${jenis}`;
    panel.setAttribute("role", "tabpanel");
    panel.hidden = true;
    panel.innerHTML = `<div id="wa-panel-root-${jenis}"><p class="text-xs text-secondary">Memuat modul Notifikasi WhatsApp...</p></div>`;
    sec.appendChild(panel);

    btn.addEventListener("click", () => {
      // Sinkronkan perpindahan tab meskipun handler tab-switch awal sudah terpasang sebelumnya
      tabSwitch.querySelectorAll(".tab-btn").forEach((b) => {
        const aktif = b === btn;
        b.classList.toggle("aktif", aktif);
        b.setAttribute("aria-selected", String(aktif));
      });
      sec.querySelectorAll(".tab-panel").forEach((p) => {
        const aktif = p === panel;
        p.classList.toggle("aktif", aktif);
        p.hidden = !aktif;
      });
      void muatDataKonteks(jenis);
    });

    // Pastikan tombol tab lama juga menyembunyikan tab WA baru saat diklik
    tabSwitch.querySelectorAll(".tab-btn").forEach((oldBtn) => {
      if (oldBtn === btn) return;
      oldBtn.addEventListener("click", () => {
        btn.classList.remove("aktif");
        btn.setAttribute("aria-selected", "false");
        panel.classList.remove("aktif");
        panel.hidden = true;
      });
    });

    pasangEventKonteks(jenis, panel);
  }

  function pasangEventKonteks(jenis, panel) {
    panel.addEventListener("submit", async (e) => {
      const form = e.target.closest(`#form-wa-tpl-${jenis}`);
      if (!form) return;
      e.preventDefault();
      await simpanTemplate(jenis, {
        nama: form.nama.value,
        jenis: form.jenis.value,
        kegiatan: form.kegiatan.value,
        link_grup: form.link_grup.value,
        isi_pesan: form.isi_pesan.value,
        aktif: form.aktif.checked,
        is_utama: form.is_utama.checked,
      });
    });

    panel.addEventListener("input", (e) => {
      const fInput = e.target.closest("[data-wa-filter='cari']");
      if (fInput) {
        state[jenis].filters.cari = fInput.value;
        const pos = fInput.selectionStart;
        renderKonteks(jenis);
        const again = panel.querySelector("[data-wa-filter='cari']");
        if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch {} }
      }
    });

    panel.addEventListener("change", (e) => {
      const selFilter = e.target.closest("[data-wa-filter]");
      if (selFilter && selFilter.dataset.waFilter !== "cari") {
        state[jenis].filters[selFilter.dataset.waFilter] = selFilter.value;
        renderKonteks(jenis);
        return;
      }
      const chk = e.target.closest("[data-wa-chk]");
      if (chk) {
        const id = String(chk.dataset.waChk);
        if (chk.checked) state[jenis].selectedIds.add(id);
        else state[jenis].selectedIds.delete(id);
        renderKonteks(jenis);
      }
    });

    panel.addEventListener("click", async (e) => {
      const btnSample = e.target.closest("[data-wa-sample]");
      if (btnSample) {
        const form = panel.querySelector(`#form-wa-tpl-${jenis}`);
        if (!form) return;
        const mode = btnSample.dataset.waSample;
        form.jenis.value = mode;
        if (!form.nama.value.trim()) {
          form.nama.value = mode === "lolos"
            ? `Pengumuman Lolos ${jenis === "oprec" ? "OPREC Pengurus" : "Kepanitiaan"}`
            : `Pengumuman Tidak Lolos ${jenis === "oprec" ? "OPREC Pengurus" : "Kepanitiaan"}`;
        }
        form.isi_pesan.value = CONTOH_TEMPLATE[mode] || "";
        toast("Contoh template dimuat. Silakan ubah sesuai kebutuhan lalu tekan Simpan Template.", "info");
        return;
      }

      const btnIns = e.target.closest("[data-wa-insert]");
      if (btnIns) {
        const ta = panel.querySelector(`#form-wa-tpl-${jenis} textarea[name="isi_pesan"]`);
        if (!ta) return;
        const ph = btnIns.dataset.waInsert;
        const start = ta.selectionStart ?? ta.value.length;
        const end = ta.selectionEnd ?? ta.value.length;
        ta.value = ta.value.slice(0, start) + ph + ta.value.slice(end);
        ta.focus();
        ta.setSelectionRange(start + ph.length, start + ph.length);
        return;
      }

      if (e.target.closest("[data-wa-reset-tpl]")) {
        state[jenis].editingId = null;
        renderKonteks(jenis);
        return;
      }

      if (e.target.closest("[data-wa-preview-tpl]")) {
        const form = panel.querySelector(`#form-wa-tpl-${jenis}`);
        if (!form) return;
        const dummySample = state[jenis].peserta[0] || {
          nama: "(Contoh Nama Peserta)",
          status: form.jenis.value === "tidak_lolos" ? "Tidak Diterima" : "Diterima",
          penempatan_akhir: "(Divisi / Sie Akhir)",
          jabatan_penempatan: "(Jabatan)",
          kegiatan: form.kegiatan.value || (jenis === "oprec" ? "OPREC Pengurus" : "Kepanitiaan"),
          periode: "2026/2027",
          no_wa: "081234567890",
        };
        const res = susunPesanPeserta({
          nama: form.nama.value || "Pratinjau",
          isi_pesan: form.isi_pesan.value,
          link_grup: form.link_grup.value,
          kegiatan: form.kegiatan.value,
        }, dummySample);
        if (global.HimpalubiAnnouncements?.bukaModalKirimWa) {
          global.HimpalubiAnnouncements.bukaModalKirimWa({
            judul: form.nama.value || "Pratinjau Template",
            isi: res.teks,
            konteks: jenis,
          });
        } else {
          toast("Pratinjau: " + res.teks.slice(0, 120), "info");
        }
        return;
      }

      const btnUse = e.target.closest("[data-wa-use-tpl]");
      if (btnUse) {
        state[jenis].activeTplId = btnUse.dataset.waUseTpl;
        renderKonteks(jenis);
        toast("Template aktif diperbarui.", "sukses");
        return;
      }

      const btnEdit = e.target.closest("[data-wa-edit-tpl]");
      if (btnEdit) {
        state[jenis].editingId = btnEdit.dataset.waEditTpl;
        renderKonteks(jenis);
        panel.querySelector(`#form-wa-tpl-${jenis}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }

      const btnDel = e.target.closest("[data-wa-del-tpl]");
      if (btnDel) {
        await hapusTemplate(jenis, btnDel.dataset.waDelTpl);
        return;
      }

      const btnOne = e.target.closest("[data-wa-send-one]");
      if (btnOne) {
        const p = state[jenis].peserta.find((x) => String(x.id) === String(btnOne.dataset.waSendOne));
        if (p) mulaiAntrean(jenis, [p]);
        return;
      }

      const btnMark = e.target.closest("[data-wa-mark-ok]");
      if (btnMark) {
        const p = state[jenis].peserta.find((x) => String(x.id) === String(btnMark.dataset.waMarkOk));
        const tpl = cariTemplateTerpilih(jenis);
        if (p) {
          await catatLogWa(jenis, p, tpl, "dikonfirmasi");
          toast(`${p.nama} ditandai dikonfirmasi terkirim.`, "sukses");
        }
        return;
      }

      if (e.target.closest("[data-wa-batch-lolos]")) {
        const items = state[jenis].peserta.filter((p) => String(p.status || "").toLowerCase() === "diterima");
        mulaiAntrean(jenis, items);
        return;
      }

      if (e.target.closest("[data-wa-batch-selected]")) {
        const ids = state[jenis].selectedIds;
        const items = state[jenis].peserta.filter((p) => ids.has(String(p.id)));
        mulaiAntrean(jenis, items);
        return;
      }

      if (e.target.closest("[data-wa-refresh]")) {
        void muatDataKonteks(jenis);
      }
    });
  }

  // ---------- Pintasan Setelah Publikasi: Ajak Buka Antrean WA Peserta Lolos ----------
  function pasangPintasanSetelahPublikasi() {
    const map = [
      { btnId: "btn-simpan-pub-oprec", jenis: "oprec" },
      { btnId: "btn-terbitkan-semua-oprec", jenis: "oprec" },
      { btnId: "btn-simpan-pub-panitia", jenis: "kepanitiaan" },
      { btnId: "btn-terbitkan-semua-panitia", jenis: "kepanitiaan" },
    ];
    map.forEach(({ btnId, jenis }) => {
      document.getElementById(btnId)?.addEventListener("click", () => {
        const host = document.getElementById(btnId)?.parentElement;
        if (!host || host.querySelector(`[data-wa-after-pub="${jenis}"]`)) return;
        const shortcut = document.createElement("button");
        shortcut.type = "button";
        shortcut.className = "adm-btn-wa adm-btn-wa--solid";
        shortcut.dataset.waAfterPub = jenis;
        shortcut.innerHTML = `<span class="material-symbols-outlined text-[18px]" aria-hidden="true">chat</span><span>Siapkan WA ke Peserta Lolos</span>`;
        shortcut.addEventListener("click", () => {
          const sec = document.getElementById(jenis === "oprec" ? "kelola-oprec" : "kelola-kepanitiaan");
          sec?.querySelector(`[data-tab-target="tab-wa-${jenis}"]`)?.click();
          state[jenis].filters.status = "diterima";
        });
        host.appendChild(shortcut);
      });
    });
  }

  function inisialisasi() {
    suntikTabNotifikasi("oprec");
    suntikTabNotifikasi("kepanitiaan");
    pasangPintasanSetelahPublikasi();
  }

  global.HimpalubiWaOprec = {
    inisialisasi,
    normalisasiNomorWa,
    ekstrakPlaceholder,
    validasiTemplateWa,
    susunPesanPeserta,
    PLACEHOLDERS,
  };
})(typeof window !== "undefined" ? window : globalThis);
