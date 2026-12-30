// =========================================================
// HIMPALUBI ADMIN 2.1 — PANDUAN RAMAH PEMULA & PENYEDERHANA
// Tujuan: membuat seluruh fitur admin langsung dipahami
// pengurus baru dalam 5 detik tanpa mengubah kontrak lama:
//   1. Kartu "Cara Pakai Halaman Ini" (3 langkah + tautan bab)
//   2. Papan "Tugas Hari Ini" di Dashboard Ringkasan
//   3. Akordeon bernomor pada form OPREC & Kepanitiaan
//   4. Tombol "Sembunyikan / Tampilkan Formulir" di semua CRUD
//   5. Menyembunyikan detail teknis SQL di balik klik opsional
// =========================================================
(function (global) {
  "use strict";

  const KUNCI_TUTUP_PANDUAN = "himpalubi_panduan_tutup_v1";

  const PANDUAN_HALAMAN = {
    "kelola-konten": {
      bab: 5,
      fungsi: "Tempat menulis berita, mencatat agenda kegiatan, dan memperbarui program kerja organisasi.",
      langkah: [
        "Pilih tab di atas: Berita, Kegiatan, atau Program Kerja.",
        "Isi judul, isi tulisan, tanggal, dan foto bila ada (bisa simpan sebagai Draft dulu).",
        "Tekan tombol Simpan. Gunakan ikon pensil pada daftar di bawah jika ingin mengedit.",
      ],
    },
    "kelola-galeri": {
      bab: 6,
      fungsi: "Kumpulan foto dokumentasi resmi yang tampil pada halaman Galeri website.",
      langkah: [
        "Siapkan foto yang tajam dan terang (format JPG/PNG/WEBP, maks. 5 MB).",
        "Isi judul kegiatan & tanggal pelaksanaan dengan jelas.",
        "Unggah foto dan tekan Simpan. Foto lama bisa diubah atau dihapus kapan saja.",
      ],
    },
    "kelola-anggota": {
      bab: 9,
      fungsi: "Buku induk seluruh anggota HIMPALUBI lengkap dengan NIM, angkatan, dan cadangan Excel.",
      langkah: [
        "Isi NIM dengan lengkap agar satu orang tidak tercatat dua kali.",
        "Gunakan kotak cari di atas tabel untuk menemukan anggota dengan cepat.",
        "Rutin unduh Excel (.xlsx) sebagai arsip cadangan bulanan.",
      ],
    },
    "kelola-struktur": {
      bab: 9,
      fungsi: "Mengatur siapa saja pengurus aktif, jabatan, divisi, dan urutan tampil di website.",
      langkah: [
        "Pilih periode kepengurusan yang sedang berjalan.",
        "Tambahkan nama, jabatan, divisi, dan foto profil rapi.",
        "Atur urutan tampil agar susunan bagan pengurus terlihat proporsional.",
      ],
    },
    "kelola-pendaftaran": {
      bab: 8,
      fungsi: "Jalur 1 dari 3 — khusus mengelola mahasiswa yang mendaftar menjadi Anggota Baru.",
      langkah: [
        "Tab 'Daftar Pendaftar': cek berkas, ubah status Diterima/Ditolak, dan ekspor Excel.",
        "Tab 'Pengaturan Halaman': cukup geser saklar Buka/Tutup untuk membuka formulir.",
        "Lihat kotak Pratinjau Langsung untuk memastikan pesan yang dibaca pengunjung sudah tepat.",
      ],
    },
    "kelola-oprec": {
      bab: 8,
      fungsi: "Jalur 2 dari 3 — khusus seleksi calon pengurus baru (terpisah dari Anggota Baru).",
      langkah: [
        "Di tab Pengaturan, pilih 1 dari 3 Mode OPREC lalu tekan 'Terapkan Mode OPREC'.",
        "Buka langkah 2 sampai 6 hanya saat perlu mengubah teks, bidang, atau form tambahan.",
        "Saat memindahkan divisi pendaftar, tulis alasannya agar riwayat seleksi tetap transparan.",
      ],
    },
    "kelola-kepanitiaan": {
      bab: 8,
      fungsi: "Jalur 3 dari 3 — mengelola calon panitia event berdasarkan kegiatan dan masing-masing Sie.",
      langkah: [
        "Kelompokkan peserta memakai tombol nama kegiatan agar data antar event tidak tercampur.",
        "Di tab Pengaturan, nyalakan saklar Dibuka jika sudah siap menerima pendaftar.",
        "Pastikan setiap kegiatan punya daftar Sie sendiri sebelum diumumkan.",
      ],
    },
    "kelola-aspirasi": {
      bab: 10,
      fungsi: "Kotak masuk pesan, kritik, dan saran dari mahasiswa untuk ditindaklanjuti pengurus.",
      langkah: [
        "Cek pesan baru minimal 2–3 kali setiap minggu (lihat angka merah di menu samping).",
        "Baca pesan lalu perbarui status tindak lanjutnya.",
        "Jaga kerahasiaan pengirim bila pesan bersifat pribadi/sensitif.",
      ],
    },
    "kelola-faq": {
      bab: 7,
      fungsi: "Daftar pertanyaan yang paling sering diajukan agar mahasiswa mendapat jawaban instan.",
      langkah: [
        "Tulis pertanyaan singkat persis seperti yang sering ditanyakan mahasiswa.",
        "Berikan jawaban padat, jelas, dan ramah dalam 1–3 kalimat.",
        "Urutkan pertanyaan paling penting di posisi teratas.",
      ],
    },
    "kelola-testimoni": {
      bab: 7,
      fungsi: "Menampilkan kesan dan pesan positif dari mahasiswa, alumni, atau mitra kegiatan.",
      langkah: [
        "Pastikan pemilik testimoni sudah setuju nama/fotonya ditampilkan.",
        "Isi nama, peran/angkatan, dan kutipan singkatnya.",
        "Tekan Simpan untuk langsung memperbarui tampilan website.",
      ],
    },
    "kelola-mitra": {
      bab: 12,
      fungsi: "Direktori HMPS/HMP, UKM, lokasi kampus, dan tautan resmi organisasi.",
      langkah: [
        "Pilih jenis entri (HMPS & HMP, UKM, Lokasi, atau Tautan Kampus).",
        "Pastikan tautan Instagram/web diawali https:// dan masih aktif.",
        "Centang 'Tampilkan di website' bila data sudah siap dilihat publik.",
      ],
    },
    "kelola-lomba": {
      bab: 7,
      fungsi: "Berbagi info lomba lengkap dengan tautan juknis Google Drive dan Google Form.",
      langkah: [
        "Tambahkan judul dan jadwal lomba utama lalu tekan Simpan.",
        "Klik tombol 'Kategori' pada daftar lomba untuk menambah cabang & tautan juknis.",
        "Pastikan file Drive diatur 'Siapa saja yang memiliki link' — jangan bagikan Sheet jawaban!",
      ],
    },
    "kelola-pengaturan": {
      bab: 12,
      fungsi: "Pusat mengubah identitas, visi-misi, slogan beranda, kontak, dan tautan sosial website.",
      langkah: [
        "Pilih kelompok pengaturan di menu sebelah kiri (Identitas, Beranda, Tentang, Kontak).",
        "Cek pratinjau langsung di layar atau klik 'Lihat Beranda' untuk memastikan hasil.",
        "Tekan 'Simpan pengaturan' di bilah bawah sebelum berpindah halaman.",
      ],
    },
    "chat-admin": {
      bab: 11,
      fungsi: "Ruang obrolan langsung khusus sesama pengurus (grup divisi maupun pesan pribadi).",
      langkah: [
        "Pilih ruang 'Umum Pengurus' di kiri atau tekan 'Ruang / DM Baru' untuk chat pribadi.",
        "Ketik pesan lalu tekan Enter untuk mengirim; pakai ikon klip untuk melampirkan berkas.",
        "Untuk keputusan penting rapat, tulis di menu Pengumuman Internal agar tidak tenggelam.",
      ],
    },
    "pengumuman-internal": {
      bab: 11,
      fungsi: "Papan pengumuman resmi untuk semua pengurus agar keputusan penting mudah ditemukan.",
      langkah: [
        "Tulis judul yang jelas dan pilih prioritas (Informasi / Penting / Mendesak).",
        "Centang 'Sematkan di bagian atas' bila pesan wajib dibaca seluruh pengurus.",
        "Tekan 'Tandai Sudah Dibaca' setelah memahami setiap pengumuman.",
      ],
    },
    "handbook-admin": {
      bab: 1,
      fungsi: "Buku panduan lengkap 14 bab dan file PPT siap unduh untuk pergantian kepengurusan.",
      langkah: [
        "Gunakan kotak cari di kiri untuk langsung menemukan tutorial yang dibutuhkan.",
        "Klik bab mana saja untuk membaca — progres baca Anda tersimpan otomatis.",
        "Tekan 'Unduh PPT Handbook' untuk dibagikan saat rapat pengurus baru.",
      ],
    },
    "audit-log": {
      bab: 13,
      fungsi: "Catatan otomatis siapa melakukan perubahan penting di website (khusus pengawasan).",
      langkah: [
        "Pilih filter modul jika hanya ingin melihat aktivitas bagian tertentu.",
        "Ketik nama admin atau kata kunci di kotak pencarian.",
        "Gunakan catatan ini saat menelusuri perubahan data atau pemindahan divisi.",
      ],
    },
    "diagnostik-sistem": {
      bab: 13,
      fungsi: "Alat pengecek apakah fitur database terbaru sudah menyala dengan benar.",
      langkah: [
        "Lihat daftar kartu status di bawah: hijau berarti aktif dan siap dipakai.",
        "Bila ada kartu berwarna kuning, minta Admin Utama menjalankan pembaruan database.",
        "Klik 'Cek Ulang Status' setelah pembaruan selesai.",
      ],
    },
    "kelola-admin": {
      bab: 3,
      fungsi: "Khusus Admin Utama: mengundang pengurus baru dan mengatur siapa boleh mengubah apa.",
      langkah: [
        "Masukkan email pengurus baru lalu pilih peran yang sesuai tugasnya.",
        "Berikan kode undangan agar ia bisa membuat akun sendiri di halaman daftar.",
        "Saat pergantian periode, turunkan atau cabut akses pengurus yang sudah selesai bertugas.",
      ],
    },
  };

  function esc(val) {
    if (typeof escapeHtml === "function") return escapeHtml(String(val ?? ""));
    return String(val ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function bacaStatusTutup() {
    try {
      const raw = localStorage.getItem(KUNCI_TUTUP_PANDUAN);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  function simpanStatusTutup(peta) {
    try {
      localStorage.setItem(KUNCI_TUTUP_PANDUAN, JSON.stringify(peta));
    } catch {}
  }

  // ---------- 1. Kartu "Cara Pakai Halaman Ini" di SEMUA halaman ----------
  function pasangPanduanHalaman() {
    const statusTutup = bacaStatusTutup();

    Object.entries(PANDUAN_HALAMAN).forEach(([id, info]) => {
      const sec = document.getElementById(id);
      if (!sec || sec.querySelector(".adm-guide-card")) return;

      const hero = sec.querySelector(":scope > .mb-6, :scope > .mb-5");
      if (!hero) return;

      const card = document.createElement("aside");
      card.className = `adm-guide-card${statusTutup[id] ? " is-collapsed" : ""}`;
      card.setAttribute("aria-label", "Panduan singkat penggunaan halaman");
      card.innerHTML = `
        <div class="adm-guide-card__head">
          <div class="adm-guide-card__title">
            <span class="material-symbols-outlined" aria-hidden="true">help</span>
            <span>Cara Pakai Halaman Ini</span>
          </div>
          <div class="adm-guide-card__actions">
            <button type="button" class="adm-guide-btn" data-buka-bab="${info.bab}">
              <span class="material-symbols-outlined text-[15px]" aria-hidden="true">menu_book</span>
              <span>Bab ${info.bab}</span>
            </button>
            <button type="button" class="adm-guide-btn" data-toggle-guide="${id}">
              <span>${statusTutup[id] ? "Tampilkan Panduan" : "Sembunyikan"}</span>
            </button>
          </div>
        </div>
        <div class="adm-guide-card__body">
          <p class="text-xs text-secondary m-0">${esc(info.fungsi)}</p>
          <ol class="adm-guide-steps">
            ${info.langkah.map((txt, idx) => `
              <li class="adm-guide-step">
                <span class="adm-guide-step__num">${idx + 1}</span>
                <span>${esc(txt)}</span>
              </li>
            `).join("")}
          </ol>
        </div>
      `;

      hero.insertAdjacentElement("afterend", card);

      card.querySelector("[data-toggle-guide]")?.addEventListener("click", (e) => {
        const collapsed = card.classList.toggle("is-collapsed");
        e.currentTarget.querySelector("span").textContent = collapsed ? "Tampilkan Panduan" : "Sembunyikan";
        const peta = bacaStatusTutup();
        peta[id] = collapsed;
        simpanStatusTutup(peta);
      });

      card.querySelector("[data-buka-bab]")?.addEventListener("click", () => {
        if (typeof tampilkanBagianAdmin === "function") tampilkanBagianAdmin("handbook-admin");
        if (global.HimpalubiHandbook && typeof global.HimpalubiHandbook.bukaBab === "function") {
          setTimeout(() => global.HimpalubiHandbook.bukaBab(info.bab), 150);
        }
      });
    });
  }

  // ---------- 2. Papan "Mulai dari Sini (Tugas Hari Ini)" di Dashboard ----------
  function pasangTugasHariIni() {
    const ringkasan = document.getElementById("ringkasan");
    const statGrid = ringkasan?.querySelector(".admin-stat-grid");
    if (!ringkasan || !statGrid || document.getElementById("adm-today-board")) return;

    const board = document.createElement("section");
    board.id = "adm-today-board";
    board.className = "adm-today-card";
    board.setAttribute("aria-label", "Tugas cepat pengurus hari ini");
    board.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-base font-bold text-on-surface m-0">Bingung Mulai dari Mana? Ini Tugas Prioritas Anda</h2>
          <p class="text-xs text-secondary m-0 mt-0.5">Klik salah satu kartu di bawah untuk langsung mengerjakan tugas paling sering dilakukan pengurus.</p>
        </div>
        <a href="#handbook-admin" data-section="handbook-admin" class="adm-guide-btn no-underline">
          <span class="material-symbols-outlined text-[15px]" aria-hidden="true">menu_book</span>
          <span>Buka Panduan Lengkap</span>
        </a>
      </div>
      <div class="adm-today-grid" id="adm-today-grid">
        <a href="#kelola-pendaftaran" data-section="kelola-pendaftaran" data-open-tab="tab-daftar-pendaftar" class="adm-today-item">
          <span class="adm-today-item__ico"><span class="material-symbols-outlined text-[20px]" aria-hidden="true">how_to_reg</span></span>
          <span><strong>Cek Pendaftar Baru</strong><small id="today-pendaftar-sub">Periksa calon anggota yang menunggu.</small></span>
        </a>
        <a href="#kelola-aspirasi" data-section="kelola-aspirasi" class="adm-today-item">
          <span class="adm-today-item__ico"><span class="material-symbols-outlined text-[20px]" aria-hidden="true">forum</span></span>
          <span><strong>Baca Aspirasi Masuk</strong><small id="today-aspirasi-sub">Tanggapi pesan dari mahasiswa.</small></span>
        </a>
        <a href="#kelola-konten" data-section="kelola-konten" data-open-tab="tab-berita" class="adm-today-item">
          <span class="adm-today-item__ico"><span class="material-symbols-outlined text-[20px]" aria-hidden="true">edit_note</span></span>
          <span><strong>Terbitkan Berita / Kegiatan</strong><small>Bagikan dokumentasi kegiatan terbaru.</small></span>
        </a>
        <a href="#chat-admin" data-section="chat-admin" class="adm-today-item">
          <span class="adm-today-item__ico"><span class="material-symbols-outlined text-[20px]" aria-hidden="true">chat</span></span>
          <span><strong>Koordinasi Pengurus</strong><small>Buka obrolan &amp; pengumuman internal.</small></span>
        </a>
      </div>
    `;
    statGrid.insertAdjacentElement("beforebegin", board);

    const segarkan = () => {
      const pend = document.getElementById("jumlah-pendaftar")?.textContent?.trim();
      const asp = document.getElementById("jumlah-aspirasi-baru")?.textContent?.trim();
      const subPend = document.getElementById("today-pendaftar-sub");
      const subAsp = document.getElementById("today-aspirasi-sub");
      if (subPend && pend && /^\d+$/.test(pend)) {
        subPend.textContent = Number(pend) > 0
          ? `Ada ${pend} pendaftar menunggu verifikasi Anda.`
          : "Semua pendaftar sudah diperiksa.";
      }
      if (subAsp && asp && /^\d+$/.test(asp)) {
        subAsp.textContent = Number(asp) > 0
          ? `Ada ${asp} aspirasi baru belum ditangani.`
          : "Tidak ada aspirasi baru yang tertumpuk.";
      }
    };
    setTimeout(segarkan, 1200);
    setTimeout(segarkan, 2800);

    board.addEventListener("click", (e) => {
      const link = e.target.closest("a[data-section]");
      if (!link) return;
      if (typeof tampilkanBagianAdmin === "function") {
        e.preventDefault();
        const secId = link.dataset.section;
        const tabId = link.dataset.openTab || undefined;
        tampilkanBagianAdmin(secId, tabId);
        if (history.replaceState) history.replaceState(null, "", `#${secId}`);
      }
    });
  }

  // ---------- 3. Lipat Form Panjang Jadi Akordeon Bernomor ----------
  function bungkusDalamAkordeon(elemen, nomor, judul, subjudul, terbukaAwal = false) {
    if (!elemen || elemen.closest(".adm-step-fold")) return null;
    const details = document.createElement("details");
    details.className = "adm-step-fold";
    if (terbukaAwal) details.open = true;

    const summary = document.createElement("summary");
    summary.innerHTML = `
      <div class="adm-step-fold__lead">
        <span class="adm-step-fold__badge">${esc(nomor)}</span>
        <span>
          <span class="adm-step-fold__title">${esc(judul)}</span>
          <span class="adm-step-fold__sub">${esc(subjudul)}</span>
        </span>
      </div>
      <span class="material-symbols-outlined adm-step-fold__chev" aria-hidden="true">expand_more</span>
    `;
    const body = document.createElement("div");
    body.className = "adm-step-fold__body";

    elemen.parentNode.insertBefore(details, elemen);
    body.appendChild(elemen);
    details.appendChild(summary);
    details.appendChild(body);
    return details;
  }

  function ringkasHalamanRekrutmen() {
    // OPREC Pengurus — pisahkan bagian panjang menjadi kartu lipat bernomor
    const formOprec = document.getElementById("form-ketentuan-oprec");
    if (formOprec && !formOprec.dataset.folded) {
      formOprec.dataset.folded = "1";
      bungkusDalamAkordeon(
        document.getElementById("anchor-oprec-teks"),
        "2",
        "Judul & Informasi Umum OPREC",
        "Isi nama periode, judul utama, deskripsi singkat, dan jadwal (opsional)",
        false
      );
      bungkusDalamAkordeon(
        document.getElementById("anchor-oprec-manfaat"),
        "3",
        "Tujuan & Manfaat Menjadi Pengurus",
        "Tambahkan poin keunggulan bila ingin ditampilkan",
        false
      );
      bungkusDalamAkordeon(
        document.getElementById("anchor-oprec-bidang"),
        "4",
        "Daftar Bidang / Divisi Kepengurusan",
        "Lengkapi deskripsi 7 bidang resmi atau tambah bidang baru",
        false
      );
      bungkusDalamAkordeon(
        document.getElementById("anchor-oprec-form"),
        "5",
        "Pertanyaan Tambahan Formulir (Opsional)",
        "Tambahkan kolom pertanyaan khusus selain biodata standar",
        false
      );
      bungkusDalamAkordeon(
        document.getElementById("anchor-oprec-pub"),
        "6",
        "Pengumuman Hasil Kelulusan (Publikasi)",
        "Atur kapan hasil seleksi boleh dilihat publik",
        false
      );
      bungkusDalamAkordeon(
        document.getElementById("anchor-oprec-sheets"),
        "7",
        "Cadangan Otomatis ke Google Sheets (Teknis)",
        "Opsional — biasanya hanya perlu diatur sekali oleh Admin Utama",
        false
      );
    }

    // Kepanitiaan — pisahkan bagian panjang menjadi kartu lipat bernomor
    const formPan = document.getElementById("form-ketentuan-kepanitiaan");
    if (formPan && !formPan.dataset.folded) {
      formPan.dataset.folded = "1";
      bungkusDalamAkordeon(
        document.getElementById("anchor-pan-teks"),
        "2",
        "Judul & Deskripsi Halaman Kepanitiaan",
        "Teks utama yang muncul di bagian atas halaman pendaftaran panitia",
        false
      );
      bungkusDalamAkordeon(
        document.getElementById("anchor-pan-keg"),
        "3",
        "Daftar Kegiatan yang Membuka Panitia",
        "Tambahkan nama event & jadwal masing-masing kegiatan",
        true
      );
      bungkusDalamAkordeon(
        document.getElementById("anchor-pan-sie"),
        "4",
        "Daftar Sie Kepanitiaan & Tugas",
        "Jelaskan tanggung jawab tiap Sie agar pendaftar tidak salah pilih",
        false
      );
      bungkusDalamAkordeon(
        document.getElementById("anchor-pan-alur"),
        "5",
        "Alur & Mekanisme Seleksi Panitia",
        "Urutan langkah dari mendaftar hingga rapat perdana",
        false
      );
      bungkusDalamAkordeon(
        document.getElementById("anchor-pan-form"),
        "6",
        "Pertanyaan Tambahan Formulir (Opsional)",
        "Kolom tambahan khusus panitia jika dibutuhkan",
        false
      );
      bungkusDalamAkordeon(
        document.getElementById("anchor-pan-pub"),
        "7",
        "Pengumuman Hasil & Cadangan Google Sheets",
        "Publikasikan daftar panitia diterima setelah seleksi selesai",
        false
      );
    }

    // Pastikan tombol lompat cepat (.adm-subnav-pills) membuka akordeon tujuan sebelum scroll
    if (!document.documentElement.dataset.guidedPillHook) {
      document.documentElement.dataset.guidedPillHook = "1";
      document.addEventListener("click", (e) => {
        const btn = e.target.closest(".adm-subnav-pills [data-jump-el]");
        if (!btn) return;
        const sel = btn.dataset.jumpEl;
        if (!sel) return;
        const tujuan = document.querySelector(sel);
        const fold = tujuan?.closest("details.adm-step-fold");
        if (fold && !fold.open) fold.open = true;
      }, true);
    }
  }

  // ---------- 4. Tombol Lipat / Buka Formulir di Semua Halaman CRUD ----------
  function pasangToggleFormCrud() {
    const daftarForm = [
      { id: "form-berita", label: "Tambah Berita Baru" },
      { id: "form-kegiatan", label: "Tambah Kegiatan Baru" },
      { id: "form-program", label: "Tambah Program Kerja" },
      { id: "form-galeri", label: "Unggah Foto Baru" },
      { id: "form-anggota", label: "Tambah Anggota" },
      { id: "form-faq", label: "Tambah Tanya Jawab" },
      { id: "form-testimoni", label: "Tambah Testimoni" },
      { id: "form-lomba", label: "Tambah Lomba Baru" },
    ];

    daftarForm.forEach(({ id, label }) => {
      const form = document.getElementById(id);
      if (!form || form.dataset.collapseReady) return;
      form.dataset.collapseReady = "1";
      const card = form.closest(".bg-surface-container-lowest, .set-card");
      if (!card) return;

      const heading = card.querySelector("h2, .set-legend");
      if (!heading) return;

      card.classList.add("adm-form-collapsible");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "adm-guide-btn";
      btn.innerHTML = `<span class="material-symbols-outlined text-[15px]" aria-hidden="true">unfold_less</span><span>Tutup Formulir</span>`;
      const row = document.createElement("div");
      row.className = "adm-form-toggle-bar mb-3";
      heading.parentNode.insertBefore(row, heading);
      row.appendChild(heading);
      row.appendChild(btn);

      // Hilangkan margin bawah duplikat dari heading jika ada
      if (heading.classList.contains("mb-4")) heading.classList.remove("mb-4");

      btn.addEventListener("click", () => {
        const hidden = card.classList.toggle("is-form-hidden");
        btn.innerHTML = hidden
          ? `<span class="material-symbols-outlined text-[15px]" aria-hidden="true">add</span><span>Buka Formulir (${esc(label)})</span>`
          : `<span class="material-symbols-outlined text-[15px]" aria-hidden="true">unfold_less</span><span>Tutup Formulir</span>`;
      });

      // Otomatis buka lagi jika tombol edit di tabel membuka form
      const batal = card.querySelector("[id^='batal-']");
      if (batal) {
        const obs = new MutationObserver(() => {
          if (!batal.classList.contains("hidden") && card.classList.contains("is-form-hidden")) {
            card.classList.remove("is-form-hidden");
            btn.innerHTML = `<span class="material-symbols-outlined text-[15px]" aria-hidden="true">unfold_less</span><span>Tutup Formulir</span>`;
          }
        });
        obs.observe(batal, { attributes: true, attributeFilter: ["class"] });
      }
    });
  }

  // ---------- 5. Rapikan Pesan Teknis SQL Agar Pengurus Tidak Panik ----------
  function sederhanakanPesanSql() {
    const selectors = [
      "#pendaftaran-info-sql",
      "#pendaftaran-info-sql-t28",
      "#oprec-info-sql",
      "#oprec-tabel-info-sql",
      "#oprec-dinamis-info-sql",
      "#kepanitiaan-tabel-info-sql",
      "#panitia-dinamis-info-sql",
      "#mitra-info-sql",
      "#lomba-info-sql",
      "#banner-chat-migrasi",
      "#banner-ann-migrasi",
      "#banner-handbook-migrasi",
      "#banner-audit-migrasi",
    ];
    selectors.forEach((sel) => {
      const el = document.querySelector(sel);
      if (!el || el.dataset.simplifiedSql) return;
      el.dataset.simplifiedSql = "1";
      const asli = el.innerHTML;
      if (!/\.sql|migrasi_/i.test(asli)) return;
      const codeMatch = asli.match(/sql\/[a-z0-9_.-]+\.sql/i);
      el.innerHTML = `
        <div class="flex flex-col gap-1">
          <strong>Fitur ini perlu diaktifkan sekali oleh Admin Utama.</strong>
          <span class="text-xs">Data yang sudah ada tetap aman. Hubungi pengelola teknis website jika Anda membutuhkan fitur ini sekarang.</span>
          ${codeMatch ? `<details class="adm-tech-note"><summary>Detail teknis (untuk pengelola)</summary><div>File aktivasi database: <code>${esc(codeMatch[0])}</code></div></details>` : ""}
        </div>
      `;
    });
  }

  function inisialisasi() {
    try { pasangPanduanHalaman(); } catch (e) { console.warn("Panduan halaman:", e); }
    try { pasangTugasHariIni(); } catch (e) { console.warn("Tugas hari ini:", e); }
    try { ringkasHalamanRekrutmen(); } catch (e) { console.warn("Ringkas rekrutmen:", e); }
    try { pasangToggleFormCrud(); } catch (e) { console.warn("Toggle form CRUD:", e); }
    try { sederhanakanPesanSql(); } catch (e) { console.warn("Sederhana SQL:", e); }
  }

  global.HimpalubiGuided = { inisialisasi };
})(window);
