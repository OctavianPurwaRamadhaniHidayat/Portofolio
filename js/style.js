const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

// Any horizontal track can declare its own progress meter and arrow controls.
document.querySelectorAll("[data-scroll-progress]").forEach((track) => {
  const progressMeter = document.querySelector(track.dataset.scrollProgress);
  const controls = document.querySelector(`[data-controls-for="#${track.id}"]`);
  const buttons = controls ? [...controls.querySelectorAll(".carousel-arrow")] : [];
  const cards = [...track.querySelectorAll(".project-card")];

  const moveTrack = (direction) => {
    if (!cards.length) {
      track.scrollBy({ left: direction * track.clientWidth * 0.78, behavior: "smooth" });
      return;
    }
    const focused = cards.find((card) => card.classList.contains("is-focused")) || cards[0];
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    track.scrollBy({ left: direction * (focused.getBoundingClientRect().width + gap), behavior: "smooth" });
  };

  const updateFocusedCard = () => {
    if (!cards.length) return;
    const trackBounds = track.getBoundingClientRect();
    const center = trackBounds.left + track.clientWidth / 2;
    let focusedIndex = 0;
    let nearestDistance = Infinity;
    cards.forEach((card, index) => {
      const bounds = card.getBoundingClientRect();
      const distance = Math.abs(bounds.left + bounds.width / 2 - center);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        focusedIndex = index;
      }
    });
    cards.forEach((card, index) => {
      card.classList.toggle("is-focused", index === focusedIndex);
      card.classList.toggle("is-neighbor", Math.abs(index - focusedIndex) === 1);
    });
  };

  const updateProgress = () => {
    updateFocusedCard();
    const maxScroll = Math.max(track.scrollWidth - track.clientWidth, 0);
    const progress = maxScroll ? Math.min(Math.max(track.scrollLeft / maxScroll, 0), 1) : 0;
    if (progressMeter) {
      const thumbWidth = Math.min(100, (track.clientWidth / Math.max(track.scrollWidth, 1)) * 100);
      const value = Math.round(progress * 100);
      const thumb = progressMeter.querySelector("span");
      if (thumb) {
        thumb.style.width = `${thumbWidth}%`;
        thumb.style.marginLeft = `${progress * (100 - thumbWidth)}%`;
      }
      progressMeter.setAttribute("aria-valuenow", String(value));
      progressMeter.setAttribute("aria-valuetext", `${value}%`);
    }
    buttons.forEach((button) => {
      const previous = button.dataset.direction === "prev";
      button.disabled = previous ? track.scrollLeft <= 2 : track.scrollLeft >= maxScroll - 2;
    });
  };

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const direction = button.dataset.direction === "prev" ? -1 : 1;
      moveTrack(direction);
    });
  });

  track.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    moveTrack(event.key === "ArrowRight" ? 1 : -1);
  });

  track.addEventListener("wheel", (event) => {
    if (!event.shiftKey || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
    event.preventDefault();
    track.scrollLeft += event.deltaY;
  }, { passive: false });

  track.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress, { passive: true });
  updateProgress();

  // Clicking a side card brings it into focus first; clicking a focused card opens its detail drawer.
  cards.forEach((card) => {
    card.addEventListener("click", (event) => {
      if (event.target.closest("a, button")) return;
      if (!card.classList.contains("is-focused")) {
        card.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", inline: "center", block: "nearest" });
        return;
      }
      if (card.dataset.projectId) openProjectDrawer(card.dataset.projectId, card);
    });
  });
});

// Move the decorative background layers more slowly than the page content.
const parallaxLayers = [...document.querySelectorAll("[data-parallax]")];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let parallaxFrame = null;

const updateParallax = () => {
  parallaxFrame = null;
  if (reduceMotion.matches) {
    parallaxLayers.forEach((layer) => { layer.style.removeProperty("--parallax-y"); });
    return;
  }

  const viewportHeight = window.innerHeight;
  parallaxLayers.forEach((layer) => {
    const bounds = layer.parentElement.getBoundingClientRect();
    if (bounds.bottom < -viewportHeight * 0.3 || bounds.top > viewportHeight * 1.3) return;
    const speed = Number(layer.dataset.parallax) || 0.1;
    const offset = (viewportHeight / 2 - (bounds.top + bounds.height / 2)) * speed;
    layer.style.setProperty("--parallax-y", `${offset.toFixed(1)}px`);
  });
};

const requestParallaxUpdate = () => {
  if (parallaxFrame === null) parallaxFrame = requestAnimationFrame(updateParallax);
};

if (parallaxLayers.length) {
  window.addEventListener("scroll", requestParallaxUpdate, { passive: true });
  window.addEventListener("resize", requestParallaxUpdate, { passive: true });
  reduceMotion.addEventListener?.("change", requestParallaxUpdate);
  requestParallaxUpdate();
}

// Smooth shared-element glide carrying the portrait from Hero into About using GPU transform only.
const portraitShuttle = document.getElementById("portrait-shuttle");
const heroSection = document.getElementById("home");
const aboutSection = document.getElementById("about");
const aboutPortrait = document.querySelector(".about-portrait");
const portraitRevealAreas = [...document.querySelectorAll("#portrait-shuttle, .about-portrait")];
let portraitFrame = null;
let shuttleBaseWidth = 0;
let shuttleBaseHeight = 0;

const measurePortraitShuttle = () => {
  if (!portraitShuttle) return;
  if (window.innerWidth <= 700) {
    shuttleBaseWidth = Math.min(Math.max(window.innerWidth * 0.56, 200), 275);
    shuttleBaseHeight = Math.min(window.innerHeight * 0.82, shuttleBaseWidth / 0.49);
  } else if (window.innerWidth <= 900) {
    shuttleBaseWidth = Math.min(Math.max(window.innerWidth * 0.38, 300), 560);
    shuttleBaseHeight = Math.min(window.innerHeight * 0.88, shuttleBaseWidth / 0.49);
  } else {
    shuttleBaseWidth = Math.min(Math.max(window.innerWidth * 0.42, 440), 900);
    shuttleBaseHeight = Math.min(window.innerHeight * 0.9, shuttleBaseWidth / 0.49);
  }
  portraitShuttle.style.width = `${shuttleBaseWidth.toFixed(1)}px`;
  portraitShuttle.style.height = `${shuttleBaseHeight.toFixed(1)}px`;
};

const syncPortraitColorState = (source, target) => {
  if (!source || !target) return;
  const fullColor = source.classList.contains("is-full-color");
  target.classList.toggle("is-full-color", fullColor);
  const targetColor = target.querySelector(".portrait-color");
  if (targetColor && fullColor) targetColor.classList.add("is-revealing");
  if (targetColor && !fullColor) targetColor.classList.remove("is-revealing", "is-rippling");
};

