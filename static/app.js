// Visualisasi data. Semua hitungan berasal dari Go lewat /api, semua warna dari tema Bootstrap (--bs-*).
const $ = id => document.getElementById(id);
const $$ = s => [...document.querySelectorAll(s)];
const pilih = nama => document.querySelector(`input[name="${nama}"]:checked`).value;
const ALGO = ["iteratif", "rekursif"];
const NAMA = { iteratif: "Iteratif", rekursif: "Rekursif" };
const tanpaGerak = matchMedia("(prefers-reduced-motion: reduce)");
const durasi = ms => tanpaGerak.matches ? 0 : ms;

const aman = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const batasi = (x, a, b) => Math.max(a, Math.min(b, x));
const angka = (x, desimal = 0) => x.toLocaleString("id-ID", { maximumFractionDigits: desimal });
const teksMs = x => x.toLocaleString("id-ID", { minimumFractionDigits: 5, maximumFractionDigits: 5 });
const tanggal = (t, bentuk) => new Date(t * 1000).toLocaleDateString("id-ID", { timeZone: "UTC", ...bentuk });
const tgl = b => b.tanggal ? tanggal(b.tanggal, { day: "2-digit", month: "short", year: "numeric" }) : "tanpa tanggal";
const contohWarna = (w, isi = "") => `<span class="d-inline-block align-middle rounded-circle me-1" style="width:14px;height:14px;background:var(--bs-${w})" aria-hidden="true"></span>${isi}`;

async function minta(url, opsi, bentuk = "json") {
  const res = await fetch(url, opsi).catch(e => {
    if (e.name === "AbortError") throw e;
    throw new Error("Server Go tidak menjawab. Jalankan \"go run .\" lalu muat ulang halaman ini.");
  });
  tampilPesan("");   // server menjawab lagi, jadi pesan lama tidak berlaku
  if (!res.ok) throw new Error(await res.text());
  return res[bentuk]();
}

function tampilPesan(teks) {
  $("pesan").textContent = teks;
  $("pesan").classList.toggle("d-none", !teks);
}

const penunda = {};
function nanti(nama, ms, kerja) {
  clearTimeout(penunda[nama]);
  penunda[nama] = setTimeout(kerja, ms);
}

// Mengganti isi wadah tanpa menghilangkan fokus keyboard.
function isi(wadah, html) {
  const i = [...wadah.querySelectorAll("button")].indexOf(document.activeElement);
  wadah.innerHTML = html;
  if (i >= 0) wadah.querySelectorAll("button")[i]?.focus({ preventScroll: true });
}

// Tombol pilihan siap pakai (data-n, data-kata, ...): yang sedang berlaku ditandai.
function tandai(atribut, nilai) {
  for (const b of $$(`[data-${atribut}]`)) {
    b.classList.toggle("active", b.dataset[atribut] === nilai);
    b.setAttribute("aria-pressed", b.dataset[atribut] === nilai);
  }
}

// Menggambar sesuai lebar wadah, dan mengulanginya saat lebar itu berubah.
const lukisan = new Map();
const pengamat = new ResizeObserver(daftar => {
  for (const { target } of daftar) if (lukisan.get(target).lebar !== target.clientWidth) lukis(target);
});
function lukis(wadah, gambar = lukisan.get(wadah).gambar) {
  lukisan.set(wadah, { gambar, lebar: wadah.clientWidth });
  pengamat.observe(wadah);
  if (wadah.clientWidth) gambar(wadah.clientWidth);
}

// Grafik tergambar dari kiri ke kanan. Yang dipotong hanya gambarnya, sehingga wadahnya tetap bisa ditunjuk.
const tarik = (el, tunda = 0) => el.firstElementChild?.animate([{ clipPath: "inset(-10px 100% -10px -10px)" }, { clipPath: "inset(-10px)" }],
  { duration: durasi(1300), delay: durasi(tunda), fill: "backwards", easing: "cubic-bezier(.4,0,.2,1)" });

// Menjalankan kerja satu kali, setelah sebagian elemennya terlihat di layar.
function saatTerlihat(el, kerja, bagian = .35) {
  const pelihat = new IntersectionObserver(daftar => {
    if (daftar.some(d => d.isIntersecting && d.intersectionRatio >= bagian)) { pelihat.disconnect(); kerja(el); }
  }, { threshold: bagian });
  pelihat.observe(el);
}

// ---------- Benang dan manik ----------
// Dua bentuk yang dipakai di semua gambar: manik (lingkaran) adalah satu data, benang (garis lengkung) adalah perjalanannya.

// Menjalankan gambar(t) dengan t dari 0 sampai 1 selama ms. Hasilnya fungsi untuk menghentikannya.
function jalankan(ms, gambar) {
  let mulai, id = requestAnimationFrame(function bingkai(kini) {
    mulai ??= kini;
    const t = ms ? Math.min((kini - mulai) / ms, 1) : 1;
    if (t < 1) id = requestAnimationFrame(bingkai);
    gambar(t);
  });
  return () => cancelAnimationFrame(id);
}
const halus = t => t * t * (3 - 2 * t);                            // pelan di awal dan di akhir
const campur = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);   // titik di antara a dan b
const rona = (a, r) => `color-mix(in oklab, var(--bs-${a}-text-emphasis) ${100 - 100 * r}%, var(--bs-${a}-border-subtle))`;   // r 0 = paling awal, paling tua

// Tempat singgah tiap data selama digabung: m = penggabungan ke berapa, kol = tingkat bloknya, pos = posisinya.
function singgahan(awal, langkah, a) {
  const maks = Math.max(0, ...langkah.map(l => l.tingkat));
  const jalur = new Map(awal.map((id, pos) => [id, [{ m: 0, kol: 0, pos }]]));
  langkah.forEach((l, i) => l.urutan.forEach((id, k) => jalur.get(id).push({ m: i + 1, kol: a === "iteratif" ? l.tingkat : maks - l.tingkat + 1, pos: l.lo + k })));
  return { maks, jalur };
}

// Benang satu data sampai penggabungan ke-t: jalur SVG dan letak maniknya. Lengkung yang belum selesai dibelah dengan cara de Casteljau.
// arah: "datar" dan "tegak" lurus di tiap singgahan, "luwes" miring mengikuti singgahan sebelum dan sesudahnya.
function benang(singgah, t, letak, arah = "datar") {
  const titik = singgah.map(letak);
  const miring = k => arah === "luwes" && titik[k - 1] && titik[k + 1] ? (titik[k + 1][0] - titik[k - 1][0]) / (titik[k + 1][1] - titik[k - 1][1]) : 0;
  let p = titik[0], d = `M${p}`;
  for (let k = 1; k < titik.length; k++) {
    const u = halus(batasi(t - singgah[k].m + 1, 0, 1));
    if (!u) break;
    const z = titik[k], x = (p[0] + z[0]) / 2, h = (z[1] - p[1]) * (arah === "luwes" ? .4 : .5);
    const a = arah === "datar" ? [x, p[1]] : [p[0] + miring(k - 1) * h, p[1] + h], b = arah === "datar" ? [x, z[1]] : [z[0] - miring(k) * h, z[1] - h];
    const pa = campur(p, a, u), ab = campur(a, b, u), pab = campur(pa, ab, u);
    p = campur(pab, campur(ab, campur(b, z, u), u), u);
    d += `C${pa} ${pab} ${p}`;
  }
  return { d, x: p[0], y: p[1] };
}

// Berpindah dari (dx, dy) ke tempatnya sekarang lewat lintasan melengkung: gerak mendatar dan tegaknya memakai percepatan yang berbeda.
function terbang(el, dx, dy, ms, tunda = 0) {
  const o = { duration: durasi(ms), delay: durasi(tunda), fill: "backwards", composite: "add" };
  el.animate([{ transform: `translateX(${dx}px)` }, { transform: "translateX(0)" }], { ...o, easing: "cubic-bezier(.1,.7,.3,1)" });
  el.animate([{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }], { ...o, easing: "cubic-bezier(.6,0,.5,1)" });
}

// Satu tombol Putar/Jeda untuk animasi bertahap. maju() menampilkan langkah berikutnya,
// ulang() kembali ke awal dan boleh mengembalikan lama tunggu (ms) sebelum langkah pertama, beku() menghentikan gerak yang sedang berjalan saat dijeda,
// mulai() dipanggil tiap kali mulai diputar.
function pemutar(tombol, { siap, habis, ulang, maju, jeda, beku, mulai }) {
  let timer = null;
  const tulis = () => {
    tombol.querySelector("use").setAttribute("href", timer ? "#i-jeda" : "#i-putar");
    tombol.querySelector("span").textContent = timer ? "Jeda" : siap() && habis() ? "Putar lagi" : "Putar";
  };
  const berhenti = () => { clearTimeout(timer); timer = null; tulis(); };
  const lanjut = () => { maju(); habis() ? berhenti() : timer = setTimeout(lanjut, jeda()); };
  const putar = tunggu => {
    if (!siap()) return;
    if (timer) { berhenti(); beku?.(); return; }
    const awal = habis() ? ulang() ?? jeda() : Math.min(jeda(), 300);
    timer = setTimeout(lanjut, tunggu ?? awal);
    mulai?.();
    tulis();
  };
  tombol.onclick = () => putar();
  return { putar, berhenti, tulis, nyalakan: tunggu => { if (!timer) putar(tunggu); } };   // nyalakan() tidak pernah menjeda
}

// ---------- Grafik garis ----------
// Angka bulat untuk sumbu: kelipatan 1, 2, 2,5, atau 5 kali pangkat 10.
function tik(maks, banyak) {
  const p = 10 ** Math.floor(Math.log10(maks / banyak));
  const langkah = [1, 2, 2.5, 5, 10].find(k => k * p >= maks / banyak) * p;
  return Array.from({ length: Math.floor(maks / langkah * 1.0001) + 1 }, (_, i) => i * langkah);
}

// o = { xs, seri: [{ nama, warna, tebal, putus, nilai }], minY, maksY, log, sorot, tinggi, ujung, sumbu }
function svgGaris(W, o) {
  const H = o.tinggi, kiri = 62, kanan = o.ujung ? 66 : 24, atas = 12, bawah = o.sumbu ? 42 : 26;
  if (!o.seri.length) return { X: () => 0, svg: `<svg width="${W}" height="${H}" class="d-block" aria-hidden="true"><text x="50%" y="50%" text-anchor="middle" font-size="14" fill="var(--bs-secondary-color)">Belum ada ukuran yang selesai diukur</text></svg>` };
  const s = o.log ? Math.log10 : x => x;
  const x0 = o.log ? s(o.xs[0]) : 0, lebarX = s(o.xs.at(-1)) - x0 || 1;
  const y0 = o.log ? s(o.minY) : 0, tinggiY = s(o.maksY) - y0 || 1;
  const X = x => kiri + (s(x) - x0) / lebarX * (W - kiri - kanan);
  const Y = v => H - bawah - (s(v) - y0) / tinggiY * (H - atas - bawah);
  // Pangkat 10 di antara a dan b. Kalau tidak cukup, kedua ujungnya yang ditulis.
  const pangkat = (a, b) => { const p = Array.from({ length: 16 }, (_, i) => 10 ** (i - 8)).filter(v => v >= a && v <= b); return p.length > 1 || a === b ? p : [a, b]; };
  const teks = (x, y, isi, jangkar) => `<text x="${x}" y="${y}" text-anchor="${jangkar}" font-size="12" fill="var(--bs-secondary-color)">${isi}</text>`;
  const garisY = (o.log ? pangkat(o.minY, o.maksY).map(v => +v.toPrecision(2)) : tik(o.maksY, 4)).map(v =>
    `<line x1="${kiri}" x2="${W - kanan}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--bs-border-color)"/>` + teks(kiri - 8, Y(v) + 4, angka(v, 8), "end")).join("");
  const garisX = (o.log ? pangkat(o.xs[0], o.xs.at(-1)) : tik(o.xs.at(-1), W < 420 ? 3 : 5).filter(Number.isInteger)).map(v => teks(X(v), H - bawah + 20, angka(v), "middle")).join("") + (o.sumbu ? teks((kiri + W - kanan) / 2, H - 4, o.sumbu, "middle") : "");
  const titik = o.xs.length <= 20 ? [...o.xs.keys()] : [o.sorot];
  const garis = o.seri.map(({ nama, warna, tebal, putus, nilai }) => {
    const ada = nilai.map((v, i) => i).filter(i => !o.log || nilai[i] > 0);
    const jalur = ada.map((i, j) => `${j ? "L" : "M"}${X(o.xs[i]).toFixed(1)} ${Y(nilai[i]).toFixed(1)}`).join("");
    const bulat = putus === "titik" ? "" : titik.filter(i => ada.includes(i)).map(i =>
      `<circle cx="${X(o.xs[i])}" cy="${Y(nilai[i])}" r="${tebal / 2 + (i === o.sorot ? 4 : 2)}" fill="var(--bs-${warna})"/>`).join("");
    const label = o.ujung ? teks(W - kanan + 6, Y(nilai.at(-1)) + 4, nama, "start") : "";
    return `<path d="${jalur}" fill="none" stroke="var(--bs-${warna})" stroke-width="${tebal}" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="${{ titik: "1 6", garis: "9 6" }[putus] ?? ""}"/>${bulat}${label}`;
  }).join("");
  const x = X(o.xs[o.sorot]);
  return { X, svg: `<svg width="${W}" height="${H}" class="d-block" aria-hidden="true">${garisY}${garisX}` +
    `<line x1="${x}" x2="${x}" y1="${atas}" y2="${H - bawah}" stroke="var(--bs-secondary)"/>${garis}</svg>` };
}

// opsi() memberi isi terbaru, geser(i) dipanggil saat penunjuk paling dekat dengan titik ke-i.
function grafikGaris(wadah, opsi, geser) {
  let X;
  Object.assign(wadah.style, { cursor: "crosshair", touchAction: "pan-y" });
  wadah.onpointermove = wadah.onpointerdown = e => {
    const x = e.clientX - wadah.getBoundingClientRect().left, jarak = opsi().xs.map(n => Math.abs(X(n) - x));
    geser(jarak.indexOf(Math.min(...jarak)));
  };
  lukis(wadah, W => { const g = svgGaris(W, opsi()); X = g.X; wadah.innerHTML = g.svg; });
}

// ---------- Pembuka: 10 berita ditenun ----------
// Tiap berita adalah satu benang. Setiap penggabungan menenun benangnya ke urutan baru, dari kiri ke kanan, dan judulnya ikut berpindah.
let meja = null, mejaT = 0, mejaTuju = 0, mejaIkut = null, hentiMeja = () => {};

async function muatMeja() {
  putarMeja.berhenti();
  const key = "tanggal", cari = "", ids = [...Array(10).keys()];
  let jawab;
  try {
    const data = await minta("/api/data?" + new URLSearchParams({ n: 10, seed: 1, sumber: "kaggle", key, kondisi: "acak", cari }));
    jawab = await minta("/api/simulasi", { method: "POST", body: JSON.stringify({ key, cari, ukur: false, data }) });
  } catch (e) { tampilPesan(e.message); return; }
  meja = { data: jawab.data, keadaan: susunKeadaan(jawab.iteratif, 10), akhir: jawab.iteratif.langkah.at(-1).urutan };
  for (const a of ALGO) meja[a] = { langkah: jawab[a].langkah, ...singgahan(ids, jawab[a].langkah, a) };
  $("meja").innerHTML = `<svg class="position-absolute top-0 start-0 w-100 h-100 overflow-visible" fill="none" stroke-linecap="round" aria-hidden="true">` +
    ids.map(() => `<g style="transition:opacity ${durasi(200)}ms"><path stroke="var(--bs-border-color)" stroke-width="2"/><path/><circle stroke-width="3"/></g>`).join("") + "</svg>" +
    meja.data.map((b, id) => `<button type="button" tabindex="-1" data-id="${id}" class="btn border-0 text-start d-flex gap-2 gap-sm-3 align-items-center p-0 small" title="${aman(b.judul)}" ` +
      `style="position:absolute;top:0;right:0;width:62%;height:40px;transition:opacity ${durasi(200)}ms"><b class="flex-shrink-0 text-nowrap angka fw-bold" style="min-width:3.4em">${tanggal(b.tanggal, { day: "2-digit", month: "short" })}</b>` +
      `<span class="text-truncate fw-normal">${aman(b.judul)}</span></button>`).join("");
  $("logo").innerHTML = jawab.tinggi.map(t => `<span class="position-absolute start-0 rounded-circle" style="width:6px;height:6px;bottom:${.78 * t}%;` +
    `transition:transform ${durasi(450)}ms cubic-bezier(.3,.9,.3,1),background-color ${durasi(450)}ms"></span>`).join("");
  logoKe = -1;
  gambarLogo();
  mejaTuju = 0;
  lukis($("meja"), () => gambarMeja(mejaT));
  lukis($("stabil"), gambarStabil);
  saatTerlihat($("stabil"), el => tarik(el, 300));
  if (!tanpaGerak.matches) saatTerlihat($("meja"), () => mejaT || putarMeja.nyalakan(900));
}

