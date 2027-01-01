// =========================================================
// HIMPALUBI: Alih Bahasa Seluruh Website Indonesia (ID) ↔ English (EN)
// Layer 1: Kamus instan akurat untuk UI, menu, & seluruh halaman publik.
// Layer 2: Mesin Google Website Translator senyap untuk berita & konten dinamis.
// =========================================================
(function (global) {
  const KUNCI_STORAGE = "himpalubi_lang";
  const ID_CONTAINER_GT = "himpalubi-gt-element";
  const ID_SCRIPT_GT = "himpalubi-gt-script";

  const KAMUS_ID_EN = {
    // Navbar, dropdown & navigasi global
    "Beranda": "Home",
    "Tentang Kami": "About Us",
    "Tentang": "About",
    "Profil HIMPALUBI": "HIMPALUBI Profile",
    "Struktur dan Kepengurusan": "Structure & Leadership",
    "Struktur Organisasi": "Organizational Structure",
    "Oprec Pengurus": "Board Recruitment",
    "OPREC Pengurus": "Board Recruitment",
    "Program Kerja": "Work Programs",
    "Organisasi Kampus": "Campus Organizations",
    "Direktori HMPS": "HMPS Directory",
    "Direktori UKM": "UKM Directory",
    "Kegiatan": "Events",
    "Kegiatan Terbaru": "Latest Events",
    "Info Lomba": "Competitions",
    "Dokumentasi": "Gallery",
    "Galeri": "Gallery",
    "Berita": "News",
    "Anggota": "Members",
    "Kontak": "Contact",
    "Masuk": "Sign In",
    "Masuk Admin": "Admin Sign In",
    "Pendaftaran": "Register",
    "Daftar": "Register",
    "Daftar Anggota": "Join Now",
    "Pendaftaran Anggota Baru": "New Member Registration",
    "Keanggotaan aktif HIMPALUBI": "Active HIMPALUBI membership",
    "Open Recruitment fungsionaris": "Open Recruitment for board members",
    "Pendaftaran Kepanitiaan": "Committee Registration",
    "Panitia kegiatan & event": "Event & activity committees",
    "Warta": "Updates",
    "Selamat datang di Portal Resmi HIMPALUBI UNIPAR Jember": "Welcome to the Official Portal of HIMPALUBI UNIPAR Jember",
    "Informasi kegiatan dan pendaftaran anggota tersedia di website ini": "Event updates and member registration are available on this website",
    "Langsung ke konten utama": "Skip to main content",

    // Beranda (Hero & seksi utama)
    "Pendidikan Luar Biasa FKIP": "Special Education · Faculty of Education",
    "Bergerak Bersama, Peduli untuk Semua": "Moving Together, Caring for All",
    "Wadah kolaborasi, advokasi inklusif, inovasi akademis, dan kepemimpinan Himpunan Mahasiswa Pendidikan Luar Biasa Universitas PGRI Argopuro Jember.": "A hub for collaboration, inclusive advocacy, academic innovation, and leadership for Special Education students at Universitas PGRI Argopuro Jember.",
    "Daftar Anggota Baru": "Register as New Member",
    "Jelajahi Agenda": "Explore Events",
    "Pendidikan Luar Biasa": "Special Education",
    "FKIP Universitas PGRI Argopuro Jember": "Faculty of Education · Universitas PGRI Argopuro Jember",
    "Ditulis dalam huruf Braille:": "Written in Braille:",
    "Berdiri": "Founded",
    "Anggota Aktif": "Active Members",
    "Divisi Aktif": "Active Divisions",
    "Pengurus Aktif": "Active Board",
    "Program Kerja Aktif": "Active Programs",
    "Membangun Generasi Pendidik Khusus yang Unggul & Inklusif": "Building a Generation of Excellent & Inclusive Special Educators",
    "HIMPALUBI (Himpunan Mahasiswa Pendidikan Luar Biasa) Universitas PGRI Argopuro Jember merupakan wadah kelembagaan mahasiswa yang berfokus pada advokasi, pengabdian disabilitas, dan pengembangan kompetensi akademis pendidikan khusus. Kami hadir sebagai katalisator potensi mahasiswa dalam memajukan pendidikan inklusif dan kepemimpinan berintegritas.": "HIMPALUBI (Special Education Student Association) at Universitas PGRI Argopuro Jember is a student organization focused on advocacy, disability community service, and academic development in special education. We empower students to advance inclusive education and principled leadership.",
    "Berpijak pada asas kepedulian dan profesionalisme, dewan kepengurusan HIMPALUBI berkomitmen menciptakan ruang kolaborasi di mana setiap ide diartikulasikan menjadi karya konkret bagi masyarakat.": "Guided by compassion and professionalism, HIMPALUBI's board is committed to fostering collaboration where every idea turns into meaningful impact for society.",
    "Pelajari Profil Selengkapnya": "Read Full Profile",
    "Advokasi Inklusif": "Inclusive Advocacy",
    "Penguatan aksesibilitas kampus, layanan Juru Bahasa Isyarat, dan pemenuhan hak pendidikan disabilitas.": "Strengthening campus accessibility, sign language interpreter services, and educational rights for persons with disabilities.",
    "Kompetensi Akademis": "Academic Excellence",
    "Kajian ilmiah, pelatihan BISINDO dan Braille, serta pengembangan media pembelajaran adaptif.": "Scholarly discussions, Indonesian Sign Language (BISINDO) & Braille training, and adaptive learning media development.",
    "Pengabdian Masyarakat": "Community Service",
    "Bakti sosial, pendampingan sekolah inklusi di Jember, dan kemitraan lintas organisasi mahasiswa.": "Social outreach, support for inclusive schools in Jember, and partnerships across student organizations.",
    "Agenda Terjadwal": "Scheduled Agenda",
    "Kegiatan & Program Kerja": "Events & Work Programs",
    "Agenda kegiatan akademik, seminar kepemimpinan, dan realisasi program kerja divisi.": "Academic agendas, leadership seminars, and division work program milestones.",
    "Lihat Seluruh Kegiatan": "View All Events",
    "Memuat agenda kegiatan…": "Loading events…",
    "Warta Resmi": "Official News",
    "Berita & Publikasi HIMPALUBI": "HIMPALUBI News & Publications",
    "Pusat informasi kebijakan himpunan, prestasi mahasiswa, dan pengumuman akademik.": "Official updates on association initiatives, student achievements, and academic announcements.",
    "Arsip Berita Lengkap": "Full News Archive",
    "Memuat berita…": "Loading news…",
    "Baca Selengkapnya": "Read More",
    "Unit Kegiatan Mahasiswa (UKM)": "Student Activity Units (UKM)",
    "Unit kegiatan mahasiswa Universitas PGRI Argopuro Jember yang kami dukung.": "Student activity units at Universitas PGRI Argopuro Jember that we collaborate with.",
    "Lihat semua UKM": "View all UKM",
    "Suara Anggota": "Member Voices",
    "Kata Mereka tentang HIMPALUBI": "What People Say About HIMPALUBI",
    "Saluran Aspirasi & Kerjasama": "Feedback & Partnership Channel",
    "Hubungi HIMPALUBI UNIPAR": "Contact HIMPALUBI UNIPAR",
    "Sampaikan pertanyaan, usulan program, aspirasi mahasiswa, atau permohonan kolaborasi bersama himpunan.": "Send us questions, program ideas, student feedback, or collaboration requests.",
    "Formulir Aspirasi & Pesan Mahasiswa": "Student Feedback & Message Form",
    "Setiap pesan yang masuk akan diteruskan ke divisi terkait untuk ditindaklanjuti.": "Every submitted message will be forwarded to the relevant division for follow-up.",
    "Nama Lengkap": "Full Name",
    "Alamat Email": "Email Address",
    "Perihal / Kategori": "Subject / Category",
    "Advokasi & Fasilitas Perkuliahan": "Advocacy & Campus Facilities",
    "Pertanyaan Seputar Program Kerja": "Questions About Work Programs",
    "Kolaborasi & Kemitraan Kegiatan": "Event Collaboration & Partnership",
    "Saran & Masukan Umum": "General Suggestions & Feedback",
    "Pesan / Aspirasi": "Message / Feedback",
    "Kirim Pesan Aspirasi": "Send Message",
    "Sekretariat Himpunan": "Association Office",
    "Alamat": "Address",
    "Email": "Email",
    "Email Resmi": "Official Email",
    "Jam Layanan Piket": "Office Hours",
    "Telepon / WhatsApp": "Phone / WhatsApp",
    "Senin - Jumat: 09.00 - 17.00 WIB": "Monday - Friday: 09:00 - 17:00 (WIB / UTC+7)",
    "JARINGAN DIGITAL": "DIGITAL CHANNELS",
    "Ikuti Publikasi Resmi Himpunan": "Follow Our Official Channels",
    "Dapatkan pembaruan langsung terkait kegiatan kemahasiswaan dan advokasi inklusif.": "Get the latest updates on student activities and inclusive advocacy.",

    // Halaman Berita & Detail Berita
    "Warta dan Berita HIMPALUBI": "HIMPALUBI News & Stories",
    "Kabar advokasi inklusif, karya tulis mahasiswa, prestasi, dan informasi terkini seputar Pendidikan Luar Biasa di Universitas PGRI Argopuro Jember.": "Updates on inclusive advocacy, student writings, achievements, and the latest Special Education news at Universitas PGRI Argopuro Jember.",
    "Warta Terkini & Liputan Khusus": "Latest News & Special Reports",
    "Warta Terkait Lainnya": "Related News",
    "Semua": "All",
    "Kembali ke Berita": "Back to News",
    "Dengar": "Listen",
    "Bagikan": "Share",
    "Bagikan Artikel": "Share Article",
    "Suka": "Like",
    "Tidak Suka": "Dislike",
    "Komentar": "Comments",
    "Unduh": "Download",
    "Unduh Foto": "Download Photo",
    "Kirim Komentar": "Post Comment",
    "Komentar Pembaca": "Reader Comments",
    "Belum ada komentar. Jadilah yang pertama berkomentar!": "No comments yet. Be the first to comment!",
    "Tersimpan di perangkat ini.": "Saved on this device.",
    "Komentar tampil untuk semua pengunjung.": "Comments are visible to all visitors.",

    // Halaman Tentang, Struktur, Program Kerja, Kegiatan, Galeri, Lomba, Direktori, Kontak
    "Tentang HIMPALUBI UNIPAR": "About HIMPALUBI UNIPAR",
    "Mengenal visi, misi, sejarah, dan komitmen Himpunan Mahasiswa Pendidikan Luar Biasa Universitas PGRI Argopuro Jember.": "Explore the vision, mission, history, and commitment of the Special Education Student Association at Universitas PGRI Argopuro Jember.",
    "Profil": "Profile",
    "Sejarah": "History",
    "Visi & Misi": "Vision & Mission",
    "Struktur Organisasi HIMPALUBI": "HIMPALUBI Organizational Structure",
    "Susunan Badan Pengurus Harian (BPH) dan divisi fungsionaris HIMPALUBI UNIPAR Jember.": "Executive Board (BPH) and division structure of HIMPALUBI UNIPAR Jember.",
    "Program Kerja HIMPALUBI": "HIMPALUBI Work Programs",
    "Program kerja dan inisiatif kemahasiswaan HIMPALUBI UNIPAR, dikelompokkan per divisi lengkap dengan statusnya.": "Student initiatives and work programs of HIMPALUBI UNIPAR, grouped by division with live progress status.",
    "Agenda dan Kegiatan Mahasiswa": "Student Events & Agenda",
    "Seminar, advokasi pendidikan inklusif, pelatihan, bakti sosial, dan pengembangan kapasitas mahasiswa HIMPALUBI UNIPAR Jember.": "Seminars, inclusive education advocacy, workshops, community outreach, and leadership programs by HIMPALUBI UNIPAR Jember.",
    "Belum ada kegiatan yang diunggah": "No events published yet",
    "Galeri Momen dan Dokumentasi Kegiatan": "Moments Gallery & Event Documentation",
    "Foto-foto kegiatan kemahasiswaan, pengabdian masyarakat, dan advokasi inklusif HIMPALUBI UNIPAR Jember. Klik foto untuk memperbesar.": "Photos of student activities, community service, and inclusive advocacy by HIMPALUBI UNIPAR Jember. Click any photo to enlarge.",
    "Galeri Dokumentasi": "Documentation Gallery",
    "Dokumentasi Resmi": "Official Documentation",
    "Dokumentasi Lainnya": "More Documentation",
    "Arsip Organisasi": "Organization Archive",
    "Perbesar Foto": "Enlarge Photo",
    "Buka Dokumentasi": "Open Documentation",
    "Foto": "Photos",
    "Tautan": "Links",
    "Lomba yang diselenggarakan HIMPALUBI: kategori, juknis, dan pendaftaran.": "Competitions hosted by HIMPALUBI: categories, guidelines, and registration.",
    "Direktori HMPS & HMP UNIPAR": "UNIPAR HMPS & HMP Directory",
    "Direktori HMPS & HMP": "HMPS & HMP Directory",
    "Temukan organisasi HMPS dan HMP di lingkungan UNIPAR Jember.": "Discover departmental student associations across UNIPAR Jember.",
    "Direktori UKM & UKK UNIPAR": "UNIPAR UKM & UKK Directory",
    "Direktori UKM & UKK": "UKM & UKK Directory",
    "Kenali UKM dan UKK UNIPAR Jember, lihat pengenalan singkat, dan kunjungi profil media sosialnya.": "Explore student activity units at UNIPAR Jember, read short profiles, and visit their social channels.",
    "Hubungi HIMPALUBI": "Contact HIMPALUBI",
    "Sampaikan pertanyaan, ajakan kerja sama, atau aspirasi Anda. Pengurus akan membalas melalui kanal di bawah ini.": "Send questions, collaboration proposals, or feedback. Our board will respond through the channels below.",
    "Media sosial": "Social Media",
    "Lokasi kampus": "Campus Location",

    // Halaman Pendaftaran, OPREC, Kepanitiaan & Pengumuman
    "Pendaftaran Anggota Baru HIMPALUBI": "HIMPALUBI New Member Registration",
    "Isi formulir pendaftaran di bawah ini untuk bergabung menjadi anggota aktif Himpunan Mahasiswa Pendidikan Luar Biasa Universitas PGRI Argopuro Jember.": "Fill out the form below to join as an active member of the Special Education Student Association at Universitas PGRI Argopuro Jember.",
    "Pendaftaran Anggota Baru Sedang Ditutup": "New Member Registration Is Currently Closed",
    "Status Pendaftaran Belum Dapat Dimuat": "Registration Status Unavailable",
    "Open Recruitment Pengurus HIMPALUBI": "HIMPALUBI Board Open Recruitment",
    "Tentang Open Recruitment": "About Open Recruitment",
    "Calon Pengurus": "Prospective Board Members",
    "Bidang & Divisi Kepengurusan": "Board Divisions & Departments",
    "Tahapan Seleksi & Jadwal Pendaftaran": "Selection Stages & Registration Schedule",
    "Informasi Pengumuman Hasil Seleksi": "Selection Result Announcement Info",
    "Formulir Pendaftaran OPREC Pengurus": "Board OPREC Registration Form",
    "Pendaftaran Kepanitiaan HIMPALUBI": "HIMPALUBI Committee Registration",
    "Kegiatan yang Membuka Pendaftaran Panitia": "Events Recruiting Committee Members",
    "Semua Kegiatan": "All Events",
    "Pendaftaran Dibuka": "Open for Registration",
    "Akan Datang": "Upcoming",
    "Sie Kepanitiaan dan Tanggung Jawab": "Committee Divisions & Responsibilities",
    "Alur Bergabung Menjadi Panitia": "How to Join the Committee",
    "Ketentuan Calon Panitia": "Committee Applicant Requirements",
    "Informasi Pengumuman Kepanitiaan": "Committee Announcement Info",
    "Formulir Pendaftaran Kepanitiaan": "Committee Registration Form",
    "Pengumuman Hasil Seleksi OPREC": "OPREC Selection Results Announcement",
    "Hanya peserta yang dinyatakan diterima dan telah dipublikasikan oleh admin yang ditampilkan pada halaman ini. Data pribadi pendaftar tetap terlindungi.": "Only accepted applicants published by administrators are displayed here. Personal applicant data remains protected.",
    "Daftar Hasil Seleksi": "Selection Results List",
    "Cari Nama atau Kode Pendaftaran": "Search Name or Registration Code",
    "Filter Kegiatan": "Filter by Event",

    // Footer
    "Himpunan Mahasiswa Pendidikan Luar Biasa Universitas PGRI Argopuro Jember, bergerak untuk peradaban pendidikan yang inklusif dan aksesibel bagi semua.": "Special Education Student Association at Universitas PGRI Argopuro Jember, advancing inclusive and accessible education for all.",
    "Tautan Cepat": "Quick Links",
    "Profil Organisasi": "Organization Profile",
    "Berita & Publikasi": "News & Publications",
    "Layanan Akademik": "Academic Links",
    "Kontak Sekretariat": "Office Contact",
    "Tentang Organisasi": "About Organization",
    "Bantuan & Kontak": "Help & Contact",
    "Portal Admin": "Admin Portal",
    "Seluruh Hak Cipta Dilindungi.": "All Rights Reserved.",
    "Kebijakan Privasi": "Privacy Policy",
    "Media sosial": "Social Media",
    "Pengurus Periode 2025–2026": "Board Term 2025–2026",
    "Agenda Kegiatan": "Activity Agenda",
  };

  const PLACEHOLDER_ID_EN = {
    "Nama Anda": "Your full name",
    "nama@email.com": "you@email.com",
    "Tuliskan aspirasi atau pertanyaan Anda...": "Write your feedback, question, or proposal...",
    "Cari berita...": "Search news...",
    "Cari kegiatan...": "Search events...",
    "Cari nama atau kode...": "Search name or code...",
    "Cari judul atau keterangan foto...": "Search photo title or caption...",
    "Nama Anda...": "Your name...",
    "Tulis komentar...": "Write a comment...",
  };

  const ARIA_ID_EN = {
    "Buka pencarian": "Open search",
    "Buka menu navigasi": "Open navigation menu",
    "Tutup bar pengumuman": "Close announcement bar",
    "Navigasi Utama": "Main Navigation",
    "Navigasi Bawah": "Bottom Navigation",
    "Pilihan bahasa": "Language switcher",
    "Cari foto di galeri": "Search gallery photos",
    "Filter tipe galeri": "Filter gallery type",
  };

  const teksAsli = new WeakMap();
  const placeholderAsli = new WeakMap();
  const ariaAsli = new WeakMap();
  const titleAsli = { nilai: null };
  let gtSedangDimuat = false;
  let gtSiap = false;
  let observerAktif = false;

  function normalisasiSpasi(str) {
    return String(str || "").replace(/\s+/g, " ").trim();
  }

  function ambilBahasaTersimpan() {
    try {
      const simpan = global.localStorage ? global.localStorage.getItem(KUNCI_STORAGE) : null;
      return simpan === "en" ? "en" : "id";
    } catch {
      return "id";
    }
  }

  function simpanBahasa(lang) {
    try {
      if (global.localStorage) global.localStorage.setItem(KUNCI_STORAGE, lang);
    } catch {}
  }

  function setCookieGoogTrans(nilai) {
    if (typeof document === "undefined") return;
    try {
      const exp = nilai ? "; path=/" : "; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
      document.cookie = `googtrans=${nilai || ""}${exp}`;
      const host = global.location && global.location.hostname ? global.location.hostname : "";
      if (host && host.includes(".") && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
        document.cookie = `googtrans=${nilai || ""}; domain=.${host}${exp}`;
        const parts = host.split(".");
        if (parts.length >= 2) {
          document.cookie = `googtrans=${nilai || ""}; domain=.${parts.slice(-2).join(".")}${exp}`;
        }
      }
    } catch {}
  }

  function apakahCookieEnAktif() {
    if (typeof document === "undefined") return false;
    return /(?:^|;\s*)googtrans=\/id\/en(?:;|$)/.test(document.cookie || "");
  }

  function tandaiElemenTerlindung(root) {
    if (!root || typeof root.querySelectorAll !== "function") return;
    const selektor = [
      ".material-symbols-outlined",
      ".lang-switch",
      ".braille__cells",
      "code",
      "pre",
      "kbd",
      ".nav-capsule__brand-text",
    ].join(",");
    root.querySelectorAll(selektor).forEach((el) => {
      if (!el.classList.contains("notranslate")) el.classList.add("notranslate");
      if (el.getAttribute("translate") !== "no") el.setAttribute("translate", "no");
    });
  }

  function perbaruiTombolBendera(lang) {
    if (typeof document === "undefined") return;
    document.querySelectorAll("[data-lang-choice]").forEach((btn) => {
      const aktif = btn.getAttribute("data-lang-choice") === lang;
      btn.classList.toggle("is-active", aktif);
      btn.setAttribute("aria-pressed", String(aktif));
    });
  }

  function terapkanKeNode(root, lang) {
    if (!root || typeof document === "undefined" || typeof document.createTreeWalker !== "function") return;
    tandaiElemenTerlindung(root);

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        const tag = p.tagName;
        if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT") return NodeFilter.FILTER_REJECT;
        if (p.classList && p.classList.contains("material-symbols-outlined")) return NodeFilter.FILTER_REJECT;
        if (p.closest && p.closest(".lang-switch")) return NodeFilter.FILTER_REJECT;
        return node.nodeValue && node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });

    let node;
    while ((node = walker.nextNode())) {
      const mentah = node.nodeValue;
      const kunci = normalisasiSpasi(mentah);
      if (!teksAsli.has(node)) {
        if (Object.prototype.hasOwnProperty.call(KAMUS_ID_EN, kunci)) {
          teksAsli.set(node, { raw: mentah, key: kunci });
        } else {
          continue;
        }
      }
      const info = teksAsli.get(node);
      if (lang === "en") {
        const terjemahan = KAMUS_ID_EN[info.key];
        if (terjemahan) {
          const spasiAwal = /^\s/.test(info.raw) ? " " : "";
          const spasiAkhir = /\s$/.test(info.raw) ? " " : "";
          node.nodeValue = spasiAwal + terjemahan + spasiAkhir;
          // Tandai elemen kamus agar tidak diterjemahkan ganda oleh mesin Google
          const parent = node.parentElement;
          if (parent && parent.childNodes.length === 1 && !parent.classList.contains("notranslate")) {
            parent.classList.add("notranslate");
            parent.setAttribute("translate", "no");
            parent.dataset.dictTranslated = "1";
          }
        }
      } else {
        node.nodeValue = info.raw;
        const parent = node.parentElement;
        if (parent && parent.dataset && parent.dataset.dictTranslated === "1") {
          parent.classList.remove("notranslate");
          parent.removeAttribute("translate");
          delete parent.dataset.dictTranslated;
        }
      }
    }

    root.querySelectorAll("input[placeholder], textarea[placeholder]").forEach((el) => {
      if (!placeholderAsli.has(el)) {
        const asli = el.getAttribute("placeholder") || "";
        if (Object.prototype.hasOwnProperty.call(PLACEHOLDER_ID_EN, asli)) {
          placeholderAsli.set(el, asli);
        } else {
          return;
        }
      }
      const asli = placeholderAsli.get(el);
      el.setAttribute("placeholder", lang === "en" ? PLACEHOLDER_ID_EN[asli] : asli);
    });

    root.querySelectorAll("[aria-label]").forEach((el) => {
      if (!ariaAsli.has(el)) {
        const asli = el.getAttribute("aria-label") || "";
        if (Object.prototype.hasOwnProperty.call(ARIA_ID_EN, asli)) {
          ariaAsli.set(el, asli);
        } else {
          return;
        }
      }
      const asli = ariaAsli.get(el);
      el.setAttribute("aria-label", lang === "en" ? ARIA_ID_EN[asli] : asli);
    });
  }

  function pilihBahasaGoogle(targetLang, percobaan = 0) {
    if (typeof document === "undefined") return;
    const combo = document.querySelector(".goog-te-combo");
    if (!combo) {
      if (percobaan < 24) {
        global.setTimeout(() => pilihBahasaGoogle(targetLang, percobaan + 1), 250);
      }
      return;
    }
    if (combo.value !== targetLang) {
      combo.value = targetLang;
      combo.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  function muatGoogleTranslate(targetLang) {
    if (typeof document === "undefined" || !document.body) return;
    if (!document.getElementById(ID_CONTAINER_GT)) {
      const box = document.createElement("div");
      box.id = ID_CONTAINER_GT;
      box.className = "himpalubi-gt-hidden";
      box.setAttribute("aria-hidden", "true");
      document.body.appendChild(box);
    }

    if (gtSiap) {
      pilihBahasaGoogle(targetLang);
      return;
    }
    if (gtSedangDimuat) return;
    gtSedangDimuat = true;

    global.__himpalubiGoogleTranslateInit = function () {
      try {
        if (global.google && global.google.translate && global.google.translate.TranslateElement) {
          new global.google.translate.TranslateElement(
            {
              pageLanguage: "id",
              includedLanguages: "id,en",
              autoDisplay: false,
            },
            ID_CONTAINER_GT
          );
          gtSiap = true;
          const aktif = ambilBahasaTersimpan();
          if (aktif === "en") pilihBahasaGoogle("en");
        }
      } catch {}
    };

    if (!document.getElementById(ID_SCRIPT_GT)) {
      const s = document.createElement("script");
      s.id = ID_SCRIPT_GT;
      s.src = "https://translate.google.com/translate_a/element.js?cb=__himpalubiGoogleTranslateInit";
      s.async = true;
      s.defer = true;
      s.onerror = () => { gtSedangDimuat = false; };
      document.head.appendChild(s);
    }
  }

  function pasangObserverDinamis() {
    if (observerAktif || typeof MutationObserver !== "function" || typeof document === "undefined" || !document.body) return;
    observerAktif = true;
    let timer = null;
    const obs = new MutationObserver((mutations) => {
      let adaNodeBaru = false;
      for (const m of mutations) {
        if (m.addedNodes && m.addedNodes.length) {
          adaNodeBaru = true;
          m.addedNodes.forEach((n) => {
            if (n.nodeType === 1) tandaiElemenTerlindung(n);
          });
        }
      }
      if (!adaNodeBaru) return;
      if (ambilBahasaTersimpan() !== "en") return;
      clearTimeout(timer);
      timer = global.setTimeout(() => {
        terapkanKeNode(document.body, "en");
      }, 120);
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  function terapkan(langInput) {
    const lang = langInput === "en" ? "en" : "id";
    if (typeof document === "undefined") return lang;
    if (titleAsli.nilai === null) titleAsli.nilai = document.title;
    document.documentElement.lang = lang;
    document.documentElement.dataset.himpalubiLang = lang;
    terapkanKeNode(document.body, lang);
    perbaruiTombolBendera(lang);
    if (document.body?.dataset?.page === "beranda") {
      document.title = lang === "en"
        ? "HIMPALUBI UNIPAR Jember | Special Education Student Association"
        : titleAsli.nilai;
    }
    if (lang === "en") {
      setCookieGoogTrans("/id/en");
      muatGoogleTranslate("en");
    }
    return lang;
  }

  function setBahasa(langInput) {
    const lang = langInput === "en" ? "en" : "id";
    const sebelumnyaEn = ambilBahasaTersimpan() === "en" || apakahCookieEnAktif();
    simpanBahasa(lang);

    if (lang === "id") {
      setCookieGoogTrans("");
      terapkan("id");
      if (typeof document !== "undefined" && typeof CustomEvent === "function") {
        document.dispatchEvent(new CustomEvent("himpalubi:lang-change", { detail: { lang } }));
      }
      // Jika Google Translate sempat memodifikasi teks artikel dinamis, muat ulang bersih ke Bahasa Indonesia asli.
      if (gtSiap || (typeof document !== "undefined" && document.documentElement.classList.contains("translated-ltr")) || sebelumnyaEn && apakahCookieEnAktif()) {
        global.location.reload();
      }
      return lang;
    }

    setCookieGoogTrans("/id/en");
    terapkan("en");
    muatGoogleTranslate("en");
    if (typeof document !== "undefined" && typeof CustomEvent === "function") {
      document.dispatchEvent(new CustomEvent("himpalubi:lang-change", { detail: { lang } }));
    }
    return lang;
  }

  function pasangListener() {
    if (typeof document === "undefined" || pasangListener._sudah) return;
    pasangListener._sudah = true;
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-lang-choice]");
      if (!btn) return;
      const targetLang = btn.getAttribute("data-lang-choice");
      setBahasa(targetLang);
    });
  }

  function init() {
    pasangListener();
    pasangObserverDinamis();
    terapkan(ambilBahasaTersimpan());
  }

  const api = {
    KAMUS_ID_EN,
    PLACEHOLDER_ID_EN,
    ARIA_ID_EN,
    ambilBahasaTersimpan,
    terapkan,
    setBahasa,
    init,
  };

  global.HimpalubiLang = api;

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
