// Efek scroll di bagian pembuka: parallax, bagian tertahan, dan geser samping.
// Semuanya dimatikan bila pengguna meminta gerak dikurangi.
(() => {
  const gerak = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lebar = matchMedia("(min-width: 768px)");
  document.documentElement.classList.toggle("gerak", gerak);

  const cerita = document.querySelector(".cerita");
  const panggung = document.getElementById("panggung");
  const teks = document.getElementById("ceritaTeks");
  const samping = document.querySelector(".samping");
  const rel = document.getElementById("rel");

  // Keadaan bottom-up: setelah putaran ke-k, setiap blok berukuran 2^k sudah terurut.
  const awal = [11, 4, 15, 7, 2, 13, 9, 16, 5, 1, 14, 8, 12, 3, 10, 6];
  const keadaan = k => {
    const hasil = [];
    for (let lo = 0; lo < awal.length; lo += 2 ** k)
      hasil.push(...awal.slice(lo, lo + 2 ** k).sort((x, y) => x - y));
    return hasil;
  };
  const CERITA = [
    "16 nilai acak. Anggap tiap batang satu berita, tingginya tanggal terbit.",
    "Putaran 1: tiap dua batang bertetangga digabung jadi pasangan terurut.",
    "Putaran 2: pasangan digabung jadi kelompok berisi 4.",
    "Putaran 3: kelompok 4 digabung jadi 8.",
    "Putaran 4: dua paruh digabung. Selesai dalam 4 putaran, yaitu log₂ 16."
  ];
  const batang = v => `<i style="height:${100 * v / awal.length}%"></i>`;

  function tampil(k) {
    teks.textContent = CERITA[k];
    panggung.setAttribute("aria-label", "Diagram batang: " + CERITA[k]);
    panggung.classList.toggle("selesai", k === CERITA.length - 1);
    keadaan(k).forEach((v, pos) => panggung.children[v - 1].style.left = (100 * pos / awal.length) + "%");
  }

  if (gerak) {
    panggung.innerHTML = awal.map((_, i) => batang(i + 1)).join("");
  } else {
    // Versi diam: semua putaran ditampilkan sekaligus.
    teks.textContent = "Setiap baris adalah satu putaran Merge Sort iteratif.";
    panggung.outerHTML = CERITA.map((c, k) =>
      `<p>${c}</p><div class="panggung diam" role="img" aria-label="${c}">${keadaan(k).map(batang).join("")}</div>`).join("");
  }

  // Judul asli dari dataset sebagai lapisan latar.
  fetch("/api/data?n=14&seed=3&sumber=kaggle&key=tanggal&kondisi=acak&cari=")
    .then(r => r.ok ? r.json() : [])
    .then(data => data.forEach((b, i) => {
      const el = document.createElement("span");
      el.textContent = b.judul;
      el.style.left = (i * 37 % 85) + "%";
      el.style.top = (i * 53 % 92) + "%";
      document.getElementById(i % 2 ? "lapis2" : "lapis1").append(el);
    }))
    .catch(() => {});   // hiasan saja, halaman tetap jalan tanpanya

  if (!gerak) return;

  const maju = el => {
    const r = el.getBoundingClientRect();
    return Math.min(1, Math.max(0, -r.top / (r.height - innerHeight || 1)));
  };
  let menunggu = false;
  function gulir() {
    menunggu = false;
    if (scrollY < innerHeight) {
      document.getElementById("lapis1").style.transform = `translateY(${scrollY * 0.45}px)`;
      document.getElementById("lapis2").style.transform = `translateY(${scrollY * -0.25}px)`;
    }
    tampil(Math.min(CERITA.length - 1, Math.floor(maju(cerita) * CERITA.length)));
    rel.style.transform = lebar.matches ? `translateX(${-maju(samping) * (rel.scrollWidth - innerWidth)}px)` : "";
  }
  function ukur() {
    // Tinggi bagian samping menentukan sejauh apa rel bisa digeser.
    samping.style.height = lebar.matches ? (rel.scrollWidth - innerWidth + innerHeight) + "px" : "";
    gulir();
  }
  addEventListener("scroll", () => {
    if (!menunggu) { menunggu = true; requestAnimationFrame(gulir); }
  }, { passive: true });
  addEventListener("resize", ukur);
  // Pengguna keyboard: fokus ke panel menggulir halaman ke posisi panel itu.
  rel.addEventListener("focusin", e => {
    if (!lebar.matches) return;
    const panel = e.target.closest(".panel");
    scrollTo(0, samping.offsetTop + Math.min(panel.offsetLeft, rel.scrollWidth - innerWidth));
    samping.querySelector(".lengket").scrollLeft = 0;
  });
  ukur();
})();
