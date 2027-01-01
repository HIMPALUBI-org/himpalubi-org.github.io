// =========================================================
// HIMPALUBI ADMIN 2.0 — KONEKSI LANGSUNG GOOGLE SHEETS
// Menggunakan Firebase Auth (client-side popup) + Google Sheets
// & Drive API v4 dengan token akses HANYA di memori (tidak pernah
// disimpan di localStorage / sessionStorage).
// Tetap menjaga kompatibilitas Supabase Edge Function sync-google-sheets.
// =========================================================
(function (global) {
  "use strict";

  const SCOPES = [
    "https://www.googleapis.com/auth/drive",
    "https://www.googleapis.com/auth/drive.file",
    "https://www.googleapis.com/auth/drive.readonly",
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/spreadsheets.readonly",
  ];

  const HEADER_OPREC = [
    "Kode Referensi", "Waktu Daftar", "Nama Lengkap", "NIM", "Program Studi",
    "Angkatan", "Periode", "No. WhatsApp", "Email", "Pilihan Bidang 1",
    "Pilihan Bidang 2", "Alasan Memilih", "Motivasi", "Kompetensi", "Pengalaman",
    "Rencana Kontribusi", "Jawaban Tambahan", "Status Seleksi", "Penempatan Akhir",
    "Jabatan Penempatan", "Status Publikasi", "Waktu Pembaruan",
  ];

  const HEADER_PANITIA = [
    "Kode Referensi", "Waktu Daftar", "Kegiatan", "Periode", "Nama Lengkap",
    "NIM", "Program Studi", "Angkatan", "No. WhatsApp", "Email",
    "Pilihan Sie Utama", "Pilihan Sie Cadangan", "Alasan Memilih", "Pengalaman",
    "Motivasi", "Ketersediaan", "Jawaban Tambahan", "Status Seleksi",
    "Penempatan Akhir", "Jabatan Penempatan", "Status Publikasi", "Waktu Pembaruan",
  ];

  const LS_PREF_PREFIX = "himpalubi_gsheet_pref_v1_";

  // State autentikasi — access token HANYA di memori JS
  let fbApp = null;
  let fbAuth = null;
  let fbMod = null;
  let isSigningIn = false;
  let cachedAccessToken = null;
  let currentUser = null;
  let authInitialized = false;

  // State UI per konteks ("oprec" | "kepanitiaan")
  const ctxState = {
    oprec: { files: [], sheetId: "", sheetTitle: "", tabs: [], tabName: "", loadingFiles: false, syncing: false, lastMsg: "" },
    kepanitiaan: { files: [], sheetId: "", sheetTitle: "", tabs: [], tabName: "", loadingFiles: false, syncing: false, lastMsg: "" },
  };

  function esc(val) {
    if (typeof escapeHtml === "function") return escapeHtml(String(val ?? ""));
    return String(val ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function toast(pesan, tipe = "info") {
    if (typeof tampilkanToast === "function") tampilkanToast(pesan, tipe);
  }

  function netralisasiSel(val) {
    const s = String(val === null || val === undefined ? "" : val).trim();
    if (/^[\s]*[=+\-@\t\r]/.test(s)) return `'${s}`;
    return s.slice(0, 4000);
  }

  function bacaPrefSheet(jenis) {
    try {
      const raw = localStorage.getItem(LS_PREF_PREFIX + jenis);
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  function simpanPrefSheet(jenis, obj) {
    try {
      // Hanya simpan ID & nama tab spreadsheet (BUKAN token!)
      localStorage.setItem(LS_PREF_PREFIX + jenis, JSON.stringify({
        sheetId: String(obj.sheetId || ""),
        sheetTitle: String(obj.sheetTitle || ""),
        tabName: String(obj.tabName || ""),
      }));
    } catch {}
  }

  function ringkasJawaban(jt) {
    if (!jt || typeof jt !== "object") return "";
    return Object.entries(jt)
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : String(v ?? "")}`)
      .join(" | ");
  }

  function petakanBarisOprec(r) {
    return [
      r.kode_referensi ?? r.id, r.created_at ?? "", r.nama ?? "", r.nim ?? "",
      r.program_studi ?? "", r.angkatan ?? "", r.periode ?? "", r.no_wa ?? "",
      r.email ?? "", r.bidang_utama ?? "", r.bidang_cadangan ?? "",
      r.alasan_memilih ?? "", r.motivasi ?? "", r.kompetensi ?? "", r.pengalaman ?? "",
      r.rencana_kontribusi ?? "", ringkasJawaban(r.jawaban_tambahan),
      r.status ?? "Belum Diseleksi", r.penempatan_akhir ?? "",
      r.jabatan_penempatan ?? "", r.publikasi_status ?? "draft",
      r.updated_at ?? r.created_at ?? "",
    ].map(netralisasiSel);
  }

  function petakanBarisPanitia(r) {
    return [
      r.kode_referensi ?? r.id, r.created_at ?? "", r.kegiatan ?? "", r.periode ?? "",
      r.nama ?? "", r.nim ?? "", r.program_studi ?? "", r.angkatan ?? "",
      r.no_wa ?? "", r.email ?? "", r.divisi_utama ?? "", r.divisi_cadangan ?? "",
      r.alasan_memilih ?? "", r.pengalaman ?? "", r.motivasi ?? "", r.ketersediaan ?? "",
      ringkasJawaban(r.jawaban_tambahan), r.status ?? "Belum Diseleksi",
      r.penempatan_akhir ?? "", r.jabatan_penempatan ?? "",
      r.publikasi_status ?? "draft", r.updated_at ?? r.created_at ?? "",
    ].map(netralisasiSel);
  }

  function ekstrakSpreadsheetId(input) {
    const s = String(input || "").trim();
    const m = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (m) return m[1];
    if (/^[a-zA-Z0-9-_]{20,120}$/.test(s)) return s;
    return "";
  }

  function rangeEsc(tab, range) {
    return encodeURIComponent(`'${String(tab || "Sheet1").replace(/'/g, "''")}'!${range}`);
  }

  function renderGoogleButtonHtml(id) {
    return `
      <button type="button" class="gsi-material-button" data-gsheet-signin="${esc(id)}">
        <div class="gsi-material-button-state"></div>
        <div class="gsi-material-button-content-wrapper">
          <div class="gsi-material-button-icon">
            <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style="display:block;width:18px;height:18px;">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
              <path fill="none" d="M0 0h48v48H0z"></path>
            </svg>
          </div>
          <span class="gsi-material-button-contents">Sign in with Google</span>
        </div>
      </button>
    `;
  }

  async function pastikanFirebaseSiap() {
    if (fbAuth && fbMod) return true;
    const res = await fetch("../firebase-applet-config.json", { cache: "no-store" });
    if (!res.ok) throw new Error("Integrasi login Google Sheets belum aktif di hosting ini. Pastikan konfigurasi OAuth sudah diatur oleh Admin Utama.");
    const cfg = await res.json();
    const appMod = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js");
    const authMod = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js");
    fbApp = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(cfg);
    fbAuth = authMod.getAuth(fbApp);
    fbMod = authMod;
    if (!authInitialized) {
      authInitialized = true;
      fbMod.onAuthStateChanged(fbAuth, (user) => {
        if (user && cachedAccessToken) {
          currentUser = user;
        } else if (!isSigningIn) {
          cachedAccessToken = null;
          currentUser = null;
        }
        renderSemuaPanel();
      });
    }
    return true;
  }

  async function loginGoogle() {
    isSigningIn = true;
    try {
      await pastikanFirebaseSiap();
      const provider = new fbMod.GoogleAuthProvider();
      SCOPES.forEach((s) => provider.addScope(s));
      const result = await fbMod.signInWithPopup(fbAuth, provider);
      const cred = fbMod.GoogleAuthProvider.credentialFromResult(result);
      if (!cred || !cred.accessToken) {
        throw new Error("Token akses Google tidak diterima. Coba masuk ulang.");
      }
      cachedAccessToken = cred.accessToken;
      currentUser = result.user;
      toast(`Terhubung ke Google sebagai ${currentUser.email || "akun Google"}.`, "sukses");
      renderSemuaPanel();
      await Promise.all([muatDaftarSpreadsheet("oprec"), muatDaftarSpreadsheet("kepanitiaan")]);
    } catch (err) {
      const msg = String(err?.message || "");
      if (/popup-closed|cancelled/i.test(msg)) {
        toast("Login Google dibatalkan.", "info");
      } else {
        toast("Gagal menghubungkan akun Google. Izinkan pop-up lalu coba lagi.", "gagal");
      }
      console.warn("Google Sheets sign-in:", err);
    } finally {
      isSigningIn = false;
      renderSemuaPanel();
    }
  }

  async function logoutGoogle() {
    cachedAccessToken = null;
    currentUser = null;
    try {
      if (fbAuth && fbMod) await fbMod.signOut(fbAuth);
    } catch {}
    toast("Koneksi Google Sheets diputuskan.", "info");
    renderSemuaPanel();
  }

  async function fetchGoogle(url, options = {}) {
    if (!cachedAccessToken) throw new Error("Silakan masuk dengan Google terlebih dahulu.");
    const res = await fetch(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${cachedAccessToken}`,
      },
    });
    if (res.status === 401) {
      cachedAccessToken = null;
      currentUser = null;
      renderSemuaPanel();
      throw new Error("Sesi Google berakhir. Silakan klik Sign in with Google kembali.");
    }
    return res;
  }

  async function muatDaftarSpreadsheet(jenis) {
    if (!cachedAccessToken) return;
    const st = ctxState[jenis];
    st.loadingFiles = true;
    renderPanel(jenis);
    try {
      const q = encodeURIComponent("mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
      const res = await fetchGoogle(`https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=30&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime)`);
      if (!res.ok) throw new Error(`Gagal memuat daftar Google Sheets (${res.status}).`);
      const data = await res.json();
      st.files = Array.isArray(data.files) ? data.files : [];

      const pref = bacaPrefSheet(jenis);
      if (!st.sheetId && pref.sheetId) {
        st.sheetId = pref.sheetId;
        st.sheetTitle = pref.sheetTitle || "";
        st.tabName = pref.tabName || "";
        await muatTabSpreadsheet(jenis, st.sheetId, st.tabName);
      }
    } catch (err) {
      st.lastMsg = String(err?.message || "Gagal memuat daftar spreadsheet.");
    } finally {
      st.loadingFiles = false;
      renderPanel(jenis);
    }
  }

  async function muatTabSpreadsheet(jenis, sheetId, preferTab = "") {
    if (!cachedAccessToken || !sheetId) return;
    const st = ctxState[jenis];
    try {
      const res = await fetchGoogle(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}?fields=properties.title,sheets.properties.title`);
      if (!res.ok) throw new Error(`Tidak dapat membuka spreadsheet (${res.status}). Pastikan akun Google Anda memiliki akses edit.`);
      const data = await res.json();
      st.sheetId = sheetId;
      st.sheetTitle = data?.properties?.title || sheetId;
      st.tabs = (data?.sheets || []).map((s) => s?.properties?.title).filter(Boolean);
      st.tabName = (preferTab && st.tabs.includes(preferTab)) ? preferTab : (st.tabs[0] || "");
      simpanPrefSheet(jenis, st);
      st.lastMsg = `Terhubung ke "${st.sheetTitle}" (${st.tabs.length} tab).`;
    } catch (err) {
      st.tabs = [];
      st.lastMsg = String(err?.message || "Gagal membaca struktur tab.");
      toast(st.lastMsg, "gagal");
    }
    renderPanel(jenis);
  }

  async function buatSpreadsheetBaru(jenis) {
    if (!cachedAccessToken) return;
    const isOprec = jenis === "oprec";
    const tabAwal = isOprec ? "OPREC Pengurus" : "OPREC Panitia";
    const judul = isOprec
      ? "Rekap OPREC Pengurus HIMPALUBI"
      : "Rekap Kepanitiaan HIMPALUBI";
    const ok = await mintaKonfirmasi(
      "Buat Google Spreadsheet Baru?",
      `Sistem akan membuat spreadsheet baru "${judul}" di Google Drive Anda dengan tab "${tabAwal}" dan 22 kolom resmi HIMPALUBI.`,
      "Ya, Buat Spreadsheet"
    );
    if (!ok) return;

    const st = ctxState[jenis];
    st.syncing = true;
    renderPanel(jenis);
    try {
      const res = await fetchGoogle("https://sheets.googleapis.com/v4/spreadsheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          properties: { title: judul },
          sheets: [{ properties: { title: tabAwal } }],
        }),
      });
      if (!res.ok) throw new Error(`Gagal membuat spreadsheet baru (${res.status}).`);
      const created = await res.json();
      const newId = created.spreadsheetId;
      const headers = isOprec ? HEADER_OPREC : HEADER_PANITIA;
      await fetchGoogle(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(newId)}/values/${rangeEsc(tabAwal, "A1:V1")}?valueInputOption=RAW`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ values: [headers] }),
        }
      );
      st.sheetId = newId;
      st.sheetTitle = judul;
      st.tabs = [tabAwal];
      st.tabName = tabAwal;
      simpanPrefSheet(jenis, st);
      st.lastMsg = `Spreadsheet "${judul}" berhasil dibuat dan siap dipakai.`;
      toast(st.lastMsg, "sukses");
      await muatDaftarSpreadsheet(jenis);
    } catch (err) {
      st.lastMsg = String(err?.message || "Gagal membuat spreadsheet.");
      toast(st.lastMsg, "gagal");
    } finally {
      st.syncing = false;
      renderPanel(jenis);
    }
  }

  function mintaKonfirmasi(judul, pesan, teksKonfirmasi = "Ya, Lanjutkan") {
    return new Promise((resolve) => {
      if (typeof tampilkanModalKonfirmasi === "function") {
        let selesai = false;
        tampilkanModalKonfirmasi({
          judul,
          pesan,
          teksKonfirmasi,
          teksBatal: "Batal",
          tipe: "primary",
          ikon: "table_view",
          onKonfirmasi: () => { if (!selesai) { selesai = true; resolve(true); } },
          onBatal: () => { if (!selesai) { selesai = true; resolve(false); } },
        });
        // Fallback jika modal konfirmasi lama tidak mendukung onBatal
        const cekTutup = setInterval(() => {
          const modalAktif = document.querySelector("[data-modal-konfirmasi], .modal-konfirmasi, #modal-konfirmasi");
          if (!modalAktif && !selesai) {
            clearInterval(cekTutup);
            setTimeout(() => { if (!selesai) { selesai = true; resolve(false); } }, 80);
          }
        }, 250);
        setTimeout(() => clearInterval(cekTutup), 120000);
        return;
      }
      // Modal konfirmasi internal aman (tanpa window.confirm)
      const overlay = document.createElement("div");
      overlay.className = "adm-wa-modal";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-modal", "true");
      overlay.innerHTML = `
        <div class="adm-wa-backdrop" data-act="cancel"></div>
        <div class="adm-wa-panel" style="max-width:28rem;">
          <div class="adm-wa-panel__head">
            <h3 class="text-base font-bold text-on-surface m-0">${esc(judul)}</h3>
            <button type="button" class="adm-wa-close" data-act="cancel" aria-label="Batal"><span class="material-symbols-outlined">close</span></button>
          </div>
          <div class="adm-wa-panel__body">
            <p class="text-sm text-secondary m-0" style="line-height:1.55;">${esc(pesan)}</p>
          </div>
          <div class="adm-wa-actions">
            <button type="button" class="adm-btn-secondary" data-act="cancel">Batal</button>
            <button type="button" class="adm-btn-primary" data-act="ok">${esc(teksKonfirmasi)}</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      overlay.addEventListener("click", (e) => {
        const act = e.target.closest("[data-act]")?.dataset?.act;
        if (!act) return;
        overlay.remove();
        resolve(act === "ok");
      });
    });
  }

  async function sinkronkanLangsung(jenis) {
    const st = ctxState[jenis];
    if (!cachedAccessToken) {
      toast("Silakan masuk dengan Google terlebih dahulu.", "info");
      return;
    }
    if (!st.sheetId || !st.tabName) {
      toast("Pilih atau buat Google Spreadsheet serta tab tujuan terlebih dahulu.", "info");
      return;
    }
    const isOprec = jenis === "oprec";
    const tableName = isOprec ? "oprec_pengurus" : "pendaftaran_kepanitiaan";
    const headers = isOprec ? HEADER_OPREC : HEADER_PANITIA;
    const mapRow = isOprec ? petakanBarisOprec : petakanBarisPanitia;

    const { data: rows, error } = await supabaseClient
      .from(tableName)
      .select("*")
      .order("created_at", { ascending: true });
    if (error) {
      toast(`Gagal membaca data ${isOprec ? "OPREC" : "Kepanitiaan"} dari Supabase.`, "gagal");
      return;
    }
    const list = Array.isArray(rows) ? rows : [];
    if (!list.length) {
      toast("Belum ada data pendaftar yang perlu disinkronkan.", "info");
      return;
    }

    const ok = await mintaKonfirmasi(
      `Sinkronkan ${list.length} Baris ke Google Sheets?`,
      `Data pendaftar ${isOprec ? "OPREC Pengurus" : "Kepanitiaan"} akan ditambahkan/diperbarui pada spreadsheet "${st.sheetTitle || st.sheetId}" (tab "${st.tabName}") berdasarkan Kode Referensi tanpa duplikat.`,
      `Ya, Sinkronkan ${list.length} Baris`
    );
    if (!ok) return;

    st.syncing = true;
    st.lastMsg = `Menyinkronkan ${list.length} baris...`;
    renderPanel(jenis);

    try {
      // 1. Pastikan header ada di A1:V1
      const hdrUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(st.sheetId)}/values/${rangeEsc(st.tabName, "A1:V1")}`;
      const hdrRes = await fetchGoogle(hdrUrl);
      if (!hdrRes.ok) throw new Error(`Gagal membaca tab "${st.tabName}" (${hdrRes.status}).`);
      const hdrData = await hdrRes.json();
      if (!hdrData?.values?.length || !hdrData.values[0]?.length) {
        const putHdr = await fetchGoogle(`${hdrUrl}?valueInputOption=RAW`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ values: [headers] }),
        });
        if (!putHdr.ok) throw new Error("Gagal menulis baris judul kolom.");
      }

      // 2. Baca indeks Kode Referensi yang sudah ada di kolom A
      const idxUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(st.sheetId)}/values/${rangeEsc(st.tabName, "A2:A")}`;
      const idxRes = await fetchGoogle(idxUrl);
      const idxMap = new Map();
      if (idxRes.ok) {
        const idxData = await idxRes.json();
        (idxData.values || []).forEach((row, i) => {
          const kode = String(row?.[0] || "").trim().replace(/^'/, "");
          if (kode) idxMap.set(kode, i + 2);
        });
      }

      // 3. Pisahkan baris update (existing) dan append (new) agar hemat kuota API
      const updates = [];
      const appends = [];
      const rowInfo = [];

      list.forEach((r) => {
        const kode = String(r.kode_referensi || r.id).trim();
        const vals = mapRow(r);
        const existingRow = idxMap.get(kode);
        if (existingRow && existingRow >= 2) {
          updates.push({
            range: `'${st.tabName.replace(/'/g, "''")}'!A${existingRow}:V${existingRow}`,
            values: [vals],
          });
          rowInfo.push({ id: r.id, rowNum: existingRow });
        } else {
          appends.push({ id: r.id, values: vals });
        }
      });

      if (updates.length) {
        const bRes = await fetchGoogle(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(st.sheetId)}/values:batchUpdate`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ valueInputOption: "RAW", data: updates }),
          }
        );
        if (!bRes.ok) throw new Error(`Gagal memperbarui baris lama (${bRes.status}).`);
      }

      if (appends.length) {
        const apRes = await fetchGoogle(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(st.sheetId)}/values/${rangeEsc(st.tabName, "A:V")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ values: appends.map((a) => a.values) }),
          }
        );
        if (!apRes.ok) throw new Error(`Gagal menambahkan baris baru (${apRes.status}).`);
        const apJson = await apRes.json();
        const startMatch = String(apJson?.updates?.updatedRange || "").match(/!A(\d+)/);
        const startRow = startMatch ? Number(startMatch[1]) : 0;
        appends.forEach((a, i) => {
          rowInfo.push({ id: a.id, rowNum: startRow ? startRow + i : null });
        });
      }

      // 4. Perbarui status sinkronisasi di Supabase (best-effort, tidak gagalkan jika kolom migrasi 32 belum ada)
      const nowIso = new Date().toISOString();
      await Promise.allSettled(
        rowInfo.map((ri) =>
          supabaseClient
            .from(tableName)
            .update({
              sheets_sync_status: "tersinkron",
              sheets_row_number: ri.rowNum,
              sheets_synced_at: nowIso,
              sheets_sync_error: null,
            })
            .eq("id", ri.id)
        )
      );
      try {
        await supabaseClient
          .from("pengaturan_rekrutmen_dinamis")
          .update({ sheets_terakhir_sinkron: nowIso })
          .eq("kunci", jenis);
      } catch {}

      if (global.HimpalubiAudit && typeof global.HimpalubiAudit.catatAktivitas === "function") {
        void global.HimpalubiAudit.catatAktivitas(
          jenis,
          "sync_google_sheets_langsung",
          `Menyinkronkan ${list.length} baris ke "${st.sheetTitle || st.sheetId}" (tab "${st.tabName}")`,
          st.sheetId
        );
      }

      st.lastMsg = `Berhasil menyinkronkan ${list.length} baris (${appends.length} baru, ${updates.length} diperbarui) ke tab "${st.tabName}".`;
      toast(st.lastMsg, "sukses");

      // Refresh counter lama di dashboard jika ada
      const lastEl = document.getElementById(isOprec ? "sheets-oprec-last" : "sheets-panitia-last");
      if (lastEl) lastEl.textContent = "Sinkron langsung: baru saja.";
      const okEl = document.getElementById(isOprec ? "sheets-oprec-ok" : "sheets-panitia-ok");
      if (okEl) okEl.textContent = String(list.length);
    } catch (err) {
      st.lastMsg = String(err?.message || "Gagal menyinkronkan data ke Google Sheets.");
      toast(st.lastMsg, "gagal");
    } finally {
      st.syncing = false;
      renderPanel(jenis);
    }
  }

  function renderPanel(jenis) {
    const host = document.getElementById(`gsheet-direct-${jenis}`);
    if (!host) return;
    const st = ctxState[jenis];

    if (!cachedAccessToken || !currentUser) {
      host.innerHTML = `
        <div class="adm-gsheet-box adm-gsheet-box--connect">
          <div class="min-w-0">
            <strong class="block text-sm text-on-surface">Koneksi Langsung Google Sheets (Tanpa Setup Server)</strong>
            <p class="text-xs text-secondary m-0 mt-1">Masuk dengan akun Google untuk memilih atau membuat spreadsheet dan langsung menyinkronkan data ${jenis === "oprec" ? "OPREC Pengurus" : "Kepanitiaan"} dari browser Anda.</p>
          </div>
          <div class="shrink-0">
            ${renderGoogleButtonHtml(jenis)}
          </div>
        </div>
      `;
      return;
    }

    const optsFiles = st.files.map((f) =>
      `<option value="${esc(f.id)}" ${f.id === st.sheetId ? "selected" : ""}>${esc(f.name)}</option>`
    ).join("");
    const optsTabs = st.tabs.map((t) =>
      `<option value="${esc(t)}" ${t === st.tabName ? "selected" : ""}>${esc(t)}</option>`
    ).join("");

    host.innerHTML = `
      <div class="adm-gsheet-box">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-surface-container">
          <div class="flex items-center gap-2 text-xs">
            <span class="adm-pill adm-pill--success">Google Terhubung</span>
            <strong class="text-on-surface">${esc(currentUser.email || "Akun Google")}</strong>
          </div>
          <button type="button" class="adm-link-btn" data-gsheet-logout="${esc(jenis)}">Putuskan Koneksi</button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3">
          <div>
            <label for="gsheet-pick-${esc(jenis)}" class="block text-[11px] font-bold text-on-surface uppercase tracking-wider mb-1">Pilih Spreadsheet dari Google Drive</label>
            <select id="gsheet-pick-${esc(jenis)}" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]" data-gsheet-pick="${esc(jenis)}">
              <option value="">${st.loadingFiles ? "Memuat daftar spreadsheet..." : (st.files.length ? "-- Pilih Google Spreadsheet --" : "Belum ada spreadsheet di Drive")}</option>
              ${optsFiles}
            </select>
          </div>
          <div>
            <label for="gsheet-url-${esc(jenis)}" class="block text-[11px] font-bold text-on-surface uppercase tracking-wider mb-1">Atau Tempel Link / ID Spreadsheet</label>
            <div class="flex gap-2">
              <input type="text" id="gsheet-url-${esc(jenis)}" placeholder="https://docs.google.com/spreadsheets/d/..." value="${esc(st.sheetId)}" class="flex-1 min-w-0 px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]">
              <button type="button" class="adm-btn-secondary shrink-0" style="min-height:44px;padding:0 0.85rem;font-size:0.75rem;" data-gsheet-load="${esc(jenis)}">Buka</button>
            </div>
          </div>
          <div>
            <label for="gsheet-tab-${esc(jenis)}" class="block text-[11px] font-bold text-on-surface uppercase tracking-wider mb-1">Pilih Nama Tab / Sheet</label>
            <select id="gsheet-tab-${esc(jenis)}" class="w-full px-3 py-2 bg-surface rounded-xl border border-surface-container text-xs text-on-surface min-h-[44px]" data-gsheet-tab="${esc(jenis)}" ${st.tabs.length ? "" : "disabled"}>
              ${st.tabs.length ? optsTabs : `<option value="">Pilih spreadsheet terlebih dahulu</option>`}
            </select>
          </div>
          <div class="flex flex-wrap items-end gap-2">
            <button type="button" class="adm-btn-secondary" style="min-height:44px;font-size:0.75rem;" data-gsheet-create="${esc(jenis)}" ${st.syncing ? "disabled" : ""}>
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">add_box</span>
              <span>Buat Spreadsheet Baru</span>
            </button>
            ${st.sheetId ? `<a href="https://docs.google.com/spreadsheets/d/${encodeURIComponent(st.sheetId)}/edit" target="_blank" rel="noopener noreferrer" class="adm-btn-secondary no-underline" style="min-height:44px;font-size:0.75rem;"><span class="material-symbols-outlined text-[16px]" aria-hidden="true">open_in_new</span><span>Buka Sheet</span></a>` : ""}
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-3 mt-3 border-t border-surface-container">
          <p class="text-xs text-secondary m-0">${esc(st.lastMsg || "Pilih spreadsheet & tab lalu tekan Sinkronkan Langsung.")}</p>
          <button type="button" class="adm-btn-primary" data-gsheet-sync="${esc(jenis)}" ${st.syncing || !st.sheetId || !st.tabName ? "disabled" : ""}>
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">cloud_upload</span>
            <span>${st.syncing ? "Menyinkronkan..." : "Sinkronkan Langsung ke Google Sheets"}</span>
          </button>
        </div>
      </div>
    `;
  }

  function renderSemuaPanel() {
    renderPanel("oprec");
    renderPanel("kepanitiaan");
  }

  function pasangContainerDiPanel(jenis) {
    const btnFull = document.getElementById(jenis === "oprec" ? "btn-sheets-oprec-full" : "btn-sheets-panitia-full");
    const panel = btnFull?.closest(".bg-surface-container-lowest");
    if (!panel || document.getElementById(`gsheet-direct-${jenis}`)) return;

    const wrap = document.createElement("div");
    wrap.id = `gsheet-direct-${jenis}`;
    wrap.className = "pt-2";
    const stats = document.getElementById(jenis === "oprec" ? "sheets-oprec-stats" : "sheets-panitia-stats");
    if (stats) stats.insertAdjacentElement("beforebegin", wrap);
    else panel.appendChild(wrap);

    wrap.addEventListener("click", (e) => {
      if (e.target.closest("[data-gsheet-signin]")) { void loginGoogle(); return; }
      if (e.target.closest("[data-gsheet-logout]")) { void logoutGoogle(); return; }
      if (e.target.closest("[data-gsheet-create]")) { void buatSpreadsheetBaru(jenis); return; }
      if (e.target.closest("[data-gsheet-sync]")) { void sinkronkanLangsung(jenis); return; }
      if (e.target.closest("[data-gsheet-load]")) {
        const raw = document.getElementById(`gsheet-url-${jenis}`)?.value || "";
        const id = ekstrakSpreadsheetId(raw);
        if (!id) { toast("Link atau ID Google Spreadsheet tidak valid.", "gagal"); return; }
        void muatTabSpreadsheet(jenis, id);
      }
    });

    wrap.addEventListener("change", (e) => {
      const selPick = e.target.closest("[data-gsheet-pick]");
      if (selPick && selPick.value) {
        void muatTabSpreadsheet(jenis, selPick.value);
        return;
      }
      const selTab = e.target.closest("[data-gsheet-tab]");
      if (selTab) {
        ctxState[jenis].tabName = selTab.value;
        simpanPrefSheet(jenis, ctxState[jenis]);
        renderPanel(jenis);
      }
    });
  }

  function inisialisasi() {
    pasangContainerDiPanel("oprec");
    pasangContainerDiPanel("kepanitiaan");
    renderSemuaPanel();
  }

  global.HimpalubiSheetsSync = {
    inisialisasi,
    ekstrakSpreadsheetId,
    netralisasiSel,
    HEADER_OPREC,
    HEADER_PANITIA,
  };
})(typeof window !== "undefined" ? window : globalThis);