// t = banyaknya penggabungan yang sudah berjalan, boleh pecahan: 2,5 berarti penggabungan ketiga baru separuh jalan.
function gambarMeja(t) {
  const a = pilih("meja"), { langkah, jalur, maks } = meja[a], W = $("meja").clientWidth, tepi = Math.round(W * .38) - 18;
  mejaT = batasi(t, 0, langkah.length);
  const ke = Math.ceil(mejaT), l = langkah[ke - 1], berjalan = mejaT % 1 > 0, [svg, ...baris] = $("meja").children;
  const letak = s => [8 + s.kol / maks * (tepi - 8), 20 + 40 * s.pos];
  [...svg.children].forEach((g, id) => {
    const singgah = jalur.get(id), { d, x, y } = benang(singgah, mejaT, letak), [sisa, tenun, manik] = g.children, kini = berjalan && l.urutan.includes(id);
    const warna = id === mejaIkut ? "var(--bs-primary)" : rona(a, meja.akhir.indexOf(id) / 9), kanan = kini && singgah.findLast(s => s.m < ke).pos >= l.mid;
    sisa.setAttribute("d", `M${x} ${y}H${tepi}`);
    tenun.setAttribute("d", d);
    tenun.style.cssText = `stroke:${warna};stroke-width:${id === mejaIkut ? 6 : 3}`;
    Object.assign(manik.style, { cx: x + "px", cy: y + "px", r: kini ? "8px" : "6px", stroke: mejaT || id === mejaIkut ? warna : "var(--bs-secondary)", fill: kanan || singgah[1].m >= mejaT + 1 ? "var(--bs-body-bg)" : warna });
    baris[id].style.transform = `translateY(${y - 20}px)`;
    baris[id].setAttribute("aria-pressed", id === mejaIkut);
    g.style.opacity = baris[id].style.opacity = mejaIkut === null || id === mejaIkut ? 1 : .35;
  });
  const deret = (dari, sampai) => sampai - dari === 1 ? `baris ${sampai}` : `baris ${dari + 1}–${sampai}`;
  $("mejaTeks").textContent = !l ? "Satu benang adalah satu berita. Belum berurutan."
    : mejaT === langkah.length ? `Selesai: dari terlama ke terbaru, ${l.perbandingan} perbandingan.`
      : `Penggabungan ${ke} dari ${langkah.length}: ${deret(l.lo, l.mid)} dengan ${deret(l.mid, l.hi)}.`;
  $("mejaGeser").max = langkah.length;
  $("mejaGeser").value = mejaT;
}

function keMeja(tuju) {
  const dari = mejaT;
  mejaTuju = tuju;
  hentiMeja();
  hentiMeja = jalankan(durasi(850), u => gambarMeja(dari + (tuju - dari) * u));
}

const putarMeja = pemutar($("mejaPutar"), {
  siap: () => meja, habis: () => mejaTuju >= +$("mejaGeser").max, jeda: () => 950,
  ulang: () => { hentiMeja(); gambarMeja(mejaTuju = 0); }, maju: () => keMeja(Math.floor(mejaTuju) + 1), beku: () => { hentiMeja(); mejaTuju = mejaT; },
});

// Satu benang untuk tiap berita, dari posisi awal ke posisi akhir. Yang bertanggal sama ditebalkan.
function gambarStabil(W) {
  const Y = pos => 34 + 16 * pos;
  const teks = (x, y, isi, jangkar, warna = "secondary-color") => `<text x="${x}" y="${y}" font-size="13" text-anchor="${jangkar}" fill="var(--bs-${warna})">${isi}</text>`;
  const garis = meja.data.map((b, id) => {
    const kembar = meja.data.some(c => c !== b && c.tanggal === b.tanggal), a = Y(id), z = Y(meja.akhir.indexOf(id)), tgl = tanggal(b.tanggal, { day: "numeric", month: "short" });
    const warna = `var(--bs-${kembar ? "primary" : "border-color"})`, manik = (x, y) => `<circle cx="${x}" cy="${y}" r="${kembar ? 7 : 4}" fill="${warna}"/>`;
    return [kembar, `<path d="M66 ${a}C${W / 2} ${a} ${W / 2} ${z} ${W - 66} ${z}" fill="none" stroke="${warna}" stroke-width="${kembar ? 4 : 2}"/>${manik(66, a)}${manik(W - 66, z)}` +
      (kembar ? teks(50, a + 4, tgl, "end", "body-color") + teks(W - 50, z + 4, tgl, "start", "body-color") : "")];
  }).sort((x, y) => x[0] - y[0]);   // yang tebal digambar terakhir
  $("stabil").innerHTML = `<svg width="${W}" height="${Y(9) + 12}" class="d-block" aria-hidden="true">${teks(0, 12, "Sebelum", "start")}${teks(W, 12, "Sesudah", "end")}${garis.map(g => g[1]).join("")}</svg>`;
}

// ---------- Header ----------
// Sepuluh berita di pembuka sebagai titik kecil: makin jauh halaman digulir, makin terurut.
let logoKe = -1;

function gambarLogo() {
  if (!meja) return;
  const semua = meja.keadaan, titik = $("logo").children;
  const ke = Math.round((semua.length - 1) * batasi(scrollY / Math.max(document.documentElement.scrollHeight - innerHeight, 1), 0, 1));
  if (ke === logoKe) return;
  logoKe = ke;
  const { urutan, sudah } = semua[ke];
  urutan.forEach((id, pos) => Object.assign(titik[id].style, {
    transform: `translateX(${7 * pos}px)`, backgroundColor: `var(--bs-${sudah[pos] ? "iteratif" : "secondary"})`,
  }));
}

// ---------- Kasus: judul per tanggal ----------
let hari = [], hariKe = 0, kataHari = "", mintaHari = 0;

async function muatSebaran() {
  const nomor = ++mintaHari, kata = $("kataSebaran").value.trim();
  try {
    const jawab = await minta("/api/sebaran?" + new URLSearchParams({ cari: kata }));
    if (nomor !== mintaHari) return;
    hari = jawab;
    kataHari = kata;
  } catch (e) { tampilPesan(e.message); return; }
  const nilai = hari.map(nilaiHari);
  hariKe = nilai.indexOf(Math.max(...nilai));   // langsung ke hari paling ramai
  $("hariSebaran").max = hari.length - 1;
  tandai("kata", kata.toLowerCase());
  lukis($("sebaran"), gambarSebaran);
  bukit.length ? tumbuhBukit() : saatTerlihat($("sebaran"), tumbuhBukit);
}

const nilaiHari = h => kataHari ? h.cocok : h.jumlah;

// Grafiknya berupa bukit. Saat katanya diganti, bukit lama berubah bentuk menjadi bukit baru.
let bukit = [], hentiBukit = () => {};

function gambarSebaran(W) {
  const n = hari.length, maks = Math.max(...hari.map(nilaiHari), 1), X = i => 10 + i * (W - 20) / (n - 1);   // sejajar dengan pusat tombol penggeser di bawahnya
  const teks = (x, y, isi, jangkar) => `<text x="${x}" y="${y}" font-size="14" text-anchor="${jangkar}" fill="var(--bs-secondary-color)">${isi}</text>`;
  $("sebaran").innerHTML = `<svg width="${W}" height="280" class="d-block overflow-visible angka" aria-hidden="true">` +
    tik(maks, 4).slice(1).map(v => `<path d="M0 ${250 - 200 * v / maks}H${W}" stroke="var(--bs-border-color)"/>` + teks(-10, 255 - 200 * v / maks, angka(v), "end")).join("") +
    hari.map((h, i) => new Date(h.tanggal * 1000).getUTCDate() === 1 ? teks(X(i), 272, tanggal(h.tanggal, { month: "short" }), "start") : "").join("") +
    `<path data-bukit fill="var(--bs-secondary)" fill-opacity=".2" stroke="var(--bs-secondary)" stroke-width="2" stroke-linejoin="round"/>` +
    `<path data-tiang stroke="var(--bs-primary)" stroke-width="2"/><circle data-manik r="8" fill="var(--bs-primary)" stroke="var(--bs-body-bg)" stroke-width="3"/><text data-label font-size="15" font-weight="700" fill="var(--bs-body-color)"/></svg>`;
  tunjukHari(hariKe);
}

function tumbuhBukit() {
  const maks = Math.max(...hari.map(nilaiHari), 1), tuju = hari.map(h => nilaiHari(h) / maks), dari = bukit.length ? bukit : tuju.map(() => 0);
  hentiBukit();
  hentiBukit = jalankan(durasi(700), t => { bukit = campur(dari, tuju, 1 - (1 - t) ** 3); lukisBukit(); });
}

function lukisBukit() {
  const W = $("sebaran").clientWidth, n = hari.length, cari = s => $("sebaran").querySelector(`[data-${s}]`), X = i => 10 + i * (W - 20) / (n - 1), Y = i => 250 - 200 * (bukit[i] ?? 0);
  const x = X(hariKe), y = Y(hariKe), h = hari[hariKe];
  cari("bukit").setAttribute("d", `M${X(0)} 250V${Y(0)}` + hari.slice(1).map((_, i) => `C${X(i + .5)} ${Y(i)} ${X(i + .5)} ${Y(i + 1)} ${X(i + 1)} ${Y(i + 1)}`).join("") + "V250");
  cari("tiang").setAttribute("d", `M${x} 250V${y}`);
  cari("manik").setAttribute("cx", x);
  cari("manik").setAttribute("cy", y);
  const label = cari("label");
  label.textContent = `${tanggal(h.tanggal, { day: "numeric", month: "short" })}: ${angka(nilaiHari(h))} judul`;
  label.setAttribute("text-anchor", x < 90 ? "start" : x > W - 90 ? "end" : "middle");
  label.setAttribute("x", batasi(x, 2, W - 2));
  label.setAttribute("y", y - 18);
}

function tunjukHari(i) {
  hariKe = i;
  const h = hari[i], total = hari.reduce((t, x) => t + x.cocok, 0);
  lukisBukit();
  $("hariSebaran").value = i;
  $("pakaiKata").classList.toggle("d-none", !kataHari || !total);
  $("bacaSebaran").innerHTML = `<strong>${tanggal(h.tanggal, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</strong>: ` + (
    !kataHari ? `${angka(h.jumlah)} judul terbit pada hari ini.`
      : !total ? `tidak ada satu pun judul yang memuat “${aman(kataHari)}”. Coba kata lain.`
        : `${angka(h.cocok)} dari ${angka(h.jumlah)} judul memuat “${aman(kataHari)}”. ` + (h.contoh ? `Contohnya “${aman(h.contoh)}”.` : ""));
}

// ---------- Data ----------
let sim = null;          // jawaban /api/simulasi beserta keadaan tiap langkah
let permintaan = 0;      // nomor permintaan terakhir, jawaban lama diabaikan
let batal = new AbortController();   // membatalkan permintaan itu begitu pengaturannya berubah lagi
let ikut = null;         // ID judul yang sedang diikuti

// Satu data = tangkai dengan manik di ujungnya: makin panjang tangkainya, makin besar nilainya.
function isiTangkai(wadah, gerak) {
  const n = sim.data.length;
  wadah.innerHTML = sim.data.map((_, id) => `<div data-id="${id}" style="position:absolute;bottom:0;left:0;width:${100 / n}%;transform-origin:50% 100%;` +
    `transition:transform ${gerak} cubic-bezier(.4,0,.2,1),height ${gerak} cubic-bezier(.4,0,.2,1),opacity ${durasi(200)}ms">` +
    `<span style="position:absolute;inset:3px 0 0;margin:auto;width:var(--tangkai);transition:background-color ${gerak}"></span>` +
    `<span class="rounded-circle" style="position:absolute;top:0;left:50%;width:var(--manik);height:var(--manik);translate:-50%;border:var(--tangkai) solid;transition:background-color ${gerak},border-color ${gerak}"></span></div>`).join("");
  lukis(wadah, W => {   // dibulatkan ke piksel supaya maniknya tetap bulat
    wadah.style.setProperty("--manik", Math.round(batasi(.72 * W / n, 4, 18)) + "px");
    wadah.style.setProperty("--tangkai", Math.round(batasi(.12 * W / n, 1, 2)) + "px");
  });
}

function warnaiTangkai(el, isi, tepi) {
  const [batang, manik] = el.children;
  batang.style.backgroundColor = `color-mix(in srgb, var(--bs-${tepi}) 45%, transparent)`;
  Object.assign(manik.style, { backgroundColor: `var(--bs-${isi})`, borderColor: `var(--bs-${tepi})` });
}

// Data yang ditunjuk: menurut letak mendatarnya, atau menurut sudutnya kalau gambarnya melingkar.
function dataDi(e, wadah, urutan, melingkar) {
  const k = wadah.getBoundingClientRect(), x = e.clientX - k.left, y = e.clientY - k.top, n = urutan.length;
  const bagian = melingkar ? (Math.atan2(y - k.height / 2, x - k.width / 2) / (2 * Math.PI) + 1.25) % 1 : x / k.width;
  return urutan[batasi(Math.floor(bagian * n), 0, n - 1)];
}

const label = b => sim.key === "tanggal" ? tgl(b) : (sim.key === "kata" && b.skor ? "✓ " : "") + (b.judul.match(/[\p{L}\p{N}]/u)?.[0] ?? "").toUpperCase();

// Dipanggil setiap pengaturan berubah, jadi tidak perlu tombol "mulai".
async function muat() {
  putarProses.berhenti();
  batal.abort();
  batal = new AbortController();
  const nomor = ++permintaan, { signal } = batal;
  const key = pilih("key"), cari = $("cari").value, sumber = pilih("sumber"), kondisi = pilih("kondisi");
  try {
    const data = await minta("/api/data?" + new URLSearchParams({ n: $("n").value, seed: 1, sumber, key, kondisi, cari }));
    const kirim = ukur => minta("/api/simulasi", { method: "POST", signal, body: JSON.stringify({ key, cari, ukur, data }) });
    const jawab = await kirim(false);
    if (nomor !== permintaan) return;
    sim = { ...jawab, key, cari, keadaan: {} };
    for (const a of ALGO) sim.keadaan[a] = susunKeadaan(sim[a], sim.data.length);
    sim.total = Math.max(...ALGO.map(a => sim[a].langkah.length));
    $("geser").max = sim.total;
    langkah = 0;
    ikut = ditunjuk = null;
    pratinjau(sumber, kondisi);
    buatPanggung();
    gambar();
    gambarHasil(false);
    lukis($("jalanan"), gambarJalan);
    ringkasan();
    // Mengukur waktu perlu sekitar 2 detik, jadi menunggu sampai pengaturan tidak berubah lagi.
    nanti("ukur", 600, async () => {
      const ulang = await kirim(true).catch(e => { if (nomor === permintaan) tampilPesan(e.message); });
      if (!ulang || nomor !== permintaan) return;
      for (const a of ALGO) sim[a].ms = ulang[a].ms;
      ringkasan();
    });
  } catch (e) {
    if (nomor === permintaan) tampilPesan(e.message);
  }
}

// Keadaan array setelah tiap langkah, beserta asal tiap elemen yang baru digabung.
function susunKeadaan(jejak, n) {
  let urutan = Array.from({ length: n }, (_, i) => i), sudah = Array(n).fill(false);
  const hasil = [{ urutan, sudah, sisi: {} }];
  for (const l of jejak.langkah) {
    const kiri = urutan.slice(l.lo, l.mid), kanan = urutan.slice(l.mid, l.hi), dariKiri = new Set(kiri);
    urutan = urutan.slice();
    urutan.splice(l.lo, l.urutan.length, ...l.urutan);
    sudah = sudah.slice().fill(true, l.lo, l.hi);
    const sisi = {};
    l.urutan.forEach((id, i) => sisi[l.lo + i] = dariKiri.has(id) ? "kiri" : "kanan");
    hasil.push({ urutan, sudah, sisi, l, kiri, kanan });
  }
  return hasil;
}

function pratinjau(sumber, kondisi) {
  const wadah = $("miniBar"), n = sim.data.length, cocok = sim.data.filter(b => b.skor).length;
  if (wadah.children.length !== n) {
    isiTangkai(wadah, durasi(500) + "ms");
    [...wadah.children].forEach((el, pos) => Object.assign(el.style, { transform: `translateX(${100 * pos}%)`, height: 0 }));
    void wadah.offsetWidth;
  }
  sim.tinggi.forEach((t, id) => wadah.children[id].style.height = 4 + .95 * t + "%");
  bacaMini();
  $("ringkasData").textContent = `${n} judul`;
  $("cuplikan").innerHTML = sim.data.slice(0, 5).map(b => `<li class="border-bottom py-2">${barisJudul(b)}</li>`).join("");
  $("infoCocok").textContent = cocok
    ? `${cocok} dari ${n} judul di sampel ini memuat “${sim.cari}”.`
    : `Tidak ada judul di sampel ini yang memuat “${sim.cari}”, jadi urutannya murni A–Z. Tambah jumlah data atau pakai kata yang lebih umum.`;
  const nama = { kaggle: "judul berita", gutenberg: "judul buku", gabungan: "judul berita dan buku" }[sumber];
  const awal = { acak: "acak", terurut: "yang sudah terurut", terbalik: "yang urutannya terbalik" }[kondisi];
  const menurut = { tanggal: "tanggal publikasi", judul: "judul A–Z", kata: `kata kunci “${sim.cari}”` }[sim.key];
  for (const el of $$("[data-ringkas]")) el.textContent = `${n} ${nama} ${awal}, diurutkan menurut ${menurut}.`;
}

// Lebarnya cukup untuk label terpanjang, supaya semua judul mulai di garis yang sama.
const kolomLabel = b => `<b class="flex-shrink-0 text-nowrap angka" style="min-width:${{ tanggal: 6, judul: 1.1, kata: 2.1 }[sim.key]}em">${label(b)}</b>`;
const barisJudul = b => `<span class="d-flex gap-2">${kolomLabel(b)}<span class="text-truncate" title="${aman(b.judul)}">${aman(b.judul)}</span></span>`;

function bacaMini(id) {
  [...$("miniBar").children].forEach((el, i) => i === id ? warnaiTangkai(el, "primary", "primary") : warnaiTangkai(el, "secondary", "secondary"));
  $("bacaMini").textContent = id === undefined ? "Tunjuk satu batang untuk membaca judulnya." : `Posisi ${id + 1}, ${label(sim.data[id])}: ${sim.data[id].judul}`;
}

// ---------- Proses ----------
let langkah = 0;
let ditunjuk = null;   // pertemuan yang sedang ditunjuk di peta: { a, ke }

