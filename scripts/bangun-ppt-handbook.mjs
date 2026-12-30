import fs from "node:fs";
import path from "node:path";
import PptxGenJS from "pptxgenjs";

// =========================================================
// Pembangun PPT Resmi: unduhan/HIMPALUBI-Admin-Handbook.pptx
// Palet terkunci sesuai DESIGN.MD HIMPALUBI UNIPAR
// =========================================================
const WARNA = {
  primary: "9E001F",
  primaryContainer: "C8102E",
  primaryFixed: "FFDAD8",
  onSurface: "121C28",
  secondary: "5C5E66",
  background: "F8F9FF",
  surfaceLow: "EEF4FF",
  surfaceBorder: "DFE9FA",
  white: "FFFFFF",
  success: "047857",
};

const FONT = "Arial";

const BAB_SLIDE = [
  {
    nomor: 1,
    judul: "Pengenalan Sistem & Tujuan Website",
    subjudul: "Ekosistem digital HIMPALUBI UNIPAR Jember lintas periode kepengurusan",
    poin: [
      "Halaman publik memuat profil, struktur pengurus, proker, berita, kegiatan, galeri, info lomba, aspirasi, dan 3 jalur pendaftaran.",
      "Panel admin memungkinkan seluruh pengurus memperbarui konten tanpa menyentuh kode sumber.",
      "Database & penyimpanan berkas dikelola aman melalui Supabase dengan pembatasan akses per peran.",
      "Gunakan Handbook ini sebagai panduan standar setiap kali terjadi pergantian kepengurusan.",
    ],
    tips: "Selalu lakukan perubahan data melalui Panel Admin resmi agar riwayat tetap tercatat.",
  },
  {
    nomor: 2,
    judul: "Login, Undangan & Keamanan Akun",
    subjudul: "Satu orang satu akun agar jejak audit selalu akurat",
    poin: [
      "Buka /admin/login.html untuk masuk memakai email & kata sandi terdaftar atau Google OAuth.",
      "Admin baru mendaftar di /admin/daftar.html memakai email undangan dan kode dari Admin Utama.",
      "Jangan berbagi satu akun email ke banyak pengurus — setiap aksi harus dapat dipertanggungjawabkan.",
      "Selalu tekan tombol Keluar saat menggunakan perangkat bersama atau laboratorium kampus.",
    ],
    tips: "Gunakan kata sandi minimal 10 karakter kombinasi huruf besar, kecil, angka, dan simbol.",
  },
  {
    nomor: 3,
    judul: "Peran & Hak Akses Admin (RBAC)",
    subjudul: "Pembagian kewenangan 5 peran untuk mencegah kesalahan hapus data",
    poin: [
      "Admin Utama: kontrol penuh termasuk kelola akun, matriks izin, pengaturan website, audit log, dan edit handbook.",
      "BPH (Inti): meninjau & menyetujui konten, mengelola pengumuman internal, serta memantau rekrutmen.",
      "Humas / Kominfo: menulis berita & kegiatan, mengelola galeri, info lomba, FAQ, dan testimoni.",
      "PSDM / Kaderisasi: mengelola anggota baru, OPREC pengurus, kepanitiaan, data anggota, dan struktur.",
      "Pembaca / Auditor: akses baca ringkasan, aspirasi, komunikasi internal, dan panduan.",
    ],
    tips: "Sesuaikan matriks izin di menu Hak Akses Admin setelah migrasi database tahap 33 aktif.",
  },
  {
    nomor: 4,
    judul: "Navigasi Dashboard & Pencarian Cepat",
    subjudul: "7 kelompok sidebar terstruktur dan pintasan produktivitas",
    poin: [
      "Grup sidebar: Dashboard, Komunikasi, Pendaftaran & Rekrutmen, Konten Website, Organisasi, Panduan Admin, Sistem.",
      "Tekan Ctrl+K (atau Cmd+K) untuk mencari menu, bab handbook, berita/kegiatan, atau nama anggota seketika.",
      "Gunakan ikon Chat dan Lonceng di bilah atas untuk memantau pesan masuk dan notifikasi terbaru.",
      "Pada layar ponsel, seluruh tabel otomatis berubah menjadi kartu bertumpuk agar mudah disentuh.",
    ],
    tips: "Gunakan tombol bintang / bookmark browser ke /admin/dashboard.html untuk akses harian.",
  },
  {
    nomor: 5,
    judul: "Berita, Kegiatan & Alur Persetujuan",
    subjudul: "Menjaga kualitas informasi sebelum tayang ke publik",
    poin: [
      "Status konten: Draft → Menunggu Persetujuan → Terjadwal → Dipublikasikan → Diarsipkan.",
      "Humas dapat menyimpan sebagai Draft atau mengajukan Menunggu Persetujuan untuk dicek BPH/Admin Utama.",
      "Pastikan ejaan nama, gelar, tanggal, dan lokasi sudah diverifikasi sebelum mempublikasikan artikel.",
      "Gunakan foto sampul lanskap (maks. 5 MB, JPG/PNG/WEBP) yang tajam dan beresolusi baik.",
    ],
    tips: "Tulis 2–4 kalimat per paragraf agar artikel nyaman dibaca pengunjung ponsel.",
  },
  {
    nomor: 6,
    judul: "Program Kerja & Galeri Dokumentasi",
    subjudul: "Transparansi capaian organisasi dan arsip visual rapi",
    poin: [
      "Program Kerja: isi nama program, divisi PJ, dan perbarui status (Direncanakan / Berjalan / Selesai).",
      "Unduh daftar Program Kerja dalam format Word (.docx) untuk laporan evaluasi periode.",
      "Galeri: unggah hanya foto terbaik yang terang, tajam, dan tidak duplikat (maks. 5 MB per foto).",
      "Beri judul dan tanggal dokumentasi yang deskriptif agar mudah ditemukan kembali.",
    ],
    tips: "Hindari mengunggah foto mentah dari kamera berukuran > 5 MB; kompres terlebih dahulu.",
  },
  {
    nomor: 7,
    judul: "Info Lomba, FAQ & Testimoni",
    subjudul: "Menyajikan informasi cepat bagi mahasiswa dan calon peserta",
    poin: [
      "Buat lomba utama terlebih dahulu, lalu tekan tombol Kategori untuk menambahkan cabang dan tautan juknis.",
      "Atur file juknis di Google Drive ke akses 'Siapa saja yang memiliki link' sebelum menempel URL.",
      "Gunakan Google Form resmi untuk pendaftaran lomba — jangan bagikan Google Sheet jawaban ke publik.",
      "Perbarui FAQ secara berkala berdasarkan pertanyaan yang paling sering masuk lewat media sosial.",
    ],
    tips: "Pastikan setiap narasumber testimoni sudah menyetujui pencantuman nama dan fotonya.",
  },
  {
    nomor: 8,
    judul: "Tiga Sistem Pendaftaran Terpisah",
    subjudul: "Pemisahan tegas agar data seleksi tidak tercampur",
    poin: [
      "1) Pendaftaran Anggota Baru — pendataan mahasiswa PLB menjadi anggota resmi HIMPALUBI.",
      "2) OPREC Pengurus — seleksi terbuka calon pengurus divisi periode baru.",
      "3) Pendaftaran Kepanitiaan — rekrutmen panitia untuk agenda/event tertentu.",
      "Kartu gabungan di Dashboard hanya menampilkan ringkasan statistik pemantauan.",
    ],
    tips: "Selalu lakukan verifikasi terima/tolak dan ekspor data di menu masing-masing jalur.",
  },
  {
    nomor: 9,
    judul: "Data Anggota, Struktur & Ekspor Excel",
    subjudul: "Menjaga akurasi database anggota dan arsip cadangan",
    poin: [
      "Isi NIM secara lengkap untuk mencegah pencatatan ganda satu anggota.",
      "Atur divisi, jabatan, periode, dan urutan tampil pada menu Struktur Pengurus.",
      "Gunakan tombol Ekspor Excel (.xlsx) untuk membuat cadangan offline rutin setiap bulan.",
      "Perbarui status anggota yang sudah lulus/demisioner tanpa menghapus arsip historisnya.",
    ],
    tips: "Simpan file cadangan Excel di Google Drive resmi organisasi (folder terbatas pengurus inti).",
  },
  {
    nomor: 10,
    judul: "Aspirasi & Komunikasi Publik",
    subjudul: "Menanggapi suara mahasiswa secara cepat dan beretika",
    poin: [
      "Perhatikan lencana angka merah pada menu Aspirasi Masuk di sidebar.",
      "Periksa aspirasi baru minimal 2–3 kali setiap minggu dan tindak lanjuti bersama divisi terkait.",
      "Ubah status pesan setelah dibaca atau selesai ditangani agar antrean tetap akurat.",
      "Jaga kerahasiaan identitas pengirim apabila aspirasi bersifat sensitif.",
    ],
    tips: "Rangkum tema aspirasi bulanan untuk dibahas dalam rapat evaluasi BPH.",
  },
  {
    nomor: 11,
    judul: "Chat Antar-Admin & Pengumuman Internal",
    subjudul: "Koordinasi cepat terpisah dari pengumuman resmi",
    poin: [
      "Chat Admin: ruang diskusi realtime (Umum Pengurus, grup divisi, atau pesan langsung/DM).",
      "Lampiran chat disimpan di bucket privat Supabase dan hanya dapat diunduh sesama admin.",
      "Pengumuman Internal: untuk keputusan rapat, jadwal OPREC, atau info penting (Penting / Mendesak).",
      "Gunakan fitur Sematkan (Pin) dan pelacakan tanda dibaca agar tidak ada pengurus yang terlewat.",
    ],
    tips: "Jangan mencampur keputusan resmi rapat ke obrolan chat biasa — terbitkan sebagai Pengumuman Internal.",
  },
  {
    nomor: 12,
    judul: "Pengaturan Identitas & Direktori Mitra",
    subjudul: "Mengubah profil situs tanpa menyentuh kode program",
    poin: [
      "Menu Pengaturan dibagi ke kartu: Identitas, Visi-Misi, Kontak & Media Sosial, serta Pendaftaran.",
      "Pastikan setiap tautan eksternal diawali https:// dan masih aktif saat diuji.",
      "Selalu klik tombol Simpan Pengaturan setelah mengubah kolom apa pun.",
      "Gunakan menu Mitra & Lokasi untuk memperbarui alamat sekretariat dan tautan kampus.",
    ],
    tips: "Tutup formulir pendaftaran otomatis ketika kuota atau batas waktu sudah berakhir.",
  },
  {
    nomor: 13,
    judul: "Audit Log & Diagnostik Sistem",
    subjudul: "Pemantauan kesehatan database dan rekam jejak aktivitas",
    poin: [
      "Audit Log mencatat waktu, pelaku, modul, dan ringkasan perubahan penting lintas fitur.",
      "Diagnostik Sistem memeriksa kesiapan 6 tabel fitur baru (RBAC, Chat, Pengumuman, Handbook, Notifikasi, Log).",
      "Bila muncul status belum aktif, jalankan sql/migrasi_tahap33_admin_rbac_chat_handbook.sql di Supabase.",
      "Setelah migrasi selesai, klik tombol Cek Ulang Status untuk memverifikasi.",
    ],
    tips: "Audit Log hanya dapat dibaca penuh oleh Admin Utama untuk menjaga transparansi.",
  },
  {
    nomor: 14,
    judul: "SOP Serah Terima Kepengurusan",
    subjudul: "Daftar periksa wajib setiap pergantian kabinet",
    poin: [
      "1. Ekspor seluruh arsip Excel (anggota, pendaftaran, OPREC, panitia) dan Word (berita, kegiatan, proker).",
      "2. Undang email pengurus inti baru sebagai Admin Utama & pastikan sudah berhasil login.",
      "3. Cabut atau turunkan peran akun pengurus demisioner yang sudah tidak bertugas.",
      "4. Perbarui periode, struktur pengurus, kontak, visi-misi, dan tautan media sosial.",
      "5. Bagikan file PPT Handbook ini dalam rapat kerja perdana kabinet baru.",
    ],
    tips: "Dokumentasi yang baik membuat regenerasi HIMPALUBI berjalan mulus setiap tahun.",
  },
];

