// =========================================================
// HIMPALUBI: Admin Handbook Digital (14 Bab) + CMS
// Dilengkapi pencarian bab, pelacak progres baca, mode edit
// khusus Admin Utama (tersimpan ke admin_handbook_chapters),
// serta tautan unduh PPT resmi HIMPALUBI-Admin-Handbook.pptx.
// =========================================================
(function (global) {
  "use strict";

  const KUNCI_PROGRES = "himpalubi_handbook_sudah_dibaca_v1";

  const BAB_DEFAULT = [
    {
      nomor: 1,
      slug: "pengenalan-sistem",
      judul: "Pengenalan Sistem & Tujuan Website",
      ringkasan: "Gambaran umum ekosistem website publik, panel admin, dan alur kerja organisasi lintas periode kepengurusan.",
      isi_html: `
        <p>Website resmi <strong>HIMPALUBI UNIPAR Jember</strong> adalah pusat informasi, publikasi kegiatan, layanan aspirasi, dan sistem rekrutmen daring bagi Himpunan Mahasiswa Pendidikan Luar Biasa Universitas PGRI Argopuro Jember.</p>
        <h3>Komponen Utama Sistem</h3>
        <ul>
          <li><strong>Halaman Publik:</strong> Beranda, Tentang, Kepengurusan, Program Kerja, Kegiatan, Berita, Galeri, Info Lomba, Aspirasi, Pendaftaran Anggota Baru, OPREC Pengurus, dan Pendaftaran Kepanitiaan.</li>
          <li><strong>Panel Administrasi:</strong> Pusat kendali internal untuk mengelola konten, memverifikasi pendaftar, berkoordinasi lewat chat, dan memperbarui identitas organisasi tanpa perlu mengubah kode.</li>
          <li><strong>Database &amp; Penyimpanan (Supabase):</strong> Menyimpan seluruh data artikel, anggota, pendaftar, foto, chat internal, dan audit log secara aman.</li>
        </ul>
        <div class="adm-handbook-callout"><strong>Prinsip utama:</strong> Gunakan handbook ini setiap kali ada pergantian pengurus agar operasional website tetap rapi, konsisten, dan tidak bergantung pada satu orang saja.</div>
      `,
    },
    {
      nomor: 2,
      slug: "login-keamanan-akun",
      judul: "Login, Undangan & Keamanan Akun",
      ringkasan: "Cara masuk, menerima undangan admin baru, mengganti kata sandi, dan menjaga keamanan sesi.",
      isi_html: `
        <p>Setiap pengurus yang memiliki tugas pengelolaan website harus menggunakan akun pribadi masing-masing. Hindari berbagi satu akun email &amp; kata sandi ke banyak orang agar seluruh aktivitas tercatat akurat di Audit Log.</p>
        <h3>Cara Masuk Panel Admin</h3>
        <ol>
          <li>Buka alamat <strong>/admin/login.html</strong> di peramban.</li>
          <li>Masuk menggunakan email &amp; kata sandi terdaftar, atau tombol Google jika email sudah terhubung.</li>
          <li>Jika Anda admin baru, buka <strong>/admin/daftar.html</strong> dengan email yang sama persis seperti undangan dan masukkan kode undangan dari Admin Utama.</li>
        </ol>
        <h3>Kebiasaan Keamanan Wajib</h3>
        <ul>
          <li>Selalu klik tombol <strong>Keluar</strong> jika membuka dashboard di komputer bersama atau pinjaman.</li>
          <li>Gunakan kata sandi minimal 10 karakter kombinasi huruf besar, kecil, angka, dan simbol.</li>
          <li>Segera lapor Admin Utama jika ada perangkat pengurus yang hilang atau berpindah tangan.</li>
        </ul>
      `,
    },
    {
      nomor: 3,
      slug: "peran-hak-akses-rbac",
      judul: "Peran & Hak Akses Admin (RBAC)",
      ringkasan: "Penjelasan 5 peran admin (Admin Utama, BPH, Humas/Kominfo, PSDM, Pembaca/Auditor) beserta batas kewenangannya.",
      isi_html: `
        <p>Sistem menggunakan pengendalian akses berbasis peran (RBAC) agar setiap divisi fokus pada tugasnya dan risiko salah hapus data bisa dicegah.</p>
        <ul>
          <li><strong>Admin Utama:</strong> Akses penuh termasuk Kelola Hak Akses Admin, Pengaturan Website, Audit Log, Diagnostik Sistem, dan pengeditan Handbook.</li>
          <li><strong>BPH (Inti):</strong> Memantau ringkasan, menyetujui publikasi berita/kegiatan, mengelola pengumuman internal, dan mengawasi rekrutmen.</li>
          <li><strong>Humas / Kominfo:</strong> Menulis berita &amp; kegiatan (dapat diajukan untuk persetujuan), mengelola galeri, info lomba, FAQ, dan testimoni.</li>
          <li><strong>PSDM / Kaderisasi:</strong> Mengelola pendaftaran anggota baru, OPREC pengurus, kepanitiaan, data anggota, dan struktur pengurus.</li>
          <li><strong>Pembaca / Auditor:</strong> Hanya melihat ringkasan, aspirasi, panduan, dan komunikasi internal tanpa mengubah data website publik.</li>
        </ul>
        <div class="adm-handbook-callout"><strong>Catatan aktivasi:</strong> Admin Utama dapat menyesuaikan matriks izin setiap peran di menu <em>Sistem &amp; Pengaturan &rarr; Hak Akses Admin</em> setelah migrasi database tahap 33 dijalankan.</div>
      `,
    },
    {
      nomor: 4,
      slug: "navigasi-dashboard-pencarian",
      judul: "Navigasi Dashboard & Pencarian Cepat (Ctrl+K)",
      ringkasan: "Mengenal 7 kelompok sidebar, pintasan atas (navbar), mode ponsel, dan fitur pencarian cepat Ctrl+K.",
      isi_html: `
        <p>Sidebar admin disusun dalam 7 kelompok terstruktur agar mudah dipindai: <strong>Dashboard</strong>, <strong>Komunikasi</strong>, <strong>Pendaftaran &amp; Rekrutmen</strong>, <strong>Konten Website</strong>, <strong>Organisasi</strong>, <strong>Panduan Admin</strong>, dan <strong>Sistem &amp; Pengaturan</strong>.</p>
        <h3>Pintasan Penting di Bilah Atas</h3>
        <ul>
          <li><strong>Pencarian Cepat (Ctrl+K / Cmd+K):</strong> Lompat langsung ke menu, bab handbook, artikel berita/kegiatan, atau data anggota hanya dengan mengetik kata kunci.</li>
          <li><strong>Ikon Chat:</strong> Membuka ruang koordinasi realtime antar-admin beserta indikator pesan belum dibaca.</li>
          <li><strong>Ikon Lonceng (Notifikasi):</strong> Menampilkan pemberitahuan aspirasi baru, pengajuan review konten, dan pengumuman internal.</li>
          <li><strong>Mode Ponsel:</strong> Tekan ikon menu di kiri atas untuk membuka drawer navigasi. Seluruh tabel otomatis berubah menjadi kartu rapi di layar sempit.</li>
        </ul>
      `,
    },
    {
      nomor: 5,
      slug: "alur-persetujuan-konten",
      judul: "Berita, Kegiatan & Alur Persetujuan Konten",
      ringkasan: "Cara menulis artikel berkualitas, memilih foto sampul, serta alur status Draft sampai Dipublikasikan.",
      isi_html: `
        <p>Sebelum tayang ke publik, setiap berita dan kegiatan melewati alur status agar tidak ada kesalahan ketik, foto buram, atau informasi yang belum final.</p>
        <h3>Tahapan Status Publikasi</h3>
        <ol>
          <li><strong>Draft:</strong> Konsep tulisan masih dikerjakan dan belum tampil di website publik.</li>
          <li><strong>Menunggu Persetujuan:</strong> Artikel sudah siap dicek oleh BPH atau Admin Utama.</li>
          <li><strong>Terjadwal:</strong> Sudah disetujui dan menunggu tanggal tayang.</li>
          <li><strong>Dipublikasikan:</strong> Tampil aktif di website publik dan masuk ke proses bangun halaman.</li>
          <li><strong>Diarsipkan:</strong> Disembunyikan dari halaman utama tanpa menghapus riwayat datanya.</li>
        </ol>
        <h3>Daftar Periksa Sebelum Tayang</h3>
        <ul>
          <li>Periksa ejaan nama orang, gelar, nama kegiatan, tanggal, dan lokasi.</li>
          <li>Gunakan foto orientasi lanskap (maks. 5 MB, format JPG/PNG/WEBP) yang tajam dan terang.</li>
          <li>Hindari paragraf terlalu panjang; pisahkan menjadi 2&ndash;4 kalimat per paragraf agar nyaman dibaca di ponsel.</li>
        </ul>
      `,
    },
    {
      nomor: 6,
      slug: "program-kerja-galeri",
      judul: "Program Kerja & Galeri Dokumentasi",
      ringkasan: "Memperbarui status pelaksanaan program kerja tahunan dan mengunggah dokumentasi foto yang rapi.",
      isi_html: `
        <p>Halaman Program Kerja dan Galeri menunjukkan konsistensi gerak organisasi kepada mahasiswa baru, dosen, maupun mitra eksternal.</p>
        <h3>Program Kerja</h3>
        <ul>
          <li>Tulis nama program, divisi penanggung jawab, dan deskripsi sasaran secara singkat.</li>
          <li>Rutin perbarui status: <em>Direncanakan</em> &rarr; <em>Sedang Berjalan</em> &rarr; <em>Selesai / Terlaksana</em>.</li>
          <li>Gunakan tombol <strong>Unduh Word (.docx)</strong> sebagai bahan laporan evaluasi tengah/akhir periode.</li>
        </ul>
        <h3>Galeri Dokumentasi</h3>
        <ul>
          <li>Pilih foto terbaik (hindari duplikat atau foto gelap/kabur).</li>
          <li>Isi judul dan tanggal kegiatan secara jelas agar mudah dicari kembali.</li>
          <li>Pastikan ukuran setiap foto di bawah 5 MB supaya halaman galeri cepat dimuat.</li>
        </ul>
      `,
    },
    {
      nomor: 7,
      slug: "info-lomba-faq-testimoni",
      judul: "Info Lomba, FAQ & Testimoni",
      ringkasan: "Mengelola kategori lomba dengan tautan Google Drive/Form, menjawab pertanyaan umum, dan menampilkan testimoni sivitas.",
      isi_html: `
        <h3>Info Lomba</h3>
        <ul>
          <li>Buat data lomba utama terlebih dahulu, lalu tekan tombol <strong>Kategori</strong> pada daftar lomba untuk menambah cabang lomba.</li>
          <li>Unggah berkas juknis ke Google Drive dan atur aksesnya ke <em>&ldquo;Siapa saja yang memiliki link&rdquo;</em> sebelum menempel tautan.</li>
          <li>Untuk pendaftaran, gunakan tautan Google Form resmi. <strong>Jangan membagikan Google Sheet jawaban peserta ke publik.</strong></li>
        </ul>
        <h3>FAQ &amp; Testimoni</h3>
        <ul>
          <li>Tambahkan pertanyaan yang paling sering ditanyakan mahasiswa baru atau peserta OPREC di menu FAQ agar mengurangi beban tanya-jawab manual.</li>
          <li>Pastikan testimoni sudah mendapat izin pencantuman nama/foto dari narasumber.</li>
        </ul>
      `,
    },
    {
      nomor: 8,
      slug: "tiga-sistem-pendaftaran",
      judul: "Tiga Sistem Pendaftaran Terpisah",
      ringkasan: "Memahami perbedaan Anggota Baru, OPREC Pengurus, dan Pendaftaran Kepanitiaan agar tidak tercampur.",
      isi_html: `
        <p>Di website HIMPALUBI terdapat <strong>tiga jalur pendaftaran yang sengaja dipisahkan</strong> agar proses seleksi, status, dan ekspor data tetap tertib:</p>
        <ol>
          <li><strong>Anggota Baru:</strong> Pendataan mahasiswa Pendidikan Luar Biasa menjadi anggota biasa HIMPALUBI.</li>
          <li><strong>OPREC Pengurus:</strong> Seleksi terbuka calon pengurus divisi periode baru.</li>
          <li><strong>Pendaftaran Kepanitiaan:</strong> Rekrutmen panitia untuk agenda/event tertentu.</li>
        </ol>
        <div class="adm-handbook-callout"><strong>Penting:</strong> Kartu <em>Ringkasan Pendaftaran &amp; Rekrutmen</em> di beranda dashboard hanya untuk pemantauan angka gabungan. Verifikasi, terima/tolak, dan ekspor Excel selalu dilakukan di menu masing-masing.</div>
      `,
    },
    {
      nomor: 9,
      slug: "anggota-struktur-ekspor",
      judul: "Data Anggota, Struktur Pengurus & Ekspor Excel",
      ringkasan: "Menghindari data ganda dengan pengecekan NIM/nama, mengatur urutan struktur, dan mengunduh rekap XLSX.",
      isi_html: `
        <p>Basis data anggota yang bersih sangat penting untuk penerbitan sertifikat, arsip kaderisasi, dan statistik organisasi.</p>
        <ul>
          <li><strong>Cegah Duplikasi:</strong> Selalu isi kolom NIM secara lengkap. Sistem memeriksa kesamaan NIM/nama agar satu orang tidak tercatat dua kali.</li>
          <li><strong>Struktur Pengurus:</strong> Atur periode, divisi, jabatan, dan urutan tampil agar bagan pengurus di halaman publik tersusun proporsional.</li>
          <li><strong>Impor &amp; Ekspor:</strong> Gunakan fitur ekspor Excel (<code>.xlsx</code>) atau Word (<code>.docx</code>) secara berkala sebagai cadangan arsip offline pengurus.</li>
        </ul>
      `,
    },
    {
      nomor: 10,
      slug: "aspirasi-komunikasi-publik",
      judul: "Aspirasi & Komunikasi Publik",
      ringkasan: "Cara menindaklanjuti aspirasi masuk dari mahasiswa secara profesional, cepat, dan terdokumentasi.",
      isi_html: `
        <p>Kotak aspirasi adalah jembatan resmi antara mahasiswa dan pengurus HIMPALUBI. Lencana angka di sidebar menunjukkan jumlah aspirasi baru yang belum ditangani.</p>
        <ol>
          <li>Cek menu <strong>Aspirasi Masuk</strong> minimal 2&ndash;3 kali seminggu.</li>
          <li>Ubah status tindak lanjut setiap kali pesan sudah dibaca, diteruskan ke divisi terkait, atau selesai dijawab.</li>
          <li>Hindari menyebarluaskan tangkapan layar aspirasi sensitif/pribadi ke media sosial publik tanpa izin pengirim.</li>
        </ol>
      `,
    },
    {
      nomor: 11,
      slug: "chat-internal-pengumuman",
      judul: "Chat Antar-Admin & Pengumuman Internal",
      ringkasan: "Menggunakan ruang diskusi realtime, lampiran berkas privat, serta papan pengumuman resmi pengurus.",
      isi_html: `
        <p>Dua fitur komunikasi internal memiliki fungsi berbeda agar informasi penting tidak tenggelam di obrolan harian:</p>
        <h3>Chat Antar-Admin (Realtime)</h3>
        <ul>
          <li>Gunakan ruang <strong>Umum Pengurus</strong> untuk koordinasi harian, atau buat ruang khusus divisi / pesan langsung (DM).</li>
          <li>Indikator titik hijau menandakan admin sedang aktif membuka dashboard.</li>
          <li>Berkas lampiran disimpan pada bucket privat dan hanya bisa diakses melalui tautan bertanda tangan oleh sesama admin.</li>
        </ul>
        <h3>Pengumuman Internal</h3>
        <ul>
          <li>Gunakan untuk keputusan rapat, tenggat waktu OPREC, atau pengingat penting yang wajib dibaca semua admin.</li>
          <li>Admin dapat menyematkan (<em>pin</em>) pengumuman prioritas <strong>Penting</strong> atau <strong>Mendesak</strong> serta melihat siapa saja yang sudah menandai terbaca.</li>
        </ul>
      `,
    },
    {
      nomor: 12,
      slug: "pengaturan-identitas-mitra",
      judul: "Pengaturan Identitas, Visi-Misi & Direktori Mitra",
      ringkasan: "Memperbarui identitas website, tautan media sosial, jadwal buka/tutup pendaftaran, dan direktori lokasi kampus.",
      isi_html: `
        <p>Menu <strong>Pengaturan Website</strong> dibagi menjadi kartu-kartu rapi sesuai kelompoknya (Identitas, Visi-Misi, Kontak &amp; Media Sosial, Pendaftaran).</p>
        <ul>
          <li>Periksa kembali setiap tautan (Instagram, YouTube, email, nomor WhatsApp) agar diawali <code>https://</code> dan aktif.</li>
          <li>Pastikan tombol <strong>Simpan Pengaturan</strong> ditekan sebelum berpindah halaman.</li>
          <li>Gunakan menu <strong>Mitra &amp; Lokasi</strong> untuk memperbarui daftar tautan kampus, alamat sekretariat, atau mitra kolaborasi.</li>
        </ul>
      `,
    },
    {
      nomor: 13,
      slug: "audit-log-diagnostik",
      judul: "Audit Log & Diagnostik Sistem",
      ringkasan: "Memantau riwayat tindakan admin, memeriksa kesiapan tabel Supabase, dan langkah penanganan kendala dasar.",
      isi_html: `
        <h3>Audit Log Lintas Modul</h3>
        <p>Menampilkan rekaman waktu, pelaku, modul, dan ringkasan aksi penting seperti perubahan hak akses, publikasi artikel, dan penerbitan pengumuman internal. Gunakan filter modul dan kotak pencarian untuk menelusuri aktivitas tertentu.</p>
        <h3>Diagnostik Sistem</h3>
        <p>Menu ini mengecek langsung ketersediaan 6 tabel fitur lanjutan di Supabase (<code>admin_roles</code>, <code>admin_chat_rooms</code>, <code>admin_announcements</code>, <code>admin_handbook_chapters</code>, <code>admin_notifications</code>, dan <code>admin_activity_log</code>).</p>
        <div class="adm-handbook-callout"><strong>Jika muncul status belum aktif:</strong> Jalankan file <code>sql/migrasi_tahap33_admin_rbac_chat_handbook.sql</code> di Supabase SQL Editor. Setelah selesai, tekan <em>Cek Ulang Status</em>.</div>
      `,
    },
    {
      nomor: 14,
      slug: "sop-serah-terima-periode",
      judul: "SOP Serah Terima Kepengurusan & Cadangan Data",
      ringkasan: "Daftar periksa wajib saat pergantian kabinet agar akses, arsip data, dan website berpindah dengan aman.",
      isi_html: `
        <p>Lakukan checklist ini bersama Admin Utama lama dan Admin Utama baru sebelum masa jabatan berakhir:</p>
        <ol>
          <li><strong>Ekspor Arsip Lengkap:</strong> Unduh cadangan Excel Data Anggota, Pendaftar, OPREC, Kepanitiaan, serta dokumen Word Berita, Kegiatan, dan Program Kerja.</li>
          <li><strong>Angkat Admin Utama Baru:</strong> Undang email pengurus baru sebagai <em>Admin Utama</em> dan pastikan yang bersangkutan sudah berhasil masuk dan memeriksa seluruh menu.</li>
          <li><strong>Cabut Akses Pengurus Demisioner:</strong> Turunkan peran atau hapus akun pengurus yang sudah tidak bertugas agar keamanan data terjaga.</li>
          <li><strong>Perbarui Data Periode:</strong> Ganti periode kepengurusan, foto struktur pengurus, kontak narahubung, dan visi-misi di Pengaturan Website.</li>
          <li><strong>Bagikan PPT Handbook:</strong> Unduh berkas <strong>HIMPALUBI-Admin-Handbook.pptx</strong> dari menu Panduan Admin untuk dibahas pada rapat kerja perdana kabinet baru.</li>
        </ol>
      `,
    },
  ];

  const state = {
    chapters: BAB_DEFAULT.map((b) => ({ ...b })),
    activeNomor: 1,
    searchQuery: "",
    migrasiAktif: true,
    dibaca: new Set(),
    editMode: false,
  };

  function esc(val) {
    if (typeof escapeHtml === "function") return escapeHtml(String(val ?? ""));
    return String(val ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // Sanitasi ringan untuk HTML isi bab CMS agar aman dari skrip/event berbahaya
  function sanitasiHtmlBab(html) {
    const template = document.createElement("template");
    template.innerHTML = String(html || "");
    const forbidden = template.content.querySelectorAll("script, iframe, object, embed, style, link");
    forbidden.forEach((el) => el.remove());
    template.content.querySelectorAll("*").forEach((el) => {
      Array.from(el.attributes).forEach((attr) => {
        const nama = attr.name.toLowerCase();
        const nilai = String(attr.value || "").trim().toLowerCase();
        if (nama.startsWith("on") || ((nama === "href" || nama === "src") && nilai.startsWith("javascript:"))) {
          el.removeAttribute(attr.name);
        }
      });
    });
    return template.innerHTML;
  }

  function muatProgresLokal() {
    try {
      const raw = localStorage.getItem(KUNCI_PROGRES);
      if (!raw) return;
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) state.dibaca = new Set(arr.map(Number).filter(Boolean));
    } catch {}
  }

  function simpanProgresLokal() {
    try {
      localStorage.setItem(KUNCI_PROGRES, JSON.stringify(Array.from(state.dibaca)));
    } catch {}
  }

  function bolehEdit() {
    if (global.HimpalubiRbac && typeof global.HimpalubiRbac.punyaIzin === "function") {
      return global.HimpalubiRbac.punyaIzin("handbook", "update");
    }
    return false;
  }

  function formatTanggal(iso) {
    if (!iso) return "";
    try {
      return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
    } catch {
      return "";
    }
  }

  function renderToc() {
    const tocEl = document.getElementById("handbook-toc-list");
    const progText = document.getElementById("handbook-progress-text");
    const progBar = document.getElementById("handbook-progress-bar");
    const total = state.chapters.length || 1;
    const jmlBaca = state.chapters.filter((b) => state.dibaca.has(b.nomor)).length;
    const persen = Math.round((jmlBaca / total) * 100);

    if (progText) progText.textContent = `${jmlBaca} dari ${total} bab dibaca (${persen}%)`;
    if (progBar) progBar.style.width = `${persen}%`;

    if (!tocEl) return;
    const q = state.searchQuery.trim().toLowerCase();
    const hasil = state.chapters.filter((b) => {
      if (!q) return true;
      return `${b.nomor} ${b.judul} ${b.ringkasan}`.toLowerCase().includes(q);
    });

    if (!hasil.length) {
      tocEl.innerHTML = `<p class="text-xs text-secondary text-center py-4 m-0">Tidak ada bab yang cocok dengan "${esc(q)}".</p>`;
      return;
    }

    tocEl.innerHTML = hasil
      .map((b) => {
        const aktif = b.nomor === state.activeNomor;
        const sudah = state.dibaca.has(b.nomor);
        return `
          <button type="button" class="adm-handbook-chap-btn ${aktif ? "is-active" : ""}" data-handbook-bab="${b.nomor}">
            <span class="adm-handbook-num">${b.nomor}</span>
            <span class="flex-1 min-w-0">
              <span class="block font-semibold">${esc(b.judul)}</span>
              ${sudah && !aktif ? `<span class="block text-[11px] text-secondary mt-0.5">Sudah dibaca</span>` : ""}
            </span>
            ${sudah ? `<span class="material-symbols-outlined text-[16px] shrink-0" aria-hidden="true">check_circle</span>` : ""}
          </button>
        `;
      })
      .join("");
  }

  function renderReader() {
    const readerEl = document.getElementById("handbook-reader-content");
    const banner = document.getElementById("banner-handbook-migrasi");
    if (banner) banner.hidden = state.migrasiAktif;
    if (!readerEl) return;

    const idx = state.chapters.findIndex((b) => b.nomor === state.activeNomor);
    const bab = state.chapters[idx >= 0 ? idx : 0];
    if (!bab) return;

    const prev = idx > 0 ? state.chapters[idx - 1] : null;
    const next = idx >= 0 && idx < state.chapters.length - 1 ? state.chapters[idx + 1] : null;
    const sudahDibaca = state.dibaca.has(bab.nomor);
    const bisaEdit = bolehEdit();

    if (state.editMode && bisaEdit) {
      readerEl.innerHTML = `
        <form id="form-edit-handbook" class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-surface-container">
            <span class="adm-pill adm-pill--brand">Edit Bab ${bab.nomor}</span>
            <button type="button" id="btn-batal-edit-handbook" class="adm-btn-secondary">Batal</button>
          </div>
          <div>
            <label for="hb-edit-judul" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">Judul Bab</label>
            <input type="text" id="hb-edit-judul" required value="${esc(bab.judul)}" class="w-full px-4 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface">
          </div>
          <div>
            <label for="hb-edit-ringkasan" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">Ringkasan Singkat</label>
            <input type="text" id="hb-edit-ringkasan" required value="${esc(bab.ringkasan)}" class="w-full px-4 py-2.5 bg-surface rounded-xl border border-surface-container text-sm text-on-surface">
          </div>
          <div>
            <label for="hb-edit-isi" class="block text-xs font-semibold text-on-surface uppercase tracking-wider mb-1.5">Isi Bab (Mendukung HTML sederhana: p, h3, ul, ol, li, strong, code)</label>
            <textarea id="hb-edit-isi" rows="12" required class="w-full px-4 py-3 bg-surface rounded-xl border border-surface-container text-sm text-on-surface font-mono">${esc(bab.isi_html.trim())}</textarea>
          </div>
          <div class="flex flex-wrap items-center gap-3 pt-2">
            <button type="submit" class="adm-btn-primary">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">save</span>
              <span>Simpan Perubahan Bab</span>
            </button>
            <span class="text-xs text-secondary">${state.migrasiAktif ? "Tersimpan langsung ke database Supabase." : "Database tahap 33 belum aktif; perubahan disimpan sementara di browser ini."}</span>
          </div>
        </form>
      `;

      document.getElementById("btn-batal-edit-handbook")?.addEventListener("click", () => {
        state.editMode = false;
        renderReader();
      });
      document.getElementById("form-edit-handbook")?.addEventListener("submit", (e) => simpanEditBab(e, bab));
      return;
    }

    readerEl.innerHTML = `
      <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-surface-container mb-5">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2 mb-2">
            <span class="adm-pill adm-pill--brand">Bab ${bab.nomor} dari ${state.chapters.length}</span>
            ${sudahDibaca ? `<span class="adm-pill adm-pill--success">Sudah dibaca</span>` : `<span class="adm-pill adm-pill--neutral">Belum dibaca</span>`}
            ${bab.diperbarui_pada ? `<span class="text-[11px] text-secondary">Diperbarui ${formatTanggal(bab.diperbarui_pada)}</span>` : ""}
          </div>
          <h2 class="text-xl sm:text-2xl font-bold text-on-surface tracking-tight m-0">${esc(bab.judul)}</h2>
          <p class="text-sm text-secondary mt-1.5 m-0">${esc(bab.ringkasan)}</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" id="btn-tandai-dibaca-handbook" class="adm-btn-secondary">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">${sudahDibaca ? "check_circle" : "radio_button_unchecked"}</span>
            <span>${sudahDibaca ? "Sudah Dibaca" : "Tandai Dibaca"}</span>
          </button>
          ${bisaEdit ? `
            <button type="button" id="btn-edit-handbook" class="adm-btn-secondary">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
              <span>Edit Bab</span>
            </button>
          ` : ""}
        </div>
      </div>

      <article class="adm-handbook-body">${sanitasiHtmlBab(bab.isi_html)}</article>

      <div class="flex flex-wrap items-center justify-between gap-3 mt-8 pt-5 border-t border-surface-container">
        ${prev ? `
          <button type="button" class="adm-btn-secondary" data-handbook-bab="${prev.nomor}">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
            <span>Bab ${prev.nomor}: ${esc(prev.judul.slice(0, 26))}${prev.judul.length > 26 ? "..." : ""}</span>
          </button>
        ` : `<span></span>`}
        ${next ? `
          <button type="button" class="adm-btn-primary" data-handbook-bab="${next.nomor}">
            <span>Bab ${next.nomor}: ${esc(next.judul.slice(0, 26))}${next.judul.length > 26 ? "..." : ""}</span>
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
          </button>
        ` : `
          <a href="../unduhan/HIMPALUBI-Admin-Handbook.pptx" download class="adm-btn-primary no-underline">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">download</span>
            <span>Unduh Versi PPT (.pptx)</span>
          </a>
        `}
      </div>
    `;

    document.getElementById("btn-tandai-dibaca-handbook")?.addEventListener("click", () => {
      if (state.dibaca.has(bab.nomor)) state.dibaca.delete(bab.nomor);
      else state.dibaca.add(bab.nomor);
      simpanProgresLokal();
      renderToc();
      renderReader();
    });

    document.getElementById("btn-edit-handbook")?.addEventListener("click", () => {
      state.editMode = true;
      renderReader();
    });
  }

  async function simpanEditBab(event, bab) {
    event.preventDefault();
    const judul = document.getElementById("hb-edit-judul")?.value.trim();
    const ringkasan = document.getElementById("hb-edit-ringkasan")?.value.trim();
    const isi_html = sanitasiHtmlBab(document.getElementById("hb-edit-isi")?.value || "");
    if (!judul || !ringkasan || !isi_html) return;

    const btn = event.target.querySelector("button[type='submit']");
    if (btn) btn.disabled = true;

    let tersimpanKeDb = false;
    if (state.migrasiAktif && typeof supabaseClient !== "undefined" && supabaseClient) {
      const { error } = await supabaseClient
        .from("admin_handbook_chapters")
        .upsert(
          {
            nomor_bab: bab.nomor,
            slug: bab.slug,
            judul,
            ringkasan,
            isi_html,
            diperbarui_pada: new Date().toISOString(),
          },
          { onConflict: "slug" }
        );
      if (!error) {
        tersimpanKeDb = true;
        if (global.HimpalubiAudit) {
          void global.HimpalubiAudit.catatAktivitas("handbook", "edit_bab", `Memperbarui Bab ${bab.nomor} Handbook: ${judul}`, bab.slug);
        }
      } else {
        console.warn("Gagal simpan handbook ke Supabase:", error.message);
      }
    }

    const idx = state.chapters.findIndex((b) => b.nomor === bab.nomor);
    if (idx >= 0) {
      state.chapters[idx] = {
        ...state.chapters[idx],
        judul,
        ringkasan,
        isi_html,
        diperbarui_pada: new Date().toISOString(),
      };
    }

    state.editMode = false;
    renderToc();
    renderReader();
    if (typeof tampilkanToast === "function") {
      tampilkanToast(
        tersimpanKeDb
          ? `Bab ${bab.nomor} berhasil diperbarui di database.`
          : `Bab ${bab.nomor} diperbarui sementara di sesi ini.`,
        tersimpanKeDb ? "sukses" : "gagal"
      );
    }
  }

  async function muatUlang() {
    if (typeof supabaseClient === "undefined" || !supabaseClient) {
      renderToc();
      renderReader();
      return;
    }

    try {
      const { data, error } = await supabaseClient
        .from("admin_handbook_chapters")
        .select("nomor_bab, slug, judul, ringkasan, isi_html, diperbarui_pada")
        .order("nomor_bab", { ascending: true });

      if (error) {
        const hilang = /does not exist|schema cache|42P01|PGRST205/i.test(error.message || "");
        state.migrasiAktif = !hilang;
        renderToc();
        renderReader();
        return;
      }

      state.migrasiAktif = true;
      if (Array.isArray(data) && data.length > 0) {
        const bySlug = new Map(data.map((r) => [r.slug, r]));
        state.chapters = BAB_DEFAULT.map((def) => {
          const override = bySlug.get(def.slug);
          if (!override) return { ...def };
          return {
            nomor: override.nomor_bab || def.nomor,
            slug: def.slug,
            judul: override.judul || def.judul,
            ringkasan: override.ringkasan || def.ringkasan,
            isi_html: override.isi_html || def.isi_html,
            diperbarui_pada: override.diperbarui_pada || null,
          };
        });
      }
    } catch {
      state.migrasiAktif = false;
    }

    renderToc();
    renderReader();
  }

  function bukaBab(nomor) {
    const n = Number(nomor);
    if (!n || !state.chapters.some((b) => b.nomor === n)) return;
    state.activeNomor = n;
    state.editMode = false;
    state.dibaca.add(n);
    simpanProgresLokal();
    renderToc();
    renderReader();
    document.getElementById("handbook-reader-content")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function daftarBab() {
    return state.chapters.map((b) => ({ ...b }));
  }

  function pasangEvent() {
    document.getElementById("handbook-search-input")?.addEventListener("input", (e) => {
      state.searchQuery = e.target.value || "";
      renderToc();
    });

    document.getElementById("handbook-admin")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-handbook-bab]");
      if (!btn) return;
      bukaBab(btn.dataset.handbookBab);
    });
  }

  async function inisialisasi() {
    muatProgresLokal();
    pasangEvent();
    renderToc();
    renderReader();
    await muatUlang();
  }

  global.HimpalubiHandbook = {
    inisialisasi,
    muatUlang,
    bukaBab,
    daftarBab,
  };
})(window);