// Rupa manik menurut keadaannya: [isi, tepi].
const rupa = a => ({
  belum: ["secondary-bg", "secondary"],
  sudah: [`${a}-border-subtle`, a],
  kiri: [`${a}-text-emphasis`, `${a}-text-emphasis`],
  kanan: ["body-bg", `${a}-text-emphasis`],
  selesai: [a, a],
});
const KEADAAN = { belum: "Belum digabung", sudah: "Terurut sebagian", kiri: "Dari bagian kiri", kanan: "Dari bagian kanan", selesai: "Selesai" };
const contohManik = ([isi, tepi]) => `<span class="d-inline-block align-middle flex-shrink-0 rounded-circle me-1" style="width:14px;height:14px;background:var(--bs-${isi});border:2px solid var(--bs-${tepi})" aria-hidden="true"></span>`;

function buatPanggung() {
  const n = sim.data.length;
  const arti = {
    tanggal: "Panjang batang adalah tanggal publikasi: makin panjang, makin baru.",
    judul: "Panjang batang adalah urutan akhirnya: makin panjang, makin awal dalam abjad. Huruf besar dan kecil dianggap sama.",
    kata: "Panjang batang adalah urutan akhirnya. Judul yang memuat kata kunci paling panjang, lalu judul lainnya, masing-masing urut abjad A–Z.",
  }[sim.key];
  for (const el of $$("[data-arti]")) el.textContent = arti;
  for (const a of ALGO) {
    isiTangkai($("batang-" + a), "var(--gerak)");
    // Benang alas dan bagian yang sedang digabung, sekali sebagai garis dan sekali sebagai lingkaran. pathLength = n, jadi panjang dan letaknya dihitung dalam data.
    const garis = 'x2="100%" y1="100%" y2="100%"', lingkaran = 'cx="50%" cy="50%" style="r:calc(15cqh - 4px);transform:rotate(-90deg);transform-origin:50% 50%"';
    $("rentang-" + a).innerHTML = [["line", garis], ["circle", lingkaran]].map(([bentuk, letak]) => `<g style="transition:opacity 400ms"><${bentuk} ${letak} stroke="var(--bs-border-color)" stroke-width="2"/>` +
      `<g style="transition:opacity var(--gerak)"><${bentuk} ${letak} pathLength="${n}" stroke="var(--bs-${a}-text-emphasis)" stroke-width="6" class="rentang"/></g></g>`).join("");
    for (const r of $("rentang-" + a).querySelectorAll(".rentang")) r.style.transition = "stroke-dasharray var(--gerak),stroke-dashoffset var(--gerak)";
    $("legenda-" + a).innerHTML = Object.entries(KEADAAN).map(([k, nama]) => `<li>${contohManik(rupa(a)[k])}${nama}</li>`).join("") +
      (sim.key === "kata" ? `<li>${contohManik(["body-bg", "body-bg"]).replace("width:14px", "outline:2px solid var(--bs-primary);width:14px")}Memuat kata kunci</li>` : "");
    lukis($("peta-" + a), W => gambarPeta(a, W));
  }
}

// Peta digambar seperti sungai: dua cabang bertemu di tiap penggabungan, dan makin ke atas makin tebal.
// Di atasnya ada satu tombol bening per penggabungan, selebar data yang digabung.
function gambarPeta(a, W) {
  const semua = sim[a].langkah, n = sim.data.length, maks = Math.max(...semua.map(l => l.tingkat)), H = 22 * maks + 14;
  const tebal = banyak => 1.5 + 5 * Math.sqrt(banyak / n), letak = new Map();   // letak ujung tiap bagian yang sudah tergambar
  const cabang = (lo, hi, x, y) => {
    const [x0, y0] = letak.get(lo + "-" + hi) ?? [(lo + .5) * W / n, H - 2];
    return `<path d="M${x0} ${y0}C${x0} ${(y0 + y) / 2} ${x} ${(y0 + y) / 2} ${x} ${y}" stroke-width="${tebal(hi - lo)}"/>`;
  };
  const sungai = [], temu = [], tombol = [];
  semua.forEach((l, i) => {
    const x = (l.lo + l.hi) / 2 * W / n, y = 10 + 22 * (a === "iteratif" ? maks - l.tingkat : l.tingkat - 1);
    sungai.push(`<g>${cabang(l.lo, l.mid, x, y)}${cabang(l.mid, l.hi, x, y)}</g>`);
    temu.push(`<circle cx="${x}" cy="${y}" r="${2 + tebal(l.hi - l.lo)}" fill="currentColor"/>`);
    tombol.push(`<button type="button" tabindex="-1" data-ke="${i + 1}" class="btn border-0 p-0" aria-label="Langkah ${i + 1}: gabung posisi ${l.lo + 1} sampai ${l.hi}" ` +
      `style="position:absolute;height:22px;left:${100 * l.lo / n}%;width:${100 * (l.hi - l.lo) / n}%;top:${y - 11}px"></button>`);
    letak.set(l.lo + "-" + l.hi, [x, y]);
  });
  $("peta-" + a).innerHTML = `<svg width="${W}" height="${H}" class="d-block overflow-visible" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><g>${sungai.join("")}</g><g>${temu.join("")}</g></svg>${tombol.join("")}`;
  warnaiPeta(a);
}

function warnaiPeta(a) {
  const kini = Math.min(langkah, sim[a].langkah.length), tunjuk = ditunjuk?.a === a && ditunjuk.ke;
  for (const lapis of $("peta-" + a).firstElementChild?.children ?? []) [...lapis.children].forEach((g, i) => {
    g.style.color = `var(--bs-${i + 1 === kini ? a + "-text-emphasis" : i < kini ? a : "border-color"})`;
    if (g.localName === "circle") Object.assign(g.style, i + 1 === kini || i + 1 === tunjuk ? { stroke: "var(--bs-primary)", strokeWidth: "4px" } : { stroke: "none" });
  });
}

const melingkar = () => pilih("bentuk") === "lingkar";

function gambar() {
  if (!sim) return;
  const n = sim.data.length, bundar = melingkar();
  $("geser").value = langkah;
  $("posisi").textContent = `${langkah} / ${sim.total}`;
  $("panggung").style.setProperty("--gerak", durasi(Math.min($("speed").value * .8, 600)) + "ms");
  for (const a of ALGO) {
    const semua = sim.keadaan[a], i = Math.min(langkah, semua.length - 1);
    const { urutan, sudah, sisi, l } = semua[i], habis = i === semua.length - 1, gaya = rupa(a);
    // Manik tidak dibuat ulang, hanya letak dan warnanya diubah, sehingga perpindahannya terlihat.
    const batang = $("batang-" + a).children;
    urutan.forEach((id, pos) => {
      const el = batang[id], isi = 4 + .95 * sim.tinggi[id];
      el.style.height = bundar ? `calc((50cqh - 4px) * ${.007 * isi})` : isi + "%";
      el.style.transform = bundar ? `translate(calc(50cqw - 50%),-50cqh) rotate(${360 * (pos + .5) / n}deg) translateY(calc((50cqh - 4px) * -.3))` : `translate(${100 * pos}%,0px) rotate(0deg) translateY(0px)`;
      warnaiTangkai(el, ...id === ikut ? ["primary", "primary"] : gaya[habis ? "selesai" : sisi[pos] ?? (sudah[pos] ? "sudah" : "belum")]);
      el.lastElementChild.style.outline = sim.key === "kata" && sim.data[id].skor ? "2px solid var(--bs-primary)" : "none";
      el.lastElementChild.style.outlineOffset = "1px";
    });
    [...$("rentang-" + a).children].forEach((g, k) => {
      g.style.opacity = +(bundar === (k === 1));
      const r = g.querySelector(".rentang");
      r.parentElement.style.opacity = +(!!l && !habis);
      if (l) Object.assign(r.style, { strokeDasharray: `${l.hi - l.lo} ${n}`, strokeDashoffset: -l.lo });
    });
    $("banding-" + a).textContent = angka(l ? l.perbandingan : 0);
    $("tahap-" + a).textContent = !l ? "-" : a === "iteratif" ? 2 ** (l.tingkat - 1) : `${l.tingkat} / ${sim.rekursif.kedalaman}`;
    $("batang-" + a).setAttribute("aria-label", `Diagram batang ${NAMA[a]}, langkah ${i} dari ${semua.length - 1}`);
  }
  bacaBatang();
  sorotPeta();
  rincian();
  putarProses.tulis();
}

// Dari lurus ke melingkar dan sebaliknya: tiap batang menyusul batang di sebelahnya, seperti kipas yang dibuka.
function ubahBentuk() {
  if (!document.fullscreenElement) $("panggung").style.setProperty("--tinggi", melingkar() ? "380px" : "");
  if (!sim) return;
  const tunda = ms => { for (const a of ALGO) keadaanKini(a).urutan.forEach((id, pos) => $("batang-" + a).children[id].style.transitionDelay = ms * pos / sim.data.length + "ms"); };
  tunda(durasi(500));
  gambar();
  $("panggung").style.setProperty("--gerak", durasi(900) + "ms");
  nanti("bentuk", durasi(1500), () => { tunda(0); $("panggung").style.setProperty("--gerak", durasi(Math.min($("speed").value * .8, 600)) + "ms"); });
}

// Pertemuan yang ditunjuk di peta: batang yang digabungnya tetap terang, sisanya memudar.
function sorotPeta() {
  const deret = (dari, sampai) => sampai - dari === 1 ? `posisi ${sampai}` : `posisi ${dari + 1}–${sampai}`;
  for (const a of ALGO) {
    const l = ditunjuk?.a === a && sim[a].langkah[ditunjuk.ke - 1];
    keadaanKini(a).urutan.forEach((id, pos) => $("batang-" + a).children[id].style.opacity = !l || pos >= l.lo && pos < l.hi ? 1 : .25);
    if (l) $("bacaBatang").textContent = `Langkah ${ditunjuk.ke} ${a}: ${deret(l.lo, l.mid)} digabung dengan ${deret(l.mid, l.hi)}.`;
    warnaiPeta(a);
  }
}

const keadaanKini = a => sim.keadaan[a][Math.min(langkah, sim.keadaan[a].length - 1)];

// Judul batang yang ditunjuk, atau posisi judul yang sedang diikuti.
function bacaBatang(id) {
  const posisi = a => keadaanKini(a).urutan.indexOf(ikut) + 1;
  $("bacaBatang").textContent = id !== undefined ? `${label(sim.data[id])}: ${sim.data[id].judul}`
    : ikut !== null ? `Posisi ${posisi("iteratif")} di iteratif, ${posisi("rekursif")} di rekursif: ${sim.data[ikut].judul}`
      : "Klik satu batang untuk mengikuti judulnya.";
}

// Judul yang diikuti tersorot di kedua lajur, grafik perjalanan, dan daftar hasil. Klik lagi untuk berhenti.
function ikuti(id) {
  ikut = ikut === id ? null : id;
  gambar();
  sorotJalan();
  tandaiDaftar();
}

// Judul pada penggabungan yang sedang ditampilkan.
function rincian() {
  const a = pilih("algo") === "both" ? pilih("rinci") : pilih("algo"), { l, kiri, kanan, sisi } = keadaanKini(a);
  $("rinci").classList.toggle("d-none", !l);
  $("rinciKosong").classList.toggle("d-none", !!l);
  if (!l) return;
  const daftar = (ids, asal) => ids.slice(0, 4).map((id, i) =>
    `<li class="d-flex align-items-center gap-2 py-2 border-bottom">${contohManik(rupa(a)[asal(i)])}<div class="overflow-hidden">${barisJudul(sim.data[id])}</div></li>`
  ).join("") + (ids.length > 4 ? `<li class="small pt-2">dan ${ids.length - 4} judul lagi</li>` : "");
  $("daftarKiri").innerHTML = daftar(kiri, () => "kiri");
  $("daftarKanan").innerHTML = daftar(kanan, () => "kanan");
  $("daftarGabung").innerHTML = daftar(l.urutan, i => sisi[l.lo + i]);
}

const putarProses = pemutar($("putar"), {
  siap: () => sim, habis: () => langkah >= sim.total, jeda: () => +$("speed").value,
  ulang: () => { langkah = 0; gambar(); },
  maju: () => { langkah++; gambar(); if (langkah >= sim.total) gelombang(); },
  mulai: () => {   // halaman turun secukupnya, supaya batang, peta, dan kontrolnya terlihat bersamaan
    const turun = Math.min($("panggung").parentElement.getBoundingClientRect().bottom - innerHeight, $("panggung").getBoundingClientRect().top - 64);
    if (turun > 0 && !document.fullscreenElement) scrollBy(0, turun);
  },
});

// Satu gelombang dari kiri ke kanan menandai data yang sudah terurut.
function gelombang() {
  if (tanpaGerak.matches) return;
  for (const a of ALGO) sim.keadaan[a].at(-1).urutan.forEach((id, pos) =>
    $("batang-" + a).children[id].animate([{ transform: "none" }, { transform: "translateY(-10px)" }, { transform: "none" }],
      { duration: 450, delay: 700 * pos / sim.data.length, composite: "add", easing: "ease-in-out" }));
}

// Layar penuh untuk presentasi: batangnya mengisi sisa layar, sehingga grafik, peta, dan kontrol terlihat sekaligus.
function aturPenuh() {
  const s = $("proses"), isi = s.firstElementChild, panggung = $("panggung"), penuh = document.fullscreenElement === s;
  for (const k of ["py-5", "py-lg-6"]) s.classList.toggle(k, !penuh);
  for (const k of ["py-3", "overflow-auto"]) s.classList.toggle(k, penuh);
  isi.classList.toggle("container-xxl", !penuh);
  isi.classList.toggle("container-fluid", penuh);
  $("ubahData").hidden = penuh;   // tujuannya di luar layar penuh
  $("penuh").ariaLabel = $("penuh").title = penuh ? "Keluar dari layar penuh" : "Layar penuh";
  $("penuh").querySelector("use").setAttribute("href", penuh ? "#i-keluar" : "#i-penuh");
  panggung.style.setProperty("--tinggi", melingkar() ? "380px" : penuh ? "250px" : "");
  if (!penuh) return s.scrollIntoView({ behavior: "instant" });   // tanpa ini halaman kembali ke tempat lain
  const sisa = innerHeight - 16 - panggung.parentElement.getBoundingClientRect().bottom - s.scrollTop;
  panggung.style.setProperty("--tinggi", Math.max(150, (melingkar() ? 380 : 250) + sisa) + "px");
}

function lompat(ke) {
  if (!sim) return;
  putarProses.berhenti();
  langkah = batasi(ke, 0, sim.total);
  gambar();
}

// ---------- Semua berita sekaligus ----------
// Satu titik = satu judul, digambar per piksel di kanvas. Iteratif tumbuh ke atas dari garis tengah, rekursif ke bawah.
let laut = null;                          // { n, awal, iteratif: { gabung: [{ lo, isi }], isi, ... }, rekursif: ... }; tiap judul diwakili peringkat akhirnya
let lautT = 0, hentiLaut = null;          // kemajuannya, 0 sampai 1, dan penghentinya selama diputar
let lautIkut = null, lautTetap = false;   // judul yang ditandai; tetap = sudah diklik, jadi tidak berganti saat penunjuk bergerak
let msLaut = null;                        // waktu aslinya di Go, untuk iteratif dan rekursif; [] = sedang diukur

async function muatLaut() {
  let deret, i = 1;
  try { deret = new Uint32Array(await minta("/api/laut", {}, "arrayBuffer")); } catch (e) { tampilPesan(e.message); return; }
  const n = deret[0], ambil = banyak => deret.subarray(i, i += banyak), awal = ambil(n);
  const semua = Object.fromEntries(ALGO.map(a => {
    const gabung = [];
    do { const [lo, hi] = ambil(2); gabung.push({ lo, isi: ambil(hi - lo) }); } while (gabung.at(-1).isi.length < n);
    return [a, { gabung, isi: new Uint32Array(n), kerja: gabung.reduce((t, g) => t + g.isi.length, 0), titik: tangga(a, a), tangkai: tangga(a, a + "-border-subtle") }];
  }));
  laut = { n, awal, belum: tangga("secondary", "secondary"), ...semua };
  lukis($("laut"), W => {
    const kanvas = $("laut"), skala = Math.min(devicePixelRatio, 1.5);
    kanvas.width = Math.round(W * skala);
    kanvas.height = 2 * Math.round(kanvas.clientHeight * skala / 2);
    laut.gambar = kanvas.getContext("2d").createImageData(kanvas.width, kanvas.height);
    gambarLaut(lautT);
  });
  if (!tanpaGerak.matches) saatTerlihat($("laut"), () => hentiLaut || lautT || putarLaut(), .6);
}

const warnaTema = nama => getComputedStyle(document.body).getPropertyValue("--bs-" + nama);

// 256 warna dari a ke b. Tiap warna satu angka yang siap ditulis ke piksel, tanpa kepekatannya.
function tangga(a, b) {
  const pena = Object.assign(document.createElement("canvas"), { width: 256, height: 1 }).getContext("2d"), gradasi = pena.createLinearGradient(0, 0, 256, 0);
  gradasi.addColorStop(0, warnaTema(a));
  gradasi.addColorStop(1, warnaTema(b));
  pena.fillStyle = gradasi;
  pena.fillRect(0, 0, 256, 1);
  return new Uint32Array(pena.getImageData(0, 0, 256, 1).data.buffer).map(x => x & 0xffffff);
}

// Isi array pada kemajuan t. Penggabungan yang sudah lewat menimpa bagiannya, yang sedang berjalan baru sebagian, dari kiri ke kanan.
function isiLaut(a, t) {
  const { isi, gabung, kerja } = laut[a];
  let sisa = Math.round(t * kerja), ujung = 0, sampai = 0, terbesar = 0;   // letak yang sedang ditulis, batas yang pernah digabung, blok terurut terbesar
  isi.set(laut.awal);
  for (const g of gabung) {
    const k = Math.min(sisa, g.isi.length);
    if (!k) break;
    isi.set(g.isi.subarray(0, k), g.lo);
    ujung = g.lo + k;
    sampai = Math.max(sampai, ujung);
    if (k === g.isi.length) terbesar = Math.max(terbesar, k);
    sisa -= k;
  }
  return { isi, ujung, sampai, terbesar };
}