const updatePortraitPosition = () => {
  portraitFrame = null;
  if (!portraitShuttle || !heroSection || !aboutSection || !aboutPortrait) return;
  if (reduceMotion.matches) {
    portraitShuttle.style.visibility = "hidden";
    portraitShuttle.style.opacity = "0";
    aboutPortrait.style.opacity = "1";
    return;
  }

  if (!shuttleBaseWidth || !shuttleBaseHeight) measurePortraitShuttle();

  const start = heroSection.offsetTop;
  const end = aboutSection.offsetTop;
  const span = Math.max(end - start, 1);
  const rawProgress = Math.min(Math.max((window.scrollY - start) / span, 0), 1);

  if (rawProgress >= 0.999) {
    portraitShuttle.style.visibility = "hidden";
    portraitShuttle.style.opacity = "0";
    aboutPortrait.style.opacity = "1";
    return;
  }

  const isMobile = window.innerWidth <= 700;
  const easedProgress = rawProgress * rawProgress * (3 - 2 * rawProgress);
  const target = aboutPortrait.getBoundingClientRect();
  const startBottomX = isMobile ? window.innerWidth * 0.74 : window.innerWidth * 0.53;
  const startBottomY = isMobile
    ? window.innerHeight * 0.54 + shuttleBaseHeight / 2
    : window.innerHeight * 0.52 + shuttleBaseHeight / 2;
  const targetBottomX = target.left + target.width / 2;
  const targetBottomY = target.bottom;
  const targetScale = target.height / Math.max(shuttleBaseHeight, 1);

  const currentX = startBottomX + (targetBottomX - startBottomX) * easedProgress;
  const currentY = startBottomY + (targetBottomY - startBottomY) * easedProgress;
  const currentScale = 1 + (targetScale - 1) * easedProgress;
  const tx = currentX - shuttleBaseWidth / 2;
  const ty = currentY - shuttleBaseHeight;

  portraitShuttle.style.visibility = "visible";
  portraitShuttle.style.opacity = "1";
  portraitShuttle.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${currentScale.toFixed(4)})`;
  aboutPortrait.style.opacity = "0";
};

const requestPortraitUpdate = () => {
  if (portraitFrame === null) portraitFrame = requestAnimationFrame(updatePortraitPosition);
};

if (portraitShuttle) {
  measurePortraitShuttle();
  window.addEventListener("scroll", requestPortraitUpdate, { passive: true });
  window.addEventListener("resize", () => {
    measurePortraitShuttle();
    requestPortraitUpdate();
  }, { passive: true });
  reduceMotion.addEventListener?.("change", requestPortraitUpdate);
  requestPortraitUpdate();
}

portraitRevealAreas.forEach((area) => {
  const colorLayer = area.querySelector(".portrait-color");
  if (!colorLayer) return;

  area.addEventListener("pointermove", (event) => {
    if (area.classList.contains("is-full-color") || area.classList.contains("is-rippling")) return;
    const bounds = area.getBoundingClientRect();
    const cursorX = `${(event.clientX - bounds.left).toFixed(1)}px`;
    const cursorY = `${(event.clientY - bounds.top).toFixed(1)}px`;
    colorLayer.style.setProperty("--cursor-x", cursorX);
    colorLayer.style.setProperty("--cursor-y", cursorY);
    area.style.setProperty("--cursor-x", cursorX);
    area.style.setProperty("--cursor-y", cursorY);
    colorLayer.classList.add("is-revealing");
  });
  area.addEventListener("pointerleave", () => {
    if (!area.classList.contains("is-full-color") && !area.classList.contains("is-rippling")) {
      colorLayer.classList.remove("is-revealing");
    }
  });
  area.addEventListener("click", (event) => {
    if (event.target !== area && !event.target.matches?.(".portrait-base")) return;
    const bounds = area.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const cursorX = `${x.toFixed(1)}px`;
    const cursorY = `${y.toFixed(1)}px`;
    colorLayer.style.setProperty("--cursor-x", cursorX);
    colorLayer.style.setProperty("--cursor-y", cursorY);
    area.style.setProperty("--cursor-x", cursorX);
    area.style.setProperty("--cursor-y", cursorY);

    if (area.classList.contains("is-full-color")) {
      area.classList.remove("is-full-color");
      colorLayer.classList.remove("is-rippling");
      colorLayer.classList.add("is-revealing");
      const other = area === portraitShuttle ? aboutPortrait : portraitShuttle;
      syncPortraitColorState(area, other);
      return;
    }

    const farthestX = Math.max(Math.abs(x), Math.abs(bounds.width - x));
    const farthestY = Math.max(Math.abs(y), Math.abs(bounds.height - y));
    const rippleRadius = Math.hypot(farthestX, farthestY) + 12;
    const rippleScale = rippleRadius / 9;
    colorLayer.style.setProperty("--ripple-radius", `${rippleRadius.toFixed(1)}px`);
    colorLayer.style.setProperty("--ripple-scale", rippleScale.toFixed(2));
    area.style.setProperty("--ripple-scale", rippleScale.toFixed(2));
    area.classList.add("is-rippling", "water-ripple");
    colorLayer.classList.add("is-revealing");
    colorLayer.classList.remove("is-rippling");
    void colorLayer.offsetWidth;
    colorLayer.classList.add("is-rippling");
    colorLayer.addEventListener("animationend", (animationEvent) => {
      if (animationEvent.animationName !== "portrait-color-spread") return;
      area.classList.remove("is-rippling", "water-ripple");
      area.classList.add("is-full-color");
      colorLayer.classList.remove("is-rippling");
      colorLayer.classList.add("is-revealing");
      const other = area === portraitShuttle ? aboutPortrait : portraitShuttle;
      syncPortraitColorState(area, other);
    }, { once: true });
  });
  if (area.matches(".about-portrait")) {
    area.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      area.click();
    });
  }
});

// Give every call-to-action and carousel arrow a restrained magnetic pull.
if (!reduceMotion.matches) {
  document.querySelectorAll(".btn, .carousel-arrow").forEach((button) => {
    button.addEventListener("pointermove", (event) => {
      const bounds = button.getBoundingClientRect();
      const pull = button.classList.contains("carousel-arrow") ? 0.18 : 0.16;
      const maxOffset = button.classList.contains("carousel-arrow") ? 7 : 12;
      const x = Math.max(-maxOffset, Math.min(maxOffset, (event.clientX - bounds.left - bounds.width / 2) * pull));
      const y = Math.max(-maxOffset, Math.min(maxOffset, (event.clientY - bounds.top - bounds.height / 2) * pull));
      button.style.setProperty("--mag-x", `${x.toFixed(1)}px`);
      button.style.setProperty("--mag-y", `${y.toFixed(1)}px`);
    });
    button.addEventListener("pointerleave", () => {
      button.style.setProperty("--mag-x", "0px");
      button.style.setProperty("--mag-y", "0px");
    });
  });
}

// Bilingual dictionary (Bahasa Indonesia & English) for UI chrome and case studies.
const uiTranslations = {
  id: {
    metaTitle: "Octavian Purwa — Portfolio",
    metaDesc: "Portofolio Octavian Purwa Ramadhani Hidayat — pengembangan web, UI/UX, dan analisis produk.",
    langAria: "Pilih bahasa",
    langMenuAria: "Pilihan bahasa",
    portraitAria: "Klik untuk menampilkan seluruh warna foto",
    controlsAria: "Kontrol galeri proyek",
    prevArrowAria: "Proyek sebelumnya",
    nextArrowAria: "Proyek berikutnya",
    trackAria: "Galeri proyek, geser ke samping untuk melihat proyek berikutnya",
    progressAria: "Posisi galeri proyek",
    drawerCloseAria: "Tutup detail proyek",
    skillsWebAria: "Teknologi web development",
    skillsUiuxAria: "Tools dan metode UI/UX design",
    skillsProductAria: "Metode product dan analisis sistem",
    contactSocialsAria: "Tautan kontak dan media sosial",
    "hero.desc": "Mahasiswa PSTI Universitas Pendidikan Indonesia Kampus Purwakarta. Saya senang menghubungkan kebutuhan pengguna dengan produk digital yang jelas, fungsional, dan mudah digunakan.",
    "hero.ctaProjects": "Jelajahi proyek",
    "hero.ctaCv": "Lihat CV",
    "hero.scrollCue": "Gulir untuk mengenal saya",
    "about.title": "Berangkat dari rasa ingin tahu, berujung pada solusi.",
    "about.lead": "Saya tertarik pada bagaimana teknologi, desain, dan kebutuhan manusia bertemu.",
    "about.body": "Sebagai mahasiswa Pendidikan Sistem dan Teknologi Informasi di Universitas Pendidikan Indonesia Kampus Purwakarta, saya mengeksplorasi proses membangun produk digital dari beberapa sisi seperti memahami masalah, menyusun alur, merancang antarmuka, hingga mengembangkan aplikasi dan website.",
    "about.studyLabel": "Fokus studi",
    "about.studyValue": "Pendidikan Sistem dan Teknologi Informasi",
    "about.locationLabel": "Berbasis di",
    "about.locationValue": "Purwakarta, Indonesia",
    "projects.title": "Proyek yang saya kerjakan.",
    "projects.intro": "Dari layanan publik sampai pengalaman pemesanan kantin, setiap proyek dimulai dengan memahami kebutuhan orang yang menggunakannya.",
    "card.viewDetail": "Lihat detail",
    "card.damkar.title": "Profil Dinas Damkar Purwakarta",
    "card.damkar.desc": "Membangun ulang website profil dinas (terakhir beroperasi 2021) lengkap dengan sistem admin, penataan regulasi, ruang tampilan analitik publik & pemetaan hidran dari fitur rekan tim, serta manual pengguna.",
    "card.damkar.stack3": "Sistem Admin",
    "card.damkar.manual": "Manual book",
    "card.kantinqUx.title": "KantinQ — pengalaman pesan kantin",
    "card.kantinqUx.desc": "Kelanjutan proyek KantinQ di Semester 5 dengan fokus desain produk & UI/UX melalui Design Thinking dan usability testing. Maze mencatat success rate 94,3% dan SUS Score 77,5 (Grade B / Good).",
    "card.kantinqUx.figma": "Lihat desain",
    "card.kantinqUx.maze": "Hasil Maze",
    "card.kantinqWeb.title": "KantinQ — web app & product management",
    "card.kantinqWeb.desc": "Proyek Semester 4 membangun sistem web KantinQ langsung dengan Laravel dalam alur Agile/Scrum. Sebagai Product Owner & Developer, saya menyusun PRD, Impact Map, Product Backlog, serta fitur katalog dan pencarian menu.",
    "card.kantinqWeb.prd": "Lihat PRD",
    "card.attendance.title": "Smart Attendance Card",
    "card.attendance.desc": "Sebagai Project Manager yang memimpin 30 mahasiswa pada proyek Semester 1 Pengantar PSTI, saya mengelola perencanaan, struktur tim, dan anggaran alat peraga presensi RFID terintegrasi LCD, buzzer, dan Google Spreadsheet.",
    "card.attendance.stack1": "Project Management",
    "card.attendance.proposal": "Lihat proposal",
    "skills.title": "Keahlian yang saling melengkapi.",
    "skills.web.desc": "Membangun aplikasi web dan menghubungkan antarmuka dengan kebutuhan sistem.",
    "skills.uiux.desc": "Mengolah riset dan alur pengguna menjadi antarmuka yang mudah dipahami.",
    "skills.product.desc": "Mengurai kebutuhan, memetakan sistem, dan membantu tim bergerak dengan arah yang jelas.",
    "contact.title": "Ada ide yang ingin<br /><em>kita wujudkan?</em>",
    "contact.emailLabel": "Kirim Email",
    "contact.waLabel": "WhatsApp",
    "contact.githubSub": "Lihat repositori",
    "footer.backToTop": "Kembali ke atas ↑",
    "drawer.close": "Tutup",
    "drawer.prev": "← Sebelumnya",
    "drawer.next": "Berikutnya →",
    "drawer.s1Label": "01 · Latar Belakang",
    "drawer.s1Title": "Konteks & masalah",
    "drawer.s2Label": "02 · Proses",
    "drawer.s2Title": "Kontribusi saya",
    "drawer.s3Label": "03 · Solusi",
    "drawer.s3Title": "Fokus & fitur utama",
    "drawer.s4Label": "04 · Hasil",
    "drawer.s4Title": "Dampak & pembelajaran",
    "drawer.s5Label": "05 · Tautan",
    "drawer.s5Title": "Eksplorasi lebih lanjut"
  },
  en: {
    metaTitle: "Octavian Purwa — Portfolio",
    metaDesc: "Portfolio of Octavian Purwa Ramadhani Hidayat — web development, UI/UX design, and product analysis.",
    langAria: "Choose language",
    langMenuAria: "Language options",
    portraitAria: "Click to reveal full photo color",
    controlsAria: "Project gallery controls",
    prevArrowAria: "Previous project",
    nextArrowAria: "Next project",
    trackAria: "Project gallery, scroll horizontally to explore more projects",
    progressAria: "Project gallery position",
    drawerCloseAria: "Close project details",
    skillsWebAria: "Web development technologies",
    skillsUiuxAria: "UI/UX design tools and methods",
    skillsProductAria: "Product and systems analysis methods",
    contactSocialsAria: "Contact and social links",
    "hero.desc": "Information Systems and Technology Education (PSTI) student at Universitas Pendidikan Indonesia, Purwakarta Campus. I enjoy bridging user needs with clear, functional, and easy-to-use digital products.",
    "hero.ctaProjects": "Explore projects",
    "hero.ctaCv": "View CV",
    "hero.scrollCue": "Scroll to get to know me",
    "about.title": "Driven by curiosity, focused on solutions.",
    "about.lead": "I'm fascinated by where technology, design, and human needs intersect.",
    "about.body": "As a student in Information Systems and Technology Education at Universitas Pendidikan Indonesia Purwakarta Campus, I explore building digital products from multiple angles, including understanding problems, mapping flows, crafting interfaces, and developing web applications.",
    "about.studyLabel": "Field of study",
    "about.studyValue": "Information Systems & Technology Education",
    "about.locationLabel": "Based in",
    "about.locationValue": "Purwakarta, Indonesia",
    "projects.title": "Projects I've worked on.",
    "projects.intro": "From public service portals to campus canteen ordering, every project starts by understanding the people who use it.",
    "card.viewDetail": "View details",
    "card.damkar.title": "Purwakarta Fire Dept. Profile",
    "card.damkar.desc": "Rebuilt the agency profile website (last operated in 2021) with an admin panel, structured regulations, display space for teammate-built public analytics & hydrant mapping, plus a user manual.",
    "card.damkar.stack3": "Admin Panel",
    "card.damkar.manual": "Manual book",
    "card.kantinqUx.title": "KantinQ — canteen ordering experience",
    "card.kantinqUx.desc": "Semester 5 continuation of KantinQ focused on product & UI/UX design via Design Thinking and usability testing. Maze achieved a 94.3% success rate and a 77.5 SUS Score (Grade B / Good).",
    "card.kantinqUx.figma": "View design",
    "card.kantinqUx.maze": "Maze results",
    "card.kantinqWeb.title": "KantinQ — web app & product management",
    "card.kantinqWeb.desc": "Semester 4 project building the KantinQ web system directly in Laravel using Agile/Scrum. As Product Owner & Developer, I produced the PRD, Impact Map, Product Backlog, plus catalog and menu search features.",
    "card.kantinqWeb.prd": "View PRD",
    "card.attendance.title": "Smart Attendance Card",
    "card.attendance.desc": "As Project Manager leading 30 students in our Semester 1 Intro to PSTI project, I coordinated planning, team structure, and budgeting for an RFID attendance prototype integrated with LCD, buzzer, and Google Sheets.",
    "card.attendance.stack1": "Project Management",
    "card.attendance.proposal": "View proposal",
    "skills.title": "Complementary skill sets.",
    "skills.web.desc": "Building web applications and connecting clean interfaces with system requirements.",
    "skills.uiux.desc": "Turning user research and flows into clear, approachable interfaces.",
    "skills.product.desc": "Breaking down requirements, mapping systems, and helping teams move with clarity.",
    "contact.title": "Have an idea we should<br /><em>bring to life?</em>",
    "contact.emailLabel": "Send Email",
    "contact.waLabel": "WhatsApp",
    "contact.githubSub": "View repositories",
    "footer.backToTop": "Back to top ↑",
    "drawer.close": "Close",
    "drawer.prev": "← Previous",
    "drawer.next": "Next →",
    "drawer.s1Label": "01 · Background",
    "drawer.s1Title": "Context & problem",
    "drawer.s2Label": "02 · Process",
    "drawer.s2Title": "My contributions",
    "drawer.s3Label": "03 · Solution",
    "drawer.s3Title": "Focus & key features",
    "drawer.s4Label": "04 · Outcome",
    "drawer.s4Title": "Impact & takeaways",
    "drawer.s5Label": "05 · Links",
    "drawer.s5Title": "Explore further"
  }
};

// Structured case study data rendered inside the slide-over drawer (ID & EN).
// Edit text, add metrics, or plug in repository/demo URLs directly in this list.
const projectDetails = [
  {
    id: "damkar",
    number: "01",
    tag: "FULLSTACK DEVELOPMENT",
    image: "assets/images/damkar-home.png",
    imageAlt: "Tampilan beranda website Dinas Pemadam Kebakaran dan Penyelamatan Kabupaten Purwakarta",
    imageLabel: "PURWAKARTA · PUBLIC SERVICE",
    isDocument: false,
    stack: ["Laravel", "MySQL", "Admin Panel", "Integrasi Data"],
    links: [
      { idLabel: "Lihat Manual Book (PDF)", enLabel: "View Manual Book (PDF)", url: "assets/docs/manual-book-damkar-purwakarta.pdf", primary: true }
    ],
    i18n: {
      id: {
        title: "Profil Dinas Damkar Purwakarta",
        shortTitle: "Dinas Damkar",
        summary: "Perancangan ulang (rebuild) website profil Dinas Pemadam Kebakaran dan Penyelamatan Kabupaten Purwakarta yang terakhir beroperasi pada 2021 beserta sistem adminnya, ditambah ruang tampilan untuk data analitik publik & pemetaan hidran buatan rekan tim serta manual pengguna.",
        meta: [
          { label: "Peran", value: "Fullstack Developer (Profil Dinas & Admin)" },
          { label: "Konteks", value: "Proyek Pengembangan Aplikasi Web · Semester 5" },
          { label: "Mitra & Review", value: "Dinas Damkar Kab. Purwakarta (4 kali kunjungan)" },
          { label: "Keluaran", value: "Profil dinas, sistem admin & manual pengguna" }
        ],
        background: "Kebutuhan ini bersifat mendesak karena website profil Dinas Damkar Purwakarta sebelumnya terakhir beroperasi pada tahun 2021. Kondisi tersebut menghambat penyebaran informasi resmi, membuat kanal saran/masukan masyarakat kurang terlihat, penyampaian edukasi belum merata, serta pembaruan prakiraan cuaca masih dilakukan secara manual. Selain itu, dinas membutuhkan sistem yang memudahkan pembaruan konten dan penataan 62 regulasi secara konsisten.",
        process: [
          "Melakukan 4 kali kunjungan wawancara dan review berkala bersama mitra (Kepala Seksi Pemadam Kebakaran dan Investigasi) untuk menggali kebutuhan dan menindaklanjuti revisi (11 Sep, 16 Okt, 29 Okt, dan 27 Nov 2026).",
          "Membangun ulang website profil dinas menggunakan Laravel & MySQL, mengganti istilah company profile menjadi profil dinas, menata ulang beranda dengan slider otomatis 3–4 detik, menghapus section yang tidak relevan, dan menyeragamkan alur layanan darurat/non-darurat serta kontak Pusat & UPTD 1–3.",
          "Mengembangkan sistem admin agar pihak Humas/Command Center dapat mengubah informasi profil dinas, menambahkan kategori regulasi & informasi publik, serta mengatur urutan kategori regulasi sesuai hierarki hukum.",
          "Menyediakan menu Publikasi di navbar sebagai tempat menampilkan data analitik publik dan pemetaan hidran, dengan mengambil serta menyajikan data dari fitur yang dikembangkan oleh rekan tim.",
          "Mengintegrasikan langsung penampilan data prakiraan cuaca dari BMKG/sumber kredibel untuk menggantikan penyetingan manual, menautkan kanal masukan masyarakat ke situs Survei Kepuasan Masyarakat (SKM), serta menyusun manual pengguna."
        ],
        highlights: [
          {
            title: "Profil Dinas & Struktur Layanan",
            desc: "Menghadirkan profil lengkap (sejarah, tugas pokok & fungsi, struktur organisasi, identitas visual), kegiatan/event, Satuan Musik Damkar, alur layanan darurat (termasuk arahan bukti foto/video) & non-darurat, serta kontak Pusat dan UPTD 1–3."
          },
          {
            title: "Sistem Admin & Kelola Kategori",
            desc: "Memungkinkan admin memperbarui konten profil dinas, menambah kategori informasi publik maupun regulasi, dan mengatur urutan kategori regulasi berdasarkan hierarki kuasa tertinggi (misalnya UUD di posisi teratas)."
          },
          {
            title: "Penataan 62 Regulasi",
            desc: "Menambahkan kategori Keputusan Kepala Dinas, mengatur urutan tampil kronologis, serta menyediakan kolom referensi regulasi terkait agar selaras dengan 62 data regulasi dinas."
          },
          {
            title: "Cuaca BMKG & Tautan SKM",
            desc: "Saya mengintegrasikan penampilan data prakiraan cuaca dari BMKG/sumber kredibel untuk menggantikan penyetingan manual, serta mengarahkan kanal saran & kritik langsung ke situs resmi Survei Kepuasan Masyarakat (SKM)."
          },
          {
            title: "Ruang Analitik & Pemetaan Hidran",
            desc: "Menyediakan area tampilan pada menu Publikasi untuk mengambil dan menyajikan data dari fitur analitik publik serta pemetaan hidran yang dikembangkan oleh rekan tim."
          },
          {
            title: "Manual Pengguna",
            desc: "Dokumentasi panduan pengoperasian website dan panel admin sebagai pendukung serah terima kepada pihak dinas."
          }
        ],
        outcome: "Melalui empat iterasi review langsung dengan mitra, proyek ini mengasah kemampuan saya menerjemahkan kebutuhan instansi publik ke dalam website profil dinas dan sistem admin yang mudah dikelola, sekaligus berkolaborasi jujur lintas modul dengan rekan tim, terutama saat mengambil dan menyajikan data dari fitur yang dikerjakan anggota lain.",
        stack: ["Laravel", "MySQL", "Sistem Admin", "Integrasi Data"]
      },
      en: {
        title: "Purwakarta Fire Dept. Profile",
        shortTitle: "Fire Dept. Profile",
        summary: "Rebuild of the official profile website and admin panel for the Purwakarta Fire and Rescue Department (last operated in 2021), including dedicated display space for teammate-built public analytics & hydrant mapping data, plus a user manual.",
        meta: [
          { label: "Role", value: "Fullstack Developer (Profile & Admin Panel)" },
          { label: "Context", value: "Web Application Development Project · Semester 5" },
          { label: "Partner & Review", value: "Purwakarta Fire Dept. (4 partner visits)" },
          { label: "Deliverables", value: "Profile website, admin panel & user manual" }
        ],
        background: "The rebuild was urgent because the agency's previous profile website last operated in 2021. That disrupted public information delivery, kept feedback channels hard to find, limited public education outreach, and forced manual weather updates. The agency also needed a maintainable way to update profile content and organize 62 regulations.",
        process: [
          "Conducted 4 scheduled interview and review visits with the partner agency (Head of Fire Suppression & Investigation) to gather requirements and track revisions (Sep 11, Oct 16, Oct 29, and Nov 27, 2026).",
          "Rebuilt the agency profile site with Laravel & MySQL, updating terminology to official agency profile, adding a 3–4s auto-advancing hero slider, removing irrelevant sections, and standardizing emergency/non-emergency service flows and Central & UPTD 1–3 contacts.",
          "Built the admin panel so Public Relations / Command Center staff can update profile content, add categories for public information and regulations, and reorder regulation categories by legal hierarchy.",
          "Added the Publications menu in the navbar to present public analytics and hydrant mapping by fetching and displaying data produced by features built by teammates.",
          "Integrated BMKG/credible weather forecast data directly to replace manual updates, linked public feedback to the official Community Satisfaction Survey (SKM), and authored the user manual."
        ],
        highlights: [
          {
            title: "Official Profile & Service Structure",
            desc: "Covers history, duties and functions, organizational structure, visual identity, events, the Damkar Music Unit, emergency guidance (including photo/video reporting) & non-emergency flows, and Central + UPTD 1–3 contacts."
          },
          {
            title: "Admin Panel & Category Manager",
            desc: "Allows admins to edit profile content, add public information and regulation categories, and order regulation categories by legal authority (e.g., placing the Constitution at the top)."
          },
          {
            title: "62 Structured Regulations",
            desc: "Added the Head of Department Decree category, chronological ordering, and a related-regulation reference field aligned with all 62 agency regulations."
          },
          {
            title: "BMKG Weather & SKM Feedback",
            desc: "Implemented the BMKG/credible weather forecast integration to replace manual weather configuration and routed suggestions and criticism directly to the official SKM survey portal."
          },
          {
            title: "Analytics & Hydrant Map Space",
            desc: "Provided dedicated display sections under Publications to fetch and show data from public analytics and hydrant mapping features developed by teammates."
          },
          {
            title: "User Manual",
            desc: "Clear documentation covering website and admin-panel operation to support project handover to the agency."
          }
        ],
        outcome: "Working through four hands-on review cycles strengthened my ability to translate public-sector requirements into a maintainable profile site and admin panel, while collaborating transparently across modules by presenting teammate-built data cleanly.",
        stack: ["Laravel", "MySQL", "Admin Panel", "Data Integration"]
      }
    }
  },
  {
    id: "kantinq-ux",
    number: "02",
    tag: "UI/UX DESIGN & RESEARCH",
    image: "assets/images/kantinq-figma.png",
    imageAlt: "Presentasi desain UI/UX KantinQ dengan beberapa layar aplikasi mobile",
    imageLabel: "KANTINQ · MOBILE EXPERIENCE",
    isDocument: false,
    links: [
      { idLabel: "Lihat desain Figma", enLabel: "View Figma design", url: "https://www.figma.com/design/7Z3UJT9w8nUHJwkzh5s4z3/KantinQ?node-id=507-910&t=53WBkdnen54W4LwW-1", primary: true },
      { idLabel: "Hasil Maze", enLabel: "Maze results", url: "https://t.maze.co/620778704", primary: false }
    ],
    i18n: {
      id: {
        title: "KantinQ — pengalaman pesan kantin",
        shortTitle: "KantinQ UI/UX",
        summary: "Kelanjutan proyek KantinQ dari Semester 4 yang dipakai kembali di Semester 5 dengan fokus desain produk & UI/UX. Melalui pendekatan Design Thinking dan usability testing di Maze, prototype ini meraih success rate 94,3% dan SUS Score 77,5.",
        related: {
          text: "Kelanjutan proyek Semester 4: studi kasus KantinQ yang dipakai kembali untuk fokus UI/UX & desain produk di Semester 5.",
          buttonLabel: "Lihat versi Web App & Scrum (Semester 4) →",
          targetId: "kantinq-web"
        },
        meta: [
          { label: "Peran", value: "UI/UX Designer & Researcher" },
          { label: "Konteks", value: "Interaksi Manusia dan Komputer · Semester 5" },
          { label: "Asal Proyek", value: "Melanjutkan proyek KantinQ dari Semester 4" },
          { label: "Pendekatan", value: "Design Thinking & Usability Testing" }
        ],
        metrics: [
          { value: "94,3%", label: "Success rate pengujian Maze" },
          { value: "77,5", label: "Skor SUS (Grade B / Good)" }
        ],
        background: "Di Semester 5, mata kuliah Interaksi Manusia dan Komputer memperbolehkan tim melanjutkan proyek dari semester sebelumnya. Kelompok kami kembali mengangkat KantinQ, kali ini tanpa membangun ulang kode webnya, melainkan memfokuskan eksplorasi pada sisi UI/UX dan desain produk untuk merancang ulang pengalaman pemesanan kantin mobile.",
        process: [
          "Membawa kembali konteks masalah dari KantinQ Semester 4 untuk ditinjau ulang dari sudut pandang pengalaman pengguna.",
          "Menerapkan tahapan Design Thinking dalam merumuskan alur pemesanan yang lebih ringkas dan mudah dipahami.",
          "Merancang antarmuka dan prototype interaktif mobile menggunakan Figma.",
          "Menjalankan usability testing menggunakan Maze serta evaluasi kenyamanan melalui System Usability Scale (SUS)."
        ],
        highlights: [
          {
            title: "Alur Pemesanan Terarah",
            desc: "Merapikan perjalanan pengguna dari menelusuri menu sampai menyelesaikan proses pemesanan di perangkat mobile."
          },
          {
            title: "Prototype Interaktif Figma",
            desc: "Layar-layar utama dirancang saling terhubung sehingga bisa langsung diuji coba seperti aplikasi nyata."
          },
          {
            title: "Validasi Berbasis Data",
            desc: "Menggabungkan hasil metrik tugas di Maze dan skor SUS untuk menilai kebergunaan secara objektif."
          }
        ],
        outcome: "Pengujian Maze mencatat success rate 94,3% dan skor SUS 77,5 (Grade B / Good). Melanjutkan proyek yang sama ke fokus UI/UX memberi pengalaman berharga tentang bagaimana perspektif desain dan riset memperkaya produk yang sebelumnya dibangun dari sisi teknis.",
        stack: ["Figma", "Design Thinking", "Maze", "SUS"]
      },
      en: {
        title: "KantinQ — canteen ordering experience",
        shortTitle: "KantinQ UI/UX",
        summary: "Semester 5 continuation of our Semester 4 KantinQ project, reframed around product & UI/UX design. Using Design Thinking and usability testing in Maze, the mobile prototype achieved a 94.3% success rate and a 77.5 SUS Score.",
        related: {
          text: "Continuation from Semester 4: reusing KantinQ to dive deep into UI/UX & product design in Semester 5.",
          buttonLabel: "View Web App & Scrum version (Semester 4) →",
          targetId: "kantinq-web"
        },
        meta: [
          { label: "Role", value: "UI/UX Designer & Researcher" },
          { label: "Context", value: "Human-Computer Interaction · Semester 5" },
          { label: "Origin", value: "Continued from Semester 4 KantinQ project" },
          { label: "Approach", value: "Design Thinking & Usability Testing" }
        ],
        metrics: [
          { value: "94.3%", label: "Maze usability test success rate" },
          { value: "77.5", label: "SUS Score (Grade B / Good)" }
        ],
        background: "In Semester 5, our Human-Computer Interaction course allowed teams to continue a previous semester's project. We chose to revisit KantinQ, shifting focus away from re-coding the web app toward product design and UI/UX to reimagine the mobile canteen ordering experience.",
        process: [
          "Carried over problem context from Semester 4 KantinQ to re-evaluate it through a user-experience lens.",
          "Applied Design Thinking stages to shape a shorter, clearer mobile ordering flow.",
          "Crafted high-fidelity screens and an interactive mobile prototype in Figma.",
          "Conducted usability testing with Maze and evaluated perceived usability using the System Usability Scale (SUS)."
        ],
        highlights: [
          {
            title: "Streamlined Ordering Flow",
            desc: "Refined the user journey from browsing canteen menus to completing an order on mobile."
          },
          {
            title: "Interactive Figma Prototype",
            desc: "Connected key screens so participants could test realistic task flows before implementation."
          },
          {
            title: "Data-Backed Validation",
            desc: "Combined Maze task completion metrics with SUS scoring to assess usability objectively."
          }
        ],
        outcome: "Usability testing reached a 94.3% success rate on Maze and a 77.5 SUS Score (Grade B / Good). Revisiting the same product through a UX lens showed how research and design elevate a system originally approached from an engineering angle.",
        stack: ["Figma", "Design Thinking", "Maze", "SUS"]
      }
    }
  },
  {
    id: "kantinq-web",
    number: "03",
    tag: "PRODUCT & WEB DEVELOPMENT",
    image: "assets/images/kantinq-product.png",
    imageAlt: "Halaman sampul Product Requirement Document untuk proyek KantinQ",
    imageLabel: "KANTINQ · WEB PRODUCT",
    isDocument: true,
    links: [
      { idLabel: "Lihat Dokumen PRD (PDF)", enLabel: "View PRD Document (PDF)", url: "assets/docs/prd-kantinq.pdf", primary: true }
    ],
    i18n: {
      id: {
        title: "KantinQ — web app & product management",
        shortTitle: "KantinQ Web & PO",
        summary: "Proyek awal KantinQ pada Semester 4 di mana tim membangun sistem webnya secara langsung menggunakan Laravel, sambil menonjolkan penerapan alur kerja Agile/Scrum. Saya berperan sebagai Product Owner sekaligus Developer.",
        related: {
          text: "Proyek awal (Semester 4): web app dibangun dengan Laravel & alur Scrum/Agile, lalu dilanjutkan ke fokus UI/UX di Semester 5.",
          buttonLabel: "Lihat kelanjutan UI/UX (Semester 5) →",
          targetId: "kantinq-ux"
        },
        meta: [
          { label: "Peran", value: "Product Owner & Developer" },
          { label: "Konteks", value: "Rekayasa Perangkat Lunak · Semester 4" },
          { label: "Teknologi & Alur", value: "Laravel · Agile / Scrum" },
          { label: "Keluaran", value: "Web App, PRD, Impact Map & Backlog" }
        ],
        background: "Pada proyek Rekayasa Perangkat Lunak Semester 4, tim kami langsung membangun sistem web KantinQ menggunakan Laravel. Meski produknya berupa web app nyata, fokus utama yang ditonjolkan sejak awal adalah disiplin manajemen produk dan alur kerja Agile/Scrum agar setiap fitur tetap bernilai bagi pengguna dan klien.",
        process: [
          "Menentukan visi produk dan urutan prioritas fitur sebagai Product Owner agar tim fokus pada hal yang paling bernilai.",
          "Menyusun PRD, Impact Map, dan Product Backlog sebagai fondasi arah pengembangan tim.",
          "Menjalankan proses pengembangan sistem web secara iteratif mengikuti alur Agile/Scrum.",
          "Ikut mengembangkan langsung fitur katalog dan pencarian menu pada aplikasi web berbasis Laravel."
        ],
        highlights: [
          {
            title: "Sistem Web Laravel",
            desc: "Pengembangan aplikasi web KantinQ secara langsung (tidak berhenti di konsep dokumen), termasuk fitur katalog dan pencarian menu."
          },
          {
            title: "Alur Agile / Scrum",
            desc: "Menonjolkan proses kerja iteratif, penyusunan prioritas backlog, dan kolaborasi tim yang terukur sejak awal."
          },
          {
            title: "Dokumentasi Produk Terstruktur",
            desc: "PRD dan Impact Map membantu tim memahami masalah utama, dampak yang dituju, serta ruang lingkup fitur."
          }
        ],
        outcome: "Menjalani dua peran sekaligus sebagai Product Owner dan Developer mengajarkan saya menyeimbangkan visi produk dengan realitas teknis Laravel, serta menjadi fondasi yang kemudian kami pakai ulang untuk pendalaman UI/UX di Semester 5.",
        stack: ["Laravel", "Agile / Scrum", "Product Discovery", "PRD"]
      },
      en: {
        title: "KantinQ — web app & product management",
        shortTitle: "KantinQ Web & PO",
        summary: "The original Semester 4 KantinQ project where our team built the web system directly in Laravel while emphasizing an Agile/Scrum workflow. I served as both Product Owner and Developer.",
        related: {
          text: "Original project (Semester 4): web app built with Laravel & Scrum/Agile, later continued for UI/UX focus in Semester 5.",
          buttonLabel: "View UI/UX continuation (Semester 5) →",
          targetId: "kantinq-ux"
        },
        meta: [
          { label: "Role", value: "Product Owner & Developer" },
          { label: "Context", value: "Software Engineering · Semester 4" },
          { label: "Tech & Workflow", value: "Laravel · Agile / Scrum" },
          { label: "Deliverables", value: "Web App, PRD, Impact Map & Backlog" }
        ],
        background: "In our Semester 4 Software Engineering course, we built the KantinQ web application directly with Laravel. While shipping a real web system, the project emphasized strong product management and Agile/Scrum practices from the start so every feature delivered clear value to users and stakeholders.",
        process: [
          "Defined the product vision and feature priorities as Product Owner to keep the team focused on high-value work.",
          "Created the PRD, Impact Map, and Product Backlog as the shared source of truth for development.",
          "Executed iterative web development following an Agile/Scrum workflow.",
          "Contributed directly to building the menu catalog and search features in Laravel."
        ],
        highlights: [
          {
            title: "Laravel Web System",
            desc: "Hands-on web application development beyond planning docs, including menu catalog and search features."
          },
          {
            title: "Agile / Scrum Workflow",
            desc: "Emphasized iterative delivery, prioritized backlogs, and structured team collaboration from day one."
          },
          {
            title: "Structured Product Docs",
            desc: "The PRD and Impact Map aligned the team around core user problems, target outcomes, and scope."
          }
        ],
        outcome: "Wearing both the Product Owner and Developer hats taught me to balance product vision against technical constraints in Laravel, and built the foundation we later reused for our Semester 5 UI/UX continuation.",
        stack: ["Laravel", "Agile / Scrum", "Product Discovery", "PRD"]
      }
    }
  },
  {
    id: "smart-attendance",
    number: "04",
    tag: "PROJECT MANAGEMENT & IOT",
    image: "assets/images/smart-attendance-card-cover.jpg",
    imageAlt: "Sampul proposal proyek alat peraga Smart Attendance Card PSTI",
    imageLabel: "PSTI 1B · SMART HARDWARE",
    isDocument: true,
    visualClass: "is-attendance",
    links: [
      { idLabel: "Lihat Proposal (PDF)", enLabel: "View Proposal (PDF)", url: "assets/docs/proposal-smart-attendance-card.pdf", primary: true }
    ],
    i18n: {
      id: {
        title: "Smart Attendance Card",
        shortTitle: "Smart Attendance",
        summary: "Alat peraga presensi berbasis kartu RFID untuk lingkungan perkuliahan maupun organisasi pada mata kuliah Pengantar PSTI Semester 1. Saya berperan sebagai Project Manager (Ketua) yang memimpin 30 mahasiswa PSTI 1B dari tahap perencanaan hingga evaluasi.",
        meta: [
          { label: "Peran", value: "Project Manager / Ketua (Penanggung Jawab)" },
          { label: "Konteks", value: "Pengantar PSTI · Semester 1 (Okt–Des 2024)" },
          { label: "Tim & Skala", value: "30 mahasiswa PSTI 1B (BYTEFORCE)" },
          { label: "Keluaran", value: "Alat peraga RFID & proposal dokumentasi" }
        ],
        background: "Presensi manual menggunakan kertas cetak di perkuliahan menimbulkan antrian panjang karena mahasiswa perlu mencari nama dan tanda tangan satu per satu, memakan waktu administrasi lebih lama, serta rawan manipulasi data seperti titip absen. Smart Attendance Card hadir sebagai solusi praktis agar presensi cukup dilakukan dengan menempelkan kartu.",
        process: [
          "Memimpin rapat perencanaan awal bersama seluruh tim untuk menyepakati konsep produk dengan mempertimbangkan tingkat kesulitan program dan anggaran.",
          "Menyusun struktur kepengurusan untuk 30 anggota (Sekretaris, Bendahara, Tim Lapangan, Tim Logistik, serta Tim Dokumentasi dan Desain) dan mengarahkan pembagian tugas tiap divisi.",
          "Mengelola transparansi perencanaan anggaran sebesar Rp 183.000 (sumber dana iuran kelas) serta menyusun jadwal pengerjaan selama 8 minggu (28 Oktober hingga 23 Desember 2024).",
          "Mengawal tahap produksi perakitan komponen, pemrograman Arduino IDE dan Google Apps Script, pelaporan progres ke dosen pengampu, hingga evaluasi perbaikan wiring."
        ],
        highlights: [
          {
            title: "Presensi Kartu RFID",
            desc: "Mahasiswa cukup menempelkan kartu RFID ke sensor RC522 yang terhubung ke mikrokontroler tanpa perlu antre mencari nama di lembar kertas."
          },
          {
            title: "Indikator Buzzer & LCD I2C",
            desc: "Alat mengeluarkan bunyi bip dari buzzer dan menampilkan nama pemilik kartu di layar LCD sebagai konfirmasi kehadiran langsung."
          },
          {
            title: "Integrasi Google Spreadsheet",
            desc: "Terhubung lewat Google Apps Script sehingga data nama, NIM, fakultas, program studi, dan jenis kelamin otomatis tercatat ke Spreadsheet."
          },
          {
            title: "Koordinasi 30 Anggota & Pelindung Akrilik",
            desc: "Menggabungkan manajemen tim lintas divisi, penjadwalan mingguan, perakitan komponen dengan casing akrilik, serta penyusunan laporan lengkap."
          }
        ],
        outcome: "Alat berhasil mengenali kartu terdaftar, berbunyi bip, menampilkan identitas di layar LCD, dan mengirim data ke Spreadsheet. Saat uji coba sempat muncul kendala kenaikan suhu dan daya akibat 2 kabel kurang tepat jalur, yang berhasil diselesaikan melalui pengecekan wiring dan penyesuaian pin voltase. Proyek ini juga memberi pelajaran berharga soal penjadwalan tegas, komunikasi 30 anggota, serta ide pengembangan lanjutan untuk menolak kartu yang belum terdaftar.",
        stack: ["Project Management", "Leadership", "RFID & Arduino", "Google Apps Script"]
      },
      en: {
        title: "Smart Attendance Card",
        shortTitle: "Smart Attendance",
        summary: "An RFID-based attendance prototype built for lectures and campus organizations during our Semester 1 Intro to PSTI course. I served as Project Manager (Team Lead) coordinating 30 students in PSTI 1B from planning through evaluation.",
        meta: [
          { label: "Role", value: "Project Manager / Team Lead" },
          { label: "Context", value: "Intro to PSTI · Semester 1 (Oct–Dec 2024)" },
          { label: "Team & Scope", value: "30 students, PSTI 1B (BYTEFORCE)" },
          { label: "Deliverables", value: "RFID prototype & full proposal report" }
        ],
        background: "Paper-based lecture attendance often causes long queues as students search for their names and sign manually, slows down administration, and leaves room for attendance proxy issues. Smart Attendance Card simplifies the process to a single card tap.",
        process: [
          "Led initial planning meetings with the full team to agree on the product concept, balancing programming complexity and equipment costs.",
          "Built the organizational structure for 30 members (Secretaries, Treasurers, Field Team, Logistics, and Documentation & Design) and aligned responsibilities across divisions.",
          "Managed transparent budgeting of IDR 183,000 funded by class contributions and tracked an 8-week timeline (October 28 to December 23, 2024).",
          "Supervised component assembly, Arduino IDE and Google Apps Script programming, progress reporting to the lecturer, and wiring troubleshooting."
        ],
        highlights: [
          {
            title: "RFID Card Attendance",
            desc: "Students simply tap an RFID card on the RC522 reader connected to the microcontroller instead of queuing to sign paper sheets."
          },
          {
            title: "Buzzer & LCD I2C Feedback",
            desc: "Emits a confirmation beep and displays the cardholder's name on the LCD screen as immediate verification."
          },
          {
            title: "Google Sheets Integration",
            desc: "Connected via Google Apps Script to automatically record name, student ID, faculty, major, and gender into a spreadsheet."
          },
          {
            title: "30-Member Coordination & Acrylic Casing",
            desc: "Combined cross-division leadership, weekly scheduling, acrylic-enclosed hardware assembly, and complete project documentation."
          }
        ],
        outcome: "The prototype successfully read registered cards, sounded confirmation beeps, displayed student details on the LCD, and logged entries to Google Sheets. Overheating and low-power issues caused by 2 misplaced jumper wires were resolved through full wiring checks and voltage pin adjustments. The experience strengthened my leadership in scheduling, team communication, and scoping future improvements like rejecting unregistered cards.",
        stack: ["Project Management", "Leadership", "RFID & Arduino", "Google Apps Script"]
      }
    }
  }
];

const drawer = document.getElementById("project-drawer");
const drawerPanel = drawer?.querySelector(".drawer-panel");
const drawerBody = document.getElementById("drawer-body");
const drawerTag = document.getElementById("drawer-tag");
const drawerNumber = document.getElementById("drawer-number");
const drawerPrevBtn = drawer?.querySelector('[data-drawer-nav="prev"]');
const drawerNextBtn = drawer?.querySelector('[data-drawer-nav="next"]');
const drawerPrevTitle = document.getElementById("drawer-prev-title");
const drawerNextTitle = document.getElementById("drawer-next-title");
const projectTrack = document.getElementById("project-track");

let currentLang = "id";
try {
  const savedLang = localStorage.getItem("porto-lang");
  if (savedLang === "id" || savedLang === "en") currentLang = savedLang;
} catch {}

let activeProjectId = null;
let lastTriggerEl = null;

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[char]));

const t = (key) => uiTranslations[currentLang]?.[key] ?? uiTranslations.id[key] ?? key;

const renderProjectDrawer = (project) => {
  if (!drawerBody || !project) return;
  const content = project.i18n[currentLang] || project.i18n.id;
  const index = projectDetails.findIndex((item) => item.id === project.id);
  const total = String(projectDetails.length).padStart(2, "0");

  if (drawerTag) drawerTag.textContent = project.tag;
  if (drawerNumber) drawerNumber.textContent = `${project.number} / ${total}`;

  const relatedHtml = content.related ? `
    <div class="drawer-relation">
      <span>${escapeHtml(content.related.text)}</span>
      <button type="button" data-open-project="${escapeHtml(content.related.targetId)}">${escapeHtml(content.related.buttonLabel)}</button>
    </div>
  ` : "";

  const metaHtml = content.meta.map((item) => `
    <div class="drawer-meta-item">
      <span>${escapeHtml(item.label)}</span>
      <strong>${escapeHtml(item.value)}</strong>
    </div>
  `).join("");

  const metricsHtml = content.metrics?.length ? `
    <div class="drawer-metrics">
      ${content.metrics.map((metric) => `
        <div class="drawer-metric">
          <strong>${escapeHtml(metric.value)}</strong>
          <span>${escapeHtml(metric.label)}</span>
        </div>
      `).join("")}
    </div>
  ` : "";

  const processHtml = content.process.map((step) => `<li>${escapeHtml(step)}</li>`).join("");

  const highlightsHtml = content.highlights.map((item) => `
    <div class="drawer-highlight">
      <strong>${escapeHtml(item.title)}</strong>
      <p>${escapeHtml(item.desc)}</p>
    </div>
  `).join("");

  const stackHtml = (content.stack || project.stack).map((tech) => `<span>${escapeHtml(tech)}</span>`).join("");

  const linksHtml = project.links?.length ? `
    <div class="drawer-links">
      ${project.links.map((link) => `
        <a class="btn ${link.primary ? "btn-primary" : "btn-outline"}" href="${escapeHtml(link.url)}" target="_blank" rel="noopener">
          ${escapeHtml(currentLang === "en" ? link.enLabel : link.idLabel)} <span aria-hidden="true">↗</span>
        </a>
      `).join("")}
    </div>
  ` : (content.linkNote ? `<p class="drawer-note">${escapeHtml(content.linkNote)}</p>` : "");

  drawerBody.innerHTML = `
    <figure class="drawer-visual${project.isDocument ? " is-document" : ""}${project.visualClass ? ` ${escapeHtml(project.visualClass)}` : ""}">
      <img src="${escapeHtml(project.image)}" alt="${escapeHtml(project.imageAlt)}" />
      <figcaption>${escapeHtml(project.imageLabel)}</figcaption>
    </figure>
    <h2 class="drawer-title" id="drawer-title">${escapeHtml(content.title)}</h2>
    <p class="drawer-lead">${escapeHtml(content.summary)}</p>
    ${relatedHtml}
    <div class="drawer-meta">${metaHtml}</div>
    ${metricsHtml}
    <section class="drawer-section">
      <p class="drawer-section-label">${escapeHtml(t("drawer.s1Label"))}</p>
      <h3>${escapeHtml(t("drawer.s1Title"))}</h3>
      <p>${escapeHtml(content.background)}</p>
    </section>
    <section class="drawer-section">
      <p class="drawer-section-label">${escapeHtml(t("drawer.s2Label"))}</p>
      <h3>${escapeHtml(t("drawer.s2Title"))}</h3>
      <ul class="drawer-list">${processHtml}</ul>
    </section>
    <section class="drawer-section">
      <p class="drawer-section-label">${escapeHtml(t("drawer.s3Label"))}</p>
      <h3>${escapeHtml(t("drawer.s3Title"))}</h3>
      <div class="drawer-highlights">${highlightsHtml}</div>
    </section>
    <section class="drawer-section">
      <p class="drawer-section-label">${escapeHtml(t("drawer.s4Label"))}</p>
      <h3>${escapeHtml(t("drawer.s4Title"))}</h3>
      <p>${escapeHtml(content.outcome)}</p>
      <div class="drawer-stack">${stackHtml}</div>
    </section>
    <section class="drawer-section">
      <p class="drawer-section-label">${escapeHtml(t("drawer.s5Label"))}</p>
      <h3>${escapeHtml(t("drawer.s5Title"))}</h3>
      ${linksHtml}
    </section>
  `;

  drawerBody.scrollTop = 0;

  const prevProject = projectDetails[(index - 1 + projectDetails.length) % projectDetails.length];
  const nextProject = projectDetails[(index + 1) % projectDetails.length];
  if (drawerPrevBtn && drawerPrevTitle) {
    drawerPrevBtn.dataset.targetId = prevProject.id;
    drawerPrevTitle.textContent = (prevProject.i18n[currentLang] || prevProject.i18n.id).shortTitle;
  }
  if (drawerNextBtn && drawerNextTitle) {
    drawerNextBtn.dataset.targetId = nextProject.id;
    drawerNextTitle.textContent = (nextProject.i18n[currentLang] || nextProject.i18n.id).shortTitle;
  }
};

const syncCardFocusInCarousel = (projectId) => {
  if (!projectTrack) return;
  const targetCard = projectTrack.querySelector(`.project-card[data-project-id="${projectId}"]`);
  if (targetCard && !targetCard.classList.contains("is-focused")) {
    targetCard.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", inline: "center", block: "nearest" });
  }
};

const openProjectDrawer = (projectId, triggerEl = null, updateHash = true) => {
  if (!drawer) return;
  const project = projectDetails.find((item) => item.id === projectId);
  if (!project) return;

  const wasOpen = drawer.classList.contains("is-open");
  if (!wasOpen && triggerEl) lastTriggerEl = triggerEl;

  activeProjectId = project.id;
  renderProjectDrawer(project);
  syncCardFocusInCarousel(project.id);

  drawer.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
  document.body.classList.add("drawer-open");

  if (updateHash && window.location.hash !== `#project-${project.id}`) {
    history.pushState({ projectId: project.id }, "", `#project-${project.id}`);
  }

  if (!wasOpen) {
    requestAnimationFrame(() => drawerPanel?.focus());
  }
};

