// =========================================================
// HIMPALUBI ADMIN 2.0 — SETTINGS STUDIO & UX ENHANCER
// Progressive enhancement non-destruktif untuk 4 halaman:
//   1. #kelola-pendaftaran (tab pengaturan)
//   2. #kelola-oprec (3-mode terpadu + jadwal + sticky bar)
//   3. #kelola-kepanitiaan (status hero + konflik jadwal + Sie)
//   4. #kelola-pengaturan (dirty state, live preview, hub sistem)
// Menjaga 100% ID form, listener lama, dan kontrak Supabase.
// =========================================================
(function (global) {
  "use strict";

  function esc(val) {
    if (typeof escapeHtml === "function") return escapeHtml(String(val ?? ""));
    return String(val ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function buatToggleSwitch(idKontrol, labelAktif, labelNonaktif, checked, onChange) {
    const wrap = document.createElement("label");
    wrap.className = "adm-switch";
    wrap.setAttribute("for", idKontrol);
    wrap.innerHTML = `
      <input type="checkbox" id="${idKontrol}" ${checked ? "checked" : ""}>
      <span class="adm-switch__track" aria-hidden="true"></span>
      <span data-switch-label>${checked ? labelAktif : labelNonaktif}</span>
    `;
    const input = wrap.querySelector("input");
    const lbl = wrap.querySelector("[data-switch-label]");
    input.addEventListener("change", () => {
      lbl.textContent = input.checked ? labelAktif : labelNonaktif;
      onChange(input.checked);
    });
    return { wrap, input, setChecked: (val) => {
      input.checked = Boolean(val);
      lbl.textContent = input.checked ? labelAktif : labelNonaktif;
    } };
  }

  function sembunyikanAsliDenganToggle(el, labelOn, labelOff) {
    if (!el || el.dataset.studioSwitchDone) return null;
    el.dataset.studioSwitchDone = "1";
    const isCheckbox = el.type === "checkbox";
    const idSwitch = `studio-sw-${el.id}`;
    const cekAwal = isCheckbox ? el.checked : String(el.value) === "true";

    const parent = el.closest("label") || el.parentElement;
    if (isCheckbox && parent && parent.tagName === "LABEL") {
      parent.classList.add("adm-switch");
      el.classList.add("sr-only");
      const track = document.createElement("span");
      track.className = "adm-switch__track";
      track.setAttribute("aria-hidden", "true");
      el.insertAdjacentElement("afterend", track);
      return null;
    }

    const sw = buatToggleSwitch(idSwitch, labelOn, labelOff, cekAwal, (v) => {
      el.value = v ? "true" : "false";
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });
    el.insertAdjacentElement("beforebegin", sw.wrap);
    el.style.display = "none";
    el.addEventListener("change", () => {
      sw.setChecked(String(el.value) === "true");
    });
    return sw;
  }

  function pasangDirtyTracker(formEl, savebarEl, labelEl, batalBtn) {
    if (!formEl || !savebarEl) return null;
    let snapshot = "";
    const ambilState = () => {
      const data = [];
      formEl.querySelectorAll("input, select, textarea").forEach((el) => {
        if (!el.id && !el.name) return;
        if (el.id && el.id.startsWith("studio-sw-")) return;
        data.push(`${el.id || el.name}=${el.type === "checkbox" ? el.checked : el.value}`);
      });
      return data.join("|");
    };

    const segarkanBaseline = () => {
      snapshot = ambilState();
      savebarEl.classList.remove("is-dirty");
      if (labelEl) labelEl.textContent = "Semua perubahan tersimpan.";
      if (batalBtn) batalBtn.classList.add("hidden");
    };

    const periksa = () => {
      if (!snapshot) return;
      const berubah = ambilState() !== snapshot;
      savebarEl.classList.toggle("is-dirty", berubah);
      if (labelEl) {
        labelEl.textContent = berubah
          ? "Ada perubahan yang belum disimpan — tekan tombol simpan."
          : "Semua perubahan tersimpan.";
      }
      if (batalBtn && berubah) batalBtn.classList.remove("hidden");
      else if (batalBtn) batalBtn.classList.add("hidden");
    };

    formEl.addEventListener("input", periksa);
    formEl.addEventListener("change", periksa);
    formEl.addEventListener("submit", () => {
      setTimeout(segarkanBaseline, 900);
    });
    setTimeout(segarkanBaseline, 1200);
    setTimeout(segarkanBaseline, 2600);
    return { segarkanBaseline, periksa };
  }

  function buatSubnav(targetId, items) {
    const nav = document.createElement("nav");
    nav.className = "adm-subnav-pills";
    nav.setAttribute("aria-label", "Navigasi bagian pengaturan");
    nav.innerHTML = items.map((it, i) => `
      <button type="button" class="adm-subnav-pill ${i === 0 ? "is-active" : ""}" data-jump-el="${esc(it.target)}">
        <span class="material-symbols-outlined text-[16px]" aria-hidden="true">${esc(it.icon)}</span>
        <span>${esc(it.label)}</span>
      </button>
    `).join("");

    nav.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-jump-el]");
      if (!btn) return;
      const sel = btn.dataset.jumpEl;
      const tujuan = document.querySelector(sel);
      if (tujuan) {
        tujuan.scrollIntoView({ behavior: "smooth", block: "start" });
        nav.querySelectorAll(".adm-subnav-pill").forEach((b) => b.classList.toggle("is-active", b === btn));
      }
    });
    const host = document.getElementById(targetId);
    if (host) host.prepend(nav);
    return nav;
  }

  // ---------- 1. STUDIO: PENDAFTARAN ANGGOTA BARU ----------
  function tingkatkanPendaftaran() {
    const panel = document.getElementById("tab-pengaturan-pendaftaran");
    const form = document.getElementById("form-pengaturan-pendaftaran");
    const selStatus = document.getElementById("pendaftaran_dibuka");
    if (!panel || !form || !selStatus || panel.dataset.studioReady) return;
    panel.dataset.studioReady = "1";

    // Tandai anchor bagian form
    const judulInput = document.getElementById("pendaftaran_judul");
    const pesanTutupInput = document.getElementById("pendaftaran_pesan_tutup");
    const fotoWajibEl = document.getElementById("pendaftaran_foto_wajib");
    if (judulInput) judulInput.closest("div")?.setAttribute("id", "anchor-pend-teks");
    if (pesanTutupInput) pesanTutupInput.closest("div")?.setAttribute("id", "anchor-pend-pesan");
    if (fotoWajibEl) fotoWajibEl.closest("div")?.setAttribute("id", "anchor-pend-foto");

    // Status Hero Visual + Toggle Switch Besar
    const hero = document.createElement("div");
    hero.id = "studio-status-pendaftaran";
    hero.className = "adm-status-hero is-closed";
    hero.innerHTML = `
      <div class="adm-status-hero__left">
        <span class="adm-status-hero__icon" aria-hidden="true">
          <span class="material-symbols-outlined text-[24px]" data-hero-ico>lock</span>
        </span>
        <div>
          <h3 class="adm-status-hero__title">
            <span data-hero-title>Pendaftaran Anggota Baru</span>
            <span class="adm-pill adm-pill--danger" data-hero-pill>Ditutup</span>
          </h3>
          <p class="adm-status-hero__desc" data-hero-desc>Formulir disembunyikan dari pengunjung. Website hanya menampilkan pesan penutupan resmi.</p>
        </div>
      </div>
      <div data-hero-switch-slot></div>
    `;
    const slotSw = hero.querySelector("[data-hero-switch-slot]");
    const sw = buatToggleSwitch(
      "studio-toggle-pendaftaran-dibuka",
      "Dibuka",
      "Ditutup",
      selStatus.value === "true",
      (buka) => {
        selStatus.value = buka ? "true" : "false";
        selStatus.dispatchEvent(new Event("change", { bubbles: true }));
        updateVisual();
      }
    );
    slotSw.appendChild(sw.wrap);

    // Live Mini Preview
    const preview = document.createElement("div");
    preview.className = "adm-mini-preview";
    preview.innerHTML = `
      <div class="adm-mini-preview__chrome">
        <span class="adm-mini-preview__dots" aria-hidden="true"><span></span><span></span><span></span></span>
        <span>Pratinjau Langsung · pendaftaran.html</span>
        <a href="../pendaftaran.html" target="_blank" rel="noopener noreferrer" class="text-[#FFDAD8] hover:underline">Buka Halaman ↗</a>
      </div>
      <div class="adm-mini-preview__body" id="studio-preview-pendaftaran"></div>
    `;

    // Pasang subnav + hero + preview di atas form
    const cardForm = form.closest(".bg-surface-container-lowest");
    if (cardForm) {
      cardForm.insertAdjacentElement("beforebegin", preview);
      preview.insertAdjacentElement("beforebegin", hero);
    }

    buatSubnav("tab-pengaturan-pendaftaran", [
      { label: "Status", icon: "toggle_on", target: "#studio-status-pendaftaran" },
      { label: "Teks Halaman", icon: "title", target: "#anchor-pend-teks" },
      { label: "Pesan Tutup", icon: "announcement", target: "#anchor-pend-pesan" },
      { label: "Pas Foto", icon: "badge", target: "#anchor-pend-foto" },
    ]);

    // Toggle switch untuk wajib upload foto
    if (fotoWajibEl) sembunyikanAsliDenganToggle(fotoWajibEl, "Wajib Unggah Foto", "Opsional");

    // Sticky Save Bar
    const submitRow = form.querySelector("button[type='submit']")?.closest("div");
    if (submitRow) {
      submitRow.className = "md:col-span-2 adm-studio-savebar";
      const info = document.createElement("span");
      info.className = "adm-dirty-indicator";
      info.innerHTML = `<span class="adm-dirty-dot" aria-hidden="true"></span><span data-dirty-text>Semua perubahan tersimpan.</span>`;
      submitRow.prepend(info);
      pasangDirtyTracker(form, submitRow, info.querySelector("[data-dirty-text]"), document.getElementById("batal-pengaturan-pendaftaran"));
    }

    function updateVisual() {
      const buka = selStatus.value === "true";
      sw.setChecked(buka);
      hero.classList.toggle("is-open", buka);
      hero.classList.toggle("is-closed", !buka);
      hero.querySelector("[data-hero-ico]").textContent = buka ? "how_to_reg" : "lock";
      const pill = hero.querySelector("[data-hero-pill]");
      pill.textContent = buka ? "Dibuka" : "Ditutup";
      pill.className = `adm-pill ${buka ? "adm-pill--success" : "adm-pill--danger"}`;
      hero.querySelector("[data-hero-desc]").textContent = buka
        ? "Formulir aktif tampil di halaman Pendaftaran Anggota dan siap menerima calon anggota baru."
        : "Formulir disembunyikan dari pengunjung. Website hanya menampilkan pesan penutupan resmi di bawah.";

      const judul = document.getElementById("pendaftaran_judul")?.value.trim() || "Pendaftaran Anggota Baru HIMPALUBI";
      const deskripsi = document.getElementById("pendaftaran_deskripsi")?.value.trim() || "Isi formulir pendaftaran untuk bergabung bersama HIMPALUBI UNIPAR Jember.";
      const pesanTutup = document.getElementById("pendaftaran_pesan_tutup")?.value.trim() || "Pendaftaran anggota baru saat ini sedang ditutup.";
      const tombol = document.getElementById("pendaftaran_tombol")?.value.trim() || "Kirim Pendaftaran";
      const prevBox = document.getElementById("studio-preview-pendaftaran");
      if (prevBox) {
        prevBox.innerHTML = `
          <div class="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <span class="adm-pill ${buka ? "adm-pill--success" : "adm-pill--danger"} mb-2">${buka ? "Pendaftaran Dibuka" : "Pendaftaran Ditutup"}</span>
              <h4 class="text-base font-bold text-on-surface m-0">${esc(judul)}</h4>
              <p class="text-xs text-secondary mt-1 m-0 max-w-xl">${esc(buka ? deskripsi : pesanTutup)}</p>
            </div>
            ${buka ? `<span class="inline-flex items-center px-4 py-2 rounded-full bg-primary text-on-primary text-xs font-semibold">${esc(tombol)}</span>` : ""}
          </div>
        `;
      }
    }

    selStatus.addEventListener("change", updateVisual);
    form.addEventListener("input", updateVisual);
    setTimeout(updateVisual, 600);
    setTimeout(updateVisual, 1800);
    updateVisual();
  }

  // ---------- 2. STUDIO: OPREC PENGURUS (3-MODE TERPADU) ----------
  function tingkatkanOprec() {
    const panel = document.getElementById("tab-oprec-pengurus");
    const formStatus = document.getElementById("form-pengaturan-oprec");
    const formKet = document.getElementById("form-ketentuan-oprec");
    const selTampil = document.getElementById("oprec_aktif");
    const selBuka = document.getElementById("ket_oprec_aktif");
    if (!panel || !formStatus || !formKet || !selTampil || !selBuka || panel.dataset.studioReady) return;
    panel.dataset.studioReady = "1";

    // Anchors untuk lompat cepat
    document.getElementById("ket_oprec_hero_judul")?.closest(".grid")?.setAttribute("id", "anchor-oprec-teks");
    document.getElementById("btn-tambah-manfaat-oprec")?.closest(".pt-4")?.setAttribute("id", "anchor-oprec-manfaat");
    document.getElementById("btn-tambah-bidang-oprec")?.closest(".pt-4")?.setAttribute("id", "anchor-oprec-bidang");
    document.getElementById("btn-tambah-field-oprec")?.closest(".pt-4")?.setAttribute("id", "anchor-oprec-form");
    document.getElementById("badge-pub-oprec")?.closest(".bg-surface-container-lowest")?.setAttribute("id", "anchor-oprec-pub");
    document.getElementById("sheets_oprec_aktif")?.closest(".bg-surface-container-lowest")?.setAttribute("id", "anchor-oprec-sheets");

    // Panel Kendali Terpadu 3-Mode (menyatukan 2 status yang membingungkan)
    const unified = document.createElement("div");
    unified.id = "studio-oprec-unified";
    unified.className = "bg-surface-container-lowest rounded-2xl p-5 sm:p-6 border border-surface-container shadow-sm";
    unified.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 class="text-lg font-bold text-on-surface m-0">Kendali Status OPREC (Terpadu)</h2>
          <p class="text-xs text-secondary m-0 mt-0.5">Cukup pilih 1 mode di bawah — tidak perlu lagi menyalakan dua dropdown terpisah.</p>
        </div>
        <span id="studio-oprec-live-pill" class="adm-pill adm-pill--neutral">Memeriksa...</span>
      </div>
      <div id="studio-oprec-conflict" class="adm-conflict-banner" hidden role="alert">
        <span class="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">warning</span>
        <div><strong>Perhatian Jadwal:</strong> Tanggal pembukaan/penutupan sudah diisi, namun status OPREC saat ini belum diatur ke <em>Tampil &amp; Dibuka</em>. Formulir tetap tersembunyi sampai Anda mengaktifkannya.</div>
      </div>
      <div class="adm-mode-grid" role="radiogroup" aria-label="Mode tampilan dan pendaftaran OPREC">
        <button type="button" class="adm-mode-card" data-oprec-mode="hidden">
          <div class="adm-mode-card__head">
            <span class="material-symbols-outlined text-[22px] text-secondary" aria-hidden="true">visibility_off</span>
            <span class="adm-pill adm-pill--neutral">Mode 1</span>
          </div>
          <span class="adm-mode-card__title">Disembunyikan dari Website</span>
          <span class="adm-mode-card__desc">Tautan menu OPREC di website disembunyikan dan formulir ditutup sepenuhnya.</span>
        </button>
        <button type="button" class="adm-mode-card" data-oprec-mode="standby">
          <div class="adm-mode-card__head">
            <span class="material-symbols-outlined text-[22px]" style="color:#B45309" aria-hidden="true">schedule</span>
            <span class="adm-pill adm-pill--warning">Mode 2</span>
          </div>
          <span class="adm-mode-card__title">Tampil, Belum Dibuka</span>
          <span class="adm-mode-card__desc">Halaman info OPREC tampil di menu website, namun formulir masih menampilkan pesan pengumuman.</span>
        </button>
        <button type="button" class="adm-mode-card" data-oprec-mode="open">
          <div class="adm-mode-card__head">
            <span class="material-symbols-outlined text-[22px]" style="color:#047857" aria-hidden="true">check_circle</span>
            <span class="adm-pill adm-pill--success">Mode 3</span>
          </div>
          <span class="adm-mode-card__title">Tampil &amp; Dibuka Penuh</span>
          <span class="adm-mode-card__desc">Menu OPREC muncul di website dan formulir aktif menerima pendaftaran calon pengurus.</span>
        </button>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-surface-container">
        <span class="text-xs text-secondary" id="studio-oprec-mode-note">Pilih mode lalu klik Terapkan Mode OPREC untuk menyimpan langsung.</span>
        <button type="button" id="btn-terapkan-mode-oprec" class="adm-btn-primary">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">bolt</span>
          <span>Terapkan Mode OPREC</span>
        </button>
      </div>
    `;

    const cardLama = formStatus.closest(".bg-surface-container-lowest");
    if (cardLama) {
      cardLama.insertAdjacentElement("beforebegin", unified);
      cardLama.style.display = "none";
    }

    buatSubnav("tab-oprec-pengurus", [
      { label: "Status 3-Mode", icon: "bolt", target: "#studio-oprec-unified" },
      { label: "Teks & Syarat", icon: "article", target: "#anchor-oprec-teks" },
      { label: "Manfaat & Tahap", icon: "timeline", target: "#anchor-oprec-manfaat" },
      { label: "Bidang / Divisi", icon: "account_tree", target: "#anchor-oprec-bidang" },
      { label: "Form Kustom", icon: "playlist_add", target: "#anchor-oprec-form" },
      { label: "Publikasi & Sheets", icon: "publish", target: "#anchor-oprec-pub" },
    ]);

    // Toggle switches untuk checkbox OPREC
    ["ket_oprec_cegah_duplikat", "ket_oprec_upload_dok", "pub_oprec_tampil_kode", "sheets_oprec_aktif"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) sembunyikanAsliDenganToggle(el, "Aktif", "Nonaktif");
    });

    // Sticky Save Bar pada form ketentuan OPREC
    const submitKet = document.getElementById("btn-simpan-ketentuan-oprec")?.closest("div");
    if (submitKet) {
      submitKet.className = "adm-studio-savebar";
      const info = document.createElement("span");
      info.className = "adm-dirty-indicator";
      info.innerHTML = `<span class="adm-dirty-dot" aria-hidden="true"></span><span data-dirty-text>Semua perubahan tersimpan.</span>`;
      submitKet.prepend(info);
      pasangDirtyTracker(formKet, submitKet, info.querySelector("[data-dirty-text]"), null);
    }

    let modeTerpilih = "hidden";
    function bacaModeDariSelect() {
      const tampil = selTampil.value === "true";
      const buka = selBuka.value === "true";
      if (!tampil) return "hidden";
      return buka ? "open" : "standby";
    }

    function renderMode(mode) {
      modeTerpilih = mode;
      unified.querySelectorAll("[data-oprec-mode]").forEach((btn) => {
        btn.classList.toggle("is-selected", btn.dataset.oprecMode === mode);
      });
      const pill = document.getElementById("studio-oprec-live-pill");
      if (pill) {
        if (mode === "open") { pill.textContent = "Tampil & Dibuka"; pill.className = "adm-pill adm-pill--success"; }
        else if (mode === "standby") { pill.textContent = "Tampil · Ditutup"; pill.className = "adm-pill adm-pill--warning"; }
        else { pill.textContent = "Disembunyikan"; pill.className = "adm-pill adm-pill--neutral"; }
      }
      const tglBuka = document.getElementById("ket_oprec_buka")?.value;
      const tglTutup = document.getElementById("ket_oprec_tutup")?.value;
      const conflict = document.getElementById("studio-oprec-conflict");
      if (conflict) conflict.hidden = !((tglBuka || tglTutup) && mode !== "open");
    }

    unified.querySelectorAll("[data-oprec-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = btn.dataset.oprecMode;
        selTampil.value = m === "hidden" ? "false" : "true";
        selBuka.value = m === "open" ? "true" : "false";
        renderMode(m);
        const note = document.getElementById("studio-oprec-mode-note");
        if (note) note.textContent = "Mode dipilih — klik Terapkan Mode OPREC untuk menyimpan kedua status sekaligus.";
      });
    });

    document.getElementById("btn-terapkan-mode-oprec")?.addEventListener("click", () => {
      formStatus.requestSubmit?.() || formStatus.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
      setTimeout(() => {
        formKet.requestSubmit?.() || formKet.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
      }, 200);
      if (typeof tampilkanToast === "function") {
        tampilkanToast(`Mode OPREC diperbarui ke: ${modeTerpilih === "open" ? "Tampil & Dibuka" : modeTerpilih === "standby" ? "Tampil (Belum Dibuka)" : "Disembunyikan"}.`, "sukses");
      }
    });

    [selTampil, selBuka, document.getElementById("ket_oprec_buka"), document.getElementById("ket_oprec_tutup")].forEach((el) => {
      el?.addEventListener("change", () => renderMode(bacaModeDariSelect()));
    });

    renderMode(bacaModeDariSelect());
    setTimeout(() => renderMode(bacaModeDariSelect()), 900);
    setTimeout(() => renderMode(bacaModeDariSelect()), 2000);
  }

  // ---------- 3. STUDIO: KEPANITIAAN (MEMPERTAHANKAN ISTILAH SIE) ----------
  function tingkatkanKepanitiaan() {
    const panel = document.getElementById("tab-pengaturan-kepanitiaan");
    const form = document.getElementById("form-ketentuan-kepanitiaan");
    const selAktif = document.getElementById("ket_panitia_aktif");
    if (!panel || !form || !selAktif || panel.dataset.studioReady) return;
    panel.dataset.studioReady = "1";

    document.getElementById("ket_panitia_hero_judul")?.closest(".grid")?.setAttribute("id", "anchor-pan-teks");
    document.getElementById("btn-tambah-kegiatan-panitia")?.closest(".pt-4")?.setAttribute("id", "anchor-pan-keg");
    document.getElementById("btn-tambah-sie-panitia")?.closest(".pt-4")?.setAttribute("id", "anchor-pan-sie");
    document.getElementById("btn-tambah-mekanisme-panitia")?.closest(".pt-4")?.setAttribute("id", "anchor-pan-alur");
    document.getElementById("btn-tambah-field-panitia")?.closest(".pt-4")?.setAttribute("id", "anchor-pan-form");
    document.getElementById("badge-pub-panitia")?.closest(".bg-surface-container-lowest")?.setAttribute("id", "anchor-pan-pub");

    const hero = document.createElement("div");
    hero.id = "studio-status-panitia";
    hero.className = "adm-status-hero is-closed";
    hero.innerHTML = `
      <div class="adm-status-hero__left">
        <span class="adm-status-hero__icon" aria-hidden="true">
          <span class="material-symbols-outlined text-[24px]" data-hero-ico>event_busy</span>
        </span>
        <div>
          <h3 class="adm-status-hero__title">
            <span>Pendaftaran Kepanitiaan</span>
            <span class="adm-pill adm-pill--danger" data-hero-pill>Nonaktif</span>
          </h3>
          <p class="adm-status-hero__desc" data-hero-desc>Formulir kepanitiaan disembunyikan. Setiap kegiatan dapat memiliki daftar <strong>Sie</strong> masing-masing.</p>
        </div>
      </div>
      <div data-hero-switch-slot></div>
    `;
    const conflict = document.createElement("div");
    conflict.id = "studio-panitia-conflict";
    conflict.className = "adm-conflict-banner";
    conflict.hidden = true;
    conflict.setAttribute("role", "alert");
    conflict.innerHTML = `
      <span class="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">warning</span>
      <div><strong>Konflik Jadwal Terdeteksi:</strong> Tanggal pembukaan/penutupan sudah diisi, namun status pendaftaran kepanitiaan masih <strong>Nonaktif</strong>. Aktifkan saklar di atas jika ingin formulir segera terbuka sesuai jadwal.</div>
    `;

    const sw = buatToggleSwitch(
      "studio-toggle-panitia-aktif",
      "Dibuka",
      "Nonaktif",
      selAktif.value === "true",
      (buka) => {
        selAktif.value = buka ? "true" : "false";
        selAktif.dispatchEvent(new Event("change", { bubbles: true }));
        updateVisual();
      }
    );
    hero.querySelector("[data-hero-switch-slot]").appendChild(sw.wrap);

    const card = form.closest(".bg-surface-container-lowest");
    if (card) {
      card.insertAdjacentElement("beforebegin", conflict);
      conflict.insertAdjacentElement("beforebegin", hero);
    }

    buatSubnav("tab-pengaturan-kepanitiaan", [
      { label: "Status & Jadwal", icon: "toggle_on", target: "#studio-status-panitia" },
      { label: "Teks Halaman", icon: "article", target: "#anchor-pan-teks" },
      { label: "Daftar Kegiatan", icon: "event", target: "#anchor-pan-keg" },
      { label: "Daftar Sie", icon: "groups", target: "#anchor-pan-sie" },
      { label: "Alur & Syarat", icon: "timeline", target: "#anchor-pan-alur" },
      { label: "Form Kustom", icon: "playlist_add", target: "#anchor-pan-form" },
      { label: "Publikasi", icon: "publish", target: "#anchor-pan-pub" },
    ]);

    ["ket_panitia_cegah_duplikat", "ket_panitia_upload_dok", "pub_panitia_tampil_kode", "sheets_panitia_aktif"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) sembunyikanAsliDenganToggle(el, "Aktif", "Nonaktif");
    });

    const submitRow = document.getElementById("btn-simpan-ketentuan-panitia")?.closest("div");
    if (submitRow) {
      submitRow.className = "adm-studio-savebar";
      const info = document.createElement("span");
      info.className = "adm-dirty-indicator";
      info.innerHTML = `<span class="adm-dirty-dot" aria-hidden="true"></span><span data-dirty-text>Semua perubahan tersimpan.</span>`;
      submitRow.prepend(info);
      pasangDirtyTracker(form, submitRow, info.querySelector("[data-dirty-text]"), null);
    }

    function updateVisual() {
      const buka = selAktif.value === "true";
      sw.setChecked(buka);
      hero.classList.toggle("is-open", buka);
      hero.classList.toggle("is-closed", !buka);
      hero.querySelector("[data-hero-ico]").textContent = buka ? "event_available" : "event_busy";
      const pill = hero.querySelector("[data-hero-pill]");
      pill.textContent = buka ? "Dibuka" : "Nonaktif";
      pill.className = `adm-pill ${buka ? "adm-pill--success" : "adm-pill--danger"}`;
      hero.querySelector("[data-hero-desc]").innerHTML = buka
        ? "Pendaftaran kepanitiaan aktif! Calon panitia dapat memilih kegiatan dan <strong>Sie</strong> yang tersedia."
        : "Formulir kepanitiaan disembunyikan. Setiap kegiatan tetap menyimpan daftar <strong>Sie</strong> masing-masing.";

      const tglBuka = document.getElementById("ket_panitia_buka")?.value;
      const tglTutup = document.getElementById("ket_panitia_tutup")?.value;
      conflict.hidden = !((tglBuka || tglTutup) && !buka);
    }

    [selAktif, document.getElementById("ket_panitia_buka"), document.getElementById("ket_panitia_tutup")].forEach((el) => {
      el?.addEventListener("change", updateVisual);
    });
    updateVisual();
    setTimeout(updateVisual, 900);
    setTimeout(updateVisual, 2000);
  }

  // ---------- 4. STUDIO: PENGATURAN WEBSITE & HUB SISTEM ----------
  function tingkatkanPengaturanWebsite() {
    const sec = document.getElementById("kelola-pengaturan");
    const form = document.getElementById("form-pengaturan");
    if (!sec || !form || sec.dataset.studioReady) return;
    sec.dataset.studioReady = "1";

    // Tambahkan tautan pratinjau langsung di tiap kartu pengaturan
    const links = {
      "set-beranda": { href: "../index.html", label: "Lihat Beranda" },
      "set-tentang": { href: "../tentang.html", label: "Lihat Tentang" },
      "set-layanan": { href: "../kegiatan.html", label: "Lihat Kegiatan" },
      "set-kontak": { href: "../kontak.html", label: "Lihat Kontak" },
    };
    Object.entries(links).forEach(([id, info]) => {
      const legend = document.querySelector(`#${id} > .set-legend`);
      if (!legend) return;
      const a = document.createElement("a");
      a.href = info.href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.className = "adm-card-preview-link";
      a.innerHTML = `<span class="material-symbols-outlined text-[15px]" aria-hidden="true">open_in_new</span><span>${esc(info.label)}</span>`;
      legend.appendChild(a);
    });

    // Live Mini Preview di dalam kartu Beranda
    const cardBeranda = document.getElementById("set-beranda");
    if (cardBeranda) {
      const prev = document.createElement("div");
      prev.className = "adm-mini-preview";
      prev.style.marginTop = "1rem";
      prev.style.marginBottom = "0";
      prev.innerHTML = `
        <div class="adm-mini-preview__chrome">
          <span class="adm-mini-preview__dots" aria-hidden="true"><span></span><span></span><span></span></span>
          <span>Pratinjau Kartu Beranda</span>
          <span>Live</span>
        </div>
        <div class="adm-mini-preview__body" id="studio-preview-beranda"></div>
      `;
      cardBeranda.appendChild(prev);

      const renderPrev = () => {
        const box = document.getElementById("studio-preview-beranda");
        if (!box) return;
        const akr = document.getElementById("akreditasi_label")?.value.trim();
        const akrPer = document.getElementById("akreditasi_periode")?.value.trim();
        const per = document.getElementById("periode_kepengurusan")?.value.trim() || "Periode Berjalan";
        const hero = document.getElementById("tagline_hero")?.value.trim() || "Slogan hero beranda akan tampil di sini";
        const ticker = document.getElementById("teks_berjalan")?.value.trim();
        box.innerHTML = `
          <div class="flex flex-wrap items-center gap-2 mb-2">
            <span class="adm-pill adm-pill--brand">${esc(per)}</span>
            ${akr ? `<span class="adm-pill adm-pill--success">${esc(akr)}${akrPer ? " · " + esc(akrPer) : ""}</span>` : ""}
          </div>
          <p class="text-sm font-bold text-on-surface m-0">${esc(hero)}</p>
          ${ticker ? `<p class="text-xs text-primary mt-2 m-0 px-3 py-1.5 rounded-lg bg-[#FFDAD8]/50"><strong>Warta:</strong> ${esc(ticker)}</p>` : ""}
        `;
      };
      form.addEventListener("input", renderPrev);
      setTimeout(renderPrev, 900);
      setTimeout(renderPrev, 2000);
      renderPrev();
    }

    // Upgrade sticky savebar dengan indikator perubahan belum disimpan
    const savebar = form.querySelector(".set-savebar");
    const note = savebar?.querySelector(".set-savebar-note");
    if (savebar && note) {
      note.className = "adm-dirty-indicator";
      note.innerHTML = `<span class="adm-dirty-dot" aria-hidden="true"></span><span data-dirty-text>Semua perubahan tersimpan.</span>`;
      pasangDirtyTracker(form, savebar, note.querySelector("[data-dirty-text]"), document.getElementById("batal-pengaturan"));
    }

    // Tambahkan Hub Pusat Pengaturan Sistem (Admin 2.0) di bawah form
    const mainWrap = sec.querySelector(".set-main") || sec;
    const hub = document.createElement("div");
    hub.className = "mt-6";
    hub.innerHTML = `
      <h2 class="text-base font-bold text-on-surface m-0 mb-1">Pusat Pengaturan Sistem Terpadu</h2>
      <p class="text-xs text-secondary m-0 mb-3">Akses cepat ke pengaturan akun, hak akses, komunikasi internal, keamanan, dan panduan pengurus.</p>
      <div class="adm-settings-hub">
        <a href="#kelola-admin" data-section="kelola-admin" class="adm-hub-card">
          <span class="adm-hub-card__ico"><span class="material-symbols-outlined" aria-hidden="true">admin_panel_settings</span></span>
          <span><strong>Akun &amp; Hak Akses (RBAC)</strong><small>Undang admin baru, atur peran &amp; matriks izin.</small></span>
        </a>
        <a href="#chat-admin" data-section="chat-admin" class="adm-hub-card">
          <span class="adm-hub-card__ico"><span class="material-symbols-outlined" aria-hidden="true">forum</span></span>
          <span><strong>Komunikasi Antar-Admin</strong><small>Chat realtime grup, DM, dan lampiran privat.</small></span>
        </a>
        <a href="#pengumuman-internal" data-section="pengumuman-internal" class="adm-hub-card">
          <span class="adm-hub-card__ico"><span class="material-symbols-outlined" aria-hidden="true">campaign</span></span>
          <span><strong>Pengumuman Internal</strong><small>Papan keputusan resmi dan status terbaca.</small></span>
        </a>
        <a href="#audit-log" data-section="audit-log" class="adm-hub-card">
          <span class="adm-hub-card__ico"><span class="material-symbols-outlined" aria-hidden="true">history</span></span>
          <span><strong>Keamanan &amp; Audit Log</strong><small>Jejak aktivitas perubahan lintas modul admin.</small></span>
        </a>
        <a href="#diagnostik-sistem" data-section="diagnostik-sistem" class="adm-hub-card">
          <span class="adm-hub-card__ico"><span class="material-symbols-outlined" aria-hidden="true">monitoring</span></span>
          <span><strong>Diagnostik Sistem</strong><small>Cek kesehatan tabel Supabase tahap terbaru.</small></span>
        </a>
        <a href="#handbook-admin" data-section="handbook-admin" class="adm-hub-card">
          <span class="adm-hub-card__ico"><span class="material-symbols-outlined" aria-hidden="true">menu_book</span></span>
          <span><strong>Buku Panduan &amp; PPT</strong><small>Handbook digital 14 bab &amp; file PPT siap unduh.</small></span>
        </a>
      </div>
    `;
    mainWrap.appendChild(hub);
  }

  function inisialisasi() {
    try { tingkatkanPendaftaran(); } catch (e) { console.warn("Studio pendaftaran:", e); }
    try { tingkatkanOprec(); } catch (e) { console.warn("Studio OPREC:", e); }
    try { tingkatkanKepanitiaan(); } catch (e) { console.warn("Studio kepanitiaan:", e); }
    try { tingkatkanPengaturanWebsite(); } catch (e) { console.warn("Studio pengaturan:", e); }
  }

  global.HimpalubiStudio = { inisialisasi };
})(window);