function gambarLaut(t) {
  lautT = t;
  const { n, gambar } = laut, W = gambar.width, H = gambar.height / 2, pena = $("laut").getContext("2d"), skala = W / $("laut").clientWidth;
  const pekat = 4.4 * W * H / n;   // satu titik di layar kecil dibuat lebih samar, karena titiknya lebih rapat
  const piksel = new Uint32Array(gambar.data.buffer), D = H + 2, banyak = new Uint16Array(W * D), jumlah = new Float64Array(W);
  const keadaan = ALGO.map((a, s) => {
    const { isi, ujung, sampai, terbesar } = isiLaut(a, t);
    let ikut = -1;
    banyak.fill(0);
    jumlah.fill(0);
    for (let p = 0; p < n; p++) {   // banyaknya judul di tiap piksel
      const x = Math.floor(p * W / n);
      banyak[x * D + Math.floor(isi[p] * H / n)]++;
      jumlah[x] += isi[p];
      if (isi[p] === lautIkut) ikut = p;
    }
    for (let x = 0; x < W; x++) {
      const sudah = x * n / W < sampai, titik = sudah ? laut[a].titik[0] : laut.belum[0], tangkai = sudah ? laut[a].tangkai[Math.min(Math.floor(jumlah[x] * W / n / n * 256), 255)] : titik;
      let atas = 0;
      for (let y = H - 1, i = x * D + y; y >= 0; y--, i--) {   // dari ujung ke garis tengah: makin banyak judul yang lebih jauh, makin pekat
        atas += banyak[i];
        const butir = pekat * (banyak[i] + banyak[i + 1] + banyak[i + 2]);
        piksel[(s ? H + y : H - 1 - y) * W + x] = butir > 120 ? titik | Math.min(butir, 255) << 24 : tangkai | Math.min(180 * atas * W / n + butir, 255) << 24;
      }
    }
    return { ujung, terbesar, ikut };
  });
  pena.putImageData(gambar, 0, 0);
  pena.fillStyle = pena.strokeStyle = warnaTema("primary");
  pena.fillRect(0, H - skala, W, 2 * skala);
  keadaan.forEach(({ ujung, terbesar, ikut }, s) => {
    const a = ALGO[s], arah = s ? 1 : -1;
    if (ikut >= 0) {   // judul yang ditandai: tangkai dan manik, seperti batang di atas
      const x = ikut * W / n, y = H + arah * lautIkut * H / n;
      pena.fillStyle = warnaTema("primary");
      pena.lineWidth = 3 * skala;
      pena.beginPath(); pena.moveTo(x, H); pena.lineTo(x, y); pena.stroke();
      pena.beginPath(); pena.arc(x, y, 7 * skala, 0, 7); pena.fill();
    }
    if (t < 1) {   // separuh manik di letak yang sedang digabung
      pena.fillStyle = warnaTema(a + "-text-emphasis");
      pena.beginPath(); pena.arc(batasi(ujung * W / n, 10 * skala, W - 10 * skala), H, 10 * skala, 0, Math.PI, !s); pena.fill();
    }
    $("lautTeks-" + a).textContent = terbesar === n ? "selesai" + (msLaut?.length ? `, di Go hanya ${angka(msLaut[s])} ms` : "") : terbesar ? `blok terurut terbesar: ${angka(terbesar)}` : "belum terurut";
  });
  if (lautIkut !== null) $("letakLaut").textContent = `Posisi ${angka(keadaan[0].ikut + 1)} di iteratif, ${angka(keadaan[1].ikut + 1)} di rekursif.`;
  $("lautGeser").value = t;
  $("lautPutar").querySelector("use").setAttribute("href", hentiLaut ? "#i-jeda" : "#i-putar");
  $("lautPutar").querySelector("span").textContent = hentiLaut ? "Jeda" : t === 1 ? "Putar lagi" : "Putar";
  $("lautBulan").style.opacity = +(t === 1);
  if (t === 1) akhirLaut();
}

// Setelah terurut, letak mendatar berarti tanggal, jadi bulannya bisa ditulis. Waktu aslinya diukur satu kali.
async function akhirLaut() {
  if (msLaut) return;
  msLaut = [];
  const bulan = {};
  for (const h of hari) { const nama = tanggal(h.tanggal, { month: "short" }); bulan[nama] = (bulan[nama] || 0) + h.jumlah; }
  $("lautBulan").innerHTML = Object.entries(bulan).map(([nama, jumlah]) => `<span class="position-relative" style="width:${100 * jumlah / laut.n}%;border-left:2px solid var(--bs-tertiary-bg)"><span class="position-absolute bottom-50 end-0 pe-1 pb-1">${nama}</span></span>`).join("");
  try {
    msLaut = (await minta("/api/run?" + new URLSearchParams({ n: laut.n, algo: "both", key: "tanggal", kondisi: "acak", sumber: "kaggle" }))).hasil.map(h => h.ms);
    gambarLaut(lautT);
  } catch (e) { tampilPesan(e.message); }
}

// Satu tombol untuk memutar dan menjeda. Waktunya berjalan terus, tidak bertahap seperti pemutar().
// Di luar layar tidak digambar, supaya gulirannya tetap mulus dan pengukuran di Adu waktu tidak terganggu.
function putarLaut() {
  if (hentiLaut) { hentiLaut(); hentiLaut = null; gambarLaut(lautT); return; }
  const dari = lautT < 1 ? lautT : 0;
  hentiLaut = jalankan(durasi(15000 * (1 - dari)), u => {
    if (u === 1) hentiLaut = null;
    lautT = u < 1 ? dari + (1 - dari) * u : 1;
    const { top, bottom } = $("laut").getBoundingClientRect();
    if (u === 1 || bottom > 0 && top < innerHeight) gambarLaut(lautT);
  });
}

// Judul yang titiknya paling dekat dengan penunjuk, dicari sampai 8px ke kiri dan ke kanan.
function tunjukLaut(e) {
  const k = $("laut").getBoundingClientRect(), H = k.height / 2, y = e.clientY - k.top - H, { isi } = laut[ALGO[+(y > 0)]], rapat = laut.n / k.width, pos = (e.clientX - k.left) * rapat;
  let dekat = Infinity, ke;
  for (let p = Math.max(0, Math.floor(pos - 8 * rapat)); p < Math.min(laut.n, pos + 8 * rapat); p++) {
    const jarak = Math.hypot((p - pos) / rapat, isi[p] * H / laut.n - Math.abs(y));
    if (jarak < dekat) { dekat = jarak; ke = isi[p]; }
  }
  return ke;
}

function tandaiLaut(ke) {
  if (ke === undefined || ke === lautIkut) return;
  lautIkut = ke;
  gambarLaut(lautT);
  minta("/api/laut?ke=" + ke).then(b => { if (ke === lautIkut) $("bacaLaut").innerHTML = `<strong>${tgl(b)}</strong> ${aman(b.judul)}`; }, e => tampilPesan(e.message));
}

// ---------- Hasil ----------
// "Sebelum" dan "Sesudah" berisi judul yang sama, sehingga barisnya bisa berpindah posisi.
function gambarHasil(animasi = true) {
  if (!sim) return;
  const asal = pilih("urut") === "asal", saring = $("saring").value.trim().toLowerCase();
  const semua = asal ? sim.data.map(b => b.id) : sim.keadaan.iteratif.at(-1).urutan;
  const lama = new Map([...$("urutan").children].map(li => [li.dataset.id, li.getBoundingClientRect().top]));
  let banyak = 0;
  $("urutan").innerHTML = semua.map((id, i) => {
    const b = sim.data[id];
    if (!b.judul.toLowerCase().includes(saring)) return "";
    const garis = banyak++ ? "border-top" : "";   // di atas baris, karena Firefox bisa menutup garis bawah dengan baris berikutnya
    return `<li class="list-group-item border-0 ${garis} p-0" data-id="${id}"><button type="button" tabindex="-1" class="btn w-100 text-start fw-normal d-flex gap-3 px-2" ` +
      `style="--bs-btn-focus-box-shadow:inset 0 0 0 2px var(--bs-primary),inset 0 0 0 4px var(--bs-body-bg)">` +
      `<span class="angka text-end" style="min-width:3ch">${i + 1}</span>${kolomLabel(b)}` +
      `<span>${aman(b.judul)} <span class="small">(${aman(b.kategori || "tanpa kategori")})</span></span></button></li>`;
  }).join("");
  if (animasi) for (const li of $("urutan").children) {
    const dulu = lama.get(li.dataset.id);
    li.animate(dulu === undefined ? [{ opacity: 0 }, { opacity: 1 }] :
      [{ transform: `translateY(${dulu - li.getBoundingClientRect().top}px)` }, { transform: "none" }],
      { duration: durasi(600), easing: "cubic-bezier(.2,.8,.2,1)" });
  }
  $("jumlahHasil").textContent = banyak ? `${banyak} dari ${semua.length} judul` : "Tidak ada judul yang cocok. Hapus atau ganti kata saringannya.";
  tandaiDaftar();
}

function tandaiDaftar() {
  for (const li of $("urutan").children) {
    const b = li.firstElementChild, sama = +li.dataset.id === ikut;
    b.classList.toggle("btn-primary", sama);
    b.setAttribute("aria-pressed", sama);
  }
}

// Urutan ID setelah tiap putaran (iteratif) atau setelah tiap kedalaman selesai (rekursif).
function kolomJalan(a) {
  const semua = sim[a].langkah, maks = Math.max(...semua.map(l => l.tingkat));
  const kolom = [sim.keadaan[a][0].urutan], nama = ["Awal"];
  for (let t = 1; t <= maks; t++) {
    const tingkat = a === "iteratif" ? t : maks - t + 1, urutan = kolom.at(-1).slice();
    for (const l of semua) if (l.tingkat === tingkat) urutan.splice(l.lo, l.urutan.length, ...l.urutan);
    kolom.push(urutan);
    nama.push(t === maks ? "Akhir" : a === "iteratif" ? `blok ${2 ** t}` : `tingkat ${tingkat}`);
  }
  return { nama, posisi: kolom.map(urutan => { const p = []; urutan.forEach((id, pos) => p[id] = pos); return p; }) };
}

let jalan = null;   // ukuran grafik perjalanan yang sedang tampil

function gambarJalan(W) {
  const a = pilih("jalan"), n = sim.data.length, { nama, posisi } = kolomJalan(a);
  const H = batasi(n * 13, 260, 620), atas = 28, K = nama.length, akhir = posisi.at(-1);
  const X = k => 8 + k * (W - 16) / (K - 1), Y = pos => atas + (pos + .5) * (H - atas) / n;
  const jalur = id => posisi.map((p, k) => k ? `C${(X(k - 1) + X(k)) / 2} ${Y(posisi[k - 1][id])} ${(X(k - 1) + X(k)) / 2} ${Y(p[id])} ${X(k)} ${Y(p[id])}` : `M${X(0)} ${Y(p[id])}`).join("");
  jalan = { posisi, X, Y, K, W, jalur };
  // Gelap = berakhir di atas, muda = di bawah. Untuk kata kunci, hanya judul yang cocok yang berwarna.
  const warna = id => sim.key === "kata" ? (sim.data[id].skor ? `var(--bs-${a})` : "var(--bs-border-color)")
    : `color-mix(in oklab, var(--bs-${a}-text-emphasis) ${100 - 100 * akhir[id] / (n - 1)}%, var(--bs-${a}-border-subtle))`;
  const jarang = K > 1 && (W - 16) / (K - 1) < 62;   // label kolom yang bertumpuk dilewati
  $("jalanan").innerHTML = `<svg width="${W}" height="${H}" class="d-block" aria-hidden="true">` +
    nama.map((s, k) => `<line x1="${X(k)}" x2="${X(k)}" y1="${atas - 6}" y2="${H}" stroke="var(--bs-border-color)"/>` +
      (jarang && k % 2 && k < K - 1 || jarang && k === K - 2 ? "" : `<text x="${X(k)}" y="14" font-size="12" fill="var(--bs-secondary-color)" text-anchor="${k ? k === K - 1 ? "end" : "middle" : "start"}">${s}</text>`)).join("") +
    `<g data-semua fill="none" stroke-width="${n > 90 ? 1.25 : 2}" style="transition:opacity ${durasi(150)}ms">` +
    sim.data.map(b => b.id).sort((x, y) => akhir[y] - akhir[x]).map(id => `<path d="${jalur(id)}" stroke="${warna(id)}"/>`).join("") + `</g><g data-sorot></g></svg>`;
  $("jalanan").setAttribute("aria-label", `Grafik perjalanan ${n} judul selama ${NAMA[a]} berjalan. Isinya sama dengan daftar judul.`);
  $("jalanan").style.cursor = "pointer";
  sorotJalan();
}

function sorotJalan(id = ikut) {
  if (!jalan || !$("jalanan").firstElementChild) return;
  const { posisi, X, Y, jalur } = jalan, ada = id !== null;
  $("jalanan").querySelector("[data-semua]").style.opacity = ada ? .3 : 1;
  $("jalanan").querySelector("[data-sorot]").innerHTML = !ada ? "" :
    `<path d="${jalur(id)}" fill="none" stroke="var(--bs-body-bg)" stroke-width="8"/><path d="${jalur(id)}" fill="none" stroke="var(--bs-primary)" stroke-width="4"/>` +
    posisi.map((p, k) => `<circle cx="${X(k)}" cy="${Y(p[id])}" r="5" fill="var(--bs-primary)" stroke="var(--bs-body-bg)" stroke-width="2"/>`).join("");
  $("bacaJalan").textContent = ada
    ? `${label(sim.data[id])}: “${sim.data[id].judul}” berpindah dari posisi ${posisi[0][id] + 1} ke ${posisi.at(-1)[id] + 1}.`
    : sim.key === "kata" ? "Garis berwarna adalah judul yang memuat kata kunci; semuanya naik ke atas."
      : "Makin gelap garisnya, makin atas posisi akhirnya.";
}

// Garis terdekat dari penunjuk, mengikuti lengkungnya.
function jalanTerdekat(e) {
  const { posisi, Y, K, W } = jalan, kotak = $("jalanan").getBoundingClientRect();
  const x = batasi((e.clientX - kotak.left - 8) / (W - 16) * (K - 1), 0, K - 1), k = Math.min(Math.floor(x), K - 2), y = e.clientY - kotak.top;
  let u = x - k;
  for (let i = 0; i < 4; i++) u -= (1.5 * u - 1.5 * u * u + u ** 3 - (x - k)) / (1.5 - 3 * u + 3 * u * u);
  const bobot = 3 * u * u - 2 * u ** 3;
  const jarak = posisi[0].map((_, id) => Math.abs(Y(posisi[k][id]) * (1 - bobot) + Y(posisi[k + 1][id]) * bobot - y));
  return jarak.indexOf(Math.min(...jarak));
}

// Lintasan tipis dengan satu manik di ujungnya; isi = panjangnya dalam persen.
const lintasan = (isi, warna) => `<div class="progress overflow-visible mx-2" aria-hidden="true"><div class="progress-bar position-relative overflow-visible" style="width:${isi}%;background:var(--bs-${warna})">` +
  `<span class="position-absolute top-50 start-100 translate-middle rounded-circle" style="width:14px;height:14px;background:inherit"></span></div></div>`;
const angkaBatang = (teks, isi, a) => `${teks}<div class="py-2">${lintasan(isi, a)}</div>`;

function ringkasan() {
  const baris = (judul, isi) => `<tr><th scope="row">${judul}</th>${ALGO.map(a => `<td class="text-end">${isi(a)}</td>`).join("")}</tr>`;
  const banding = (nilai, tulis) => a => angkaBatang(tulis(nilai(a)), 100 * nilai(a) / Math.max(...ALGO.map(nilai)), a);
  $("ringkas").innerHTML =
    `<thead><tr><th scope="col" style="width:40%">Ukuran</th>${ALGO.map(a => `<th scope="col" class="text-end">${contohWarna(a, NAMA[a])}</th>`).join("")}</tr></thead><tbody>` +
    baris("Waktu (ms)", ALGO.every(a => sim[a].ms) ? banding(a => sim[a].ms, teksMs) : a => angkaBatang("sedang diukur", 0, a)) +
    baris("Perbandingan", banding(a => sim[a].perbandingan, angka)) +
    baris("Kedalaman call stack", a => sim[a].kedalaman) +
    baris("Buffer gabung (byte)", () => angka(sim.buffer)) +
    baris("Hasil urut", a => sim[a].benar ? "Benar" : "Salah") + "</tbody>";
}

// ---------- Adu waktu ----------
// Tiap ukuran diuji pada empat kondisi data.
const KONDISI = [
  { id: "terurut", nama: "Best case", ket: "data sudah terurut" },
  { id: "acak", nama: "Average case", ket: "data acak" },
  { id: "terburuk", nama: "Worst case", ket: "perbandingan terbanyak" },
  { id: "terbalik", nama: "Data terbalik", ket: "urutan asalnya dibalik" },
];
let rows = [];            // hasil adu waktu: { n, kondisi: { acak: jawaban /api/run, ... } }
let panelUji = [];        // satu grafik per panel: { judul, ket, seri: [{ nama, warna, tebal, putus, kond, ambil(r) }], ada: baris lengkap, teori: ms per baris }
let sorotUji = 0;         // ukuran yang sedang dibaca, dipakai bersama oleh semua grafik
let hentikan = null;      // AbortController selama pengukuran berjalan

const nilaiMs = (r, kond, algo) => r.kondisi[kond].hasil.find(h => h.algoritma === algo).ms;