const closeProjectDrawer = (updateHash = true) => {
  if (!drawer || !drawer.classList.contains("is-open")) return;
  drawer.classList.remove("is-open");
  drawer.setAttribute("aria-hidden", "true");
  document.body.classList.remove("drawer-open");
  activeProjectId = null;

  if (updateHash && window.location.hash.startsWith("#project-")) {
    history.replaceState(null, "", `${window.location.pathname}${window.location.search}#projects`);
  }

  if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
    lastTriggerEl.focus({ preventScroll: true });
  }
  lastTriggerEl = null;
};

// Interactive language switcher dropdown (ID / EN).
const langSwitcher = document.getElementById("lang-switcher");
const langToggle = document.getElementById("lang-toggle");
const langMenu = document.getElementById("lang-menu");
const langCurrent = document.getElementById("lang-current");
const langOptions = langMenu ? [...langMenu.querySelectorAll(".lang-option")] : [];

const applyLanguage = (lang, persist = true) => {
  currentLang = lang === "en" ? "en" : "id";
  document.documentElement.lang = currentLang;
  document.title = t("metaTitle");
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute("content", t("metaDesc"));

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    const value = uiTranslations[currentLang]?.[key];
    if (typeof value === "string") el.textContent = value;
  });

  document.querySelectorAll("[data-i18n-html]").forEach((el) => {
    const key = el.dataset.i18nHtml;
    const value = uiTranslations[currentLang]?.[key];
    if (typeof value === "string") el.innerHTML = value;
  });

  if (langToggle) langToggle.setAttribute("aria-label", t("langAria"));
  if (langMenu) langMenu.setAttribute("aria-label", t("langMenuAria"));
  document.querySelector(".about-portrait")?.setAttribute("aria-label", t("portraitAria"));
  document.querySelector(".carousel-controls")?.setAttribute("aria-label", t("controlsAria"));
  document.querySelector('.carousel-arrow[data-direction="prev"]')?.setAttribute("aria-label", t("prevArrowAria"));
  document.querySelector('.carousel-arrow[data-direction="next"]')?.setAttribute("aria-label", t("nextArrowAria"));
  document.getElementById("project-track")?.setAttribute("aria-label", t("trackAria"));
  document.getElementById("carousel-progress")?.setAttribute("aria-label", t("progressAria"));
  drawer?.querySelector(".drawer-close")?.setAttribute("aria-label", t("drawerCloseAria"));
  const skillLists = document.querySelectorAll(".skill-box .tool-chips");
  skillLists[0]?.setAttribute("aria-label", t("skillsWebAria"));
  skillLists[1]?.setAttribute("aria-label", t("skillsUiuxAria"));
  skillLists[2]?.setAttribute("aria-label", t("skillsProductAria"));
  document.querySelector(".contact-links-grid")?.setAttribute("aria-label", t("contactSocialsAria"));

  if (langCurrent) langCurrent.textContent = currentLang.toUpperCase();
  langOptions.forEach((option) => {
    const active = option.dataset.lang === currentLang;
    option.classList.toggle("is-active", active);
    option.setAttribute("aria-selected", String(active));
  });

  if (persist) {
    try { localStorage.setItem("porto-lang", currentLang); } catch {}
  }

  if (activeProjectId) {
    const activeProject = projectDetails.find((item) => item.id === activeProjectId);
    if (activeProject) renderProjectDrawer(activeProject);
  }
};

