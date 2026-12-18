const $ = id => document.getElementById(id);
const $$ = s => [...document.querySelectorAll(s)];
const pilih = nama => document.querySelector(`input[name="${nama}"]:checked`).value;
const ALGO = ["iteratif", "rekursif"];
const NAMA = { iteratif: "Iteratif", rekursif: "Rekursif" };
const HALAMAN = ["data", "proses", "waktu", "hasil"];
const tanpaGerak = matchMedia("(prefers-reduced-motion: reduce)");
const warna = nama => getComputedStyle(document.documentElement).getPropertyValue("--" + nama).trim();

let sim = null;          // jawaban /api/simulasi beserta keadaan tiap langkah
let halaman = "";
let langkah = 0;
let timer = null;
let permintaan = 0;      // nomor permintaan terakhir, jawaban lama diabaikan
let tampil = 30;         // banyaknya baris hasil yang ditampilkan
let ukuranUji = [];      // ukuran yang direncanakan pada adu waktu
let rows = [];           // hasil adu waktu

const aman = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const tgl = b => b.tanggal ? new Date(b.tanggal * 1000).toISOString().slice(0, 10) : "";
const label = b => sim.key === "tanggal" ? tgl(b) : sim.key === "judul" ? (b.judul[0] || "").toUpperCase() : `skor ${b.skor}`;
const kunci = b => sim.key === "tanggal" ? b.tanggal : b.skor;