function susunPanel(algoUji) {
  if (algoUji.length === 2)
    return KONDISI.map(k => ({
      judul: k.nama, ket: k.ket, ada: [], teori: [],
      // Garis iteratif lebih tebal agar tetap terlihat saat tertutup garis rekursif.
      seri: algoUji.map((a, i) => ({ nama: NAMA[a], warna: a, tebal: i ? 2 : 6, kond: k.id, ambil: r => nilaiMs(r, k.id, a) })),
    }));
  const a = algoUji[0], gaya = [[a, ""], [a + "-text-emphasis", ""], [a + "-text-emphasis", "garis"], [a, "garis"]];
  return [{
    judul: NAMA[a], ket: "empat kondisi data", ada: [], teori: [],
    seri: KONDISI.map((k, i) => ({ nama: k.nama, warna: gaya[i][0], putus: gaya[i][1], tebal: 2, kond: k.id, ambil: r => nilaiMs(r, k.id, a) })),
  }];
}

const lamaSisa = ms => ms < 60000 ? `${Math.max(1, Math.round(ms / 1000))} detik` : `${angka(ms / 60000, 1)} menit`;

async function ukurRentang() {
  hentikan = new AbortController();
  const { signal } = hentikan;
  $("ukur").textContent = "Hentikan";
  try {
    const sizes = await minta("/api/ukuran?" + new URLSearchParams({ daftar: $("sizes").value }), { signal });
    if (!sizes.length) { $("status").textContent = "Isi minimal satu ukuran, misalnya 1000."; return; }
    const pilihan = pilih("algoUji"), algoUji = pilihan === "both" ? ALGO : [pilihan];
    const umum = { sumber: pilih("sumber"), algo: pilihan, key: pilih("key"), cari: $("cari").value };
    const total = sizes.length * KONDISI.length;
    let selesai = 0;
    rows = [];
    sorotUji = 0;
    panelUji = susunPanel(algoUji);
    $("putusan").textContent = "";
    $("kemajuan").style.width = 0;
    susunHasilUji(algoUji);
    $("bilahUji").scrollIntoView();   // tombol, kemajuan, dan grafik terlihat bersamaan
    for (const n of sizes) {
      const baris = { n, kondisi: {} };
      rows.push(baris);
      for (const k of KONDISI) {
        const mulai = performance.now();
        if (!selesai) $("status").textContent = `Mengukur ${angka(n)} data, ${k.nama.toLowerCase()} (1 dari ${total}).`;
        const jawab = await minta("/api/run?" + new URLSearchParams({ n, ...umum, kondisi: k.id }), { signal });
        baris.kondisi[k.id] = jawab;
        selesai++;
        $("kemajuan").style.width = 100 * selesai / total + "%";
        $("kemajuan").parentElement.setAttribute("aria-valuenow", Math.round(100 * selesai / total));
        $("status").textContent = `${selesai} dari ${total} pengukuran selesai, terakhir ${angka(n)} data (${k.nama.toLowerCase()}). Sisa sekitar ${lamaSisa((performance.now() - mulai) * (total - selesai))}.`;
        tambahBaris(n, k.id, jawab);
        await hitungTeori(signal);
        gambarUji();
      }
    }
    panelUji.forEach((_, k) => balapkan(k));
    $("status").textContent = "Selesai. Selisih beberapa persen wajar berubah tiap percobaan.";
  } catch (e) {
    $("status").textContent = e.name === "AbortError" ? "Dihentikan. Hasil yang sudah terukur tetap ditampilkan." : "Gagal mengukur: " + e.message;
  } finally {
    hentikan = null;
    $("ukur").textContent = "Mulai adu";
  }
}

// Selisih waktu tiap kondisi: manik ke kiri berarti iteratif lebih cepat, ke kanan rekursif.
const susunSelisih = () => `<div class="d-flex justify-content-between small mb-1" style="margin-left:6.5rem">${ALGO.map(a => `<span>${contohWarna(a, NAMA[a])}<span class="d-none d-sm-inline"> lebih cepat</span></span>`).join("")}</div><div class="position-relative">` +
  KONDISI.map(k => `<div class="d-flex align-items-center small" data-selisih="${k.id}"><span style="width:6.5rem">${k.nama}</span><div class="position-relative flex-fill" style="height:36px;background:linear-gradient(var(--bs-border-color) 0 0) center/100% 2px no-repeat">` +
    `<div class="position-absolute top-50 translate-middle-y" style="left:50%;width:0;height:4px;transition:left ${durasi(400)}ms,width ${durasi(400)}ms"><span class="position-absolute top-50 translate-middle rounded-circle" style="width:18px;height:18px;background:inherit"></span></div>` +
    `<b class="position-absolute top-50 translate-middle-y bg-body-tertiary px-1 angka"></b></div></div>`).join("") +
  `<div class="position-absolute top-0 bottom-0 border-start border-2 border-primary" style="left:calc(50% + 3.25rem - 1px)"></div></div>` +
  `<div class="d-flex justify-content-between small angka" style="margin-left:6.5rem"><span data-skala></span><span>0</span><span data-skala></span></div>`;

function gambarSelisih(r) {
  const maks = 10 * Math.ceil(Math.max(10, ...KONDISI.map(k => r.kondisi[k.id].selisih)) / 10);
  for (const baris of $$("[data-selisih]")) {
    const { pemenang, selisih } = r.kondisi[baris.dataset.selisih], [batang, teks] = baris.lastElementChild.children;
    const lebar = 50 * selisih / maks, kiri = pemenang === "iteratif";
    Object.assign(batang.style, { left: 50 - (kiri ? lebar : 0) + "%", width: lebar + "%", background: `var(--bs-${pemenang || "secondary"})` });
    batang.firstElementChild.style.left = kiri ? 0 : "100%";
    teks.innerHTML = pemenang ? `${angka(selisih, 1)}%<span class="visually-hidden"> lebih cepat ${pemenang}</span>` : "seri";
    Object.assign(teks.style, kiri ? { left: "calc(50% + 9px)", right: "auto" } : { left: "auto", right: "calc(50% + 9px)" });   // di sisi yang kosong
  }
  for (const el of $$("[data-skala]")) el.textContent = maks + "%";
}

function tulisPutusan(r) {
  const hasil = KONDISI.map(k => ({ nama: k.nama.toLowerCase(), ...r.kondisi[k.id] })), awal = `Pada ${angka(r.n)} data`;
  if (hasil[0].hasil.length === 1) { $("putusan").textContent = `${awal}: ${hasil.map(h => `${h.nama} ${teksMs(h.hasil[0].ms)} ms`).join(", ")}.`; return; }
  const [a, b] = ALGO.map(nama => ({ nama, menang: hasil.filter(h => h.pemenang === nama) })).sort((x, y) => y.menang.length - x.menang.length);
  $("putusan").textContent = a.menang.length === b.menang.length
    ? `${awal}, keduanya imbang` + (a.menang.length ? `: masing-masing lebih cepat di ${a.menang.length} kondisi.` : ".")
    : `${awal}, ${a.nama} lebih cepat di ${a.menang.length} dari ${hasil.length} kondisi, paling jauh ${angka(Math.max(...a.menang.map(h => h.selisih)), 1)}%.`;
}

// Kerangka grafik, balapan, dan tabel. Isinya menyusul tiap pengukuran selesai.
function susunHasilUji(algoUji) {
  $("selisih").hidden = algoUji.length === 1;
  $("selisih").innerHTML = algoUji.length === 1 ? "" : susunSelisih();
  $("grafikUji").innerHTML = panelUji.map((p, i) => `<div class="${panelUji.length > 1 ? "col-lg-6" : "col-12"}"><div>` +
    `<div class="d-flex justify-content-between align-items-start gap-2 mb-2"><div><h3 class="h5 mb-1">${p.judul}</h3><p class="small mb-0">${p.ket}, waktu dalam ms</p></div>` +
    `<button type="button" class="btn btn-sm btn-outline-primary border-0" data-balap="${i}"><svg class="me-1" width="18" height="18" fill="currentColor" style="pointer-events:none" aria-hidden="true"><use href="#i-putar"/></svg>Balapkan</button></div>` +
    `<div data-grafik="${i}" role="img" aria-label="Grafik running time ${p.judul}, ${p.ket}. Angkanya ada di tabel."></div>` +
    p.seri.map(s => `<div class="d-flex align-items-center small mt-1"><span class="text-nowrap" style="width:8.5rem">${contohGaris(s)}${s.nama}</span>` +
      `<div class="flex-fill">${lintasan(0, s.warna)}</div>` +
      `<span class="angka text-end text-nowrap" style="width:7rem" data-nilai></span></div>`).join("") +
    `<p class="small mt-2 mb-0 ruang-2" data-ket></p></div></div>`).join("");
  $("tabUji").innerHTML = KONDISI.map(k => `<li class="nav-item" role="presentation"><button type="button" class="nav-link${k.id === "acak" ? " active" : ""}" id="tab-${k.id}" data-bs-toggle="pill" data-bs-target="#tabel-${k.id}" role="tab" aria-controls="tabel-${k.id}" aria-selected="${k.id === "acak"}">${k.nama}</button></li>`).join("");
  const kepala = `<thead><tr><th scope="col" rowspan="2" class="text-end">Jumlah data</th><th scope="col" rowspan="2" class="text-end">n·log₂ n</th>` +
    algoUji.map(a => `<th scope="colgroup" colspan="3" class="text-end">${contohWarna(a, NAMA[a])}</th>`).join("") + `<th scope="col" rowspan="2" class="text-end">Hasil urut</th></tr><tr>` +
    algoUji.map(() => ["Waktu (ms)", "Perbandingan", "ns ÷ n·log₂ n"].map(s => `<th scope="col" class="text-end">${s}</th>`).join("")).join("") + `</tr></thead>`;
  $("tabelUji").innerHTML = KONDISI.map(k => `<div class="tab-pane table-responsive${k.id === "acak" ? " show active" : ""}" id="tabel-${k.id}" role="tabpanel" aria-labelledby="tab-${k.id}" tabindex="0">` +
    `<table class="table table-hover angka mb-0"><caption class="visually-hidden">Running time ${k.nama}</caption>${kepala}<tbody></tbody></table></div>`).join("");
  $("hasilUkur").classList.remove("d-none");
  for (const el of $$("[data-grafik]")) grafikGaris(el, () => opsiUji(+el.dataset.grafik), geserUji);
}

const contohGaris = s => `<svg class="me-1" width="22" height="10" aria-hidden="true"><line x1="1" x2="21" y1="5" y2="5" stroke="var(--bs-${s.warna})" stroke-width="${Math.max(s.tebal, 3)}" stroke-dasharray="${s.putus ? "6 4" : ""}"/></svg>`;

function tambahBaris(n, kond, { hasil, nlogn }) {
  const cepat = Math.min(...hasil.map(h => h.ms));
  $("tabel-" + kond).querySelector("tbody").insertAdjacentHTML("beforeend", `<tr><th scope="row" class="text-end">${angka(n)}</th><td class="text-end">${nlogn ? angka(nlogn) : "-"}</td>` +
    hasil.map(h => `<td class="text-end${hasil.length > 1 && h.ms === cepat ? " fw-bold" : ""}">${teksMs(h.ms)}</td><td class="text-end">${angka(h.perbandingan)}</td><td class="text-end">${nlogn ? angka(h.rasio, 1) : "-"}</td>`).join("") +
    `<td class="text-end">${hasil.every(h => h.benar) ? "Benar" : "Salah"}</td></tr>`);
}

// Garis teori c · n · log₂ n dihitung di Go. Baris yang belum lengkap (sedang diukur) dilewati.
async function hitungTeori(signal) {
  const siap = panelUji.map(p => rows.filter(r => p.seri.every(s => s.kond in r.kondisi)));
  const garis = await minta("/api/teori", { method: "POST", signal, body: JSON.stringify(
    panelUji.map((p, i) => siap[i].map(r => ({ n: r.n, ms: p.seri.map(s => s.ambil(r)) })))) });
  panelUji.forEach((p, i) => { p.ada = siap[i]; p.teori = garis[i]; });
}

// Semua grafik memakai skala tegak yang sama agar bisa dibandingkan langsung.
function opsiUji(i) {
  const p = panelUji[i], teori = $("pakaiTeori").checked;
  const semua = panelUji.flatMap(q => [...q.ada.flatMap(r => q.seri.map(s => s.ambil(r))), ...(teori ? q.teori : [])]).filter(v => v > 0);
  return {
    xs: p.ada.length ? p.ada.map(r => r.n) : [1], tinggi: panelUji.length > 1 ? 230 : 340, sumbu: "Jumlah data", log: $("pakaiLog").checked,
    minY: Math.min(...semua, 1), maksY: Math.max(...semua, 1e-6), sorot: Math.min(sorotUji, Math.max(p.ada.length - 1, 0)),
    seri: !p.ada.length ? [] : [...p.seri.map(s => ({ ...s, nilai: p.ada.map(s.ambil) })), ...(teori ? [{ nama: "Teori", warna: "primary", tebal: 2, putus: "titik", nilai: p.teori }] : [])],
  };
}

// Banyaknya ukuran yang sudah selesai di semua kondisi. Satu kondisi bisa lebih dulu selesai daripada yang lain.
const lengkapUji = () => Math.min(...panelUji.map(p => p.ada.length));

function gambarUji() {
  const lengkap = lengkapUji();
  $("nUji").disabled = !lengkap;
  if (!lengkap) { $("nUjiVal").textContent = "…"; for (const el of $$("[data-grafik]")) lukis(el); return; }
  if (hentikan) sorotUji = lengkap - 1;   // selama mengukur, tampilkan ukuran terbaru
  $("nUji").max = lengkap - 1;
  geserUji(sorotUji);
}

function geserUji(i) {
  if (!lengkapUji()) return;
  sorotUji = i = Math.min(i, lengkapUji() - 1);
  $("nUji").value = i;
  $("nUjiVal").textContent = angka(rows[i].n);
  tulisPutusan(rows[i]);
  if (!$("selisih").hidden) gambarSelisih(rows[i]);
  panelUji.forEach((p, k) => {
    const el = $$("[data-grafik]")[k], r = p.ada[i];
    lukis(el);
    if (!r) return;
    const nilai = p.seri.map(s => s.ambil(r)), cepat = Math.min(...nilai), panel = el.parentElement;
    panel.querySelectorAll(".progress-bar").forEach((b, j) => b.style.width = 100 * cepat / nilai[j] + "%");
    panel.querySelectorAll("[data-nilai]").forEach((b, j) => b.textContent = teksMs(nilai[j]) + " ms");
    const { pemenang, selisih } = r.kondisi[p.seri[0].kond];
    panel.querySelector("[data-ket]").textContent = p.seri.length > 2 ? "" : pemenang ? `${NAMA[pemenang]} ${angka(selisih, 1)}% lebih cepat.` : "Seri.";
  });
}

// Balapan gerak lambat: semua mulai bersamaan dengan kecepatan sesuai hasil ukur, berhenti saat yang tercepat sampai.
function balapkan(k) {
  const p = panelUji[k], r = p.ada[sorotUji], panel = $$("[data-grafik]")[k].parentElement, lama = 1600;
  if (!r) return;
  for (const b of panel.querySelectorAll(".progress-bar")) b.animate([{ width: 0 }, { width: b.style.width }], { duration: durasi(lama), easing: "linear" });
  panel.querySelector("[data-ket]").textContent += ` Balapan ${angka(r.n)} data ini diperlambat ${angka(lama / Math.min(...p.seri.map(s => s.ambil(r))))} kali.`;
}

// ---------- Algoritma dan Analisis ----------
// Semua angka, contoh, dan potongan kode berasal dari Go (/api/penjelasan).
let penjelasan = null;

async function muatPenjelasan() {
  let p;
  try { p = penjelasan = await minta("/api/penjelasan"); } catch (e) { tampilPesan(e.message); return; }
  const { berita, tabel } = p, penuh = tabel.at(-1), tulisHari = t => tanggal(t, { day: "numeric", month: "long", year: "numeric" });
  const info = {
    jumlah: angka(berita.jumlah), hari: angka(berita.hari), perHari: angka(berita.perHari),
    rentang: `${tulisHari(berita.awal)} sampai ${tulisHari(berita.akhir)}`, patokan: angka(tabel.find(t => t.n === 10000).nlogn),
    nlogn: angka(penuh.nlogn), kuadrat: angka(penuh.kuadrat), kali: angka(penuh.kali),
    susunan: angka(p.semua.kelompok.reduce((t, k) => t + k.susunan, 0)),
  };
  for (const el of $$("[data-info]")) el.textContent = info[el.dataset.info];
  for (const [nama, kode] of Object.entries(p.kode))
    $("kode-" + nama).innerHTML = kode.split("\n").map(b => {
      const masuk = 2 * b.match(/^\t*/)[0].length + 6;   // baris yang terlalu panjang dilipat dan tetap menjorok
      return `<span class="d-block pe-3" style="white-space:pre-wrap;padding-left:${masuk}ch;text-indent:-4ch">${warnai(b.trim()) || "&nbsp;"}</span>`;
    }).join("");
  $("tabelKasus").innerHTML = ALGO.map(a => `<tr><th scope="row">${contohWarna(a, NAMA[a])}</th>` +
    ["terbaik", "rata", "terburuk"].map(k => `<td class="text-end">${angkaBatang(angka(p.kasus[k][a]), 100 * p.kasus[k][a] / tabel.find(t => t.n === 10000).nlogn, a)}</td>`).join("") + "</tr>").join("");
  $("tabelTumbuh").innerHTML = tabel.map((t, i) =>
    `<tr><th scope="row" class="text-end"><button type="button" class="btn border-0 fw-semibold text-end align-baseline p-0 w-100" data-luas="${i}">${angka(t.n)}</button></th><td class="text-end">${angka(t.log, 1)}</td><td class="text-end">${angka(t.nlogn)}</td><td class="text-end">${angka(t.kuadrat)}</td><td class="text-end">${angka(t.kali)} kali</td></tr>`).join("");
  gambarLuas(tanpaGerak.matches ? tabel.length - 1 : 0);
  if (!tanpaGerak.matches) saatTerlihat($("luas"), () => putarLuas(0));
  gambarPetak();
  if (!tanpaGerak.matches) saatTerlihat($("petak"), putarPetak);
  lukis($("alur"), gambarAlur);
  saatTerlihat($("alur"), el => { tarik(el, 200); alirkan(1000); });
  gambarMerge(0);
  for (const a of ALGO) lukis($("kerja-" + a), W => siapkanKerja(a, W));
  gambarKerja();
  pohonKe = pohonT = 3;
  lukis($("pohon"), gambarPohon);
  if (!tanpaGerak.matches) saatTerlihat($("pohon"), () => putarPohon.nyalakan());
  $$("[data-asal]").forEach(siapkanAsal);
  tampilSusun(p.kasus.rata);
  saatTerlihat($("semuaSusun"), el => el.querySelectorAll("[data-panjang]").forEach((b, i) =>
    b.animate([{ width: 0 }, { width: getComputedStyle(b).width }], { duration: durasi(700), delay: durasi(300 + 70 * i), fill: "backwards", easing: "cubic-bezier(.2,.8,.2,1)" })));
  grafikGaris($("grafikTumbuh"), opsiTumbuh, geserTumbuh);
  Object.assign($("nTumbuh").style, { marginLeft: "calc(4% + 47px)", width: "calc(96% - 103px)" });   // sejajar dengan sumbu grafik
  geserTumbuh($("nTumbuh").value - 2);
  saatTerlihat($("grafikTumbuh"), el => tarik(el, 300));
  saatTerlihat($("tabelKasus"), el => el.querySelectorAll(".progress-bar").forEach(b =>
    b.animate([{ width: 0 }, { width: b.style.width }], { duration: durasi(900), delay: durasi(300), fill: "backwards", easing: "cubic-bezier(.2,.8,.2,1)" })));
}