const setLangMenuOpen = (open) => {
  if (!langSwitcher || !langToggle || !langMenu) return;
  langSwitcher.classList.toggle("is-open", open);
  langToggle.setAttribute("aria-expanded", String(open));
  langMenu.hidden = !open;
};

if (langSwitcher && langToggle && langMenu) {
  langToggle.addEventListener("click", (event) => {
    event.stopPropagation();
    setLangMenuOpen(langMenu.hidden);
  });

  langOptions.forEach((option) => {
    option.addEventListener("click", () => {
      applyLanguage(option.dataset.lang);
      setLangMenuOpen(false);
      langToggle.focus();
    });
  });

  document.addEventListener("click", (event) => {
    if (!langSwitcher.contains(event.target)) setLangMenuOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !langMenu.hidden) {
      setLangMenuOpen(false);
      langToggle.focus();
    }
  });
}

applyLanguage(currentLang, false);

if (drawer) {
  document.addEventListener("click", (event) => {
    const openBtn = event.target.closest("[data-open-project]");
    if (openBtn) {
      event.preventDefault();
      event.stopPropagation();
      openProjectDrawer(openBtn.dataset.openProject, openBtn);
      return;
    }

    if (event.target.closest("[data-drawer-close]")) {
      closeProjectDrawer();
      return;
    }

    const navBtn = event.target.closest("[data-drawer-nav]");
    if (navBtn?.dataset.targetId) {
      openProjectDrawer(navBtn.dataset.targetId, null, true);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && activeProjectId) {
      closeProjectDrawer();
    }
  });

  window.addEventListener("popstate", () => {
    const match = window.location.hash.match(/^#project-(.+)$/);
    if (match && projectDetails.some((item) => item.id === match[1])) {
      openProjectDrawer(match[1], null, false);
    } else if (activeProjectId) {
      closeProjectDrawer(false);
    }
  });

  // Open directly when someone visits a shared #project-... URL.
  const initialMatch = window.location.hash.match(/^#project-(.+)$/);
  if (initialMatch && projectDetails.some((item) => item.id === initialMatch[1])) {
    openProjectDrawer(initialMatch[1], null, false);
  }
}

// Staggered scroll-reveal for interactive skill chips and contact cards.
const chipGroups = [...document.querySelectorAll(".skill-box, .contact-links-grid")];
chipGroups.forEach((group) => {
  group.querySelectorAll(".tool-chip, .contact-card").forEach((item, index) => {
    item.style.setProperty("--chip-delay", `${index * 55}ms`);
  });
});

if (chipGroups.length && !reduceMotion.matches && "IntersectionObserver" in window) {
  document.body.classList.add("chips-animate");
  const chipObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-revealed");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.16, rootMargin: "0px 0px -40px 0px" });

  chipGroups.forEach((group) => chipObserver.observe(group));
} else {
  chipGroups.forEach((group) => group.classList.add("is-revealed"));
}
