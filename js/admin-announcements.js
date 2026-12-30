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

  function labelPrioritasTeks(p) {
    if (p === "mendesak") return "MENDESAK";
    if (p === "penting") return "PENTING";
    return "INFORMASI";
  }

  // ---------- Helper WhatsApp Aman (tanpa window.open / window.alert) ----------
  function normalisasiNomorWa(nomor) {
    let d = String(nomor || "").replace(/\D/g, "");
    if (d.startsWith("0")) d = "62" + d.slice(1);
    else if (d.startsWith("8")) d = "62" + d;
    return d.length >= 9 && d.length <= 15 ? d : "";
  }

  function formatTanggalWaktuLokal(val) {
    if (!val) return "";
    try {
      const dt = new Date(val);
      if (Number.isNaN(dt.getTime())) return String(val);
      return new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(dt) + " WIB";
    } catch {
      return String(val);
    }
  }

  function susunPesanWa({ judul, isi, prioritas, tanggal, tautan, konteks } = {}) {
    const baris = [];
    const j = String(judul || "").trim();
    const b = String(isi || "").trim();
    const t = String(tautan || "").trim();
    const isPublik = konteks === "oprec" || konteks === "kepanitiaan";

    if (isPublik) {
      baris.push(konteks === "oprec" ? "*PENGUMUMAN HASIL SELEKSI OPREC PENGURUS*" : "*PENGUMUMAN HASIL SELEKSI KEPANITIAAN*");
    } else {
      baris.push(`*[PENGUMUMAN INTERNAL - ${labelPrioritasTeks(prioritas)}]*`);
    }

    if (j) baris.push(`*${j}*`);
    if (tanggal) baris.push(`Tanggal: ${tanggal}`);
    if (b) {
      baris.push("");
      baris.push(b);
    }
    if (t) {
      baris.push("");
      baris.push(isPublik ? `Cek hasil resmi di website:\n${t}` : `Buka di Panel Admin:\n${t}`);
    }
    baris.push("");
    baris.push("—");
    baris.push("HIMPALUBI UNIPAR Jember");
    return baris.join("\n");
  }

  function buatUrlWa(teks, nomorInput) {
    const encoded = encodeURIComponent(String(teks || ""));
    const nomor = normalisasiNomorWa(nomorInput);
    if (nomor) return `https://wa.me/${nomor}?text=${encoded}`;
    return `https://api.whatsapp.com/send?text=${encoded}`;
  }

  function pastikanModalWa() {
    let modal = document.getElementById("modal-kirim-wa-pengumuman");
    if (modal) return modal;

    modal = document.createElement("div");
    modal.id = "modal-kirim-wa-pengumuman";
    modal.className = "adm-wa-modal";
    modal.hidden = true;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "adm-wa-modal-title");
    modal.innerHTML = `
      <div class="adm-wa-backdrop" data-tutup-wa="1"></div>
      <div class="adm-wa-panel">
        <div class="adm-wa-panel__head">
          <div>
            <h2 id="adm-wa-modal-title" class="text-base sm:text-lg font-bold text-on-surface m-0 flex items-center gap-2">
              <span class="material-symbols-outlined text-[22px]" style="color:#047857;" aria-hidden="true">chat</span>
              <span>Kirim Pengumuman ke WhatsApp</span>
            </h2>
            <p id="adm-wa-subtitle" class="text-xs text-secondary m-0 mt-1">Periksa atau rapikan isi pesan di bawah sebelum dikirim ke grup maupun nomor tertentu.</p>
          </div>
          <button type="button" class="adm-wa-close" data-tutup-wa="1" aria-label="Tutup jendela kirim WhatsApp">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
          </button>
        </div>

        <div class="adm-wa-panel__body">
          <div id="adm-wa-draft-warn" class="adm-notice" hidden role="status">
            <span class="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">info</span>
            <span>Status publikasi masih <strong>Draft</strong>. Pastikan sudah diterbitkan sebelum menyebarkan tautan ke peserta.</span>
          </div>

          <div>
            <div class="flex items-center justify-between gap-2 mb-1.5">
              <label for="adm-wa-pesan" class="text-xs font-semibold text-on-surface uppercase tracking-wider">Isi Pesan WhatsApp (bisa diedit)</label>
              <span id="adm-wa-count" class="text-[11px] text-secondary">0 karakter</span>
            </div>
            <textarea id="adm-wa-pesan" rows="8" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface" style="font-family:inherit;line-height:1.55;"></textarea>
          </div>

          <div>
            <label for="adm-wa-nomor" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">Nomor WhatsApp Tujuan (Opsional)</label>
            <input type="tel" id="adm-wa-nomor" inputmode="tel" maxlength="25" placeholder="Kosongkan untuk kirim ke Grup / pilih kontak di WA" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface min-h-[44px]">
            <p id="adm-wa-nomor-hint" class="text-xs text-secondary m-0 mt-1">Kosong = buka daftar chat WhatsApp agar Anda bebas memilih grup pengurus atau banyak kontak.</p>
          </div>
        </div>

        <div class="adm-wa-actions">
          <button type="button" id="adm-wa-btn-salin" class="adm-btn-secondary" style="min-height:44px;">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">content_copy</span>
            <span>Salin Teks</span>
          </button>
          <a id="adm-wa-link-kirim" href="https://api.whatsapp.com/send?text=" target="_blank" rel="noopener noreferrer" class="adm-btn-wa adm-btn-wa--solid no-underline">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">send</span>
            <span id="adm-wa-link-label">Buka WhatsApp &amp; Pilih Grup</span>
          </a>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const elPesan = modal.querySelector("#adm-wa-pesan");
    const elNomor = modal.querySelector("#adm-wa-nomor");
    const elCount = modal.querySelector("#adm-wa-count");
    const elHint = modal.querySelector("#adm-wa-nomor-hint");
    const elLink = modal.querySelector("#adm-wa-link-kirim");
    const elLabel = modal.querySelector("#adm-wa-link-label");

    const segarkanTautan = () => {
      const teks = elPesan.value || "";
      const rawNo = (elNomor.value || "").trim();
      const validNo = normalisasiNomorWa(rawNo);
      elCount.textContent = `${teks.length} karakter`;
      elLink.href = buatUrlWa(teks, rawNo);

      if (!rawNo) {
        elHint.textContent = "Kosong = buka daftar chat WhatsApp agar Anda bebas memilih grup pengurus atau banyak kontak.";
        elHint.style.color = "";
        elLabel.textContent = "Buka WhatsApp & Pilih Grup";
      } else if (validNo) {
        elHint.textContent = `Nomor valid — langsung membuka chat ke +${validNo}.`;
        elHint.style.color = "#047857";
        elLabel.textContent = "Kirim ke Nomor Ini";
      } else {
        elHint.textContent = "Format nomor belum valid (contoh: 081234567890). Sementara akan diarahkan ke pilih kontak.";
        elHint.style.color = "#9E001F";
        elLabel.textContent = "Buka WhatsApp & Pilih Kontak";
      }
    };

    const tutup = () => {
      modal.hidden = true;
      document.body.style.overflow = "";
    };

    elPesan.addEventListener("input", segarkanTautan);
    elNomor.addEventListener("input", segarkanTautan);

    modal.querySelectorAll("[data-tutup-wa]").forEach((el) => el.addEventListener("click", tutup));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !modal.hidden) tutup();
    });

    modal.querySelector("#adm-wa-btn-salin").addEventListener("click", async () => {
      const teks = elPesan.value || "";
      try {
        await navigator.clipboard.writeText(teks);
      } catch {
        elPesan.select();
        try { document.execCommand("copy"); } catch {}
      }
      if (typeof tampilkanToast === "function") tampilkanToast("Teks pengumuman berhasil disalin. Siap ditempel di WhatsApp.", "sukses");
    });

    elLink.addEventListener("click", () => {
      const konteks = modal.dataset.konteks || "internal";
      const targetId = modal.dataset.targetId || "";
      if (global.HimpalubiAudit && typeof global.HimpalubiAudit.catatAktivitas === "function") {
        void global.HimpalubiAudit.catatAktivitas("pengumuman", "kirim_wa_pengumuman", `Membuka berbagi WhatsApp (${konteks})`, targetId);
      }
    });

    modal._segarkanTautan = segarkanTautan;
    return modal;
  }

  function bukaModalKirimWa(opsi = {}) {
    const modal = pastikanModalWa();
    const elPesan = modal.querySelector("#adm-wa-pesan");
    const elNomor = modal.querySelector("#adm-wa-nomor");
    const elDraftWarn = modal.querySelector("#adm-wa-draft-warn");
    const elSub = modal.querySelector("#adm-wa-subtitle");

    modal.dataset.konteks = opsi.konteks || "internal";
    modal.dataset.targetId = opsi.id || "";
    elPesan.value = susunPesanWa(opsi);
    elNomor.value = opsi.nomor || "";
    elDraftWarn.hidden = opsi.isDraft !== true;
    elSub.textContent = opsi.konteks === "oprec" || opsi.konteks === "kepanitiaan"
      ? "Hanya berisi judul, pesan pengantar, dan tautan resmi (tanpa data pribadi peserta)."
      : "Periksa atau rapikan isi pengumuman sebelum dikirim ke grup pengurus maupun kontak tertentu.";

    modal._segarkanTautan();
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    elPesan.focus();
  }

  function tautanAdminPengumuman() {
    const origin = (typeof location !== "undefined" && /^https?:/i.test(location.origin) && !/localhost|127\.0\.0\.1/i.test(location.origin))
      ? location.origin
      : "https://himpalubi-org.github.io";
    return `${origin}/admin/dashboard.html#pengumuman-internal`;
  }

  function tautanPublikPengumuman(jenis) {
    const origin = (typeof location !== "undefined" && /^https?:/i.test(location.origin) && !/localhost|127\.0\.0\.1/i.test(location.origin))
      ? location.origin
      : "https://himpalubi-org.github.io";
    return `${origin}/pengumuman-oprec.html?jenis=${encodeURIComponent(jenis)}`;
  }

  function bukaWaDariItemInternal(id) {
    const it = state.items.find((x) => String(x.id) === String(id));
    if (!it) return;
    bukaModalKirimWa({
      id: it.id,
      judul: it.judul,
      isi: it.isi,
      prioritas: it.prioritas,
      tanggal: formatTanggal(it.created_at),
      tautan: tautanAdminPengumuman(),
      konteks: "internal",
    });
  }

  // ---------- Share ke Web (Berita Publik atau Ticker Beranda) ----------
  function pastikanModalShareWeb() {
    let modal = document.getElementById("modal-share-web-pengumuman");
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "modal-share-web-pengumuman";
    modal.className = "adm-wa-modal";
    modal.hidden = true;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "adm-web-modal-title");
    modal.innerHTML = `
      <div class="adm-wa-backdrop" data-tutup-web="1"></div>
      <div class="adm-wa-panel">
        <div class="adm-wa-panel__head">
          <div>
            <h2 id="adm-web-modal-title" class="text-base sm:text-lg font-bold text-on-surface m-0 flex items-center gap-2">
              <span class="material-symbols-outlined text-[22px] text-primary" aria-hidden="true">public</span>
              <span>Bagikan Pengumuman ke Website Publik</span>
            </h2>
            <p class="text-xs text-secondary m-0 mt-1">Pilih cara menampilkan pengumuman ini kepada pengunjung website. Periksa isinya agar tidak ada catatan internal yang ikut terbaca publik.</p>
          </div>
          <button type="button" class="adm-wa-close" data-tutup-web="1" aria-label="Tutup jendela bagikan ke website">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
          </button>
        </div>

        <div class="adm-wa-panel__body">
          <div class="grid grid-cols-2 gap-2" role="tablist" aria-label="Tujuan publikasi website">
            <button type="button" class="adm-btn-secondary adm-share-mode is-active" data-web-mode="berita">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">newspaper</span>
              <span>Berita Website</span>
            </button>
            <button type="button" class="adm-btn-secondary adm-share-mode" data-web-mode="ticker">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">campaign</span>
              <span>Teks Berjalan</span>
            </button>
          </div>

          <div id="adm-web-fields-berita" class="space-y-3">
            <div>
              <label for="adm-web-judul" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1">Judul Berita Publik</label>
              <input type="text" id="adm-web-judul" maxlength="160" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface min-h-[44px]">
            </div>
            <div>
              <label for="adm-web-isi" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1">Isi Pengumuman untuk Publik</label>
              <textarea id="adm-web-isi" rows="6" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface" style="font-family:inherit;line-height:1.55;"></textarea>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="adm-web-tanggal" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1">Tanggal Tayang</label>
                <input type="date" id="adm-web-tanggal" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface min-h-[44px]">
              </div>
              <div>
                <label for="adm-web-status" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1">Status Tayang</label>
                <select id="adm-web-status" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface min-h-[44px]">
                  <option value="draft">Simpan sebagai Draft dulu</option>
                  <option value="dipublikasikan">Langsung Publikasikan</option>
                </select>
              </div>
            </div>
          </div>

          <div id="adm-web-fields-ticker" class="space-y-3" hidden>
            <div>
              <label for="adm-web-ticker" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1">Teks Berjalan di Beranda</label>
              <textarea id="adm-web-ticker" rows="3" maxlength="220" class="w-full px-3.5 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface"></textarea>
              <p class="text-xs text-secondary m-0 mt-1">Teks ini akan menggantikan pita pengumuman berjalan di bagian atas beranda website.</p>
            </div>
          </div>

          <div id="adm-web-result" class="adm-notice" hidden role="status"></div>
        </div>

        <div class="adm-wa-actions">
          <button type="button" class="adm-btn-secondary" data-tutup-web="1">Tutup</button>
          <button type="button" id="adm-web-btn-kirim" class="adm-btn-primary">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">publish</span>
            <span id="adm-web-btn-label">Terbitkan ke Website</span>
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const setMode = (mode) => {
      modal.dataset.mode = mode;
      modal.querySelectorAll("[data-web-mode]").forEach((b) => b.classList.toggle("is-active", b.dataset.webMode === mode));
      modal.querySelector("#adm-web-fields-berita").hidden = mode !== "berita";
      modal.querySelector("#adm-web-fields-ticker").hidden = mode !== "ticker";
      modal.querySelector("#adm-web-btn-label").textContent = mode === "berita" ? "Terbitkan ke Berita Website" : "Perbarui Teks Berjalan";
      modal.querySelector("#adm-web-result").hidden = true;
    };

    const tutup = () => {
      modal.hidden = true;
      document.body.style.overflow = "";
    };

    modal.querySelectorAll("[data-web-mode]").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.webMode)));
    modal.querySelectorAll("[data-tutup-web]").forEach((el) => el.addEventListener("click", tutup));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !modal.hidden) tutup();
    });

    modal.querySelector("#adm-web-btn-kirim").addEventListener("click", async () => {
      const mode = modal.dataset.mode || "berita";
      const btn = modal.querySelector("#adm-web-btn-kirim");
      const elRes = modal.querySelector("#adm-web-result");
      btn.disabled = true;
      try {
        if (mode === "ticker") {
          const teks = (modal.querySelector("#adm-web-ticker").value || "").trim();
          if (teks.length < 5) {
            if (typeof tampilkanToast === "function") tampilkanToast("Teks berjalan minimal 5 karakter.", "gagal");
            return;
          }
          const { error } = await supabaseClient.from("pengaturan").update({ teks_berjalan: teks }).eq("id", 1);
          if (error) throw error;
          if (global.HimpalubiAudit) {
            void global.HimpalubiAudit.catatAktivitas("pengumuman", "share_web_ticker", `Memperbarui teks berjalan beranda: ${teks.slice(0, 80)}`, modal.dataset.targetId || "");
          }
          elRes.hidden = false;
          elRes.innerHTML = `<span class="material-symbols-outlined text-[18px] shrink-0" style="color:#047857;">check_circle</span><div>Teks berjalan di beranda berhasil diperbarui. <a href="../index.html" target="_blank" rel="noopener noreferrer" class="underline font-semibold">Lihat Beranda</a></div>`;
          if (typeof tampilkanToast === "function") tampilkanToast("Teks berjalan beranda diperbarui.", "sukses");
        } else {
          const judul = (modal.querySelector("#adm-web-judul").value || "").trim();
          const isi = (modal.querySelector("#adm-web-isi").value || "").trim();
          const tanggal = modal.querySelector("#adm-web-tanggal").value || new Date().toISOString().slice(0, 10);
          const statusPub = modal.querySelector("#adm-web-status").value || "draft";
          if (judul.length < 3 || isi.length < 5) {
            if (typeof tampilkanToast === "function") tampilkanToast("Judul dan isi berita publik wajib diisi.", "gagal");
            return;
          }
          const payload = {
            judul,
            isi,
            tanggal,
            penulis: state.userEmail ? state.userEmail.split("@")[0] : "HIMPALUBI",
            foto_url: null,
            kategori: "Berita",
            status_publikasi: statusPub,
          };
          let { data, error } = await supabaseClient.from("berita").insert(payload).select().maybeSingle();
          if (error && /status_publikasi/.test(error.message || "")) {
            delete payload.status_publikasi;
            ({ data, error } = await supabaseClient.from("berita").insert(payload).select().maybeSingle());
          }
          if (error) throw error;
          if (global.HimpalubiAudit) {
            void global.HimpalubiAudit.catatAktivitas("pengumuman", "share_web_berita", `Membagikan pengumuman ke Berita (${statusPub}): ${judul}`, String(data?.id || ""));
          }
          elRes.hidden = false;
          elRes.innerHTML = `<span class="material-symbols-outlined text-[18px] shrink-0" style="color:#047857;">check_circle</span><div>Berhasil disimpan sebagai Berita Website (${esc(statusPub)}). <a href="../berita.html" target="_blank" rel="noopener noreferrer" class="underline font-semibold">Buka Halaman Berita</a></div>`;
          if (typeof tampilkanToast === "function") tampilkanToast("Pengumuman berhasil dibagikan ke halaman Berita.", "sukses");
        }
      } catch (err) {
        if (typeof tampilkanToast === "function") tampilkanToast(`Gagal membagikan ke web: ${err?.message || "Periksa koneksi."}`, "gagal");
      } finally {
        btn.disabled = false;
      }
    });

    modal._setMode = setMode;
    return modal;
  }

  function bukaModalShareWeb(it) {
    const modal = pastikanModalShareWeb();
    modal.dataset.targetId = it.id || "";
    modal.querySelector("#adm-web-judul").value = String(it.judul || "").slice(0, 160);
    modal.querySelector("#adm-web-isi").value = String(it.isi || "");
    modal.querySelector("#adm-web-tanggal").value = new Date().toISOString().slice(0, 10);
    modal.querySelector("#adm-web-status").value = "draft";
    modal.querySelector("#adm-web-ticker").value = `${it.judul}: ${String(it.isi || "").replace(/\s+/g, " ").trim()}`.slice(0, 220);
    modal._setMode("berita");
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    modal.querySelector("#adm-web-judul").focus();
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
              <div class="flex items-center justify-between gap-2 mb-1">
                <div class="flex items-center gap-2 flex-wrap">
                  ${badgePrioritas(it.prioritas)}
                  ${it.is_pinned ? `<span class="adm-pill adm-pill--brand">Disematkan</span>` : ""}
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <button type="button" class="adm-link-btn inline-flex items-center gap-1" style="color:var(--adm-primary);" data-web-ann="${esc(it.id)}" title="Bagikan ke website publik">
                    <span class="material-symbols-outlined text-[15px]" aria-hidden="true">public</span>
                    <span>Web</span>
                  </button>
                  <button type="button" class="adm-link-btn inline-flex items-center gap-1" style="color:#047857;" data-wa-ann="${esc(it.id)}" title="Kirim pengumuman ini ke WhatsApp">
                    <span class="material-symbols-outlined text-[15px]" aria-hidden="true">chat</span>
                    <span>WA</span>
                  </button>
                </div>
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
      if (state.filter === "pinned" || state.filter === "disematkan") return it.is_pinned === true;
      if (state.filter === "penting") return it.prioritas === "penting" || it.prioritas === "mendesak";
      if (state.filter === "unread" || state.filter === "belum_dibaca") return !state.reads.has(it.id);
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
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" class="adm-btn-secondary" style="min-height:44px;padding:0 0.9rem;font-size:0.75rem;" data-web-ann="${esc(it.id)}" title="Bagikan pengumuman ini ke Website Publik">
                <span class="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">public</span>
                <span>Share ke Web</span>
              </button>
              <button type="button" class="adm-btn-wa" data-wa-ann="${esc(it.id)}" title="Bagikan pengumuman ini ke WhatsApp">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">chat</span>
                <span>Share ke WA</span>
              </button>
              ${dibaca
                ? `<span class="text-xs font-semibold" style="color:#047857;">Sudah dibaca</span>`
                : `<button type="button" class="adm-btn-secondary" style="min-height:44px;padding:0 0.9rem;font-size:0.75rem;" data-baca-ann="${esc(it.id)}">Tandai Sudah Dibaca</button>`}
            </div>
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
      if (typeof tampilkanToast === "function") tampilkanToast("Fitur Pengumuman Internal perlu diaktifkan sekali oleh Admin Utama.", "info");
      return;
    }
    const judul = (form.judul.value || "").trim();
    const isi = (form.isi.value || "").trim();
    const prioritas = form.prioritas.value || "info";
    const is_pinned = form.is_pinned?.checked === true;
    const langsungWa = form.kirim_wa?.checked === true;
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
    if (langsungWa) {
      bukaModalKirimWa({
        id: data?.id || "",
        judul,
        isi,
        prioritas,
        tanggal: formatTanggal(data?.created_at || new Date().toISOString()),
        tautan: tautanAdminPengumuman(),
        konteks: "internal",
      });
    }
    void muat();
  }

  function pasangTombolWaPublikasi() {
    document.getElementById("btn-kirim-wa-pub-oprec")?.addEventListener("click", () => {
      const terbit = document.getElementById("pub_oprec_terbit")?.value === "true";
      const judul = (document.getElementById("pub_oprec_judul")?.value || "").trim() || "Pengumuman Hasil OPREC Pengurus HIMPALUBI";
      const pesan = (document.getElementById("pub_oprec_pesan")?.value || "").trim() || "Hasil seleksi OPREC Pengurus HIMPALUBI telah diumumkan. Silakan cek status Anda melalui tautan resmi di bawah ini.";
      const tgl = formatTanggalWaktuLokal(document.getElementById("pub_oprec_tanggal")?.value);
      bukaModalKirimWa({
        judul,
        isi: pesan,
        tanggal: tgl,
        tautan: tautanPublikPengumuman("oprec"),
        konteks: "oprec",
        isDraft: !terbit,
      });
    });

    document.getElementById("btn-kirim-wa-pub-panitia")?.addEventListener("click", () => {
      const terbit = document.getElementById("pub_panitia_terbit")?.value === "true";
      const judul = (document.getElementById("pub_panitia_judul")?.value || "").trim() || "Pengumuman Hasil Kepanitiaan HIMPALUBI";
      const pesan = (document.getElementById("pub_panitia_pesan")?.value || "").trim() || "Hasil seleksi kepanitiaan HIMPALUBI telah diumumkan. Silakan cek status Anda melalui tautan resmi di bawah ini.";
      const tgl = formatTanggalWaktuLokal(document.getElementById("pub_panitia_tanggal")?.value);
      bukaModalKirimWa({
        judul,
        isi: pesan,
        tanggal: tgl,
        tautan: tautanPublikPengumuman("kepanitiaan"),
        konteks: "kepanitiaan",
        isDraft: !terbit,
      });
    });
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
    document.getElementById("ringkasan-pengumuman-internal")?.addEventListener("click", (e) => {
      const btnWa = e.target.closest("[data-wa-ann]");
      if (btnWa) { bukaWaDariItemInternal(btnWa.dataset.waAnn); return; }
      const btnWeb = e.target.closest("[data-web-ann]");
      if (btnWeb) {
        const it = state.items.find((x) => String(x.id) === String(btnWeb.dataset.webAnn));
        if (it) bukaModalShareWeb(it);
      }
    });
    document.getElementById("daftar-pengumuman-internal")?.addEventListener("click", async (e) => {
      const btnWa = e.target.closest("[data-wa-ann]");
      if (btnWa) {
        bukaWaDariItemInternal(btnWa.dataset.waAnn);
        return;
      }
      const btnWeb = e.target.closest("[data-web-ann]");
      if (btnWeb) {
        const it = state.items.find((x) => String(x.id) === String(btnWeb.dataset.webAnn));
        if (it) bukaModalShareWeb(it);
        return;
      }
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
    pasangTombolWaPublikasi();
    void muat();
  }

  global.HimpalubiAnnouncements = {
    inisialisasi,
    muat,
    muatUlang: muat,
    jumlahUnread,
    bukaModalKirimWa,
    bukaModalShareWeb,
    normalisasiNomorWa,
    susunPesanWa,
  };
})(typeof window !== "undefined" ? window : globalThis);