// Kata kunci Go ditebalkan, komentar dimiringkan.
function warnai(baris) {
  const [, kode, catatan] = baris.match(/^(.*?)(\/\/.*)?$/);
  return aman(kode).replace(/\b(func|for|if|else|return)\b/g, `<b style="color:var(--kunci)">$1</b>`) + (catatan ? `<i class="opacity-75">${aman(catatan)}</i>` : "");
}

const opsiTumbuh = () => ({
  xs: penjelasan.kurva.map(t => t.n), tinggi: 300, ujung: true, sorot: $("nTumbuh").value - 2, maksY: penjelasan.kurva.at(-1).kuadrat,
  seri: [["n²", "secondary", 2, "garis", t => t.kuadrat], ["n log₂ n", "primary", 4, "", t => t.nlogn], ["n", "secondary", 2, "", t => t.n]]
    .map(([nama, warna, tebal, putus, ambil]) => ({ nama, warna, tebal, putus, nilai: penjelasan.kurva.map(ambil) })),
});

function geserTumbuh(i) {
  const t = penjelasan.kurva[i];
  $("nTumbuh").value = t.n;
  lukis($("grafikTumbuh"));
  $("bacaTumbuh").innerHTML = `Pada n = <strong>${t.n}</strong>: n log₂ n perlu <strong>${angka(t.nlogn)}</strong> langkah, n² perlu <strong>${angka(t.kuadrat)}</strong> langkah, ${angka(t.kali, 1)} kali lebih banyak.`;
}

// n² sebagai lingkaran besar dan n log₂ n sebagai lingkaran kecil di dalamnya. Makin besar n, makin kecil lingkaran dalamnya.
let luasKe = 0, luasKali = 0, hentiLuas = () => {};   // luasKali = n² dibagi n log₂ n pada gambar yang sedang tampil

function gambarLuas(i) {
  const { kali, kuadrat, nlogn } = penjelasan.tabel[i], dari = luasKali || kali;
  luasKe = i;
  $("luas").setAttribute("aria-label", `n² ${angka(kuadrat)} langkah, n log₂ n ${angka(nlogn)} langkah, ${angka(kali)} kali lebih sedikit`);
  [...$("tabelTumbuh").children].forEach((tr, k) => tr.classList.toggle("table-active", k === i));
  tandai("luas", String(i));
  hentiLuas();
  hentiLuas = jalankan(durasi(700), t => { luasKali = dari * (kali / dari) ** halus(t); lukis($("luas"), lukisLuas); });
}

function lukisLuas(W) {
  const { kuadrat, nlogn } = penjelasan.tabel[luasKe], R = Math.min(150, (W - 172) / 2), r = R / Math.sqrt(luasKali), y = 2 * R - r, x = 2 * R + 26, bawah = batasi(y, 96, 2 * R - 14);
  const teks = (y, nama, nilai) => `<text x="${x}" y="${y}" font-size="16" font-weight="700" fill="var(--bs-body-color)">${nama}</text><text x="${x}" y="${y + 20}" font-size="14" fill="var(--bs-body-color)">${angka(nilai)} langkah</text>`;
  $("luas").innerHTML = `<svg width="${W}" height="${2 * R + 8}" class="d-block overflow-visible angka" aria-hidden="true"><g transform="translate(1 1)"><circle cx="${R}" cy="${R}" r="${R}" fill="var(--bs-secondary)" fill-opacity=".2" stroke="var(--bs-secondary)" stroke-width="2"/>` +
    `<circle cx="${R}" cy="${y}" r="${Math.max(r, 2)}" fill="var(--bs-primary)"/><path d="M${R + Math.sqrt(R * R - (R - 34) ** 2)} 34H${x - 8}M${R + r} ${y}L${x - 8} ${bawah}" stroke="var(--bs-secondary)"/>` +
    `${teks(32, "n²", kuadrat)}${teks(bawah - 4, "n log₂ n", nlogn)}</g></svg>`;
}

// Dari n terkecil ke terbesar, satu kali.
function putarLuas(i) {
  gambarLuas(i);
  if (i < penjelasan.tabel.length - 1) nanti("luas", 850, () => putarLuas(i + 1));
}

// 8 × 8 = n² manik, terisi dari bawah sebanyak perbandingan Merge Sort pada susunan yang dipilih.
let terisi = 0;

function gambarPetak() {
  if (!penjelasan) return;
  const petak = $("petak"), { total } = penjelasan.kasus[pilih("petak")];
  if (!petak.children.length) {
    petak.innerHTML = `<span class="border border-secondary rounded-circle" style="width:18px;height:18px"></span>`.repeat(64);
    for (const el of $$("[data-banding]")) el.textContent = penjelasan.kasus[el.dataset.banding].total;
    for (const el of $$("[data-bentuk]")) el.innerHTML = `<path d="${penjelasan.kasus[el.dataset.bentuk].awal.map((x, i) => `M${3 + 8 * i} ${30 - 3.4 * x}h0`).join("")}"/>`;
  }
  [...petak.children].forEach((k, i) => {
    k.classList.toggle("bg-primary", i < total);
    k.classList.toggle("bg-body", i >= total);
    if (i >= terisi && i < total) k.animate([{ opacity: 0, transform: "scale(.4)" }, {}], { duration: durasi(250), delay: durasi(60 * (i - terisi)), fill: "backwards", easing: "cubic-bezier(.2,.8,.2,1)" });
  });
  petak.ariaLabel = `Delapan kali delapan manik: ${total} dari 64 terisi`;
  terisi = total;
}

// Best, average, lalu worst case, satu kali.
function putarPetak() {
  terisi = 0;
  gambarPetak();
  ["rata", "terburuk"].forEach((k, i) => nanti("petak" + i, 1600 + 1200 * i, () => { $("petak-" + k).checked = true; gambarPetak(); }));
}

// ---------- Masukan, proses, keluaran ----------
// Delapan berita yang sama dalam satu aliran: acak, dua bagian terurut, lalu menyatu. Makin tebal benangnya, makin baru beritanya.
function gambarAlur(W) {
  const { awal, putaran } = penjelasan.kasus.rata, tahap = [awal, putaran[1].isi, putaran[2].isi], x = [.24, .4, .6, .76].map(k => k * W);
  const Y = (k, nilai) => { const i = tahap[k].indexOf(nilai); return 12 + 17 * i + (k !== 1 ? 9 : i < 4 ? 0 : 18); };
  const campuran = (id, dari, ke) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x[0]}" x2="${x[1]}" y1="0" y2="0"><stop stop-color="var(--bs-${dari})" stop-opacity="${ke === "body-bg" ? 0 : 1}"/><stop offset="1" stop-color="var(--bs-${ke})"/></linearGradient>`;
  $("alur").innerHTML = `<svg width="${W}" height="162" class="d-block" fill="none" aria-hidden="true">${campuran("alurTua", "secondary", "primary")}${campuran("alurMuda", "body-bg", "body-bg")}` + tahap[2].map(nilai => {
    const [a, b, c] = [0, 1, 2].map(k => Y(k, nilai)), tebal = 2 + 1.4 * nilai, kiri = tahap[1].indexOf(nilai) < 4;
    const d = `M0 ${a}H${x[0]}C${(x[0] + x[1]) / 2} ${a} ${(x[0] + x[1]) / 2} ${b} ${x[1]} ${b}H${x[2]}C${(x[2] + x[3]) / 2} ${b} ${(x[2] + x[3]) / 2} ${c} ${x[3]} ${c}H${W}`;
    return `<path d="${d}" stroke="url(#alurTua)" stroke-width="${tebal}"/>` + (kiri ? "" : `<path d="${d}" stroke="url(#alurMuda)" stroke-width="${tebal - 3}"/>`) +
      `<path data-kilat d="${d}" pathLength="1" stroke="var(--bs-primary)" stroke-width="${tebal + 7}" stroke-linecap="round" stroke-dasharray="0 3" stroke-dashoffset="1"/>`;
  }).join("") + "</svg>";
}

// Satu manik lewat di tiap benang, dari kiri ke kanan.
const alirkan = (tunda = 0) => $("alur").querySelectorAll("[data-kilat]").forEach((k, i) => k.animate([{ strokeDashoffset: .02 }, { strokeDashoffset: -1.02 }],
  { duration: durasi(2200), delay: durasi(tunda + 90 * i), easing: "cubic-bezier(.4,0,.4,1)" }));

// ---------- Langkah merge ----------
// Setiap bingkai: isi kiri dan kanan, penunjuk i dan j, isi tmp, baris kode yang berjalan, dan nomor langkah di daftar.
function bingkaiMerge() {
  const { putaran } = penjelasan.kasus[pilih("contohMerge")], isiAwal = putaran[1].isi, kiri = isiAwal.slice(0, 4), kanan = isiAwal.slice(4);
  let i = 0, j = 0, tmp = [];
  const daftar = [{ i, j, tmp, tahap: 0, kode: ["i, j, k :="], teks: `i menunjuk ${kiri[0]} di kiri, j menunjuk ${kanan[0]} di kanan.` }];
  for (const b of putaran[2].langkah) {
    const dariKiri = b.ambil === b.kiri, asal = dariKiri ? "kiri" : "kanan";
    tmp = [...tmp, { x: b.ambil, asal }];
    dariKiri ? i++ : j++;
    daftar.push({ i, j, tmp, tahap: 1, kode: ["cmp(a[j], a[i])", ...(dariKiri ? ["tmp[k] = a[i]", "i++"] : ["tmp[k] = a[j]", "j++"])],
      teks: `${b.kiri} dibandingkan dengan ${b.kanan}. ${b.ambil} lebih dulu, jadi ${b.ambil} dari ${asal} disalin ke tmp.` });
  }
  const sisa = i < 4 ? kiri.slice(i).map(x => ({ x, asal: "kiri" })) : kanan.slice(j).map(x => ({ x, asal: "kanan" }));
  tmp = [...tmp, ...sisa];
  daftar.push({ i: 4, j: 4, tmp, tahap: 2, kode: [i < 4 ? "copy(tmp[k:], a[i:mid])" : "copy(tmp[k:], a[j:])"],
    teks: `Bagian ${i < 4 ? "kanan" : "kiri"} habis. Sisanya (${sisa.map(s => s.x).join(", ")}) disalin tanpa dibandingkan.` });
  daftar.push({ i: 0, j: 0, tmp, tahap: 3, kode: ["copy(a, tmp"], selesai: true,
    teks: `tmp disalin kembali. 8 data terurut dengan ${putaran[2].banding} perbandingan.` });
  return { kiri, kanan, daftar };
}

let mergeKe = 0;

function gambarMerge(ke) {
  if (!penjelasan) return;
  const { kiri, kanan, daftar } = bingkaiMerge(), tuju = batasi(ke, 0, daftar.length - 1), maju = tuju === mergeKe + 1;
  mergeKe = tuju;
  const b = daftar[mergeKe], warna = asal => asal === "kiri" ? "bg-primary text-white border-primary" : "bg-body border-primary";
  const manik = (x, kelas) => `<div style="flex:1 1 0;min-width:0"><div class="rounded-circle border border-2 d-grid mx-auto fs-5 fw-bold ${kelas}" style="width:min(100% - 4px,48px);aspect-ratio:1;place-items:center">${x}</div></div>`;
  const kosong = manik(`<span class="rounded-circle" style="width:12px;height:12px;background:var(--bs-border-color)"></span>`, "border-0");
  // Angka yang sudah disalin tetap ada di tempat asalnya, tetapi pudar.
  const deret = (nilai, asal, sampai) => nilai.map((x, k) =>
    b.selesai ? manik(b.tmp[asal === "kiri" ? k : k + 4].x, warna(b.tmp[asal === "kiri" ? k : k + 4].asal)) : manik(x, k < sampai ? "bg-body border-secondary-subtle text-body-tertiary" : warna(asal))).join("");
  $("mergeKiri").innerHTML = deret(kiri, "kiri", b.i);
  $("mergeKanan").innerHTML = deret(kanan, "kanan", b.j);
  $("mergeTmp").innerHTML = Array.from({ length: 8 }, (_, k) => b.tmp[k] ? manik(b.tmp[k].x, warna(b.tmp[k].asal)) : kosong).join("");
  for (const [el, k] of [["tunjukI", b.i], ["tunjukJ", b.j]]) $(el).style.cssText = `transition:transform ${durasi(400)}ms,opacity ${durasi(200)}ms;transform:translateX(${100 * k}%);opacity:${b.selesai ? 0 : 1}`;
  $("mergeTeks").textContent = b.teks;
  $("mergeGeser").max = daftar.length - 1;
  $("mergeGeser").value = mergeKe;
  putarMerge.tulis();
  [...$("langkahMerge").children].forEach((li, k) => {
    li.classList.toggle("active", k === b.tahap);
    k === b.tahap ? li.setAttribute("aria-current", "step") : li.removeAttribute("aria-current");
  });
  for (const s of $("kode-merge").children) {
    const jalan = b.kode.some(k => s.textContent.includes(k));
    s.classList.toggle("bg-primary", jalan);
    s.classList.toggle("text-white", jalan);
  }
  // Manik terbang dari asalnya ke tmp, lalu pada langkah terakhir dari tmp kembali ke data asal.
  if (!maju) return;
  const atas = [...$("mergeKiri").children, ...$("mergeKanan").children], bawah = [...$("mergeTmp").children], semula = [...kiri, ...kanan], sebelumnya = daftar[mergeKe - 1].tmp.length;
  const pindah = (dari, ke, tunda) => { const p = dari.getBoundingClientRect(), q = ke.getBoundingClientRect(); terbang(ke.firstElementChild, p.left - q.left, p.top - q.top, 650, tunda); };
  if (b.selesai) atas.forEach((el, k) => pindah(bawah[k], el, 60 * k));
  else b.tmp.slice(sebelumnya).forEach(({ x }, k) => pindah(atas[semula.indexOf(x)], bawah[sebelumnya + k], 120 * k));
}

const putarMerge = pemutar($("mergePutar"), {
  siap: () => penjelasan, habis: () => mergeKe >= +$("mergeGeser").max, jeda: () => 1100,
  ulang: () => gambarMerge(0), maju: () => gambarMerge(mergeKe + 1),
});

// ---------- Urutan kerja pada 8 berita ----------
// Delapan manik naik satu tingkat setiap kali bloknya digabung. Jejaknya membentuk pohon yang sama untuk kedua versi, tetapi urutan tumbuhnya berbeda.
let kerjaT = 0, hentiKerja = () => {};
const kerja = {};   // untuk tiap algoritma: { jalur, letak }

function siapkanKerja(a, W) {
  const langkah = penjelasan.kerja[a], awal = penjelasan.kasus.rata.awal, p = W / 8, { jalur } = singgahan(awal, langkah, a);
  const letak = s => [(s.pos + .5) * p, 226 - 66 * s.kol];
  kerja[a] = { jalur, letak };
  const r = Math.min(14, .4 * p);
  // Tali = blok yang sudah terurut. Tiap tali bisa diklik untuk melompat ke penggabungannya.
  $("kerja-" + a).innerHTML = `<svg width="${W}" height="246" class="d-block overflow-visible" fill="none" stroke-linecap="round" aria-hidden="true">` +
    `<g>${awal.map(() => `<path stroke-width="3"/>`).join("")}</g><g>` + langkah.map((l, i) => {
      const [x, y] = letak(jalur.get(l.urutan[0]).find(s => s.m === i + 1));
      return `<g data-ke="${i + 1}" style="cursor:pointer"><rect x="${x - .5 * p}" y="${y - 32}" width="${p * (l.hi - l.lo)}" height="54" fill="transparent"/><path d="M${x} ${y}h${p * (l.hi - l.lo - 1)}"/>` +
        `<text x="${x + p * (l.hi - l.lo - 1) / 2}" y="${y - 18}" font-size="13" text-anchor="middle" stroke="var(--bs-body-bg)" stroke-width="6" stroke-linejoin="round" paint-order="stroke">ke-${i + 1}</text></g>`;
    }).join("") + "</g><g>" + awal.map(x => `<g><circle r="${r}" stroke-width="2"/><text font-size="19" font-weight="700" text-anchor="middle" y="6.5">${x}</text></g>`).join("") + "</g></svg>";
  tenunKerja(a);
}