function tambahFooter(slide, halaman, total) {
  slide.addShape("line", {
    x: 0.6,
    y: 5.18,
    w: 8.8,
    h: 0,
    line: { color: WARNA.surfaceBorder, width: 1 },
  });
  slide.addText("HIMPALUBI UNIPAR Jember  •  Admin Handbook Resmi", {
    x: 0.6,
    y: 5.23,
    w: 6.5,
    h: 0.25,
    fontFace: FONT,
    fontSize: 8.5,
    color: WARNA.secondary,
  });
  slide.addText(`Halaman ${halaman} / ${total}`, {
    x: 7.4,
    y: 5.23,
    w: 2.0,
    h: 0.25,
    align: "right",
    fontFace: FONT,
    fontSize: 8.5,
    bold: true,
    color: WARNA.primary,
  });
}

async function bangunPpt() {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_16x9";
  pptx.author = "HIMPALUBI UNIPAR Jember";
  pptx.company = "HIMPALUBI UNIPAR";
  pptx.subject = "Panduan Pengelolaan Website & Panel Admin HIMPALUBI";
  pptx.title = "HIMPALUBI Admin Handbook (14 Bab)";

  const totalHalaman = 2 + BAB_SLIDE.length + 1;
  const logoPath = path.resolve("img/logo.png");
  const adaLogo = fs.existsSync(logoPath);

  // ---------- SLIDE 1: COVER ----------
  const cover = pptx.addSlide();
  cover.background = { color: WARNA.onSurface };

  // Aksen merah identitas di sisi kiri
  cover.addShape("rect", {
    x: 0,
    y: 0,
    w: 0.35,
    h: 5.625,
    fill: { color: WARNA.primaryContainer },
    line: { type: "none" },
  });

  // Panel lingkaran dekoratif halus kanan
  cover.addShape("ellipse", {
    x: 6.8,
    y: -1.1,
    w: 4.8,
    h: 4.8,
    fill: { color: WARNA.primary, transparency: 70 },
    line: { type: "none" },
  });

  if (adaLogo) {
    cover.addShape("ellipse", {
      x: 0.85,
      y: 0.72,
      w: 1.05,
      h: 1.05,
      fill: { color: WARNA.white },
      line: { type: "none" },
    });
    cover.addImage({ path: logoPath, x: 0.93, y: 0.8, w: 0.89, h: 0.89 });
  }

  cover.addText("BUKU PANDUAN RESMI PENGURUS", {
    x: 0.85,
    y: 2.05,
    w: 7.5,
    h: 0.35,
    fontFace: FONT,
    fontSize: 12,
    bold: true,
    color: WARNA.primaryFixed,
    charSpacing: 2,
  });

  cover.addText("Admin Handbook\nHIMPALUBI UNIPAR", {
    x: 0.85,
    y: 2.45,
    w: 8.2,
    h: 1.5,
    fontFace: FONT,
    fontSize: 38,
    bold: true,
    color: WARNA.white,
    lineSpacingMultiple: 1.12,
  });

  cover.addText("Panduan lengkap pengelolaan website, hak akses peran (RBAC), chat antar-admin, alur persetujuan konten, rekrutmen, hingga serah terima kepengurusan lintas periode.", {
    x: 0.85,
    y: 4.05,
    w: 7.4,
    h: 0.75,
    fontFace: FONT,
    fontSize: 13,
    color: "DFE9FA",
    lineSpacingMultiple: 1.25,
  });

  cover.addText("Universitas PGRI Argopuro Jember  •  14 Bab Operasional  •  Edisi Regenerasi", {
    x: 0.85,
    y: 4.98,
    w: 8.3,
    h: 0.3,
    fontFace: FONT,
    fontSize: 10,
    color: "A8B8CE",
  });

  // ---------- SLIDE 2: DAFTAR ISI ----------
  const toc = pptx.addSlide();
  toc.background = { color: WARNA.background };

  toc.addShape("rect", { x: 0, y: 0, w: 10, h: 0.1, fill: { color: WARNA.primary }, line: { type: "none" } });
  toc.addText("DAFTAR ISI HANDBOOK", {
    x: 0.6,
    y: 0.38,
    w: 6,
    h: 0.25,
    fontFace: FONT,
    fontSize: 10,
    bold: true,
    color: WARNA.primary,
    charSpacing: 1.5,
  });
  toc.addText("14 Bab Panduan Pengelolaan Website", {
    x: 0.6,
    y: 0.63,
    w: 8.5,
    h: 0.45,
    fontFace: FONT,
    fontSize: 22,
    bold: true,
    color: WARNA.onSurface,
  });

  BAB_SLIDE.forEach((b, i) => {
    const col = i < 7 ? 0 : 1;
    const row = i % 7;
    const x = 0.6 + col * 4.55;
    const y = 1.28 + row * 0.53;

    toc.addShape("roundRect", {
      x,
      y,
      w: 4.25,
      h: 0.43,
      rectRadius: 0.08,
      fill: { color: WARNA.white },
      line: { color: WARNA.surfaceBorder, width: 0.75 },
    });
    toc.addShape("ellipse", {
      x: x + 0.1,
      y: y + 0.075,
      w: 0.28,
      h: 0.28,
      fill: { color: WARNA.primary },
      line: { type: "none" },
    });
    toc.addText(String(b.nomor), {
      x: x + 0.1,
      y: y + 0.075,
      w: 0.28,
      h: 0.28,
      align: "center",
      valign: "middle",
      fontFace: FONT,
      fontSize: 8.5,
      bold: true,
      color: WARNA.white,
    });
    toc.addText(b.judul, {
      x: x + 0.46,
      y: y + 0.05,
      w: 3.68,
      h: 0.33,
      valign: "middle",
      fontFace: FONT,
      fontSize: 9.8,
      bold: true,
      color: WARNA.onSurface,
    });
  });

  tambahFooter(toc, 2, totalHalaman);

  // ---------- SLIDE 3..16: 14 BAB ----------
  BAB_SLIDE.forEach((bab, idx) => {
    const s = pptx.addSlide();
    s.background = { color: WARNA.background };

    s.addShape("rect", { x: 0, y: 0, w: 10, h: 0.1, fill: { color: WARNA.primary }, line: { type: "none" } });

    // Pill nomor bab
    s.addShape("roundRect", {
      x: 0.6,
      y: 0.36,
      w: 1.15,
      h: 0.3,
      rectRadius: 0.15,
      fill: { color: WARNA.primaryFixed },
      line: { type: "none" },
    });
    s.addText(`BAB ${String(bab.nomor).padStart(2, "0")} / 14`, {
      x: 0.6,
      y: 0.36,
      w: 1.15,
      h: 0.3,
      align: "center",
      valign: "middle",
      fontFace: FONT,
      fontSize: 8.5,
      bold: true,
      color: WARNA.primary,
    });

    if (adaLogo) {
      s.addImage({ path: logoPath, x: 8.95, y: 0.32, w: 0.45, h: 0.45 });
    }

    s.addText(bab.judul, {
      x: 0.6,
      y: 0.74,
      w: 8.2,
      h: 0.5,
      fontFace: FONT,
      fontSize: 23,
      bold: true,
      color: WARNA.onSurface,
    });

    s.addText(bab.subjudul, {
      x: 0.6,
      y: 1.24,
      w: 8.4,
      h: 0.32,
      fontFace: FONT,
      fontSize: 11.5,
      color: WARNA.secondary,
    });

    // Kartu utama poin
    s.addShape("roundRect", {
      x: 0.6,
      y: 1.72,
      w: 8.8,
      h: 2.52,
      rectRadius: 0.12,
      fill: { color: WARNA.white },
      line: { color: WARNA.surfaceBorder, width: 1 },
    });

    const bullets = bab.poin.map((teks) => ({
      text: teks,
      options: {
        bullet: { code: "25CF", color: WARNA.primary },
        spaceAfter: 9,
        fontSize: 12,
        fontFace: FONT,
        color: WARNA.onSurface,
      },
    }));

    s.addText(bullets, {
      x: 0.9,
      y: 1.94,
      w: 8.2,
      h: 2.15,
      valign: "top",
      lineSpacingMultiple: 1.2,
    });

    // Callout tips
    s.addShape("roundRect", {
      x: 0.6,
      y: 4.42,
      w: 8.8,
      h: 0.62,
      rectRadius: 0.1,
      fill: { color: WARNA.surfaceLow },
      line: { color: WARNA.surfaceBorder, width: 0.75 },
    });
    s.addShape("rect", {
      x: 0.6,
      y: 4.42,
      w: 0.08,
      h: 0.62,
      fill: { color: WARNA.primary },
      line: { type: "none" },
    });
    s.addText([
      { text: "Tips Pengurus:  ", options: { bold: true, color: WARNA.primary } },
      { text: bab.tips, options: { color: WARNA.onSurface } },
    ], {
      x: 0.84,
      y: 4.48,
      w: 8.35,
      h: 0.5,
      valign: "middle",
      fontFace: FONT,
      fontSize: 10.5,
    });

    tambahFooter(s, 3 + idx, totalHalaman);
  });

  // ---------- SLIDE 17: PENUTUP & CHECKLIST CEPAT ----------
  const last = pptx.addSlide();
  last.background = { color: WARNA.onSurface };
  last.addShape("rect", { x: 0, y: 0, w: 0.35, h: 5.625, fill: { color: WARNA.primaryContainer }, line: { type: "none" } });

  last.addText("CHECKLIST MINGGUAN & PENUTUP", {
    x: 0.85,
    y: 0.7,
    w: 7,
    h: 0.3,
    fontFace: FONT,
    fontSize: 10.5,
    bold: true,
    color: WARNA.primaryFixed,
    charSpacing: 1.5,
  });

  last.addText("Rutinitas Singkat Agar Website\nSelalu Aktif & Profesional", {
    x: 0.85,
    y: 1.05,
    w: 8.2,
    h: 1.0,
    fontFace: FONT,
    fontSize: 28,
    bold: true,
    color: WARNA.white,
    lineSpacingMultiple: 1.15,
  });

  const checklist = [
    { judul: "Setiap Senin", isi: "Cek Aspirasi Masuk, notifikasi review konten, dan pengumuman internal." },
    { judul: "Saat Ada Event", isi: "Tulis Berita/Kegiatan, unggah foto Galeri, dan perbarui status Program Kerja." },
    { judul: "Setiap Bulan", isi: "Ekspor cadangan Excel anggota & pendaftar; periksa Audit Log bila perlu." },
    { judul: "Saat Regenerasi", isi: "Jalankan SOP Bab 14, ganti akses admin, dan bagikan PPT ini ke kabinet baru." },
  ];

  checklist.forEach((item, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 0.85 + col * 4.25;
    const y = 2.3 + row * 1.12;
    last.addShape("roundRect", {
      x,
      y,
      w: 3.95,
      h: 0.92,
      rectRadius: 0.12,
      fill: { color: "1B2838" },
      line: { color: "2D4059", width: 0.75 },
    });
    last.addText(item.judul, {
      x: x + 0.22,
      y: y + 0.12,
      w: 3.5,
      h: 0.26,
      fontFace: FONT,
      fontSize: 11.5,
      bold: true,
      color: WARNA.primaryFixed,
    });
    last.addText(item.isi, {
      x: x + 0.22,
      y: y + 0.39,
      w: 3.5,
      h: 0.44,
      fontFace: FONT,
      fontSize: 10,
      color: "DFE9FA",
    });
  });

  last.addText("HIMPALUBI UNIPAR Jember  •  https://himpalubi-org.github.io/  •  Versi Digital tersedia di Menu Panduan Admin", {
    x: 0.85,
    y: 4.92,
    w: 8.5,
    h: 0.3,
    fontFace: FONT,
    fontSize: 9.5,
    color: "A8B8CE",
  });

  const outputDir = path.resolve("unduhan");
  fs.mkdirSync(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, "HIMPALUBI-Admin-Handbook.pptx");
  await pptx.writeFile({ fileName: outputPath });
  const stat = fs.statSync(outputPath);
  console.log(`Berhasil membuat ${outputPath} (${Math.round(stat.size / 1024)} KB, ${totalHalaman} slide)`);
}

bangunPpt().catch((err) => {
  console.error("Gagal membuat PPT handbook:", err);
  process.exit(1);
});