async function minta(url, opsi) {
  const res = await fetch(url, opsi);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

function tampilPesan(teks) {
  $("pesan").textContent = teks;
  $("pesan").classList.toggle("d-none", !teks);
}

// Keterangan melayang yang mengikuti penunjuk.
function tip(teks, x, y) {
  const t = $("tip");
  t.hidden = !teks;
  if (!teks) return;
  t.textContent = teks;
  t.style.left = Math.min(x + 14, innerWidth - t.offsetWidth - 8) + "px";
  t.style.top = Math.max(8, y - t.offsetHeight - 14) + "px";
}

// ---------- Navigasi ----------
function geserPenanda() {
  const a = document.querySelector(".langkah-nav a[aria-current]");
  if (!a) return;
  $("penanda").style.width = a.offsetWidth + "px";
  $("penanda").style.transform = `translateX(${a.offsetLeft}px)`;
}

function buka() {
  const nama = HALAMAN.includes(location.hash.slice(1)) ? location.hash.slice(1) : "data";
  if (nama === halaman) return;
  const mundur = HALAMAN.indexOf(nama) < HALAMAN.indexOf(halaman);
  berhenti();
  tip("");
  halaman = nama;
  for (const h of HALAMAN) $(h).hidden = h !== nama;
  const el = $(nama);
  el.classList.remove("masuk", "mundur");
  void el.offsetWidth;                       // memulai ulang animasi CSS
  el.classList.add("masuk");
  el.classList.toggle("mundur", mundur);
  for (const a of $$(".langkah-nav a")) a.toggleAttribute("aria-current", a.dataset.hal === nama);
  geserPenanda();
  scrollTo(0, 0);
  if (nama === "waktu") gambarSemua();
  if (nama === "hasil") { tampil = 30; gambarHasil(false); }
}

// ---------- Data ----------
// Dipanggil setiap pengaturan berubah, jadi tidak perlu tombol "mulai".
async function muat() {
  berhenti();
  const nomor = ++permintaan;
  const key = pilih("key"), cari = $("cari").value, sumber = pilih("sumber");
  try {
    const data = await minta("/api/data?" + new URLSearchParams(
      { n: $("n").value, seed: 1, sumber, key, kondisi: pilih("kondisi"), cari }));
    const jawab = await minta("/api/simulasi", { method: "POST", body: JSON.stringify({ key, cari, data }) });
    if (nomor !== permintaan) return;
    sim = { ...jawab, data: jawab.data || data, key, keadaan: {} };
    for (const a of ALGO) sim.keadaan[a] = susunKeadaan(sim[a], sim.data.length);
    const n = sim.data.length;
    if (key !== "tanggal") {
      // Skor relevansi hampir selalu 0 atau 1, dan judul bukan angka, sehingga tinggi batang
      // memakai urutan akhir agar perpindahan tiap judul terlihat.
      sim.tinggi = [];
      sim.keadaan.iteratif.at(-1).urutan.forEach((id, pos) => sim.tinggi[id] = 100 * (n - pos) / n);
    } else {
      const unik = [...new Set(sim.data.map(kunci))].sort((x, y) => x - y);
      sim.tinggi = sim.data.map(b => 100 * (unik.indexOf(kunci(b)) + 1) / unik.length);
    }
    $("legendaCocok").classList.toggle("d-none", key !== "kata");
    $("artiTinggi").textContent = key === "kata"
      ? "Tinggi batang = urutan akhir: makin tinggi, makin ke depan. Judul dengan skor sama tetap berurutan seperti semula."
      : key === "judul"
        ? "Tinggi batang = urutan akhir: makin tinggi, makin awal dalam abjad (A paling tinggi). Huruf besar dan kecil dianggap sama."
        : "Tinggi batang = tanggal terbit: makin tinggi, makin baru.";
    sim.total = Math.max(...ALGO.map(a => sim[a].langkah.length));
    tampilPesan("");
    $("geser").max = sim.total;
    langkah = 0;
    buatBatang();
    buatPeta();
    gambar();
    pratinjau();
    ringkasan();
    if (halaman === "hasil") gambarHasil(false);
  } catch (e) {
    if (nomor !== permintaan) return;
    tampilPesan(e.message);
  }
}

// Keadaan array setelah tiap langkah, beserta asal tiap elemen yang baru digabung.
function susunKeadaan(jejak, n) {
  let urutan = Array.from({ length: n }, (_, i) => i);
  const hasil = [{ urutan, sisi: {} }];
  for (const l of jejak.langkah) {
    const lama = urutan;
    const kiri = lama.slice(l.lo, l.mid), kanan = lama.slice(l.mid, l.hi);
    const dariKiri = new Set(kiri);
    urutan = lama.slice();
    urutan.splice(l.lo, l.urutan.length, ...l.urutan);
    const sisi = {};
    l.urutan.forEach((id, i) => sisi[l.lo + i] = dariKiri.has(id) ? "kiri" : "kanan");
    hasil.push({ urutan, sisi, l, kiri, kanan });
  }
  return hasil;
}

// Grafik kecil dan cuplikan judul di halaman data.
function pratinjau() {
  const wadah = $("miniBar"), n = sim.data.length;
  if (wadah.children.length !== n) wadah.innerHTML = "<i></i>".repeat(n);
  sim.tinggi.forEach((t, i) => wadah.children[i].style.height = t + "%");
  $("ringkasData").textContent = `${n} judul`;
  $("cuplikan").innerHTML = sim.data.slice(0, 5).map((b, i) =>
    `<li style="animation-delay:${i * 50}ms"><b>${label(b)}</b><span title="${aman(b.judul)}">${aman(b.judul)}</span></li>`).join("");
  $("chipData").textContent = `${{ kaggle: "Berita", gutenberg: "Buku", gabungan: "Berita + buku" }[pilih("sumber")]}, ` +
    `${pilih("kondisi")}, urut ${sim.key === "tanggal" ? "tanggal" : sim.key === "judul" ? "judul A–Z" : `kata "${$("cari").value}"`}. Ubah`;
}

// ---------- Proses ----------
function buatBatang() {
  const n = sim.data.length;
  // Batang tipis ditumpuk 1px agar pembulatan piksel tidak menyisakan celah.
  const lebar = n <= 100 ? `${100 / n}%` : `calc(${100 / n}% + 1px)`;
  for (const a of ALGO) {
    $("batang-" + a).classList.toggle("bercelah", n <= 100);
    $("batang-" + a).innerHTML = sim.data.map((b, id) =>
      `<div class="bar" data-id="${id}"${sim.key === "kata" && b.skor ? " data-cocok" : ""} style="left:${100 * id / n}%;width:${lebar};height:${sim.tinggi[id]}%"></div>`).join("");
  }
}

// Satu kotak per penggabungan: baris = putaran (iteratif) atau kedalaman (rekursif).
function buatPeta() {
  const n = sim.data.length;
  for (const a of ALGO) {
    const semua = sim[a].langkah;
    const maks = Math.max(...semua.map(l => l.tingkat));
    $("peta-" + a).style.height = maks * 18 + "px";
    $("peta-" + a).innerHTML = semua.map((l, i) => {
      const baris = a === "iteratif" ? maks - l.tingkat : l.tingkat - 1;
      return `<button type="button" tabindex="-1" data-i="${i + 1}" aria-label="Langkah ${i + 1}: gabung indeks ${l.lo} sampai ${l.hi - 1}" ` +
        `style="left:${100 * l.lo / n}%;width:${100 * (l.hi - l.lo) / n}%;top:${baris * 18}px"></button>`;
    }).join("");
  }
}

function gambar() {
  if (!sim) return;
  const n = sim.data.length;
  $("geser").value = langkah;
  $("posisi").textContent = `${langkah} / ${sim.total}`;
  const jeda = +$("speed").value;
  document.documentElement.style.setProperty("--durasi", Math.min(jeda * 0.8, 600) + "ms");

  for (const a of ALGO) {
    const semua = sim.keadaan[a];
    const i = Math.min(langkah, semua.length - 1);
    const { urutan, sisi, l } = semua[i];
    const habis = i === semua.length - 1;
    // Batang tidak dibuat ulang, hanya posisinya diubah, sehingga CSS menggesernya.
    const batang = $("batang-" + a).children;
    urutan.forEach((id, pos) => {
      batang[id].style.left = (100 * pos / n) + "%";
      batang[id].style.animationDelay = (600 * pos / n) + "ms";   // gelombang saat selesai
      batang[id].className = "bar " + (habis ? "selesai" : (sisi[pos] || ""));
    });
    const r = $("rentang-" + a);
    r.hidden = !l || habis;
    if (l) {
      r.style.left = (100 * l.lo / n) + "%";
      r.style.width = (100 * (l.hi - l.lo) / n) + "%";
      r.style.setProperty("--tengah", (100 * (l.mid - l.lo) / (l.hi - l.lo)) + "%");
    }
    Array.from($("peta-" + a).children).forEach((sel, j) => {
      sel.classList.toggle("sudah", j < i - 1);
      sel.classList.toggle("kini", j === i - 1);
    });
    $("banding-" + a).textContent = l ? l.perbandingan : 0;
    $("tahap-" + a).textContent = !l ? "-" : a === "iteratif" ? 2 ** (l.tingkat - 1) : `${l.tingkat} / ${sim.rekursif.kedalaman}`;
    $("batang-" + a).setAttribute("aria-label", `Diagram batang ${NAMA[a]}, langkah ${i} dari ${semua.length - 1}`);
  }
  rincian();
}

// Judul pada penggabungan yang sedang ditampilkan.
function rincian() {
  const a = pilih("algo") === "both" ? pilih("rinci") : pilih("algo");
  const semua = sim.keadaan[a];
  const { l, kiri, kanan, sisi } = semua[Math.min(langkah, semua.length - 1)];
  $("rinci").classList.toggle("d-none", !l);
  $("rinciKosong").classList.toggle("d-none", !!l);
  if (!l) return;
  const daftar = (ids, kelas) => ids.slice(0, 4).map((id, i) => {
    const b = sim.data[id];
    return `<li class="${kelas(i)}" style="animation-delay:${i * 40}ms"><b>${label(b)}</b><span title="${aman(b.judul)}">${aman(b.judul)}</span></li>`;
  }).join("") + (ids.length > 4 ? `<li>dan ${ids.length - 4} lainnya</li>` : "");
  $("daftarKiri").innerHTML = daftar(kiri, () => "kiri");
  $("daftarKanan").innerHTML = daftar(kanan, () => "kanan");
  $("daftarGabung").innerHTML = daftar(l.urutan, i => sisi[l.lo + i]);
}

function berhenti() {
  clearTimeout(timer);
  timer = null;
  $("putar").classList.remove("jalan");
  $("putar").setAttribute("aria-label", "Putar");
}

function putar() {
  if (!sim) return;
  if (timer) { berhenti(); return; }
  if (langkah >= sim.total) langkah = 0;
  $("putar").classList.add("jalan");
  $("putar").setAttribute("aria-label", "Jeda");
  const maju = () => {
    gambar();
    if (langkah >= sim.total) { berhenti(); return; }
    timer = setTimeout(() => { langkah++; maju(); }, +$("speed").value);
  };
  maju();
}

function lompat(ke) {
  if (!sim) return;
  berhenti();
  langkah = Math.max(0, Math.min(sim.total, ke));
  gambar();
}

// ---------- Adu waktu ----------
// Tiap ukuran diuji pada tiga kondisi data: terbaik, rata-rata, dan terburuk.
const KONDISI = [
  { id: "terurut", nama: "Kasus terbaik (data sudah terurut)", pendek: "Terbaik", warna: "kanan" },
  { id: "acak", nama: "Kasus rata-rata (data acak)", pendek: "Rata-rata", warna: "utama" },
  { id: "terbalik", nama: "Kasus terburuk (data terbalik)", pendek: "Terburuk", warna: "kiri" },
];
let panelUji = [];       // satu grafik per panel: { judul, seri: [{ nama, warna, putus, ambil(r) }] }

const nilaiMs = (r, kond, algo) => r.kondisi[kond].find(h => h.algoritma === algo).ms;

function susunPanel(algoUji) {
  if (algoUji.length === 2)
    return KONDISI.map(k => ({
      judul: k.nama,
      seri: algoUji.map((a, i) => ({ nama: NAMA[a], warna: a === "iteratif" ? "iter" : "rek", putus: i === 1, ambil: r => nilaiMs(r, k.id, a) })),
    }));
  const a = algoUji[0];
  return [{
    judul: `${NAMA[a]}: terbaik, rata-rata, dan terburuk`,
    seri: KONDISI.map((k, i) => ({ nama: k.pendek, warna: k.warna, putus: i === 2, ambil: r => nilaiMs(r, k.id, a) })),
  }];
}

async function ukurRentang() {
  const sizes = [...new Set($("sizes").value.split(",").map(s => parseInt(s, 10)).filter(n => n >= 1))].sort((a, b) => a - b);
  if (!sizes.length) { $("status").textContent = "Isi minimal satu ukuran, misalnya 1000."; return; }
  const pilihan = pilih("algoUji"), algoUji = pilihan === "both" ? ALGO : [pilihan];
  const umum = { sumber: pilih("sumber"), algo: pilihan, key: pilih("key"), cari: $("cari").value };
  $("ukur").disabled = true;
  $("putusan").textContent = "";
  for (const a of ALGO) $("jalurUji-" + a).classList.toggle("d-none", !algoUji.includes(a));
  ukuranUji = sizes;
  rows = [];
  panelUji = susunPanel(algoUji);
  $("grafikUji").innerHTML = panelUji.map((p, i) =>
    `<div class="${panelUji.length > 1 ? "col-12 col-xl-4" : "col-12"}"><div class="panel h-100"><h2 class="garis-judul">${p.judul}</h2>` +
    `<canvas class="garis" data-i="${i}" role="img" aria-label="Grafik running time: ${p.judul}"></canvas></div></div>`).join("");
  for (const c of $$("#grafikUji canvas")) {
    c.onpointermove = e => sorotGrafik(c, e);
    c.onpointerleave = () => { gambarSemua(); tip(""); };
  }
  $("body").innerHTML = "";
  const rasio = `<th title="Waktu dibagi n·log₂ n, dalam nanodetik. Kalau hampir sama di semua ukuran, waktunya tumbuh sebanding n·log₂ n.">ns ÷ n·log₂ n</th>`;
  $("head").innerHTML = `<tr><th>Jumlah data</th><th>Kondisi</th><th title="Hitungan teoretis merge sort">n·log₂ n</th>` +
    algoUji.map(a => `<th>${NAMA[a]} (ms)</th><th>Banding ${a}</th>${rasio}`).join("") + `<th>Hasil urut</th></tr>`;
  const total = sizes.length * KONDISI.length;
  let selesai = 0;
  try {
    for (const n of sizes) {
      const baris = { n, kondisi: {} };
      rows.push(baris);
      for (const k of KONDISI) {
        $("status").textContent = `Mengukur ${n} data, ${k.pendek.toLowerCase()} (${selesai + 1} dari ${total})`;
        const jawab = await minta("/api/run?" + new URLSearchParams({ n, ...umum, kondisi: k.id }));
        baris.kondisi[k.id] = jawab.hasil;
        selesai++;
        $("kemajuan").style.width = (100 * selesai / total) + "%";
        const maks = Math.max(...jawab.hasil.map(h => h.ms)) || 1;
        for (const h of jawab.hasil) {
          $("lari-" + h.algoritma).style.width = (100 * h.ms / maks) + "%";
          $("ms-" + h.algoritma).textContent = h.ms.toFixed(5) + " ms";
        }
        const f = nLogN(n);
        $("body").insertAdjacentHTML("beforeend", `<tr><th scope="row">${n}</th><td>${k.pendek}</td><td>${f ? Math.round(f) : "-"}</td>` +
          jawab.hasil.map(h => `<td>${h.ms.toFixed(5)}</td><td>${h.perbandingan}</td><td>${f ? (h.ms * 1e6 / f).toFixed(1) : "-"}</td>`).join("") +
          `<td>${jawab.hasil.every(h => h.benar) ? "Benar" : "Salah"}</td></tr>`);
        $("hasilUkur").classList.remove("d-none");
        gambarSemua();
      }
    }
    const akhir = rows.at(-1);
    $("putusan").textContent = `Pada ${akhir.n} data: ` + KONDISI.map(k => {
      const h = akhir.kondisi[k.id];
      if (h.length === 1) return `${k.pendek.toLowerCase()} ${h[0].ms.toFixed(4)} ms`;
      const [a, b] = [...h].sort((x, y) => x.ms - y.ms);
      return a.ms === b.ms ? `${k.pendek.toLowerCase()} seri` :
        `${k.pendek.toLowerCase()}: ${NAMA[a.algoritma]} lebih cepat ${(100 * (b.ms - a.ms) / b.ms).toFixed(1)}%`;
    }).join("; ") + ".";
    $("status").textContent = "Selesai. Selisih beberapa persen wajar berubah tiap percobaan.";
  } catch (e) {
    $("status").textContent = "Gagal mengukur: " + e.message;
  } finally {
    $("ukur").disabled = false;
  }
}

// Kompleksitas teoretis merge sort: T(n) = 2T(n/2) + n, yang menghasilkan n·log₂ n.
const nLogN = n => n > 1 ? n * Math.log2(n) : 0;

// Konstanta c (ms per satuan n·log₂ n) dari kuadrat terkecil terhadap rata-rata garis di satu grafik.
function konstantaTeori(panel) {
  let ab = 0, bb = 0;
  for (const r of rows) {
    if (!lengkap(panel, r)) continue;
    const f = nLogN(r.n), t = panel.seri.reduce((s, x) => s + x.ambil(r), 0) / panel.seri.length;
    ab += t * f; bb += f * f;
  }
  return bb ? ab / bb : 0;
}

// Baris yang belum lengkap (sedang diukur) dilewati.
const lengkap = (panel, r) => panel.seri.every(s => { try { return Number.isFinite(s.ambil(r)); } catch { return false; } });

function tataGrafik(c, panel) {
  const W = c.clientWidth, H = c.clientHeight, p = { kiri: 58, kanan: 18, atas: 34, bawah: 40 };
  const ada = rows.filter(r => lengkap(panel, r));
  const maxX = Math.max(...ada.map(r => r.n), 1);
  const c0 = konstantaTeori(panel);
  const maxY = Math.max(...ada.flatMap(r => [...panel.seri.map(s => s.ambil(r)), c0 * nLogN(r.n)]), 1e-9);
  return { W, H, p, maxY, ada, X: n => p.kiri + (n / maxX) * (W - p.kiri - p.kanan), Y: v => H - p.bawah - (v / maxY) * (H - p.atas - p.bawah) };
}

function gambarGrafik(c, sorot = -1) {
  const panel = panelUji[+c.dataset.i];
  if (!panel || !rows.length || !c.clientWidth) return;
  const { W, H, p, maxY, ada, X, Y } = tataGrafik(c, panel), rasio = devicePixelRatio || 1, g = c.getContext("2d");
  if (!ada.length) return;
  c.width = W * rasio; c.height = H * rasio;
  g.scale(rasio, rasio);
  g.font = "12px 'Plus Jakarta Sans', system-ui";
  g.fillStyle = warna("redup"); g.strokeStyle = warna("garis");
  g.textAlign = "right";
  for (let k = 0; k <= 4; k++) {
    const y = Y(maxY * k / 4);
    g.beginPath(); g.moveTo(p.kiri, y); g.lineTo(W - p.kanan, y); g.stroke();
    g.fillText((maxY * k / 4).toPrecision(3), p.kiri - 8, y + 4);
  }
  g.textAlign = "center";
  let terakhir = -Infinity;                  // lewati label yang bertumpuk
  for (const r of ada) {
    if (X(r.n) - terakhir < 46) continue;
    terakhir = X(r.n);
    g.fillText(r.n, Math.min(terakhir, W - 20), H - p.bawah + 18);
  }
  g.fillText("Jumlah data (n)", W / 2, H - 6);
  g.textAlign = "left";
  g.fillText("Waktu (ms)", 4, 14);
  if (sorot >= 0 && ada[sorot]) {
    g.strokeStyle = warna("redup");
    g.beginPath(); g.moveTo(X(ada[sorot].n), p.atas); g.lineTo(X(ada[sorot].n), H - p.bawah); g.stroke();
  }
  let x0 = p.kiri + 28;
  const legenda = (teks, w) => { g.fillStyle = warna("teks"); g.fillText(teks, x0 + 16, 14); x0 += 16 + g.measureText(teks).width + 16; };
  const cTeori = konstantaTeori(panel);
  if (cTeori) {
    g.strokeStyle = g.fillStyle = warna("teks");
    g.lineWidth = 2;
    g.setLineDash([2, 5]);
    g.beginPath();
    ada.forEach((r, j) => g[j ? "lineTo" : "moveTo"](X(r.n), Y(cTeori * nLogN(r.n))));
    g.stroke();
    g.setLineDash([]);
    g.fillRect(x0, 5, 10, 10);
    legenda("Teori n·log₂ n");
    $("catatanTeori").textContent = "Garis titik-titik = c · n · log₂ n, dengan c dihitung dari data tiap grafik. " +
      "Makin dekat titik hasil ukur ke garis itu, makin cocok dengan O(n log n). Dasarnya T(n) = 2T(n/2) + n.";
  }
  panel.seri.forEach(s => {
    g.strokeStyle = g.fillStyle = warna(s.warna);
    g.lineWidth = 2.5;
    g.setLineDash(s.putus ? [7, 4] : []);    // satu garis putus-putus agar tidak tertutup
    g.beginPath();
    ada.forEach((r, j) => g[j ? "lineTo" : "moveTo"](X(r.n), Y(s.ambil(r))));
    g.stroke();
    g.setLineDash([]);
    ada.forEach((r, j) => { g.beginPath(); g.arc(X(r.n), Y(s.ambil(r)), j === sorot ? 6 : 3.5, 0, 7); g.fill(); });
    g.fillRect(x0, 5, 10, 10);
    legenda(s.nama);
  });
}

const gambarSemua = () => $$("#grafikUji canvas").forEach(c => gambarGrafik(c));

function sorotGrafik(c, e) {
  const panel = panelUji[+c.dataset.i], { X, ada } = tataGrafik(c, panel);
  if (!ada.length) return;
  const i = ada.reduce((best, r, j) => Math.abs(X(r.n) - e.offsetX) < Math.abs(X(ada[best].n) - e.offsetX) ? j : best, 0);
  gambarGrafik(c, i);
  tip(`n = ${ada[i].n}\n` + panel.seri.map(s => `${s.nama}: ${s.ambil(ada[i]).toFixed(5)} ms`).join("\n") +
    `\nTeori n·log₂ n: ${(konstantaTeori(panel) * nLogN(ada[i].n)).toFixed(5)} ms`, e.clientX, e.clientY);
}

// ---------- Hasil ----------
// "Sebelum" dan "Sesudah" berisi judul yang sama, sehingga barisnya bisa berpindah posisi.
function gambarHasil(animasi = true) {
  if (!sim) return;
  const akhir = sim.keadaan.iteratif.at(-1).urutan;
  const saring = $("saring").value.trim().toLowerCase();
  const cocok = akhir.filter(id => sim.data[id].judul.toLowerCase().includes(saring));
  let ids = cocok.slice(0, tampil);
  const asal = pilih("urut") === "asal";
  if (asal) ids = [...ids].sort((x, y) => x - y);
  const lama = new Map($$("#urutan li").map(li => [li.dataset.id, li.getBoundingClientRect().top]));
  $("urutan").innerHTML = ids.map((id, i) => {
    const b = sim.data[id];
    return `<li data-id="${id}"><span class="nomor">${asal ? id + 1 : i + 1}</span><b>${label(b)}</b><span>${aman(b.judul)}</span><small>${aman(b.kategori || "")}</small></li>`;
  }).join("");
  if (animasi && !tanpaGerak.matches)
    for (const li of $("urutan").children) {
      const dulu = lama.get(li.dataset.id);
      li.animate(dulu === undefined ? [{ opacity: 0 }, { opacity: 1 }] :
        [{ transform: `translateY(${dulu - li.getBoundingClientRect().top}px)` }, { transform: "none" }],
        { duration: 600, easing: "cubic-bezier(.3,1,.4,1)" });
    }
  $("jumlahHasil").textContent = `${ids.length} dari ${cocok.length} judul` + (asal ? ", nomor = posisi asal" : "");
  $("lagi").hidden = cocok.length <= tampil;
}

function ringkasan() {
  const tr = (judul, isi) => `<tr><th scope="row">${judul}</th>${ALGO.map(a => `<td>${isi(a)}</td>`).join("")}</tr>`;
  $("ringkas").innerHTML =
    `<thead><tr><th scope="col">Ukuran</th>${ALGO.map(a => `<th scope="col">${NAMA[a]}</th>`).join("")}</tr></thead><tbody>` +
    tr("Waktu (ms)", a => sim[a].ms.toFixed(5)) +
    tr("Perbandingan", a => sim[a].perbandingan) +
    tr("Kedalaman call stack", a => sim[a].kedalaman) +
    tr("Buffer gabung (byte)", () => sim.buffer) +
    tr("Hasil urut", a => sim[a].benar ? "Benar" : "Salah") + "</tbody>";
}

// ---------- Event ----------
function aturForm() {
  $$('input[name="sumberUji"]').forEach(r => r.checked = r.value === pilih("sumber"));   // dua pilihan sumber selalu sama
  $("cari").classList.toggle("d-none", pilih("key") !== "kata");
  $("nVal").textContent = $("n").value;
}

function aturAlgo() {
  const algo = pilih("algo");
  for (const a of ALGO) $("jalur-" + a).classList.toggle("d-none", !["both", a].includes(algo));
  $("panggung").classList.toggle("satu", algo !== "both");
  $("pilihRinci").classList.toggle("d-none", algo !== "both");
  if (sim) rincian();
}

let tunda;
const muatNanti = () => { clearTimeout(tunda); tunda = setTimeout(muat, 120); };

addEventListener("change", e => {
  const nama = e.target.name || e.target.id;
  if (nama === "sumberUji") { document.querySelector(`input[name="sumber"][value="${e.target.value}"]`).click(); return; }
  if (nama === "sumber") $("cari").value = pilih("sumber") === "gutenberg" ? "history" : "corona"; // kata yang ada di datasetnya
  if (["sumber", "key", "cari", "kondisi"].includes(nama)) { aturForm(); muat(); }
  if (nama === "algo") aturAlgo();
  if (nama === "rinci" && sim) rincian();
  if (nama === "urut") gambarHasil();
});
$("n").oninput = () => { $("nVal").textContent = $("n").value; muatNanti(); };
for (const b of $$("[data-n]")) b.onclick = () => { $("n").value = b.dataset.n; aturForm(); muat(); };
for (const b of $$("[data-sizes]")) b.onclick = () => $("sizes").value = b.dataset.sizes;
for (const g of $$(".glif")) g.innerHTML = g.dataset.bentuk.split(",").map(v => `<i style="height:${v * 11}%"></i>`).join("");

$("putar").onclick = putar;
$("awal").onclick = () => lompat(0);
$("prev").onclick = () => lompat(langkah - 1);
$("next").onclick = () => lompat(langkah + 1);
$("akhir").onclick = () => sim && lompat(sim.total);
$("geser").oninput = () => lompat(+$("geser").value);
// Jeda bisa digeser atau diketik; keduanya selalu menunjukkan angka yang sama.
$("speed").oninput = () => { $("speedMs").value = $("speed").value; gambar(); };
$("speedMs").onchange = () => {
  $("speed").value = $("speedMs").value || 300;   // penggeser membatasi ke 1 sampai 2000
  $("speed").oninput();
};
for (const a of ALGO) {
  $("peta-" + a).onclick = e => e.target.dataset.i && lompat(+e.target.dataset.i);
  $("batang-" + a).onpointermove = e => {
    const id = e.target.dataset.id;
    tip(id === undefined ? "" : `${label(sim.data[id])}\n${sim.data[id].judul}`, e.clientX, e.clientY);
  };
  $("batang-" + a).onpointerleave = () => tip("");
}

$("formUkur").onsubmit = e => { e.preventDefault(); ukurRentang(); };
$("saring").oninput = () => { tampil = 30; gambarHasil(false); };
$("lagi").onclick = () => { tampil += 30; gambarHasil(); };

// Pintasan keyboard di halaman proses, selama fokus tidak di dalam kontrol.
addEventListener("keydown", e => {
  if (halaman !== "proses" || e.target.closest("input, select, textarea, button, a")) return;
  const aksi = { " ": putar, ArrowLeft: () => lompat(langkah - 1), ArrowRight: () => lompat(langkah + 1) }[e.key];
  if (aksi) { e.preventDefault(); aksi(); }
});
addEventListener("hashchange", buka);
addEventListener("resize", gambarSemua);
// Ukuran tombol menu berubah saat font selesai dimuat atau layar berubah; penanda mengikutinya.
const pengamat = new ResizeObserver(geserPenanda);
for (const a of $$(".langkah-nav a")) pengamat.observe(a);
// pageshow terjadi setelah browser mengembalikan isi form saat halaman dimuat ulang.
addEventListener("pageshow", () => {
  aturForm();
  aturAlgo();
  buka();
  muat();
});