function tenunKerja(a) {
  const { jalur, letak } = kerja[a], [jejak, tali, manik] = [...$("kerja-" + a).firstElementChild.children].map(g => g.children), ke = Math.ceil(kerjaT);
  [...tali].forEach((g, i) => {
    const kini = i === ke - 1, [, garis, nomor] = g.children;
    garis.setAttribute("stroke", `var(--bs-${kini ? a + "-text-emphasis" : i < ke ? a : "border-color"})`);
    garis.setAttribute("stroke-width", kini ? 6 : i < ke ? 4 : 2);
    garis.setAttribute("stroke-dasharray", i < ke ? "" : "1 7");
    nomor.setAttribute("fill", `var(--bs-${i < ke ? "body-color" : "secondary-color"})`);
    nomor.setAttribute("font-weight", kini ? 700 : 400);
  });
  [...jalur].forEach(([nilai, singgah], i) => {
    const { d, x, y } = benang(singgah, kerjaT, letak, "tegak"), warna = rona(a, (nilai - 1) / 7);
    jejak[i].setAttribute("d", d);
    jejak[i].setAttribute("stroke", warna);
    manik[i].setAttribute("transform", `translate(${x} ${y})`);
    const [bulat, tulisan] = manik[i].children, sudah = singgah[1].m < kerjaT + 1;
    bulat.setAttribute("fill", sudah ? warna : "var(--bs-body-bg)");
    bulat.setAttribute("stroke", sudah ? warna : "var(--bs-secondary)");
    tulisan.setAttribute("fill", `var(--bs-${sudah && nilai < 6 ? "white" : "body-color"})`);
  });
}

function gambarKerja() {
  if (!penjelasan) return;
  const ke = +$("kerjaKe").value, dari = kerjaT, awal = penjelasan.kasus.rata.awal;
  $("kerjaNomor").textContent = ke;
  hentiKerja();
  hentiKerja = jalankan(durasi(Math.min(900 * Math.abs(ke - dari), 1400)), u => { kerjaT = dari + (ke - dari) * u; for (const a of ALGO) if (kerja[a]) tenunKerja(a); });
  for (const a of ALGO) {
    const semua = penjelasan.kerja[a], l = semua[ke - 1], sebelum = awal.slice();
    for (const s of semua.slice(0, Math.max(ke - 1, 0))) sebelum.splice(s.lo, s.urutan.length, ...s.urutan);
    $("kerjaTeks-" + a).textContent = l ? `${sebelum.slice(l.lo, l.mid).join(" ")} dan ${sebelum.slice(l.mid, l.hi).join(" ")} digabung menjadi ${l.urutan.join(" ")}.` : "Belum ada yang digabung.";
    ingatan(a, semua, l);
  }
  putarKerja.tulis();
}

// Iteratif cukup mengingat tiga variabel. Rekursif mengingat tiap panggilan yang belum selesai, yang terbaru di atas.
function ingatan(a, semua, l) {
  const baris = !l ? [] : a === "iteratif"
    ? [[`w = ${2 ** (l.tingkat - 1)}`, "ukuran blok"], [`lo = ${l.lo}`, "awal blok"], [`hi = ${l.hi}`, "akhir blok"]]
    : semua.filter(s => s.lo <= l.lo && s.hi >= l.hi).sort((x, y) => y.tingkat - x.tingkat).map((s, i) => [`rekursif(a[${s.lo}:${s.hi}])`, i ? "menunggu" : "menggabungkan"]);
  const wadah = $("ingat-" + a), lama = [...wadah.children].map(b => b.firstElementChild.textContent);
  wadah.innerHTML = baris.map(([isi, ket], i) => `<div class="d-flex justify-content-between align-items-center border-bottom small ${a === "rekursif" && !i ? "fw-bold" : ""}" style="height:33px"><code class="text-reset">${isi}</code><span>${ket}</span></div>`).join("");
  // Panggilan baru jatuh ke puncak tumpukan.
  if (a === "rekursif") [...wadah.children].forEach((b, i) => { if (!lama.includes(baris[i][0])) b.animate([{ transform: "translateY(-24px)", opacity: 0 }, {}], { duration: durasi(450), easing: "cubic-bezier(.3,1.4,.6,1)" }); });
  $("ingatTeks-" + a).textContent = !l ? "belum mulai" : a === "iteratif" ? "selalu 3 variabel" : `${baris.length} panggilan`;
}

const putarKerja = pemutar($("kerjaPutar"), {
  siap: () => penjelasan, habis: () => $("kerjaKe").value === $("kerjaKe").max, jeda: () => 1300,
  ulang: () => { $("kerjaKe").value = 0; gambarKerja(); }, maju: () => { $("kerjaKe").value++; gambarKerja(); },
});

// ---------- Pohon penggabungan ----------
// Satu benang untuk tiap data. Makin ke atas benangnya terikat dalam berkas yang makin besar, tetapi jumlahnya di tiap tingkat tetap n.
let pohonKe = 0;   // banyaknya tingkat yang sudah digabung, dihitung dari bawah
let pohonT = 0, hentiPohon = () => {}, hutan = null;   // hutan = { K, letak, singgah } dari pohon yang sedang tampil

function gambarPohon(W) {
  const n = +pilih("pohon"), pohon = penjelasan.pohon[n], K = pohon.length - 1, lega = W > 560;
  const kiri = 78, kanan = lega ? 156 : 78, L = W - kiri - kanan, rapat = Math.min(.45 * L, 320) / n, tinggi = 250 / K, r = batasi(.42 * rapat, 1.5, 11);
  const letak = ({ m, i }) => { const isi = 2 ** m; return [kiri + (Math.floor(i / isi) + .5) * isi / n * L + (i % isi - (isi - 1) / 2) * rapat, 18 + tinggi * (K - m)]; };
  const singgah = Array.from({ length: n }, (_, i) => Array.from({ length: K + 1 }, (_, m) => ({ m, i })));
  hutan = { K, letak, singgah };
  const lapis = isi => `<svg width="${W}" height="286" class="position-absolute top-0 start-0 overflow-visible" fill="none" stroke="var(--bs-border-color)" stroke-width="${batasi(24 / n, 1.25, 3)}" stroke-linecap="round" aria-hidden="true">${isi}</svg>`;
  $("pohon").innerHTML = lapis(singgah.map(s => `<path d="${benang(s, K, letak, "luwes").d}"/>`).join("")) +
    lapis(`<g stroke="var(--bs-secondary)">${"<path/>".repeat(n)}</g><g stroke="var(--bs-primary)" stroke-width="${r > 4 ? 2 : 1}">${`<circle r="${r}"/>`.repeat(n)}</g>`) +
    pohon.map((t, k) => {
      const nama = k < K ? `Tingkat ${k + 1}` : "Basis", hasil = k < K ? `${t.langkah} langkah` : "0 langkah";
      return `<button type="button" data-tingkat="${k}" class="btn position-absolute start-0 w-100 d-flex justify-content-between align-items-center p-0 border-0 fw-normal small" style="height:${tinggi}px;top:${18 + tinggi * (k - .5)}px" ` +
        `aria-label="${nama}: ${t.bagian} bagian berisi ${t.isi} data, ${hasil}"><span>${nama}</span><span class="angka">${lega && k < K ? `${t.bagian} × ${t.isi} = ` : ""}${hasil}</span></button>`;
    }).join("");
  naikPohon(pohonT);
  tulisPohon();
}

// Semua manik naik bersamaan. Di tiap berkas, manik gelap dari bagian kiri dan manik terang dari bagian kanan.
function naikPohon(t) {
  const [tenun, manik] = $("pohon").children[1].children, ke = Math.ceil(t);
  pohonT = t;
  hutan.singgah.forEach((s, i) => {
    const { d, x, y } = benang(s, t, hutan.letak, "luwes"), c = manik.children[i];
    tenun.children[i].setAttribute("d", d);
    c.setAttribute("cx", x);
    c.setAttribute("cy", y);
    c.setAttribute("fill", `var(--bs-${ke && !(i >> ke - 1 & 1) ? "primary" : "body-bg"})`);
  });
}

function tulisPohon() {
  const n = pilih("pohon"), pohon = penjelasan.pohon[n], K = hutan.K, t = pohon[K - pohonKe];
  $("pohon").querySelectorAll("button").forEach((b, k) => {
    const kini = k === K - pohonKe;
    b.classList.toggle("fw-bold", kini);
    b.classList.toggle("fw-normal", !kini);
    kini ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current");
  });
  $("bacaPohon").innerHTML = pohonKe
    ? `<strong>Tingkat ${K - pohonKe + 1}</strong>, sama dengan putaran ke-${pohonKe} versi iteratif: ${t.bagian} bagian × ${t.isi} data = ${t.langkah} langkah. Total dari bawah: <strong>${t.total}</strong> dari ${pohon[0].total} langkah.`
    : `<strong>Basis:</strong> ${n} bagian berisi 1 data, sudah pasti terurut, jadi tidak ada yang digabung.`;
  putarPohon.tulis();
}

function kePohon(ke) {
  const dari = pohonT;
  pohonKe = ke;
  tulisPohon();
  hentiPohon();
  hentiPohon = jalankan(durasi(Math.min(900 * Math.abs(ke - dari), 1400)), u => naikPohon(dari + (ke - dari) * u));
}

const putarPohon = pemutar($("pohonPutar"), {
  siap: () => hutan, habis: () => pohonKe >= hutan.K, jeda: () => 1150,
  // Data dibelah dari atas ke bawah dulu, baru digabung dari bawah ke atas.
  ulang: () => {
    const lama = durasi(330 * hutan.K), [benangnya, lapis] = $("pohon").children;
    hentiPohon();
    pohonKe = 0;
    naikPohon(0);
    tulisPohon();
    benangnya.animate([{ clipPath: "inset(-10px -10px 100% -10px)" }, { clipPath: "inset(-10px)" }], { duration: lama, easing: "ease-in-out" });
    lapis.animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], { duration: lama });
    return lama + 500;
  },
  maju: () => kePohon(pohonKe + 1),
});

// Penggabungan terakhir pada tiap kasus: manik gelap dari bagian kiri, terang dari bagian kanan. Benang titik-titik berarti disalin tanpa dibandingkan.
function siapkanAsal(el) {
  const { putaran } = penjelasan.kasus[el.dataset.asal], asal = putaran[1].isi, hasil = putaran[2].isi, banding = putaran[2].banding, akhir = 4.5;
  let t = 0, tenun, henti = () => {};
  el.innerHTML = `<div role="img" aria-label="${asal.slice(0, 4).join(" ")} dari kiri dan ${asal.slice(4).join(" ")} dari kanan digabung menjadi ${hasil.join(" ")}"></div><p class="small mt-2 mb-0">${banding} perbandingan, ${8 - banding} disalin langsung</p>`;
  lukis(el.firstElementChild, W => {
    const p = W / 8, r = Math.min(15, .4 * p), letak = s => s.m ? [(s.pos + .5) * p, 126] : [s.pos < 4 ? .92 * (s.pos + .5) * p : W - .92 * (7.5 - s.pos) * p, 18];
    const singgah = hasil.map((x, k) => [{ m: 0, pos: asal.indexOf(x) }, { m: 1 + k / 2, pos: k }]);   // manik berikutnya berangkat sebelum yang sebelumnya sampai
    const manik = (x, isi, tepi, tulisan) => `<g><circle r="${r}" fill="var(--bs-${isi})" stroke="var(--bs-${tepi})" stroke-width="2"/><text y="5.5" font-size="16" font-weight="700" text-anchor="middle" fill="var(--bs-${tulisan})">${x}</text></g>`;
    const tali = (a, b) => `<path d="M${a}L${b}" stroke="var(--bs-border-color)" stroke-width="2"/>`, tempat = pos => letak({ m: 0, pos });
    el.firstElementChild.innerHTML = `<svg width="${W}" height="144" class="d-block overflow-visible" fill="none" stroke-linecap="round" aria-hidden="true">${tali(tempat(0), tempat(3))}${tali(tempat(4), tempat(7))}${tali([.5 * p, 126], [7.5 * p, 126])}` +
      `<g>${hasil.map((x, k) => `<path stroke="var(--bs-${asal.indexOf(x) < 4 ? "primary" : "secondary"})" stroke-width="3" stroke-dasharray="${k < banding ? "" : "1 8"}"/>`).join("")}</g>` +
      asal.map((x, i) => manik(x, "body-bg", "border-color", "secondary-color").replace("<g>", `<g transform="translate(${tempat(i)})">`)).join("") +
      `<g>${hasil.map(x => asal.indexOf(x) < 4 ? manik(x, "primary", "primary", "white") : manik(x, "body-bg", "primary", "body-color")).join("")}</g></svg>`;
    const [garis, bulat] = el.querySelectorAll("svg > g:not([transform])");
    tenun = () => singgah.forEach((s, k) => {
      const { d, x, y } = benang(s, t, letak, "tegak");
      garis.children[k].setAttribute("d", d);
      bulat.children[k].setAttribute("transform", `translate(${x} ${y})`);
    });
    tenun();
  });
  const putar = () => { henti(); henti = jalankan(durasi(2600), u => { t = akhir * u; tenun(); }); };
  saatTerlihat(el, putar);
  el.onpointerenter = () => t === akhir && putar();   // ditunjuk lagi = diulang
}

// ---------- Susun sendiri 8 berita ----------
// Baris atas bisa digeser. Di bawahnya, benang tiap berita turun melewati tiga putaran. Selama digeser, Go menghitung ulang dan tenunannya menyusul.
let susunan = [], dipilih = -1, jejakSusun = null, mintaSusun = 0;
const kiniSusun = {}, tujuSusun = {};   // untuk tiap berita: kolomnya di baris atas dan di ketiga putaran, sekarang dan yang dituju
const BANYAK = [4, 6, 7];               // perbandingan paling banyak di tiap putaran

function tampilSusun(k) {
  susunan = k.awal.slice();
  dipilih = -1;
  ubinSusun();
  susunan.forEach((v, i) => (tujuSusun[v] ??= [])[0] = i);
  terapkanSusun(k);
}

function terapkanSusun(k) {
  jejakSusun = k;
  k.putaran.forEach((p, i) => p.isi.forEach((v, kolom) => tujuSusun[v][i + 1] = kolom));
  for (const v of k.awal) kiniSusun[v] ??= tujuSusun[v].slice();
  tandai("susun", Object.entries(penjelasan.kasus).find(([, x]) => x.awal.join() === k.awal.join())?.[0] ?? (k.awal.join() === "8,7,6,5,4,3,2,1" ? "terbalik" : ""));
  $("totalSusun").textContent = `${k.total} perbandingan` + ({ 12: ", paling sedikit", 17: ", paling banyak" }[k.total] ?? "");
  gambarSemua(k.total);
  $("jejakSusun").setAttribute("aria-label", k.putaran.map((p, i) => `Putaran ${i + 1}: ${p.isi.join(" ")}, ${p.banding} perbandingan.`).join(" "));
  lukis($("jejakSusun"), gambarJejak);
  kejarSusun();
}

const barisSusun = k => k ? 50 + 68 * (k - 1) : -23;   // baris atas ada di #susun, tepat di atas gambar ini

function gambarJejak(W) {
  const lega = W > 520, tepi = lega ? 196 : 98, p = (W - tepi) / 8, r = Math.min(13, .4 * p), x = W - tepi + 20;
  const teks = (y, isi) => `<text x="${x}" y="${y}" font-size="14" fill="var(--bs-body-color)">${isi}</text>`;
  $("susun").style.marginRight = tepi + "px";
  $("jejakSusun").innerHTML = `<svg width="${W}" height="208" class="d-block overflow-visible angka" fill="none" stroke-linecap="round" aria-hidden="true" data-p="${p}">` +
    `<g>${"<path/>".repeat(8)}</g><g stroke="var(--bs-primary)" stroke-width="4">` +
    [1, 2, 3].map(k => Array.from({ length: 8 >> k }, (_, b) => `<path d="M${(b * 2 ** k + .5) * p} ${barisSusun(k)}h${(2 ** k - 1) * p}"/>`).join("")).join("") + `</g>${teks(barisSusun(0) + 5, "Data awal")}` +
    jejakSusun.putaran.map(({ banding }, i) => teks(barisSusun(i + 1) - 6, `Putaran ${i + 1}` + (lega ? `: blok berisi ${2 ** (i + 1)}` : "")) +
      Array.from({ length: BANYAK[i] }, (_, b) => `<circle cx="${x + 4 + 11 * b}" cy="${barisSusun(i + 1) + 11}" r="4" stroke="var(--bs-primary)" fill="${b < banding ? "var(--bs-primary)" : "none"}"/>`).join("") +
      (lega ? `<text x="${x + 86}" y="${barisSusun(i + 1) + 16}" font-size="14" font-weight="700" fill="var(--bs-body-color)">${banding}</text>` : "")).join("") +
    [1, 2, 3].map(k => `<g>${susunanUrut.map(v => `<g><circle r="${r}" fill="${rona("secondary", (v - 1) / 7)}"/><text y="6.5" font-size="19" font-weight="700" text-anchor="middle" fill="var(--bs-${v < 6 ? "white" : "body-color"})">${v}</text></g>`).join("")}</g>`).join("") + "</svg>";
  lukisSusun();
}
const susunanUrut = [1, 2, 3, 4, 5, 6, 7, 8];

function lukisSusun() {
  const svg = $("jejakSusun").firstElementChild;
  if (!svg) return;
  const p = +svg.dataset.p, [jejak] = svg.children, baris = [...svg.children].slice(-3), pilihan = susunan[dipilih];
  susunan.forEach((v, i) => $("susun").children[i].style.transform = `translateX(${(kiniSusun[v][0] - i) * p}px)`);
  susunanUrut.forEach((v, i) => {
    const titik = kiniSusun[v].map((kolom, k) => [(kolom + .5) * p, barisSusun(k)]);
    jejak.children[i].setAttribute("d", `M${titik[0]}` + titik.slice(1).map(([x, y], k) => { const [a, b] = titik[k]; return `C${a} ${(b + y) / 2} ${x} ${(b + y) / 2} ${x} ${y}`; }).join(""));
    jejak.children[i].setAttribute("stroke", rona("secondary", (v - 1) / 7));
    jejak.children[i].setAttribute("stroke-width", v === pilihan ? 7 : 3);
    baris.forEach((g, k) => g.children[i].setAttribute("transform", `translate(${titik[k + 1]})`));
  });
}

// Manik dan benang mengejar tujuannya sedikit demi sedikit di tiap bingkai. Baris bawah sedikit lebih lambat, jadi perubahannya mengalir turun.
let idKejar = 0;
function kejarSusun() {
  let lalu = performance.now();
  idKejar ||= requestAnimationFrame(function bingkai(kini) {
    const lama = Math.max(0, kini - lalu) / 16.7;   // dihitung menurut waktu, jadi lajunya sama di layar 60 maupun 144 Hz
    let diam = true;
    lalu = kini;
    for (const v of susunanUrut) kiniSusun[v] = kiniSusun[v].map((x, k) => {
      const sisa = tujuSusun[v][k] - x;
      if (tanpaGerak.matches || Math.abs(sisa) < .004) return tujuSusun[v][k];
      diam = false;
      return x + (1 - (.76 + .035 * k) ** lama) * sisa;
    });
    lukisSusun();
    idKejar = diam ? 0 : requestAnimationFrame(bingkai);
  });
}

// Banyaknya susunan untuk tiap jumlah perbandingan. Baris milik susunan yang sedang tampil berwarna tua.
function gambarSemua(total) {
  const { kelompok, rata } = penjelasan.semua, maks = Math.max(...kelompok.map(k => k.susunan));
  isi($("semuaSusun"), kelompok.map(k => {
    const kini = k.banding === total, warna = `bg-${kini ? "primary" : "secondary"}`, besar = kini ? 22 : 14;
    return `<button type="button" class="btn w-100 d-flex align-items-center gap-2 p-0 border-0 angka ${kini ? "" : "fw-normal"}" style="height:38px" data-isi="${k.contoh}" aria-pressed="${kini}" aria-label="${k.banding} perbandingan: ${angka(k.susunan)} susunan">` +
      `<span class="text-end" style="width:1.4rem">${k.banding}</span><span class="flex-fill d-flex align-items-center ms-1"><span data-panjang class="position-relative ${warna}" style="height:4px;width:calc((100% - 5rem) * ${k.susunan / maks})">` +
      `<span class="position-absolute top-50 start-100 translate-middle rounded-circle ${warna}" style="width:${besar}px;height:${besar}px"></span></span><span style="margin-left:18px">${angka(k.susunan)}</span></span></button>`;
  }).join(""));
  const k = kelompok.find(k => k.banding === total);
  $("bacaSemua").innerHTML = `${angka(k.susunan)} susunan (${angka(k.persen, 1)}%) perlu <strong>${total}</strong> perbandingan, sama seperti susunan ini. Rata-rata semua susunan: <strong>${angka(rata, 1)}</strong>.`;
}

function ubinSusun() {
  isi($("susun"), susunan.map((x, i) => `<button type="button" class="btn border-0 p-0" style="flex:1 1 0;min-width:0;cursor:grab" aria-pressed="${i === dipilih}" aria-label="Posisi ${i + 1}, berita ${x}">` +
    `<span class="rounded-circle d-grid mx-auto fs-5 fw-bold" style="width:min(100% - 2px,46px);aspect-ratio:1;place-items:center;background:${rona("secondary", (x - 1) / 7)};color:var(--bs-${x < 6 ? "white" : "body-color"});` +
    `outline:${i === dipilih ? 3 : 0}px solid var(--bs-primary);outline-offset:3px">${x}</span></button>`).join(""));
}

function klikSusun(i) {
  if (dipilih < 0 || dipilih === i) { dipilih = dipilih === i ? -1 : i; ubinSusun(); lukisSusun(); return; }
  const baru = susunan.slice();
  [baru[i], baru[dipilih]] = [baru[dipilih], baru[i]];
  muatSusun(baru);
}

// Manik bisa digeser dengan mouse atau jari, manik lain menyingkir. Geseran di bawah 6px dianggap klik.
let baruDigeser = false;

function geserSusun(e) {
  const el = e.target.closest("button"), asal = [...$("susun").children].indexOf(el);
  if (asal < 0) return;
  const v = susunan[asal], p = el.offsetWidth, mulai = e.clientX;
  let ke = asal;
  const urutan = () => susunan.toSpliced(asal, 1).toSpliced(ke, 0, v);
  baruDigeser = false;
  el.setPointerCapture(e.pointerId);
  el.onpointermove = e => {
    const dx = e.clientX - mulai, dulu = ke;
    if (!baruDigeser && Math.abs(dx) < 6) return;
    baruDigeser = true;
    el.style.zIndex = 2;
    ke = batasi(Math.round(asal + dx / p), 0, 7);
    urutan().forEach((x, i) => tujuSusun[x][0] = i);
    kiniSusun[v][0] = tujuSusun[v][0] = batasi(asal + dx / p, -.2, 7.2);
    if (ke !== dulu) muatSusun(urutan(), terapkanSusun);
    kejarSusun();
  };
  el.onpointerup = () => { el.onpointermove = null; if (baruDigeser) muatSusun(urutan()); };
  el.onpointercancel = () => { el.onpointermove = null; muatSusun(susunan); };
}

async function muatSusun(nilai, pakai = tampilSusun) {
  const nomor = ++mintaSusun;
  try {
    const jawab = await minta("/api/jejak?isi=" + nilai);
    if (nomor === mintaSusun) pakai(jawab);
  } catch (e) { tampilPesan(e.message); }
}

// ---------- Event ----------
function aturForm() {
  $("wadahCari").classList.toggle("d-none", pilih("key") !== "kata");
  $("nVal").textContent = $("n").value;
  tandai("n", $("n").value);
  tandai("sizes", $("sizes").value);
  // Untuk judul dan kata kunci, yang paling awal digambar paling tinggi, jadi data terurut justru menurun.
  for (const s of $$('label[for^="kondisi-"] svg')) s.style.transform = pilih("key") === "tanggal" ? "" : "scaleX(-1)";
}

function aturAlgo() {
  const algo = pilih("algo");
  for (const a of ALGO) {
    $("jalur-" + a).classList.toggle("d-none", !["both", a].includes(algo));
    $("jalur-" + a).classList.toggle("col-md-6", algo === "both");
  }
  $("pilihRinci").classList.toggle("invisible", algo !== "both");
  if (sim) rincian();
}

addEventListener("change", e => {
  const nama = e.target.name || e.target.id;
  if (nama === "sumber") $("cari").value = pilih("sumber") === "gutenberg" ? "history" : "corona"; // kata yang ada di datasetnya
  if (["sumber", "key", "kondisi"].includes(nama)) { aturForm(); muat(); }
  if (nama === "algo") aturAlgo();
  if (nama === "bentuk") ubahBentuk();
  if (nama === "rinci" && sim) rincian();
  if (nama === "urut") gambarHasil();
  if (nama === "jalan" && sim) { lukis($("jalanan")); tarik($("jalanan")); }
  if (nama === "meja" && meja) { hentiMeja(); gambarMeja(mejaTuju = 0); putarMeja.berhenti(); putarMeja.putar(); }
  if (nama === "pohon" && penjelasan) { putarPohon.berhenti(); hentiPohon(); pohonKe = pohonT = Math.log2(pilih("pohon")); lukis($("pohon")); if (!tanpaGerak.matches) putarPohon.putar(); }
  if (nama === "petak") { clearTimeout(penunda.petak0); clearTimeout(penunda.petak1); gambarPetak(); }
  if (nama === "contohMerge") { putarMerge.berhenti(); mergeKe = 0; gambarMerge(0); }
  if (["pakaiTeori", "pakaiLog"].includes(nama)) gambarUji();
});

$("mejaGeser").oninput = () => { if (meja) { hentiMeja(); gambarMeja(mejaTuju = +$("mejaGeser").value); putarMeja.berhenti(); } };
$("meja").onclick = e => {
  const id = e.target.closest("[data-id]")?.dataset.id;
  if (id !== undefined) { mejaIkut = mejaIkut === +id ? null : +id; gambarMeja(mejaT); }
};
$("pohon").onclick = e => {
  const b = e.target.closest("[data-tingkat]");
  if (!b) return;
  putarPohon.berhenti();
  kePohon(hutan.K - b.dataset.tingkat);
};

$("kataSebaran").oninput = () => nanti("sebaran", 250, muatSebaran);
for (const b of $$("[data-kata]")) b.onclick = () => { $("kataSebaran").value = b.dataset.kata; muatSebaran(); };
$("hariSebaran").oninput = () => hari.length && tunjukHari(+$("hariSebaran").value);
$("sebaran").onpointermove = $("sebaran").onpointerdown = e => {
  if (!hari.length) return;
  const kotak = $("sebaran").getBoundingClientRect();
  tunjukHari(batasi(Math.round((e.clientX - kotak.left - 10) / (kotak.width - 20) * (hari.length - 1)), 0, hari.length - 1));
};
$("sebaran").style.touchAction = "pan-y";
$("alur").onpointerenter = () => alirkan();
$("pakaiKata").onclick = async () => {
  $("sumber-kaggle").checked = $("key-kata").checked = true;
  $("cari").value = kataHari;
  aturForm();
  await muat();
  $("proses").scrollIntoView();   // tinggi bagian Data berubah setelah isinya dimuat, jadi tujuannya bergeser
};

$("n").oninput = () => { aturForm(); nanti("muat", 80, muat); };
$("cari").oninput = () => nanti("muat", 250, muat);
for (const b of $$("[data-n]")) b.onclick = () => { $("n").value = b.dataset.n; aturForm(); muat(); };
for (const b of $$("[data-sizes]")) b.onclick = () => { $("sizes").value = b.dataset.sizes; aturForm(); };
$("sizes").oninput = aturForm;
$("miniBar").onpointermove = $("miniBar").onpointerdown = e => sim && bacaMini(dataDi(e, $("miniBar"), [...sim.data.keys()]));
$("miniBar").onpointerleave = e => sim && e.pointerType === "mouse" && bacaMini();   // di HP, bacaannya tetap setelah jari diangkat

const keMerge = ke => { putarMerge.berhenti(); gambarMerge(ke); };
$("mergeMundur").onclick = () => keMerge(mergeKe - 1);
$("mergeMaju").onclick = () => keMerge(mergeKe + 1);
$("mergeGeser").oninput = () => keMerge(+$("mergeGeser").value);
$("kerjaKe").oninput = () => { putarKerja.berhenti(); gambarKerja(); };
for (const a of ALGO) {
  $("kerja-" + a).onclick = e => {
    const b = e.target.closest("[data-ke]");
    if (b) { putarKerja.berhenti(); $("kerjaKe").value = b.dataset.ke; gambarKerja(); }
  };
  $("peta-" + a).onclick = e => e.target.dataset.ke && lompat(+e.target.dataset.ke);
  $("peta-" + a).onpointerover = $("peta-" + a).onpointerleave = e => {
    if (!sim) return;
    ditunjuk = e.target.dataset.ke ? { a, ke: +e.target.dataset.ke } : null;
    bacaBatang();
    sorotPeta();
  };
  const batang = $("batang-" + a), yangDitunjuk = e => dataDi(e, batang, keadaanKini(a).urutan, melingkar());
  batang.style.cursor = "pointer";
  batang.onpointermove = e => sim && bacaBatang(yangDitunjuk(e));
  batang.onpointerleave = () => sim && bacaBatang();
  batang.onclick = e => sim && ikuti(yangDitunjuk(e));
}

$("awal").onclick = () => lompat(0);
$("prev").onclick = () => lompat(langkah - 1);
$("next").onclick = () => lompat(langkah + 1);
$("akhir").onclick = () => sim && lompat(sim.total);
$("geser").oninput = () => lompat(+$("geser").value);
// Jeda bisa digeser atau diketik; keduanya selalu menunjukkan angka yang sama.
$("speed").oninput = () => $("speedMs").value = $("speed").value;
$("speedMs").onchange = () => {
  $("speed").value = $("speedMs").value || 300;   // penggeser membatasi ke 1 sampai 2000
  $("speedMs").value = $("speed").value;
};
$("lautPutar").onclick = () => laut && putarLaut();
$("lautGeser").oninput = () => { if (!laut) return; const t = +$("lautGeser").value; if (hentiLaut) putarLaut(); gambarLaut(t); };   // dibaca dulu, karena putarLaut menulis ulang nilainya
$("laut").onpointermove = $("laut").onpointerdown = e => laut && !lautTetap && tandaiLaut(tunjukLaut(e));
$("laut").onclick = e => { if (laut) { const ke = tunjukLaut(e); lautTetap = !(lautTetap && ke === lautIkut); tandaiLaut(ke); } };
// Pintasan keyboard hanya saat panggung animasi terfokus, agar spasi tetap menggulir halaman di tempat lain.
$("panggung").onkeydown = e => {
  const aksi = { " ": () => putarProses.putar(), ArrowLeft: () => lompat(langkah - 1), ArrowRight: () => lompat(langkah + 1) }[e.key];
  if (aksi) { e.preventDefault(); aksi(); }
};

$("penuh").hidden = !document.fullscreenEnabled;
$("penuh").onclick = () => document.fullscreenElement ? document.exitFullscreen()
  : $("proses").requestFullscreen().then(() => $("panggung").focus({ preventScroll: true }), () => tampilPesan("Browser menolak layar penuh. Tekan F11 sebagai gantinya."));
document.addEventListener("fullscreenchange", aturPenuh);
addEventListener("resize", () => document.fullscreenElement && aturPenuh());

$("jalanan").onpointermove = e => jalan && sorotJalan(jalanTerdekat(e));
$("jalanan").onpointerleave = () => jalan && sorotJalan();
$("jalanan").onclick = e => jalan && ikuti(jalanTerdekat(e));
$("urutan").onclick = e => { const li = e.target.closest("li"); if (li) ikuti(+li.dataset.id); };
$("urutan").onpointerover = e => { const li = e.target.closest("li"); if (li) sorotJalan(+li.dataset.id); };
$("urutan").onpointerleave = () => sorotJalan();
// Satu kali Tab untuk masuk ke daftar, lalu panah untuk berpindah judul menurut letaknya di layar.
for (const wadah of [$("urutan"), $("meja")]) wadah.onkeydown = e => {
  const arah = { ArrowDown: 1, ArrowUp: -1 }[e.key], letak = b => b.getBoundingClientRect().top;
  if (!arah) return;
  const tombol = [...wadah.querySelectorAll("button")].sort((a, b) => letak(a) - letak(b)), kini = tombol.indexOf(document.activeElement);
  const tuju = tombol[kini < 0 ? 0 : kini + arah];
  if (tuju) { e.preventDefault(); tuju.focus(); }
};
$("urutan").style.maxHeight = "620px";
$("saring").oninput = () => gambarHasil(false);

$("formUkur").onsubmit = e => { e.preventDefault(); hentikan ? hentikan.abort() : ukurRentang(); };
$("nUji").oninput = () => geserUji(+$("nUji").value);
$("grafikUji").onclick = e => {
  if (!e.target.dataset.balap || !lengkapUji()) return;
  geserUji(sorotUji);   // keterangan kembali ke awal sebelum ditambah
  balapkan(+e.target.dataset.balap);
};

$("nTumbuh").oninput = () => penjelasan && geserTumbuh($("nTumbuh").value - 2);
$("susun").style.touchAction = "pan-y";
$("susun").onpointerdown = geserSusun;
$("susun").onclick = e => { const i = [...$("susun").children].indexOf(e.target.closest("button")); if (i >= 0 && !(baruDigeser && e.detail)) klikSusun(i); };   // detail 0 = dari keyboard
$("semuaSusun").onclick = e => { const b = e.target.closest("button"); if (b) muatSusun(b.dataset.isi); };
$("tabelTumbuh").onclick = e => { clearTimeout(penunda.luas); gambarLuas([...$("tabelTumbuh").children].indexOf(e.target.closest("tr"))); };
for (const b of $$("[data-susun]")) b.onclick = () => penjelasan && muatSusun(penjelasan.kasus[b.dataset.susun]?.awal ?? [8, 7, 6, 5, 4, 3, 2, 1]);

addEventListener("scroll", gambarLogo, { passive: true });
saatTerlihat($("jalanan"), el => tarik(el, 300));

// Bagian yang sedang dibaca juga ditandai untuk pembaca layar.
document.body.addEventListener("activate.bs.scrollspy", e => {
  for (const a of $$("#menu a")) a === e.relatedTarget ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
});

// pageshow terjadi setelah browser mengembalikan isi form saat halaman dimuat ulang.
addEventListener("pageshow", async e => {
  if (e.persisted) return;   // kembali lewat tombol Back: halamannya masih utuh
  $("speed").oninput();
  aturForm();
  aturAlgo();
  ubahBentuk();
  await Promise.all([muatMeja(), muat(), muatSebaran(), muatPenjelasan()]);
  // Tautan langsung seperti /#proses: isi di atasnya baru termuat sekarang, jadi tujuannya bergeser.
  if (location.hash && performance.getEntriesByType("navigation")[0].type === "navigate") $(location.hash.slice(1))?.scrollIntoView();
  muatLaut();   // terakhir, karena datanya paling besar
});
