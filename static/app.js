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
const teksMs = x => x.toLocaleString("id-ID", { minimumFractionDigits: 5, maximumFractionDigits: x < .00001 ? 8 : 5 });
const tanggal = (t, bentuk) => new Date(t * 1000).toLocaleDateString("id-ID", { timeZone: "UTC", ...bentuk });
const tgl = b => b.tanggal ? tanggal(b.tanggal, { day: "2-digit", month: "short", year: "numeric" }) : "tanpa tanggal";
const lambang = a => `<svg class="me-2 align-text-bottom text-${a}" width="20" height="20" fill="currentColor" aria-hidden="true"><use href="#i-${a}"/></svg>${NAMA[a]}`;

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

// Menggambar sesuai ukuran wadah, dan mengulanginya saat ukuran itu berubah.
const lukisan = new Map();
const pengamat = new ResizeObserver(daftar => {
  for (const { target } of daftar) { const { lebar, tinggi } = lukisan.get(target); if (lebar !== target.clientWidth || tinggi !== target.clientHeight) lukis(target); }
});
function lukis(wadah, gambar = lukisan.get(wadah).gambar) {
  const lebar = wadah.clientWidth, tinggi = wadah.clientHeight;
  lukisan.set(wadah, { gambar, lebar, tinggi });
  pengamat.observe(wadah);
  if (lebar) gambar(lebar, tinggi);
}

// Grafik tergambar dari kiri ke kanan. Yang dipotong hanya gambarnya, sehingga wadahnya tetap bisa ditunjuk.
const tarik = (el, tunda = 0) => el.firstElementChild?.animate([{ clipPath: "inset(-10px 100% -10px -10px)" }, { clipPath: "inset(-10px)" }],
  { duration: durasi(1300), delay: durasi(tunda), fill: "backwards", easing: "cubic-bezier(.4,0,.2,1)" });

// Menjalankan kerja satu kali, saat halaman yang memuat elemennya hampir memenuhi layar.
function saatTerlihat(el, kerja) {
  const pelihat = new IntersectionObserver(daftar => {
    if (daftar.some(d => d.isIntersecting)) { pelihat.disconnect(); kerja(el); }
  }, { rootMargin: "-20% 0px -75% 0px" });
  pelihat.observe(el.closest(".halaman"));
}

// ---------- Warna dan batang ----------
// Satu skala warna untuk semua gambar: biru = berita paling lama, merah = berita paling baru. Kelimanya warna Bootstrap.
const warnaTema = nama => getComputedStyle(document.body).getPropertyValue("--bs-" + nama);
const SUHU = tangga("blue", "teal", "yellow", "orange", "red"), NETRAL = tangga("secondary", "secondary")[0];
function suhu(r, pekat = 1) {   // r = 0 (paling lama) sampai 1 (paling baru)
  const x = SUHU[Math.round(255 * batasi(r, 0, 1))];
  return `rgb(${x & 255} ${x >> 8 & 255} ${x >> 16 & 255} / ${pekat})`;
}
const tinta = r => r < .22 || r > .87 ? "white" : "var(--bs-dark)";   // warna angka di atasnya

// Warna di antara a dan b untuk piksel kanvas.
const leburWarna = (a, b, t) => [0, 8, 16].reduce((w, g) => w | Math.round((a >> g & 255) * (1 - t) + (b >> g & 255) * t) << g, 0);

// 256 warna dengan jarak yang sama. Tiap warna satu angka yang siap ditulis ke piksel, tanpa kepekatannya.
function tangga(...warna) {
  const pena = Object.assign(document.createElement("canvas"), { width: 256, height: 1 }).getContext("2d"), gradasi = pena.createLinearGradient(0, 0, 256, 0);
  warna.forEach((w, i) => gradasi.addColorStop(i / (warna.length - 1), warnaTema(w)));
  pena.fillStyle = gradasi;
  pena.fillRect(0, 0, 256, 1);
  return new Uint32Array(pena.getImageData(0, 0, 256, 1).data.buffer).map(x => x & 0xffffff);
}

// Satu batang = satu data. Letaknya diatur lewat transform, jadi batangnya tidak dibuat ulang dan perpindahannya terlihat.
function isiBatang(wadah, banyak, gerak) {
  wadah.innerHTML = Array.from({ length: banyak }, (_, id) => `<div data-id="${id}" style="position:absolute;bottom:0;left:0;width:${100 / banyak}%;transform-origin:50% 100%;` +
    `transition:transform ${gerak} cubic-bezier(.4,0,.2,1),height ${gerak} cubic-bezier(.4,0,.2,1),opacity ${durasi(200)}ms">` +
    `<span style="position:absolute;inset:0;margin:auto;width:var(--lebar);box-shadow:inset 0 1px rgba(var(--bs-white-rgb),.44);transition:background-color ${gerak}"></span></div>`).join("");
  lukis(wadah, W => {   // batang yang sangat rapat dibuat menempel, supaya celahnya tidak belang
    const tempat = W / banyak;
    wadah.style.setProperty("--lebar", tempat < 5 ? "100%" : Math.min(tempat - Math.max(1.5, .16 * tempat), 72) + "px");
  });
}

// Batang mendatar di tabel dan grafik memakai komponen progress Bootstrap. Panjangnya dalam persen.
const batangDatar = (isi, warna) => `<div class="progress" aria-hidden="true"><div class="progress-bar" style="width:${isi}%;background:var(--bs-${warna})"></div></div>`;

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

// Tempat singgah tiap data selama digabung: m = penggabungan ke berapa, kol = tingkat bloknya, pos = posisinya.
function singgahan(awal, langkah, a) {
  const maks = Math.max(0, ...langkah.map(l => l.tingkat));
  const jalur = new Map(awal.map((id, pos) => [id, [{ m: 0, kol: 0, pos }]]));
  langkah.forEach((l, i) => l.urutan.forEach((id, k) => jalur.get(id).push({ m: i + 1, kol: a === "iteratif" ? l.tingkat : maks - l.tingkat + 1, pos: l.lo + k })));
  return { maks, jalur };
}

// Jejak satu data sampai penggabungan ke-t: jalur SVG dan letaknya sekarang. Lengkung yang belum selesai dibelah dengan cara de Casteljau.
// arah: "datar" dan "tegak" lurus di tiap singgahan, "luwes" miring mengikuti singgahan sebelum dan sesudahnya.
function jejak(singgah, t, letak, arah = "datar") {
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
// ulang() kembali ke awal dan boleh mengembalikan lama tunggu (ms) sebelum langkah pertama, beku() menghentikan gerak yang sedang berjalan saat dijeda.
function pemutar(tombol, { siap, habis, ulang, maju, jeda, beku }) {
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
    tulis();
  };
  tombol.onclick = () => putar();
  return { putar, berhenti, tulis, nyalakan: tunggu => { if (!timer) putar(tunggu); } };   // nyalakan() tidak pernah menjeda
}

// ---------- Grafik batang dan garis ----------
// Angka bulat untuk sumbu: kelipatan 1, 2, 2,5, atau 5 kali pangkat 10.
function tik(maks, banyak) {
  const p = 10 ** Math.floor(Math.log10(maks / banyak));
  const langkah = [1, 2, 2.5, 5, 10].find(k => k * p >= maks / banyak) * p;
  return Array.from({ length: Math.floor(maks / langkah * 1.0001) + 1 }, (_, i) => i * langkah);
}

// o = { xs, seri: [{ nama, warna, tebal, putus, isi, nilai }], minY, maksY, log, sorot, tinggi, tepi, ujung, sumbu, batang }
// Grafik garis memakai jarak yang sebanding dengan x. Grafik batang memberi tempat yang sama untuk tiap x, dan deret tanpa isi tetap berupa garis.
function svgGrafik(W, o) {
  const H = o.tinggi, kiri = o.tepi ?? 62, kanan = o.ujung ? 78 : 14, atas = 12, bawah = o.sumbu ? 42 : 26, L = W - kiri - kanan, dasar = H - bawah;
  if (!o.seri.length) return { X: () => 0, svg: `<svg width="${W}" height="${H}" class="d-block" aria-hidden="true"><text x="50%" y="50%" text-anchor="middle" font-size="0.875rem" fill="var(--bs-secondary-color)">Belum ada ukuran yang selesai diukur</text></svg>` };
  const s = o.log ? Math.log10 : x => x;
  const x0 = o.log ? s(o.xs[0]) : 0, lebarX = s(o.xs.at(-1)) - x0 || 1, tempat = L / o.xs.length;
  const y0 = !o.log ? 0 : o.batang ? Math.floor(s(o.minY)) : s(o.minY), tinggiY = s(o.maksY) - y0 || 1;   // batang terpendek pun tetap terlihat
  const X = o.batang ? x => kiri + tempat * (o.xs.indexOf(x) + .5) : x => kiri + (s(x) - x0) / lebarX * L;
  const Y = v => dasar - (s(v) - y0) / tinggiY * (dasar - atas);
  // Pangkat 10 di antara a dan b. Kalau tidak cukup, kedua ujungnya yang ditulis.
  const pangkat = (a, b) => { const p = Array.from({ length: 16 }, (_, i) => 10 ** (i - 8)).filter(v => v >= a && v <= b); return p.length > 1 || a === b ? p : [a, b]; };
  const teks = (x, y, isi, jangkar) => `<text x="${x}" y="${y}" text-anchor="${jangkar}" font-size="0.8125rem" fill="var(--bs-secondary-color)">${isi}</text>`;
  const garisY = (o.log ? pangkat(10 ** y0, o.maksY).map(v => +v.toPrecision(2)) : tik(o.maksY, 4)).map(v =>
    `<line x1="${kiri}" x2="${W - kanan}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--bs-border-color)"/>` + teks(kiri - 8, Y(v) + 4, angka(v, 8), "end")).join("");
  const lewati = Math.ceil(50 / tempat);   // label yang akan bertumpuk
  const labelX = o.batang ? o.xs.filter((_, i) => (o.xs.length - 1 - i) % lewati === 0) : o.log ? pangkat(o.xs[0], o.xs.at(-1)) : tik(o.xs.at(-1), W < 420 ? 3 : 5).filter(Number.isInteger);
  const garisX = labelX.map(v => teks(X(v), dasar + 20, angka(v), "middle")).join("") + (o.sumbu ? teks(kiri + L / 2, H - 4, o.sumbu, "middle") : "");
  const titik = o.xs.length <= 20 ? [...o.xs.keys()] : [o.sorot];
  const lebar = Math.min(.8 * tempat / o.seri.filter(d => d.isi).length, 44), kelompok = lebar * o.seri.filter(d => d.isi).length;
  const deret = o.seri.map(({ nama, warna, tebal, putus, isi, nilai }, j) => {
    if (o.batang && isi) return nilai.map((v, i) => v > 0 ? `<rect data-batang="${i}-${j}" x="${X(o.xs[i]) - kelompok / 2 + lebar * j + 1}" y="${Y(v)}" width="${lebar - 2}" height="${dasar - Y(v)}" fill="${isi}" style="transform-box:fill-box;transform-origin:50% 100%"/>` : "").join("");
    const ada = nilai.map((v, i) => i).filter(i => !o.log || nilai[i] > 0);
    const jalur = ada.map((i, j) => `${j ? "L" : "M"}${X(o.xs[i]).toFixed(1)} ${Y(nilai[i]).toFixed(1)}`).join("");
    const sisi = tebal + 4, tanda = putus === "titik" ? "" : titik.filter(i => ada.includes(i)).map(i =>
      `<rect x="${X(o.xs[i]) - sisi / 2}" y="${Y(nilai[i]) - sisi / 2}" width="${sisi}" height="${sisi}" fill="var(--bs-${warna})"/>`).join("");
    const label = o.ujung ? teks(W - kanan + 6, Y(nilai.at(-1)) + 4, nama, "start") : "";
    return `<path d="${jalur}" fill="none" stroke="var(--bs-${warna})" stroke-width="${tebal}" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="${{ titik: "1 7", garis: "9 7" }[putus] ?? ""}"/>${tanda}${label}`;
  }).join("");
  const x = X(o.xs[o.sorot]);
  // Ukuran yang sedang dibaca: kolom terang di belakang batangnya, atau garis tegak pada grafik garis.
  return { X, svg: `<svg width="${W}" height="${H}" class="d-block" aria-hidden="true">` + (o.batang ? `<rect x="${x - tempat / 2}" y="0" width="${tempat}" height="${dasar + 28}" rx="7" fill="var(--bs-primary)" fill-opacity=".14"/>` : "") + garisY + garisX +
    (o.batang ? `${deret}<line x1="${kiri}" x2="${W - kanan}" y1="${dasar}" y2="${dasar}" stroke="var(--bs-body-color)" stroke-width="2"/>` : `<line x1="${x}" x2="${x}" y1="${atas}" y2="${dasar}" stroke="var(--bs-body-color)"/>${deret}`) + "</svg>" };
}

// opsi() memberi isi terbaru, geser(i) dipanggil saat penunjuk paling dekat dengan titik atau kelompok batang ke-i.
function pasangGrafik(wadah, opsi, geser) {
  let X;
  Object.assign(wadah.style, { cursor: "crosshair", touchAction: "pan-y" });
  wadah.onpointermove = wadah.onpointerdown = e => {
    const { xs, sorot } = opsi(), x = e.clientX - wadah.getBoundingClientRect().left, jarak = xs.map(n => Math.abs(X(n) - x)), i = jarak.indexOf(Math.min(...jarak));
    if (i !== sorot) geser(i);
  };
  lukis(wadah, (W, tinggi) => {
    const lama = new Map([...wadah.querySelectorAll("[data-batang]")].map(b => [b.dataset.batang, b.height.baseVal.value])), g = svgGrafik(W, { ...opsi(), tinggi });
    X = g.X;
    wadah.innerHTML = g.svg;
    for (const b of wadah.querySelectorAll("[data-batang]")) {   // batang memanjang atau memendek dari tinggi sebelumnya
      const dulu = lama.get(b.dataset.batang) ?? 0, kini = b.height.baseVal.value;
      if (Math.abs(dulu - kini) > .5) b.animate([{ transform: `scaleY(${dulu / kini})` }, { transform: "scaleY(1)" }], { duration: durasi(600), easing: "cubic-bezier(.2,.8,.2,1)" });
    }
  });
}

// ---------- Pembuka: 10 berita ----------
// Grafik batang mendatar yang mengurutkan dirinya sendiri: batang makin panjang, beritanya makin baru.
let meja = null, mejaT = 0, mejaTuju = 0, mejaIkut = null, hentiMeja = () => {};

async function muatMeja() {
  putarMeja.berhenti();
  let jawab;
  try { jawab = await minta("/api/simulasi", { method: "POST", body: JSON.stringify({ n: 10, key: "tanggal", kondisi: "acak" }) }); } catch (e) { tampilPesan(e.message); return; }
  const ids = jawab.data.map(b => b.id);
  meja = { data: jawab.data, tinggi: jawab.tinggi, akhir: jawab.iteratif.langkah.at(-1).urutan };
  for (const a of ALGO) meja[a] = { langkah: jawab[a].langkah, ...singgahan(ids, jawab[a].langkah, a) };
  $("meja").innerHTML = meja.data.map((b, id) => `<button type="button" tabindex="-1" data-id="${id}" class="btn border-0 p-0 w-100 d-flex align-items-center gap-2 text-start" title="${aman(b.judul)}" ` +
    `style="position:absolute;top:0;left:0;height:10%;transition:opacity ${durasi(200)}ms"><b class="flex-shrink-0 text-nowrap angka ps-3" style="width:5.2em">${tanggal(b.tanggal, { day: "2-digit", month: "short" })}</b>` +
    `<span class="flex-shrink-0 border border-white border-opacity-25" style="height:68%;width:${.42 * meja.tinggi[id]}%;border-radius:6px;background:${suhu(meja.tinggi[id] / 100)}"></span><span class="text-truncate fw-normal">${aman(b.judul)}</span></button>`).join("") +
    ids.map(() => `<i class="position-absolute start-0 bg-white rounded-pill" style="width:5px;z-index:2;transition:top ${durasi(300)}ms,height ${durasi(300)}ms,opacity ${durasi(300)}ms"></i>`).join("");
  mejaTuju = 0;
  gambarMeja(mejaT);
  lukis($("stabil"), gambarStabil);
  saatTerlihat($("stabil"), el => tarik(el, 300));
  if (!tanpaGerak.matches) saatTerlihat($("meja"), () => mejaT || putarMeja.nyalakan(900));
}

const ALAS = "color-mix(in srgb, var(--bs-permukaan) 55%, var(--bs-body-bg))";   // sewarna kacanya, supaya baris di belakangnya tertutup

// t = banyaknya penggabungan yang sudah berjalan, boleh pecahan: 2,5 berarti penggabungan ketiga baru separuh jalan.
function gambarMeja(t) {
  const { langkah, jalur } = meja[pilih("meja")];
  mejaT = batasi(t, 0, langkah.length);
  const ke = Math.ceil(mejaT), l = langkah[ke - 1], u = mejaT % 1, isi = $("meja").children;
  meja.data.forEach((_, id) => {
    const singgah = jalur.get(id), k = singgah.findLastIndex(s => s.m <= mejaT), dari = singgah[k], ke2 = singgah[k + 1], kini = u > 0 && l.urutan.includes(id);
    const kanan = kini && dari.pos >= l.mid;   // yang dari bagian kanan menepi sebentar dan lewat di depan, supaya judulnya tetap terbaca
    const y = dari.pos + (kini ? (ke2.pos - dari.pos) * halus(u) : 0), x = kanan ? 26 * Math.sin(Math.PI * u) : 0;
    isi[id].style.transform = `translate(${x}px,${100 * y}%)`;
    Object.assign(isi[id].style, { zIndex: kanan ? 1 : 0, backgroundColor: kanan ? ALAS : "", boxShadow: kanan ? `${-x}px 0 ${ALAS}` : "" });
    isi[id].style.opacity = mejaIkut === null || id === mejaIkut ? 1 : .3;
    isi[id].setAttribute("aria-pressed", id === mejaIkut);
  });
  // Garis tegak di tepi kiri = bagian yang sudah berurutan. Garisnya memanjang setiap kali dua bagian digabung.
  const bagian = [];
  for (const s of langkah.slice(0, ke)) for (let i = s.lo; i < s.hi; i++) bagian[i] = s;
  [...isi].slice(10).forEach((garis, i) => {
    const s = bagian[i], pertama = !s || s.lo === i;
    Object.assign(garis.style, { top: `calc(${10 * i}% + 5px)`, height: `calc(${10 * (s ? s.hi - s.lo : 1)}% - 10px)`, opacity: pertama ? (s === l && l ? 1 : .3) : 0 });
  });
  const deret = (dari, sampai) => sampai - dari === 1 ? `baris ${sampai}` : `baris ${dari + 1}–${sampai}`;
  $("mejaTeks").textContent = !l ? "Satu batang adalah satu berita: makin panjang dan makin merah, makin baru."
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

// Batang di kiri = urutan awal, di kanan = urutan akhir. Garis yang tebal menghubungkan dua berita yang tanggalnya sama.
function gambarStabil(W, H) {
  const jarak = (H - 40) / 9.5, tebal = .8 * jarak, Y = pos => 30 + jarak * (pos + .5), L = .3 * W;
  const teks = (x, y, isi, warna = "var(--bs-secondary-color)") => `<text x="${x}" y="${y}" font-size="0.8125rem" fill="${warna}">${isi}</text>`;
  const garis = meja.data.map((b, id) => {
    const r = .30 + .70 * meja.tinggi[id] / 100, kembar = meja.data.some(c => c !== b && c.tanggal === b.tanggal), a = Y(id), z = Y(meja.akhir.indexOf(id));
    const batang = (x, y) => `<rect x="${x}" y="${y - tebal / 2}" width="${L * r}" height="${tebal}" fill="${suhu(r)}"/>` + (kembar ? `<text x="${x + 8}" y="${y + 4.5}" font-size="0.75rem" font-weight="700" fill="${tinta(r)}">${tanggal(b.tanggal, { day: "numeric", month: "short" })}</text>` : "");
    return [kembar, `<path d="M${L * r + 6} ${a}H${L + 6}C${W / 2} ${a} ${W / 2} ${z} ${W - L - 6} ${z}" fill="none" stroke="${suhu(r, kembar ? 1 : .35)}" stroke-width="${kembar ? 5 : 2}"/>${batang(0, a)}${batang(W - L, z)}`];
  }).sort((x, y) => x[0] - y[0]);   // yang tebal digambar terakhir
  $("stabil").innerHTML = `<svg width="${W}" height="${H}" class="d-block" aria-hidden="true">${teks(0, 13, "Sebelum")}${teks(W - L, 13, "Sesudah")}${garis.map(g => g[1]).join("")}</svg>`;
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
  tinggiHari.length ? tumbuhHari() : saatTerlihat($("sebaran"), tumbuhHari);
}

const nilaiHari = h => kataHari ? h.cocok : h.jumlah;

// Satu batang = satu hari. Saat katanya diganti, tinggi batangnya berubah dari yang lama ke yang baru.
let tinggiHari = [], hentiHari = () => {};

const puncakHari = H => H - 84;   // tinggi batang yang penuh: di atasnya tulisan tanggal, di bawahnya nama bulan

function gambarSebaran(W, H) {
  const dasar = H - 30, penuh = puncakHari(H), n = hari.length, maks = Math.max(...hari.map(nilaiHari), 1), jarak = (W - 20) / (n - 1), X = i => 10 + i * jarak;   // sejajar dengan pusat tombol penggeser di bawahnya
  const teks = (x, y, isi, jangkar) => `<text x="${x}" y="${y}" font-size="0.875rem" text-anchor="${jangkar}" fill="var(--bs-secondary-color)">${isi}</text>`;
  $("sebaran").innerHTML = `<svg width="${W}" height="${H}" class="d-block overflow-visible angka" aria-hidden="true">` +
    tik(maks, 4).slice(1).map(v => `<path d="M0 ${dasar - penuh * v / maks}H${W}" stroke="var(--bs-border-color)"/>` + teks(-10, dasar + 5 - penuh * v / maks, angka(v), "end")).join("") +
    `<g stroke="var(--bs-white)" stroke-opacity=".28" stroke-width=".8">${hari.map((_, i) => `<rect x="${X(i) - jarak / 2}" width="${Math.max(jarak - 1.5, 1)}"/>`).join("")}</g>` +
    hari.map((h, i) => new Date(h.tanggal * 1000).getUTCDate() === 1 ? teks(X(i), H - 6, tanggal(h.tanggal, { month: "short" }), "start") : "").join("") +
    `<path d="M0 ${dasar}H${W}" stroke="var(--bs-body-color)" stroke-width="2"/><text data-label font-size="1rem" font-weight="700" stroke="var(--bs-body-bg)" stroke-width="5" stroke-linejoin="round" paint-order="stroke" fill="var(--bs-body-color)"/></svg>`;
  tunjukHari(hariKe);
}

function tumbuhHari() {
  const maks = Math.max(...hari.map(nilaiHari), 1), tuju = hari.map(h => nilaiHari(h) / maks), dari = tinggiHari.length ? tinggiHari : tuju.map(() => 0);
  hentiHari();
  hentiHari = jalankan(durasi(700), t => { tinggiHari = campur(dari, tuju, 1 - (1 - t) ** 3); lukisHari(); });
}

function lukisHari() {
  const svg = $("sebaran").firstElementChild, W = svg.width.baseVal.value, H = svg.height.baseVal.value, dasar = H - 30, penuh = puncakHari(H), n = hari.length, x = 10 + hariKe * (W - 20) / (n - 1), h = hari[hariKe], label = svg.querySelector("[data-label]");
  [...svg.querySelectorAll("rect")].forEach((b, i) => {
    const t = penuh * (tinggiHari[i] ?? 0);
    b.setAttribute("y", dasar - t);
    b.setAttribute("height", t);
    b.setAttribute("fill", i === hariKe ? "var(--bs-body-color)" : suhu(i / (n - 1)));
  });
  label.textContent = `${tanggal(h.tanggal, { day: "numeric", month: "short" })}: ${angka(nilaiHari(h))} judul`;
  label.setAttribute("text-anchor", x < 90 ? "start" : x > W - 90 ? "end" : "middle");
  label.setAttribute("x", batasi(x, 2, W - 2));
  label.setAttribute("y", dasar - 10 - penuh * (tinggiHari[hariKe] ?? 0));
}

function tunjukHari(i) {
  hariKe = i;
  const h = hari[i], total = hari.reduce((t, x) => t + x.cocok, 0);
  lukisHari();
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

// Warna satu berita mengikuti panjang batangnya. Untuk kata kunci, hanya judul yang memuatnya yang berwarna.
const warnaBerita = (id, pekat = 1) => sim.key === "kata" && !sim.data[id].skor ? `rgba(var(--bs-secondary-rgb),${.45 * pekat})` : suhu(sim.tinggi[id] / 100, pekat);
const kotakWarna = id => `<span class="d-inline-block flex-shrink-0 align-self-stretch" style="width:8px;background:${warnaBerita(id)}" aria-hidden="true"></span>`;

// Data yang ditunjuk: menurut letak mendatarnya, atau menurut sudutnya kalau gambarnya melingkar.
function dataDi(e, wadah, urutan, melingkar) {
  const k = wadah.getBoundingClientRect(), x = e.clientX - k.left, y = e.clientY - k.top, n = urutan.length;
  const bagian = melingkar ? (Math.atan2(y - k.height / 2, x - k.width / 2) / (2 * Math.PI) + 1.25) % 1 : x / k.width;
  return urutan[batasi(Math.floor(bagian * n), 0, n - 1)];
}

const label = b => sim.key === "tanggal" ? tgl(b) : (b.skor ? "✓ " : "") + (b.judul.match(/[\p{L}\p{N}]/u)?.[0] ?? "").toUpperCase();

// Dipanggil setiap pengaturan berubah, jadi tidak perlu tombol "mulai".
async function muat() {
  putarProses.berhenti();
  batal.abort();
  batal = new AbortController();
  const nomor = ++permintaan, { signal } = batal;
  const key = pilih("key"), cari = $("cari").value, kondisi = pilih("kondisi");
  try {
    const n = +$("n").value;
    const kirim = ukur => minta("/api/simulasi", { method: "POST", signal, body: JSON.stringify({ n, key, kondisi, cari, ukur }) });
    const jawab = await kirim(false);
    if (nomor !== permintaan) return;
    sim = { ...jawab, key, cari, keadaan: {} };
    for (const a of ALGO) sim.keadaan[a] = susunKeadaan(sim[a], sim.data.length);
    sim.total = Math.max(...ALGO.map(a => sim[a].langkah.length));
    $("geser").max = sim.total;
    langkah = 0;
    ikut = ditunjuk = null;
    pratinjau(kondisi);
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

function pratinjau(kondisi) {
  const wadah = $("miniBar"), n = sim.data.length, cocok = sim.data.filter(b => b.skor).length;
  if (wadah.children.length !== n) {
    isiBatang(wadah, n, durasi(500) + "ms");
    [...wadah.children].forEach((el, pos) => Object.assign(el.style, { transform: `translateX(${100 * pos}%)`, height: 0 }));
    void wadah.offsetWidth;
  }
  sim.tinggi.forEach((t, id) => wadah.children[id].style.height = 4 + .95 * t + "%");
  bacaMini();
  $("ringkasData").textContent = `${n} judul`;
  $("cuplikan").innerHTML = sim.data.slice(0, 5).map(b => `<li class="d-flex gap-2 border-bottom py-1">${kotakWarna(b.id)}<div class="overflow-hidden py-1">${barisJudul(b)}</div></li>`).join("");
  const cari = sim.cari.trim();
  $("infoCocok").textContent = !cari ? "Belum ada kata kunci, jadi urutannya murni A–Z."
    : cocok ? `${cocok} dari ${n} judul di sampel ini memuat “${sim.cari}”.`
    : `Tidak ada judul di sampel ini yang memuat “${sim.cari}”, jadi urutannya murni A–Z. Tambah jumlah data atau pakai kata yang lebih umum.`;
  const awal = { acak: "acak", terurut: "yang sudah terurut", terbalik: "yang urutannya terbalik" }[kondisi];
  const menurut = { tanggal: "tanggal publikasi", kata: cari ? `kata kunci “${sim.cari}”` : "abjad A–Z" }[sim.key];
  for (const el of $$("[data-ringkas]")) el.textContent = `${n} judul berita ${awal}, diurutkan menurut ${menurut}.`;
}

// Lebarnya cukup untuk label terpanjang, supaya semua judul mulai di garis yang sama.
const kolomLabel = b => `<b class="flex-shrink-0 text-nowrap angka" style="min-width:${sim.key === "tanggal" ? 6 : 2.1}em">${label(b)}</b>`;
const barisJudul = b => `<span class="d-flex gap-2">${kolomLabel(b)}<span class="text-truncate" title="${aman(b.judul)}">${aman(b.judul)}</span></span>`;

function bacaMini(id) {
  [...$("miniBar").children].forEach((el, i) => el.firstElementChild.style.backgroundColor = i === id ? "var(--bs-body-color)" : warnaBerita(i));
  $("bacaMini").textContent = id === undefined ? "Tunjuk satu batang untuk membaca judulnya." : `Posisi ${id + 1}, ${label(sim.data[id])}: ${sim.data[id].judul}`;
}

// ---------- Proses ----------
let langkah = 0;
let ditunjuk = null;   // pertemuan yang sedang ditunjuk di peta: { a, ke }

// Warna penanda di bawah batang yang sedang digabung.
const ASAL = { kiri: "var(--bs-body-color)", kanan: "var(--bs-info)" };
const BELUM_DIGABUNG = .65;
const contohAsal = asal => `<span class="d-inline-block flex-shrink-0 align-middle me-2" style="width:18px;height:6px;background:${ASAL[asal]}" aria-hidden="true"></span>`;

function buatPanggung() {
  const n = sim.data.length, skala = pekat => `<span class="d-inline-block align-middle me-2" style="width:44px;height:12px;background:linear-gradient(90deg,${[0, .25, .5, .75, 1].map(r => suhu(r, pekat))})" aria-hidden="true"></span>`;
  const arti = {
    tanggal: "Panjang dan warna batang adalah tanggal publikasi: makin panjang dan makin merah, makin baru.",
    kata: "Panjang batang adalah urutan akhirnya. Judul yang memuat kata kunci berwarna dan paling panjang, lalu judul lainnya, masing-masing urut abjad A–Z.",
  }[sim.key];
  for (const el of $$("[data-arti]")) el.textContent = arti;
  for (const a of ALGO) {
    isiBatang($("batang-" + a), n, "var(--gerak)");
    // Di bawah tiap batang ada penanda asalnya, yang ikut berpindah bersama batangnya.
    for (const b of $("batang-" + a).children) b.insertAdjacentHTML("beforeend", `<i style="position:absolute;top:100%;left:0;right:0;height:7px;margin-top:4px;transition:background-color var(--gerak)"></i>`);
    $("legenda-" + a).innerHTML = `<li>${skala(BELUM_DIGABUNG)}Belum digabung</li><li>${skala(1)}Sudah digabung</li><li>${contohAsal("kiri")}Dari kiri</li><li>${contohAsal("kanan")}Dari kanan</li>`;
    gambarPeta(a);
  }
}

// Peta penggabungan: satu baris = satu tingkat, satu blok = satu penggabungan selebar data yang digabung, dan warnanya isi blok itu.
// Baris terbawah adalah urutan awal, jadi makin ke atas warnanya makin berurutan.
function gambarPeta(a) {
  const semua = sim[a].langkah, n = sim.data.length, maks = Math.max(...semua.map(l => l.tingkat)), tinggi = 14;
  const warna = ids => `linear-gradient(90deg,${ids.map((id, i) => `${warnaBerita(id)} ${100 * i / ids.length}% ${100 * (i + 1) / ids.length}%`)})`;
  $("peta-" + a).style.height = 17 * (maks + 1) - 3 + "px";
  $("peta-" + a).innerHTML = `<div class="position-absolute bottom-0 w-100" style="height:${tinggi}px;opacity:${BELUM_DIGABUNG};background:${warna(sim.data.map(b => b.id))}"></div>` + semua.map((l, i) =>
    `<button type="button" tabindex="-1" data-ke="${i + 1}" class="btn border-0 p-0 position-absolute rounded-0 bg-secondary-subtle" aria-label="Langkah ${i + 1}: gabung posisi ${l.lo + 1} sampai ${l.hi}" ` +
    `style="height:${tinggi}px;bottom:${17 * (a === "iteratif" ? l.tingkat : maks - l.tingkat + 1)}px;left:${100 * l.lo / n}%;width:calc(${100 * (l.hi - l.lo) / n}% - 2px)">` +
    `<span class="d-block h-100" style="pointer-events:none;background:${warna(l.urutan)};transition:clip-path var(--gerak)"></span></button>`).join("");
  warnaiPeta(a);
}

function warnaiPeta(a) {
  const kini = Math.min(langkah, sim[a].langkah.length), tunjuk = ditunjuk?.a === a && ditunjuk.ke;
  $("peta-" + a).querySelectorAll("button").forEach((b, i) => {
    b.firstElementChild.style.clipPath = i < kini ? "inset(0)" : "inset(0 100% 0 0)";   // terisi dari kiri ke kanan saat digabung
    b.style.outline = i + 1 === tunjuk || i + 1 === kini && langkah < sim.total ? "2px solid var(--bs-body-color)" : "";
    b.style.zIndex = b.style.outline ? 1 : "";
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
    const { urutan, sudah, sisi, l } = semua[i], habis = i === semua.length - 1, batang = $("batang-" + a).children;
    urutan.forEach((id, pos) => {
      const el = batang[id], isi = 4 + .95 * sim.tinggi[id], [warna, asal] = el.children;
      el.style.height = bundar ? `calc((50cqh - 4px) * ${.0065 * isi})` : isi + "%";
      el.style.transform = bundar ? `translate(calc(50cqw - 50%),-50cqh) rotate(${360 * (pos + .5) / n}deg) translateY(calc((50cqh - 4px) * -.34))` : `translate(${100 * pos}%,0px) rotate(0deg) translateY(0px)`;
      warna.style.backgroundColor = id === ikut ? "var(--bs-body-color)" : warnaBerita(id, sudah[pos] ? 1 : BELUM_DIGABUNG);
      asal.style.backgroundColor = habis ? "transparent" : ASAL[sisi[pos]] ?? "transparent";
    });
    $("batang-" + a).style.setProperty("--bs-border-color", bundar ? "transparent" : "var(--bs-body-color)");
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
  for (const el of $$("[data-peta]")) el.classList.toggle("d-none", melingkar());   // lingkarannya memakai tempat peta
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
  const daftar = (ids, asal) => ids.slice(0, 8).map((id, i) =>
    `<li class="d-flex align-items-center gap-2 py-1 border-bottom">${kotakWarna(id)}${contohAsal(asal(i))}<div class="overflow-hidden py-1">${barisJudul(sim.data[id])}</div></li>`
  ).join("") + (ids.length > 8 ? `<li class="small pt-2">dan ${ids.length - 8} judul lagi</li>` : "");
  $("daftarKiri").innerHTML = daftar(kiri, () => "kiri");
  $("daftarKanan").innerHTML = daftar(kanan, () => "kanan");
  $("daftarGabung").innerHTML = daftar(l.urutan, i => sisi[l.lo + i]);
}

const putarProses = pemutar($("putar"), {
  siap: () => sim, habis: () => langkah >= sim.total, jeda: () => +$("speed").value,
  ulang: () => { langkah = 0; gambar(); },
  maju: () => { langkah++; gambar(); if (langkah >= sim.total) gelombang(); },
});

// Satu gelombang dari kiri ke kanan menandai data yang sudah terurut.
function gelombang() {
  if (tanpaGerak.matches) return;
  for (const a of ALGO) sim.keadaan[a].at(-1).urutan.forEach((id, pos) =>
    $("batang-" + a).children[id].animate([{ transform: "none" }, { transform: "translateY(-10px)" }, { transform: "none" }],
      { duration: 450, delay: 700 * pos / sim.data.length, composite: "add", easing: "ease-in-out" }));
}

// Layar penuh untuk presentasi: tab dan alamat browser disembunyikan.
function aturPenuh() {
  const penuh = !!document.fullscreenElement;
  $("penuh").ariaLabel = $("penuh").title = penuh ? "Keluar dari layar penuh" : "Layar penuh";
  $("penuh").querySelector("use").setAttribute("href", penuh ? "#i-keluar" : "#i-penuh");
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
  try { deret = new Uint32Array(await minta("/api/laut")); } catch (e) { tampilPesan(e.message); return; }
  const n = deret[0], ambil = banyak => deret.subarray(i, i += banyak), awal = ambil(n);
  const semua = Object.fromEntries(ALGO.map(a => {
    const gabung = [];
    do { const [lo, hi] = ambil(2); gabung.push({ lo, isi: ambil(hi - lo) }); } while (gabung.at(-1).isi.length < n);
    return [a, { gabung, isi: new Uint32Array(n), kerja: gabung.reduce((t, g) => t + g.isi.length, 0) }];
  }));
  laut = { n, awal, ...semua };
  lukis($("laut"), W => {
    const kanvas = $("laut"), skala = Math.min(devicePixelRatio, 1.5);
    kanvas.width = Math.round(W * skala);
    kanvas.height = 2 * Math.round(kanvas.clientHeight * skala / 2);
    laut.gambar = kanvas.getContext("2d").createImageData(kanvas.width, kanvas.height);
    gambarLaut(lautT);
  });
  if (!tanpaGerak.matches) saatTerlihat($("laut"), () => hentiLaut || lautT || putarLaut());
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
  const piksel = new Uint32Array(gambar.data.buffer), D = H + 2, banyak = new Uint16Array(W * D), [isiKolom, jumlah, kuadrat] = [0, 1, 2].map(() => new Float64Array(W));
  const keadaan = ALGO.map((a, s) => {
    const { isi, ujung, sampai, terbesar } = isiLaut(a, t);
    let ikut = -1;
    for (const larik of [banyak, isiKolom, jumlah, kuadrat]) larik.fill(0);
    for (let p = 0; p < n; p++) {   // banyaknya judul di tiap piksel
      const x = Math.floor(p * W / n), r = isi[p] / n;
      banyak[x * D + Math.floor(r * H)]++;
      isiKolom[x]++;
      jumlah[x] += r;
      kuadrat[x] += r * r;
      if (isi[p] === lautIkut) ikut = p;
    }
    for (let x = 0; x < W; x++) {
      // Simpangan baku nilai acak merata adalah 0,289. Makin dekat ke sana, makin netral warnanya.
      const rata = jumlah[x] / isiKolom[x], acak = Math.min(Math.sqrt(Math.max(kuadrat[x] / isiKolom[x] - rata * rata, 0)) / .289, 1);
      const batang = leburWarna(SUHU[Math.min(Math.floor(rata * 256), 255)], NETRAL, acak), samar = x * n / W < sampai ? 235 - 145 * acak : 60;   // yang belum pernah digabung masih samar
      let atas = 0;
      for (let y = H - 1, i = x * D + y; y >= 0; y--, i--) {   // dari ujung ke garis tengah: makin banyak judul yang lebih jauh, makin pekat
        atas += banyak[i];
        const butir = pekat * (banyak[i] + banyak[i + 1] + banyak[i + 2]);
        piksel[(s ? H + y : H - 1 - y) * W + x] = butir > 120 ? SUHU[Math.floor(y / H * 256)] | Math.min(butir, 255) << 24 : batang | Math.min(samar * atas * W / n + butir, 255) << 24;
      }
    }
    return { ujung, terbesar, ikut };
  });
  pena.putImageData(gambar, 0, 0);
  pena.fillStyle = warnaTema("body-color");
  pena.fillRect(0, H - skala, W, 2 * skala);
  keadaan.forEach(({ ujung, terbesar, ikut }, s) => {
    const a = ALGO[s], arah = s ? 1 : -1;
    if (ikut >= 0) pena.fillRect(ikut * W / n - 2 * skala, H, 4 * skala, arah * Math.max(lautIkut * H / n, 6 * skala));   // judul yang ditandai: satu batang putih
    if (t < 1) pena.fillRect(ujung * W / n - skala, H, 2 * skala, arah * H);   // letak yang sedang digabung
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
  $("lautBulan").innerHTML = Object.entries(bulan).map(([nama, jumlah]) => `<span class="position-relative" style="width:${100 * jumlah / laut.n}%;border-left:1px solid rgba(var(--bs-white-rgb),.6)"><span class="position-absolute bottom-50 end-0 mb-1 me-1 rounded-2 bg-body bg-opacity-75 px-2">${nama}</span></span>`).join("");
  try {
    msLaut = (await minta("/api/run?" + new URLSearchParams({ n: laut.n, algo: "both", key: "tanggal", kondisi: "acak" }))).hasil.map(h => h.ms);
    gambarLaut(lautT);
  } catch (e) { msLaut = null; tampilPesan(e.message); }   // diminta lagi pada gambar berikutnya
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
    return `<li class="list-group-item border-0 ${garis} p-0" style="border-left:8px solid ${warnaBerita(id)}!important" data-id="${id}"><button type="button" tabindex="-1" class="btn w-100 text-start fw-normal d-flex gap-3 px-2 rounded-2" ` +
      `style="--bs-btn-focus-box-shadow:inset 0 0 0 2px var(--bs-body-color),inset 0 0 0 4px var(--bs-body-bg)">` +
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
    b.classList.toggle("btn-light", sama);
    b.setAttribute("aria-pressed", sama);
  }
}

// Urutan ID setelah tiap putaran (iteratif) atau setelah tiap kedalaman selesai (rekursif).
function kolomJalan(a, semua, awal) {
  const maks = Math.max(...semua.map(l => l.tingkat)), kolom = [awal], nama = ["Awal"];
  for (let t = 1; t <= maks; t++) {
    const tingkat = a === "iteratif" ? t : maks - t + 1, urutan = kolom.at(-1).slice();
    for (const l of semua) if (l.tingkat === tingkat) urutan.splice(l.lo, l.urutan.length, ...l.urutan);
    kolom.push(urutan);
    nama.push(t === maks ? "Akhir" : a === "iteratif" ? `blok ${2 ** t}` : `tingkat ${tingkat}`);
  }
  return { nama, posisi: kolom.map(urutan => { const p = []; urutan.forEach((id, pos) => p[id] = pos); return p; }) };
}

let jalan = null;   // ukuran grafik perjalanan yang sedang tampil

function gambarJalan(W, H) {
  const a = pilih("jalan"), n = sim.data.length, { nama, posisi } = kolomJalan(a, sim[a].langkah, sim.data.map(b => b.id));
  const atas = 28, K = nama.length, akhir = posisi.at(-1);
  const X = k => 8 + k * (W - 16) / (K - 1), Y = pos => atas + (pos + .5) * (H - atas) / n;
  const jalur = id => posisi.map((p, k) => k ? `C${(X(k - 1) + X(k)) / 2} ${Y(posisi[k - 1][id])} ${(X(k - 1) + X(k)) / 2} ${Y(p[id])} ${X(k)} ${Y(p[id])}` : `M${X(0)} ${Y(p[id])}`).join("");
  jalan = { posisi, Y, K, W, jalur };
  const jarang = K > 1 && (W - 16) / (K - 1) < 62;   // label kolom yang bertumpuk dilewati
  $("jalanan").innerHTML = `<svg width="${W}" height="${H}" class="d-block" aria-hidden="true">` +
    nama.map((s, k) => `<line x1="${X(k)}" x2="${X(k)}" y1="${atas - 6}" y2="${H}" stroke="var(--bs-border-color)"/>` +
      (jarang && k % 2 && k < K - 1 || jarang && k === K - 2 ? "" : `<text x="${X(k)}" y="14" font-size="0.75rem" fill="var(--bs-secondary-color)" text-anchor="${k ? k === K - 1 ? "end" : "middle" : "start"}">${s}</text>`)).join("") +
    `<g data-semua fill="none" stroke-width="${n > 90 ? 1.75 : 3}" style="transition:opacity ${durasi(150)}ms">` +
    sim.data.map(b => b.id).sort((x, y) => akhir[y] - akhir[x]).map(id => `<path d="${jalur(id)}" stroke="${warnaBerita(id)}"/>`).join("") + `</g><g data-sorot></g></svg>`;
  $("jalanan").setAttribute("aria-label", `Grafik perjalanan ${n} judul selama ${NAMA[a]} berjalan. Isinya sama dengan daftar judul.`);
  $("jalanan").style.cursor = "pointer";
  sorotJalan();
}

function sorotJalan(id = ikut) {
  if (!jalan || !$("jalanan").firstElementChild) return;
  const { posisi, jalur } = jalan, ada = id !== null;
  $("jalanan").querySelector("[data-semua]").style.opacity = ada ? .3 : 1;
  $("jalanan").querySelector("[data-sorot]").innerHTML = !ada ? "" :
    `<path d="${jalur(id)}" fill="none" stroke="var(--bs-body-bg)" stroke-width="9"/><path d="${jalur(id)}" fill="none" stroke="var(--bs-body-color)" stroke-width="5"/>`;
  $("bacaJalan").textContent = ada
    ? `${label(sim.data[id])}: “${sim.data[id].judul}” berpindah dari posisi ${posisi[0][id] + 1} ke ${posisi.at(-1)[id] + 1}.`
    : { tanggal: "Biru adalah berita paling lama, merah paling baru.", kata: "Garis berwarna adalah judul yang memuat kata kunci; semuanya naik ke atas." }[sim.key];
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

const angkaBatang = (teks, isi, a) => `${teks}<div class="pt-1 pb-2">${batangDatar(isi, a)}</div>`;

function ringkasan() {
  const baris = (judul, isi) => `<tr><th scope="row">${judul}</th>${ALGO.map(a => `<td class="text-end">${isi(a)}</td>`).join("")}</tr>`;
  const banding = (nilai, tulis) => a => angkaBatang(tulis(nilai(a)), 100 * nilai(a) / Math.max(...ALGO.map(nilai)), a);
  $("ringkas").innerHTML =
    `<thead><tr><th scope="col" style="width:40%">Ukuran</th>${ALGO.map(a => `<th scope="col" class="text-end">${lambang(a)}</th>`).join("")}</tr></thead><tbody>` +
    baris("Waktu (ms)", ALGO.every(a => sim[a].ms) ? banding(a => sim[a].ms, teksMs) : a => angkaBatang("sedang diukur", 0, a)) +
    baris("Perbandingan", banding(a => sim[a].perbandingan, angka)) +
    baris("Kedalaman call stack", a => sim[a].kedalaman) +
    baris("Elemen tmp terpakai", () => angka(sim.buffer)) +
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
let ukuranUji = [];       // semua ukuran pada pengukuran ini, supaya tempat batangnya tidak bergeser selama mengukur
let panelUji = [];        // satu grafik per panel: { judul, ket, seri: [{ nama, isi: warna batang, warna, tebal, putus, kond, ambil(r) }], ada: baris lengkap, teori: ms per baris }
let sorotUji = 0;         // ukuran yang sedang dibaca, dipakai bersama oleh semua grafik
let hentikan = null;      // AbortController selama pengukuran berjalan

const nilaiMs = (r, kond, algo) => r.kondisi[kond].hasil.find(h => h.algoritma === algo).ms;

function susunPanel(algoUji) {
  if (algoUji.length === 2)
    return KONDISI.map(k => ({
      judul: k.nama, ket: k.ket, ada: [], teori: [],
      // Garis iteratif lebih tebal agar tetap terlihat saat tertutup garis rekursif.
      seri: algoUji.map((a, i) => ({ nama: NAMA[a], isi: `var(--bs-${a})`, warna: a, tebal: i ? 2 : 6, kond: k.id, ambil: r => nilaiMs(r, k.id, a) })),
    }));
  // Satu algoritma: satu warna dari muda ke tua untuk batang, garis utuh dan putus-putus untuk garis.
  const a = algoUji[0], tua = persen => `color-mix(in srgb, var(--bs-${a}) ${persen}%, var(--bs-body-bg))`;
  const gaya = [[a, "", `var(--bs-${a}-text-emphasis)`], [a + "-text-emphasis", "", tua(100)], [a + "-text-emphasis", "garis", tua(76)], [a, "garis", tua(54)]];
  return [{
    judul: NAMA[a], ket: "empat kondisi data", ada: [], teori: [],
    seri: KONDISI.map((k, i) => ({ nama: k.nama, warna: gaya[i][0], putus: gaya[i][1], isi: gaya[i][2], tebal: 2, kond: k.id, ambil: r => nilaiMs(r, k.id, a) })),
  }];
}

const lamaSisa = ms => ms < 60000 ? `${Math.max(1, Math.round(ms / 1000))} detik` : `${angka(ms / 60000, 1)} menit`;

const tulisTombol = teks => { for (const b of $$("[data-ukur]")) b.textContent = teks; };
const tulisStatus = teks => { for (const p of $$("[data-status]")) p.textContent = teks; };

async function ukurRentang() {
  hentikan = new AbortController();
  const { signal } = hentikan;
  tulisTombol("Hentikan");
  $("samudra").classList.add("mengukur");
  try {
    const sizes = await minta("/api/ukuran?" + new URLSearchParams({ daftar: $("sizes").value }), { signal });
    if (!sizes.length) { tulisStatus("Isi minimal satu ukuran, misalnya 1000."); return; }
    const pilihan = pilih("algoUji"), algoUji = pilihan === "both" ? ALGO : [pilihan];
    const umum = { algo: pilihan, key: pilih("key"), cari: $("cari").value };
    const total = sizes.length * KONDISI.length;
    let selesai = 0;
    rows = [];
    ukuranUji = sizes;
    sorotUji = 0;
    panelUji = susunPanel(algoUji);
    $("putusan").textContent = "";
    $("kemajuan").style.width = 0;
    $("kemajuan").classList.add("progress-bar-animated");
    susunHasilUji(algoUji);
    // Bagian ini baru saja memanjang tanpa digulir. Scrollspy tidak menyadarinya, jadi menu aktifnya dihitung dari awal.
    bootstrap.ScrollSpy.getInstance(document.body).dispose();
    new bootstrap.ScrollSpy(document.body);
    for (const n of sizes) {
      const baris = { n, kondisi: {} };
      rows.push(baris);
      for (const k of KONDISI) {
        const mulai = performance.now();
        if (!selesai) tulisStatus(`Mengukur ${angka(n)} data, ${k.nama.toLowerCase()} (1 dari ${total}).`);
        const jawab = await minta("/api/run?" + new URLSearchParams({ n, ...umum, kondisi: k.id }), { signal });
        baris.kondisi[k.id] = jawab;
        selesai++;
        $("kemajuan").style.width = 100 * selesai / total + "%";
        $("kemajuan").parentElement.setAttribute("aria-valuenow", Math.round(100 * selesai / total));
        tulisStatus(`${selesai} dari ${total} pengukuran selesai, terakhir ${angka(n)} data (${k.nama.toLowerCase()}). Sisa sekitar ${lamaSisa((performance.now() - mulai) * (total - selesai))}.`);
        tambahBaris(n, k.id, jawab);
        await hitungTeori(signal);
        gambarUji();
      }
    }
    tulisStatus("Selesai. Selisih beberapa persen wajar berubah tiap percobaan.");
  } catch (e) {
    tulisStatus(e.name === "AbortError" ? "Dihentikan. Hasil yang sudah terukur tetap ditampilkan." : "Gagal mengukur: " + e.message);
  } finally {
    hentikan = null;
    tulisTombol("Ukur lagi");
    $("samudra").classList.remove("mengukur");
    $("kemajuan").classList.remove("progress-bar-animated");
    if (panelUji.length) gambarUji();   // kalau dihentikan, tempat untuk ukuran yang belum diukur dihapus
  }
}

// Selisih waktu tiap kondisi: batang ke kiri berarti iteratif lebih cepat, ke kanan rekursif.
const susunSelisih = () => `<div class="d-flex justify-content-between small fw-semibold" style="margin-left:7rem">${ALGO.map(a => `<span>${lambang(a)}<span class="d-none d-sm-inline"> lebih cepat</span></span>`).join("")}</div><div class="position-relative">` +
  KONDISI.map(k => `<div class="d-flex align-items-center small" data-selisih="${k.id}"><span style="width:7rem">${k.nama}</span><div class="position-relative flex-fill" style="height:1.6rem">` +
    `<div class="position-absolute" style="left:50%;width:0;top:3px;bottom:3px;transition:left ${durasi(400)}ms,width ${durasi(400)}ms"></div>` +
    `<b class="position-absolute top-50 translate-middle-y angka"></b></div></div>`).join("") +
  `<div class="position-absolute top-0 bottom-0 bg-white" style="width:2px;left:calc(50% + 3.5rem - 1px)"></div></div>` +
  `<div class="d-flex justify-content-between small angka" style="margin-left:7rem"><span data-skala></span><span>0</span><span data-skala></span></div>`;

function gambarSelisih(r) {
  const maks = 10 * Math.ceil(Math.max(10, ...KONDISI.map(k => r.kondisi[k.id].selisih)) / 10);
  for (const baris of $$("[data-selisih]")) {
    const { pemenang, selisih } = r.kondisi[baris.dataset.selisih], [batang, teks] = baris.lastElementChild.children;
    const lebar = 50 * selisih / maks, kiri = pemenang === "iteratif";
    Object.assign(batang.style, { left: 50 - (kiri ? lebar : 0) + "%", width: lebar + "%", background: `var(--bs-${pemenang || "secondary"})` });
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

// Kerangka grafik dan tabel. Isinya menyusul tiap pengukuran selesai.
function susunHasilUji(algoUji) {
  $("selisih").hidden = algoUji.length === 1;
  $("selisih").innerHTML = algoUji.length === 1 ? "" : susunSelisih();
  $("grafikUji").innerHTML = panelUji.map((p, i) => `<div class="${panelUji.length > 1 ? "col-lg-3" : "col-12"} d-flex flex-column"><article class="kaca flex-fill d-flex flex-column px-3 py-3">` +
    `<h3 class="h4 mb-1">${p.judul}</h3><p class="small mb-2">${p.ket}, dalam ms</p>` +
    `<div data-grafik="${i}" class="luwes" role="img" aria-label="Grafik running time ${p.judul}, ${p.ket}. Angkanya ada di tabel."></div>` +
    p.seri.map(s => `<div class="d-flex align-items-center small mt-1" data-seri><span class="text-nowrap" style="width:${panelUji.length > 1 ? 5.75 : 8.5}rem"><span></span>${s.nama}</span>` +
      `<div class="flex-fill">${batangDatar(0, s.warna)}</div>` +
      `<span class="angka fw-semibold text-end text-nowrap" style="width:6.75rem" data-nilai></span></div>`).join("") +
    `<p class="small mt-2 mb-0 fw-semibold" data-ket></p></article></div>`).join("");
  $("tabUji").innerHTML = KONDISI.map(k => `<li class="nav-item" role="presentation"><button type="button" class="nav-link${k.id === "acak" ? " active" : ""}" id="tab-${k.id}" data-bs-toggle="pill" data-bs-target="#tabel-${k.id}" role="tab" aria-controls="tabel-${k.id}" aria-selected="${k.id === "acak"}">${k.nama}</button></li>`).join("");
  const kepala = `<thead class="position-sticky top-0 bg-body" style="z-index:1"><tr><th scope="col" rowspan="2" class="text-end">Jumlah data</th><th scope="col" rowspan="2" class="text-end">n·log₂ n</th>` +
    algoUji.map(a => `<th scope="colgroup" colspan="3" class="text-center border-${a}">${lambang(a)}</th>`).join("") + `<th scope="col" rowspan="2" class="text-end">Hasil urut</th></tr><tr>` +
    algoUji.map(() => ["Waktu (ms)", "Perbandingan", "ns ÷ n·log₂ n"].map(s => `<th scope="col" class="text-end">${s}</th>`).join("")).join("") + `</tr></thead>`;
  $("tabelUji").innerHTML = KONDISI.map(k => `<div class="tab-pane${k.id === "acak" ? " show active" : ""}" id="tabel-${k.id}" role="tabpanel" aria-labelledby="tab-${k.id}" tabindex="0">` +
    `<table class="table table-striped table-hover align-middle text-nowrap angka mb-0"><caption class="visually-hidden">Running time ${k.nama}</caption>${kepala}<tbody></tbody></table></div>`).join("");
  $("halamanTabel").classList.remove("d-none");
  $("caraTombol").classList.remove("d-none");
  tampilCara(false);
  tulisContoh();
  for (const el of $$("[data-grafik]")) pasangGrafik(el, () => opsiUji(+el.dataset.grafik), geserUji);
}

// Penjelasan cara membaca dan hasil ukur berbagi tempat di halaman yang sama.
function tampilCara(ya) {
  $("caraBaca").classList.toggle("d-none", !ya);
  $("hasilUkur").classList.toggle("d-none", ya);
  $("caraTombol").setAttribute("aria-pressed", ya);
  $("caraTombol").textContent = ya ? "Lihat hasil" : "Cara membaca";
}
$("caraTombol").onclick = () => tampilCara($("caraBaca").classList.contains("d-none"));

const gayaBatang = () => pilih("gayaUji") === "batang";

// Contoh batang atau garis di depan nama tiap deret. Batang mendatarnya ikut warna itu.
function tulisContoh() {
  $$("[data-grafik]").forEach((el, k) => el.parentElement.querySelectorAll("[data-seri]").forEach((baris, j) => {
    const s = panelUji[k].seri[j];
    baris.querySelector("span span").innerHTML = `<svg class="me-2" width="22" height="12" aria-hidden="true">${gayaBatang() ? `<rect width="22" height="12" fill="${s.isi}"/>`
      : `<line x1="1" x2="21" y1="6" y2="6" stroke="var(--bs-${s.warna})" stroke-width="${Math.max(s.tebal, 3)}" stroke-dasharray="${s.putus ? "6 4" : ""}"/>`}</svg>`;
    baris.querySelector(".progress-bar").style.background = gayaBatang() ? s.isi : `var(--bs-${s.warna})`;
  }));
}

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
    xs: !p.ada.length ? [1] : gayaBatang() && hentikan ? ukuranUji : p.ada.map(r => r.n),
    batang: gayaBatang(), tepi: $("pakaiLog").checked ? 62 : 46, sumbu: "Jumlah data", log: $("pakaiLog").checked,
    minY: Math.min(...semua, 1), maksY: Math.max(...semua, 1e-6), sorot: Math.min(sorotUji, Math.max(p.ada.length - 1, 0)),
    seri: !p.ada.length ? [] : [...p.seri.map(s => ({ ...s, nilai: p.ada.map(s.ambil) })), ...(teori ? [{ nama: "Teori", warna: "body-color", tebal: 3, putus: "titik", nilai: p.teori }] : [])],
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
    const nilai = p.seri.map(s => s.ambil(r)), maks = Math.max(...nilai), panel = el.parentElement;
    panel.querySelectorAll(".progress-bar").forEach((b, j) => b.style.width = 100 * nilai[j] / maks + "%");
    panel.querySelectorAll("[data-nilai]").forEach((b, j) => b.textContent = teksMs(nilai[j]) + " ms");
    panel.querySelector("[data-ket]").textContent = ketUji(p, r);
  });
}

function ketUji(p, r) {
  const { pemenang, selisih } = r.kondisi[p.seri[0].kond];
  return p.seri.length > 2 ? "" : pemenang ? `${NAMA[pemenang]} ${angka(selisih, 1)}% lebih cepat.` : "Seri.";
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
  $("tabelKasus").innerHTML = ALGO.map(a => `<tr><th scope="row">${lambang(a)}</th>` +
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
  for (const a of ALGO) lukis($("kerja-" + a), (W, H) => siapkanKerja(a, W, H));
  gambarKerja();
  pohonKe = pohonT = 3;
  lukis($("pohon"), gambarPohon);
  if (!tanpaGerak.matches) saatTerlihat($("pohon"), () => putarPohon.nyalakan());
  $$("[data-asal]").forEach(siapkanAsal);
  tampilSusun(p.kasus.rata);
  saatTerlihat($("semuaSusun"), el => el.querySelectorAll("[data-panjang]").forEach((b, i) =>
    b.animate([{ width: 0 }, { width: getComputedStyle(b).width }], { duration: durasi(700), delay: durasi(300 + 70 * i), fill: "backwards", easing: "cubic-bezier(.2,.8,.2,1)" })));
  pasangGrafik($("grafikTumbuh"), opsiTumbuh, geserTumbuh);
  Object.assign($("nTumbuh").style, { marginLeft: "calc(4% + 47px)", width: "calc(96% - 115px)" });   // sejajar dengan sumbu grafik
  geserTumbuh($("nTumbuh").value - 2);
  saatTerlihat($("grafikTumbuh"), el => tarik(el, 300));
  saatTerlihat($("tabelKasus"), el => el.querySelectorAll(".progress-bar").forEach(b =>
    b.animate([{ width: 0 }, { width: b.style.width }], { duration: durasi(900), delay: durasi(300), fill: "backwards", easing: "cubic-bezier(.2,.8,.2,1)" })));
}

// Kata kunci Go ditebalkan, komentar dimiringkan.
function warnai(baris) {
  const [, kode, catatan] = baris.match(/^(.*?)(\/\/.*)?$/);
  return aman(kode).replace(/\b(func|var|for|if|else|return)\b/g, `<b style="color:var(--kunci)">$1</b>`) + (catatan ? `<i class="opacity-75">${aman(catatan)}</i>` : "");
}

const opsiTumbuh = () => ({
  xs: penjelasan.kurva.map(t => t.n), ujung: true, sorot: $("nTumbuh").value - 2, maksY: penjelasan.kurva.at(-1).kuadrat,
  seri: [["n²", "danger", 4, "", t => t.kuadrat], ["n log₂ n", "info", 5, "", t => t.nlogn], ["n", "secondary", 2, "garis", t => t.n]]
    .map(([nama, warna, tebal, putus, ambil]) => ({ nama, warna, tebal, putus, nilai: penjelasan.kurva.map(ambil) })),
});

function geserTumbuh(i) {
  const t = penjelasan.kurva[i];
  $("nTumbuh").value = t.n;
  lukis($("grafikTumbuh"));
  $("bacaTumbuh").innerHTML = `Pada n = <strong>${t.n}</strong>: n log₂ n perlu <strong>${angka(t.nlogn)}</strong> langkah, n² perlu <strong>${angka(t.kuadrat)}</strong> langkah, ${angka(t.kali, 1)} kali lebih banyak.`;
}

// n² adalah persegi bersisi n, dan n log₂ n adalah pita setinggi log₂ n di dasarnya. Makin besar n, makin tipis pitanya.
// Persegi itu dibagi 10 × 10 petak, jadi pada n = 10 satu petak tepat satu langkah.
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

function lukisLuas(W, H) {
  const { kuadrat, nlogn } = penjelasan.tabel[luasKe], S = Math.min(H, W - 190), t = Math.max(S / luasKali, 2), x = S + 22, bawah = S - Math.max(t / 2, 8);
  const teks = (y, nama, nilai, warna) => `<text x="${x}" y="${y}" font-size="1.1875rem" font-weight="700" fill="var(--bs-${warna})">${nama}</text><text x="${x}" y="${y + 20}" font-size="0.9375rem" fill="var(--bs-body-color)">${angka(nilai)} langkah</text>`;
  $("luas").innerHTML = `<svg width="${W}" height="${S}" class="d-block overflow-visible angka" aria-hidden="true"><rect width="${S}" height="${S}" fill="var(--bs-danger)"/><rect y="${S - t}" width="${S}" height="${t}" fill="var(--bs-info)"/>` +
    `<path d="${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `M${k * S / 10} 0V${S}M0 ${k * S / 10}H${S}`).join("")}" stroke="white" stroke-opacity=".45"/>${teks(18, "n²", kuadrat, "danger")}${teks(bawah - 12, "n log₂ n", nlogn, "info")}</svg>`;
}

// Dari n terkecil ke terbesar, satu kali.
function putarLuas(i) {
  gambarLuas(i);
  if (i < penjelasan.tabel.length - 1) nanti("luas", 850, () => putarLuas(i + 1));
}

// 8 × 8 = n² kotak, terisi dari bawah sebanyak perbandingan Merge Sort pada susunan yang dipilih.
let terisi = 0;

function gambarPetak() {
  if (!penjelasan) return;
  const petak = $("petak"), { total } = penjelasan.kasus[pilih("petak")];
  if (!petak.children.length) {
    petak.innerHTML = `<span class="rounded-1" style="width:2.1rem;height:2.1rem;transition:background-color ${durasi(250)}ms"></span>`.repeat(64);
    for (const el of $$("[data-banding]")) el.textContent = penjelasan.kasus[el.dataset.banding].total;
    for (const el of $$("[data-bentuk]")) el.innerHTML = batangMini(penjelasan.kasus[el.dataset.bentuk].awal);
  }
  [...petak.children].forEach((k, i) => {
    k.classList.toggle("bg-primary", i < total);
    k.classList.toggle("bg-secondary-subtle", i >= total);
    if (i >= terisi && i < total) k.animate([{ opacity: 0, transform: "scale(.4)" }, {}], { duration: durasi(250), delay: durasi(60 * (i - terisi)), fill: "backwards", easing: "cubic-bezier(.2,.8,.2,1)" });
  });
  petak.ariaLabel = `Delapan kali delapan kotak: ${total} dari 64 terisi`;
  terisi = total;
}

// Delapan batang kecil untuk menggambarkan sebuah susunan.
const batangMini = susunan => susunan.map((x, i) => `<rect x="${8 * i}" y="${28 - 3.5 * x}" width="6.5" height="${3.5 * x}" fill="${suhu((x - 1) / 7)}"/>`).join("");

// Best, average, lalu worst case, satu kali.
function putarPetak() {
  terisi = 0;
  gambarPetak();
  ["rata", "terburuk"].forEach((k, i) => nanti("petak" + i, 1600 + 1200 * i, () => { $("petak-" + k).checked = true; gambarPetak(); }));
}

// ---------- Masukan, proses, keluaran ----------
// Delapan berita yang sama dalam satu aliran: acak, dua bagian terurut, lalu menyatu.
function gambarAlur(W, H) {
  const { awal, putaran } = penjelasan.kasus.rata, tahap = [awal, putaran[1].isi, putaran[2].isi], x = [.22, .4, .6, .78].map(k => k * W), skala = H / 172;
  const Y = (k, nilai) => { const i = tahap[k].indexOf(nilai); return skala * (10 + 18 * i + (k !== 1 ? 12 : i < 4 ? 0 : 24)); };
  $("alur").innerHTML = `<svg width="${W}" height="${H}" class="d-block" fill="none" stroke-width="${13 * skala}" aria-hidden="true">` + tahap[2].map(nilai => {
    const [a, b, c] = [0, 1, 2].map(k => Y(k, nilai));
    const d = `M0 ${a}H${x[0]}C${(x[0] + x[1]) / 2} ${a} ${(x[0] + x[1]) / 2} ${b} ${x[1]} ${b}H${x[2]}C${(x[2] + x[3]) / 2} ${b} ${(x[2] + x[3]) / 2} ${c} ${x[3]} ${c}H${W}`;
    return `<path d="${d}" stroke="${suhu((nilai - 1) / 7)}"/><path data-kilat d="${d}" pathLength="1" stroke="white" stroke-width="${3 * skala}" stroke-dasharray="0 3" stroke-dashoffset="1"/>`;
  }).join("") + "</svg>";
}

// Satu kilatan lewat di tiap aliran, dari kiri ke kanan.
const alirkan = (tunda = 0) => $("alur").querySelectorAll("[data-kilat]").forEach((k, i) => k.animate([{ strokeDasharray: ".03 3", strokeDashoffset: .04 }, { strokeDasharray: ".03 3", strokeDashoffset: -1.02 }],
  { duration: durasi(2200), delay: durasi(tunda + 90 * i), easing: "cubic-bezier(.4,0,.4,1)" }));

// ---------- Langkah merge ----------
// Setiap bingkai: isi kiri dan kanan, penunjuk i dan j, isi tmp, baris kode yang berjalan, dan nomor langkah di daftar.
function bingkaiMerge() {
  const { putaran } = penjelasan.kasus[pilih("contohMerge")], isiAwal = putaran[1].isi, kiri = isiAwal.slice(0, 4), kanan = isiAwal.slice(4);
  let i = 0, j = 0, tmp = [];
  const daftar = [{ i, j, tmp, tahap: 0, kode: ["i = kiri", "j = tengah", "k = kiri"], teks: `i menunjuk ${kiri[0]} di kiri, j menunjuk ${kanan[0]} di kanan.` }];
  for (const b of putaran[2].langkah) {
    const dariKiri = b.ambil === b.kiri, asal = dariKiri ? "kiri" : "kanan";
    tmp = [...tmp, { x: b.ambil, asal }];
    dariKiri ? i++ : j++;
    daftar.push({ i, j, tmp, tahap: 1, kode: ["if dahulukanKiri", ...(dariKiri ? ["tmp[k] = A[i]", "i++"] : ["tmp[k] = A[j]", "j++"]), "k++"],
      teks: `${b.kiri} dibandingkan dengan ${b.kanan}. ${b.ambil} lebih dulu, jadi ${b.ambil} dari ${asal} disalin ke tmp.` });
  }
  const sisa = i < 4 ? kiri.slice(i).map(x => ({ x, asal: "kiri" })) : kanan.slice(j).map(x => ({ x, asal: "kanan" }));
  tmp = [...tmp, ...sisa];
  daftar.push({ i: 4, j: 4, tmp, tahap: 2, kode: [i < 4 ? "for i < tengah {" : "for j < kanan {"],
    teks: `Bagian ${i < 4 ? "kanan" : "kiri"} habis. Sisanya (${sisa.map(s => s.x).join(", ")}) disalin tanpa dibandingkan.` });
  daftar.push({ i: 0, j: 0, tmp, tahap: 3, kode: ["for k = kiri", "A[k] = tmp[k]"], selesai: true,
    teks: `tmp disalin kembali. 8 data terurut dengan ${putaran[2].banding} perbandingan.` });
  return { kiri, kanan, daftar };
}

// Satu berita dari contoh 8 berita. Warnanya mengikuti angkanya; kotak berongga berasal dari bagian kanan.
const kotakAngka = (x, berongga, pudar) => `<div class="d-grid fs-5 fw-bold angka" style="aspect-ratio:1;place-items:center;${!x ? "background:var(--bs-secondary-bg)"
  : `${berongga ? "background:var(--bs-body-bg)" : `background:${suhu((x - 1) / 7)};color:${tinta((x - 1) / 7)}`};box-shadow:inset 0 0 0 5px ${suhu((x - 1) / 7)};opacity:${pudar ? .25 : 1}`}">${x ?? ""}</div>`;

let mergeKe = 0;

function gambarMerge(ke) {
  if (!penjelasan) return;
  const { kiri, kanan, daftar } = bingkaiMerge(), tuju = batasi(ke, 0, daftar.length - 1), maju = tuju === mergeKe + 1;
  mergeKe = tuju;
  const b = daftar[mergeKe], kotak = isi => `<div style="flex:1 1 0;min-width:0"><div class="mx-auto" style="width:min(100% - 4px,3.6rem)">${isi}</div></div>`;
  const kosong = kotak(kotakAngka()), semula = [...kiri, ...kanan];
  // Angka yang sudah disalin tetap ada di tempat asalnya, tetapi pudar.
  const deret = (nilai, asal, sampai) => nilai.map((x, k) => {
    const hasil = b.tmp[asal === "kiri" ? k : k + 4];
    return kotak(b.selesai ? kotakAngka(hasil.x, hasil.asal === "kanan") : kotakAngka(x, asal === "kanan", k < sampai));
  }).join("");
  $("mergeKiri").innerHTML = deret(kiri, "kiri", b.i);
  $("mergeKanan").innerHTML = deret(kanan, "kanan", b.j);
  $("mergeTmp").innerHTML = Array.from({ length: 8 }, (_, k) => b.tmp[k] ? kotak(kotakAngka(b.tmp[k].x, b.tmp[k].asal === "kanan")) : kosong).join("");
  for (const [el, k] of [["tunjukI", b.i], ["tunjukJ", b.j]]) $(el).style.cssText = `transition:transform ${durasi(400)}ms,opacity ${durasi(200)}ms;transform:translateX(${100 * k}%);opacity:${b.selesai ? 0 : 1}`;
  $("mergeTeks").textContent = b.teks;
  $("mergeGeser").max = daftar.length - 1;
  $("mergeGeser").value = mergeKe;
  putarMerge.tulis();
  [...$("langkahMerge").children].forEach((li, k) => {
    li.classList.toggle("active", k === b.tahap);
    k === b.tahap ? li.setAttribute("aria-current", "step") : li.removeAttribute("aria-current");
  });
  // Beberapa baris juga ada di perulangan yang menyalin sisa data.
  const sorot = new Set(b.kode);
  for (const s of $("kode-merge").children) {
    const cocok = b.kode.find(k => s.textContent.startsWith(k));
    const jalan = sorot.delete(cocok);
    s.classList.toggle("bg-permukaan", jalan);
  }
  // Kotaknya terbang dari asalnya ke tmp, lalu pada langkah terakhir dari tmp kembali ke data asal.
  if (!maju) return;
  const atas = [...$("mergeKiri").children, ...$("mergeKanan").children], bawah = [...$("mergeTmp").children], sebelumnya = daftar[mergeKe - 1].tmp.length;
  const pindah = (dari, ke, tunda) => { const p = dari.getBoundingClientRect(), q = ke.getBoundingClientRect(); terbang(ke.firstElementChild, p.left - q.left, p.top - q.top, 650, tunda); };
  if (b.selesai) atas.forEach((el, k) => pindah(bawah[k], el, 60 * k));
  else b.tmp.slice(sebelumnya).forEach(({ x }, k) => pindah(atas[semula.indexOf(x)], bawah[sebelumnya + k], 120 * k));
}

const putarMerge = pemutar($("mergePutar"), {
  siap: () => penjelasan, habis: () => mergeKe >= +$("mergeGeser").max, jeda: () => 1100,
  ulang: () => gambarMerge(0), maju: () => gambarMerge(mergeKe + 1),
});

// ---------- Urutan kerja pada 8 berita ----------
// Delapan kotak naik satu tingkat setiap kali bloknya digabung. Jejaknya membentuk pohon yang sama untuk kedua versi, tetapi urutan tumbuhnya berbeda.
let kerjaT = 0, hentiKerja = () => {};
const kerja = {};   // untuk tiap algoritma: { jalur, letak }

function siapkanKerja(a, W, H) {
  const langkah = penjelasan.kerja[a], awal = penjelasan.kasus.rata.awal, p = W / 8, { jalur } = singgahan(awal, langkah, a);
  const jarak = (H - 66) / 3, tebal = Math.min(38, jarak - 24), letak = s => [(s.pos + .5) * p, H - tebal / 2 - 4 - jarak * s.kol];
  kerja[a] = { jalur, letak };
  // Di tiap tingkat ada tempat untuk blok yang belum digabung. Setelah digabung, isinya tetap terlihat pudar di sana.
  // Tiap tempat bisa diklik untuk melompat ke penggabungannya.
  const tetap = (v, pos, y) => `<g transform="translate(${(pos + .5) * p} ${y})">${kotakSvg(v, p - 6, tebal - 4, false, true)}</g>`;
  $("kerja-" + a).innerHTML = `<svg width="${W}" height="${H}" class="d-block overflow-visible" fill="none" aria-hidden="true"><g stroke-width="${Math.min(.3 * p, 14)}">${"<path/>".repeat(8)}</g><g>` + langkah.map((l, i) => {
    const y = letak(jalur.get(l.urutan[0]).find(s => s.m === i + 1))[1], x = l.lo * p + 2, lebar = p * (l.hi - l.lo) - 4;
    return `<g data-ke="${i + 1}" style="cursor:pointer"><rect x="${x}" y="${y - tebal / 2}" width="${lebar}" height="${tebal}" fill="var(--bs-body-bg)" stroke="var(--bs-body-color)"/><text x="${x + lebar / 2}" y="${y - tebal / 2 - 6}" font-size="0.875rem" text-anchor="middle" fill="var(--bs-body-color)">ke-${i + 1}</text>` +
      `<g>${l.urutan.map((v, k) => tetap(v, l.lo + k, y)).join("")}</g></g>`;
  }).join("") + `</g><g>${awal.map((v, i) => tetap(v, i, letak({ pos: i, kol: 0 })[1])).join("")}</g><g style="pointer-events:none">` + awal.map(x => kotakSvg(x, p - 6, tebal - 4)).join("") + "</g></svg>";
  lukisKerja(a);
}

// Kotak angka di dalam SVG, berpusat di (0, 0). Yang pudar beralas gelap, supaya garis di belakangnya tidak tembus dan angkanya tetap terbaca.
function kotakSvg(x, lebar, tinggi, berongga, pudar) {
  const warna = suhu((x - 1) / 7, pudar ? .3 : 1), alas = isi => `<rect x="${-lebar / 2}" y="${-tinggi / 2}" width="${lebar}" height="${tinggi}" fill="${isi}"/>`;
  return `<g>${berongga || pudar ? alas("var(--bs-body-bg)") : ""}` +
    (berongga ? `<rect x="${2 - lebar / 2}" y="${2 - tinggi / 2}" width="${lebar - 4}" height="${tinggi - 4}" fill="none" stroke="${warna}" stroke-width="4"/>` : alas(warna)) +
    `<text y="6.5" font-size="1.125rem" font-weight="700" text-anchor="middle" fill="${berongga || pudar ? "var(--bs-body-color)" : tinta((x - 1) / 7)}" fill-opacity="${pudar ? .75 : 1}">${x}</text></g>`;
}

function lukisKerja(a) {
  const { jalur, letak } = kerja[a], [aliran, blok, , kotak] = [...$("kerja-" + a).firstElementChild.children].map(g => g.children), ke = Math.ceil(kerjaT);
  [...blok].forEach((g, i) => {
    const [tempat, nomor, bekas] = g.children, kini = i === ke - 1;
    tempat.setAttribute("fill-opacity", i < ke ? 1 : .6);
    tempat.setAttribute("stroke-width", kini ? 5 : 0);
    nomor.setAttribute("font-weight", kini ? 700 : 400);
    bekas.setAttribute("visibility", i < kerjaT ? "visible" : "hidden");
  });
  [...jalur].forEach(([nilai, singgah], i) => {
    const { d, x, y } = jejak(singgah, kerjaT, letak, "tegak");
    aliran[i].setAttribute("d", d);
    aliran[i].setAttribute("stroke", suhu((nilai - 1) / 7, .35));
    kotak[i].setAttribute("transform", `translate(${x} ${y})`);
  });
}

function gambarKerja() {
  if (!penjelasan) return;
  const ke = +$("kerjaKe").value, dari = kerjaT, awal = penjelasan.kasus.rata.awal;
  $("kerjaNomor").textContent = ke;
  hentiKerja();
  hentiKerja = jalankan(durasi(Math.min(900 * Math.abs(ke - dari), 1400)), u => { kerjaT = dari + (ke - dari) * u; for (const a of ALGO) if (kerja[a]) lukisKerja(a); });
  for (const a of ALGO) {
    const semua = penjelasan.kerja[a], l = semua[ke - 1], sebelum = awal.slice();
    for (const s of semua.slice(0, Math.max(ke - 1, 0))) sebelum.splice(s.lo, s.urutan.length, ...s.urutan);
    $("kerjaTeks-" + a).textContent = l ? `${sebelum.slice(l.lo, l.mid).join(" ")} dan ${sebelum.slice(l.mid, l.hi).join(" ")} digabung menjadi ${l.urutan.join(" ")}.` : "Belum ada yang digabung.";
    ingatan(a, semua, l);
  }
  putarKerja.tulis();
}

// Tampilkan batas blok iteratif. Rekursif mengingat tiap panggilan yang belum selesai, yang terbaru di atas.
function ingatan(a, semua, l) {
  const baris = !l ? [] : a === "iteratif"
    ? [[`lebar = ${2 ** (l.tingkat - 1)}`, "ukuran blok"], [`kiri = ${l.lo}`, "awal blok"], [`kanan = ${l.hi}`, "batas akhir"]]
    : semua.filter(s => s.lo <= l.lo && s.hi >= l.hi).sort((x, y) => y.tingkat - x.tingkat).map((s, i) => [`A[${s.lo}..${s.hi - 1}]`, i ? "menunggu" : "menggabungkan"]);
  const wadah = $("ingat-" + a), lama = [...wadah.children].map(b => b.firstElementChild.textContent);
  wadah.innerHTML = baris.map(([isi, ket], i) => `<div class="d-flex justify-content-between align-items-center border-bottom small ${a === "rekursif" && !i ? "fw-bold" : ""}" style="height:2.1rem"><code class="text-reset">${isi}</code><span>${ket}</span></div>`).join("");
  // Panggilan baru jatuh ke puncak tumpukan.
  if (a === "rekursif") [...wadah.children].forEach((b, i) => { if (!lama.includes(baris[i][0])) b.animate([{ transform: "translateY(-24px)", opacity: 0 }, {}], { duration: durasi(450), easing: "cubic-bezier(.3,1.4,.6,1)" }); });
  $("ingatTeks-" + a).textContent = !l ? "belum mulai" : a === "iteratif" ? "ukuran dan batas blok" : `${baris.length} panggilan`;
}

const putarKerja = pemutar($("kerjaPutar"), {
  siap: () => penjelasan, habis: () => $("kerjaKe").value === $("kerjaKe").max, jeda: () => 1300,
  ulang: () => { $("kerjaKe").value = 0; gambarKerja(); }, maju: () => { $("kerjaKe").value++; gambarKerja(); },
});

// ---------- Pohon penggabungan ----------
// Satu garis untuk tiap data. Makin ke atas garisnya terkumpul dalam blok yang makin besar, tetapi jumlahnya di tiap tingkat tetap n.
let pohonKe = 0;   // banyaknya tingkat yang sudah digabung, dihitung dari bawah
let pohonT = 0, hentiPohon = () => {}, hutan = null;   // hutan = { K, letak, singgah } dari pohon yang sedang tampil

function gambarPohon(W, H) {
  const n = +pilih("pohon"), pohon = penjelasan.pohon[n], K = pohon.length - 1, lega = W > 560;
  const kiri = 90, kanan = lega ? 190 : 90, L = W - kiri - kanan, rapat = Math.min(.5 * L, 720) / n, tinggi = (H - 36) / K, sisi = [rapat - Math.min(.12 * rapat, 3), batasi(rapat, 12, 34)];
  const letak = ({ m, i }) => { const isi = 2 ** m; return [kiri + (Math.floor(i / isi) + .5) * isi / n * L + (i % isi - (isi - 1) / 2) * rapat, 18 + tinggi * (K - m)]; };
  const singgah = Array.from({ length: n }, (_, i) => Array.from({ length: K + 1 }, (_, m) => ({ m, i })));
  const kotak = (i, isi = suhu(i / (n - 1))) => `<rect stroke="var(--bs-white)" stroke-opacity=".29" stroke-width="1" x="${-sisi[0] / 2}" y="${-sisi[1] / 2}" width="${sisi[0]}" height="${sisi[1]}" fill="${isi}"/>`;
  hutan = { K, letak, singgah };
  const lapis = isi => `<svg width="${W}" height="${H}" class="position-absolute top-0 start-0 overflow-visible" fill="none" stroke="var(--bs-secondary)" stroke-opacity=".65" stroke-width="${batasi(40 / n, 1.5, 5)}" aria-hidden="true">${isi}</svg>`;
  $("pohon").innerHTML = lapis(singgah.map(s => `<path d="${jejak(s, K, letak, "luwes").d}"/>`).join("")) +
    lapis(`<g>${singgah.map((_, i) => `<path stroke="${suhu(i / (n - 1), .6)}"/>`).join("")}</g>` +
      Array.from({ length: K + 1 }, (_, m) => `<g stroke="none">${singgah.map((s, i) => `<g transform="translate(${letak(s[m])})">${kotak(i, "var(--bs-body-bg)")}${kotak(i, suhu(i / (n - 1), .48))}</g>`).join("")}</g>`).join("") +
      `<g stroke="none">${singgah.map((_, i) => kotak(i)).join("")}</g>`) +
    pohon.map((t, k) => {
      const nama = k < K ? `Tingkat ${k + 1}` : "Basis", hasil = k < K ? `${t.langkah} langkah` : "0 langkah";
      return `<button type="button" data-tingkat="${k}" class="btn position-absolute start-0 w-100 d-flex justify-content-between align-items-center p-0 border-0 fw-normal" style="height:${tinggi}px;top:${18 + tinggi * (k - .5)}px" ` +
        `aria-label="${nama}: ${t.bagian} bagian berisi ${t.isi} data, ${hasil}"><span>${nama}</span><span class="angka">${lega && k < K ? `${t.bagian} × ${t.isi} = ` : ""}${hasil}</span></button>`;
    }).join("");
  naikPohon(pohonT);
  tulisPohon();
}

// Semua data naik bersamaan, tiap bloknya bertemu dengan blok di sebelahnya.
function naikPohon(t) {
  const [garis, ...bekas] = $("pohon").children[1].children, kotak = bekas.pop();
  pohonT = t;
  bekas.forEach((g, m) => g.setAttribute("visibility", t > m ? "visible" : "hidden"));   // tingkat yang sudah dilewati
  hutan.singgah.forEach((s, i) => {
    const { d, x, y } = jejak(s, t, hutan.letak, "luwes");
    garis.children[i].setAttribute("d", d);
    kotak.children[i].setAttribute("transform", `translate(${x} ${y})`);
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
    const lama = durasi(330 * hutan.K), [alas, lapis] = $("pohon").children;
    hentiPohon();
    pohonKe = 0;
    naikPohon(0);
    tulisPohon();
    alas.animate([{ clipPath: "inset(-10px -10px 100% -10px)" }, { clipPath: "inset(-10px)" }], { duration: lama, easing: "ease-in-out" });
    lapis.animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], { duration: lama });
    return lama + 500;
  },
  maju: () => kePohon(pohonKe + 1),
});

// Penggabungan terakhir pada tiap kasus: kotak penuh dari bagian kiri, berongga dari bagian kanan. Garis titik-titik berarti disalin tanpa dibandingkan.
function siapkanAsal(el) {
  const { putaran } = penjelasan.kasus[el.dataset.asal], asal = putaran[1].isi, hasil = putaran[2].isi, banding = putaran[2].banding, akhir = 4.5;
  let t = 0, lukisAsal, henti = () => {};
  el.innerHTML = `<div class="luwes" role="img" aria-label="${asal.slice(0, 4).join(" ")} dari kiri dan ${asal.slice(4).join(" ")} dari kanan digabung menjadi ${hasil.join(" ")}"></div><p class="small mt-2 mb-0">${banding} perbandingan, ${8 - banding} disalin langsung</p>`;
  lukis(el.firstElementChild, (W, H) => {
    const p = W / 8, sisi = Math.min(40, .84 * p), letak = s => s.m ? [(s.pos + .5) * p, H - 22] : [s.pos < 4 ? .94 * (s.pos + .5) * p : W - .94 * (7.5 - s.pos) * p, 22];
    const singgah = hasil.map((x, k) => [{ m: 0, pos: asal.indexOf(x) }, { m: 1 + k / 2, pos: k }]);   // yang berikutnya berangkat sebelum yang sebelumnya sampai
    const kotak = (x, pudar) => kotakSvg(x, sisi, sisi, asal.indexOf(x) > 3, pudar);
    el.firstElementChild.innerHTML = `<svg width="${W}" height="${H}" class="d-block overflow-visible" fill="none" stroke-linecap="round" aria-hidden="true">` +
      `<g>${hasil.map((x, k) => `<path stroke="${suhu((x - 1) / 7)}" stroke-width="4" stroke-dasharray="${k < banding ? "" : "0 9"}"/>`).join("")}</g>` +
      asal.map((x, i) => `<g transform="translate(${letak({ m: 0, pos: i })})">${kotak(x, true)}</g>`).join("") + `<g>${hasil.map(x => kotak(x)).join("")}</g></svg>`;
    const [garis, kotakJalan] = el.querySelectorAll("svg > g:not([transform])");
    lukisAsal = () => singgah.forEach((s, k) => {
      const { d, x, y } = jejak(s, t, letak, "tegak");
      garis.children[k].setAttribute("d", d);
      kotakJalan.children[k].setAttribute("transform", `translate(${x} ${y})`);
    });
    lukisAsal();
  });
  const putar = () => { henti(); henti = jalankan(durasi(2600), u => { t = akhir * u; lukisAsal(); }); };
  saatTerlihat(el, putar);
  el.onpointerenter = () => t === akhir && putar();   // ditunjuk lagi = diulang
}

// ---------- Susun sendiri 8 berita ----------
// Baris atas bisa digeser. Di bawahnya, tiap berita turun melewati tiga putaran. Selama digeser, Go menghitung ulang dan gambarnya menyusul.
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

const barisSusun = (k, H) => -23 + k * (H + 3) / 3;   // baris atas (k = 0) ada di #susun, tepat di atas gambar ini

function gambarJejak(W, H) {
  const lega = W > 520, tepi = lega ? 230 : 98, p = (W - tepi) / 8, x = W - tepi + 20;
  const teks = (y, isi) => `<text x="${x}" y="${y}" font-size="0.9375rem" fill="var(--bs-body-color)">${isi}</text>`;
  $("susun").style.marginRight = tepi + "px";
  $("jejakSusun").innerHTML = `<svg width="${W}" height="${H}" class="d-block overflow-visible angka" fill="none" aria-hidden="true" data-p="${p}">` +
    `<g>${susunanUrut.map(v => `<path stroke="${suhu((v - 1) / 7, .4)}"/>`).join("")}</g><g fill="var(--bs-body-color)">` +
    [1, 2, 3].map(k => Array.from({ length: 8 >> k }, (_, b) => `<rect x="${b * 2 ** k * p + 1}" y="${barisSusun(k, H) - 19}" width="${2 ** k * p - 2}" height="38"/>`).join("")).join("") + `</g>${teks(barisSusun(0, H) + 5, "Data awal")}` +
    jejakSusun.putaran.map(({ banding }, i) => teks(barisSusun(i + 1, H) - 4, `Putaran ${i + 1}` + (lega ? `: blok berisi ${2 ** (i + 1)}` : "")) +
      Array.from({ length: BANYAK[i] }, (_, b) => `<rect x="${x + 12 * b}" y="${barisSusun(i + 1, H) + 6}" width="9" height="9" fill="var(--bs-${b < banding ? "blue" : "secondary-bg"})"/>`).join("") +
      (lega ? `<text x="${x + 96}" y="${barisSusun(i + 1, H) + 16}" font-size="0.9375rem" font-weight="700" fill="var(--bs-body-color)">${banding}</text>` : "")).join("") +
    [1, 2, 3].map(() => `<g>${susunanUrut.map(v => kotakSvg(v, p - 6, 32)).join("")}</g>`).join("") + "</svg>";
  lukisSusun();
}
const susunanUrut = [1, 2, 3, 4, 5, 6, 7, 8];

function lukisSusun() {
  const svg = $("jejakSusun").firstElementChild;
  if (!svg) return;
  const H = svg.height.baseVal.value, p = +svg.dataset.p, [aliran] = svg.children, baris = [...svg.children].slice(-3), pilihan = susunan[dipilih];
  susunan.forEach((v, i) => $("susun").children[i].style.transform = `translateX(${(kiniSusun[v][0] - i) * p}px)`);
  susunanUrut.forEach((v, i) => {
    const titik = kiniSusun[v].map((kolom, k) => [(kolom + .5) * p, barisSusun(k, H)]);
    aliran.children[i].setAttribute("d", `M${titik[0]}` + titik.slice(1).map(([x, y], k) => { const [a, b] = titik[k]; return `C${a} ${(b + y) / 2} ${x} ${(b + y) / 2} ${x} ${y}`; }).join(""));
    aliran.children[i].setAttribute("stroke-width", v === pilihan ? 22 : 12);
    baris.forEach((g, k) => g.children[i].setAttribute("transform", `translate(${titik[k + 1]})`));
  });
}

// Kotak dan jejaknya mengejar tujuannya sedikit demi sedikit di tiap bingkai. Baris bawah sedikit lebih lambat, jadi perubahannya mengalir turun.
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

// Banyaknya susunan untuk tiap jumlah perbandingan. Batang milik susunan yang sedang tampil berwarna penuh.
function gambarSemua(total) {
  const { kelompok, rata } = penjelasan.semua, maks = Math.max(...kelompok.map(k => k.susunan));
  isi($("semuaSusun"), kelompok.map(k => {
    const kini = k.banding === total;
    return `<button type="button" class="btn w-100 d-flex align-items-center gap-2 p-0 border-0 rounded-0 angka ${kini ? "" : "fw-normal"}" style="height:2.75rem" data-isi="${k.contoh}" aria-pressed="${kini}" aria-label="${k.banding} perbandingan: ${angka(k.susunan)} susunan">` +
      `<span class="text-end" style="width:1.6rem">${k.banding}</span><span data-panjang class="bg-primary rounded-2" style="height:1.9rem;width:calc((100% - 7rem) * ${k.susunan / maks});opacity:${kini ? 1 : .35}"></span><span>${angka(k.susunan)}</span></button>`;
  }).join(""));
  const k = kelompok.find(k => k.banding === total);
  $("bacaSemua").innerHTML = `${angka(k.susunan)} susunan (${angka(k.persen, 1)}%) perlu <strong>${total}</strong> perbandingan, sama seperti susunan ini. Rata-rata semua susunan: <strong>${angka(rata, 1)}</strong>.`;
}

function ubinSusun() {
  isi($("susun"), susunan.map((x, i) => `<button type="button" class="btn border-0 p-0" style="flex:1 1 0;min-width:0;cursor:grab" aria-pressed="${i === dipilih}" aria-label="Posisi ${i + 1}, berita ${x}">` +
    `<span class="d-grid mx-auto fs-5 fw-bold angka" style="width:calc(100% - 6px);height:42px;place-items:center;background:${suhu((x - 1) / 7)};color:${tinta((x - 1) / 7)};` +
    `outline:${i === dipilih ? 4 : 0}px solid var(--bs-body-color);outline-offset:2px">${x}</span></button>`).join(""));
}

function klikSusun(i) {
  if (dipilih < 0 || dipilih === i) { dipilih = dipilih === i ? -1 : i; ubinSusun(); lukisSusun(); return; }
  const baru = susunan.slice();
  [baru[i], baru[dipilih]] = [baru[dipilih], baru[i]];
  muatSusun(baru);
}

// Kotaknya bisa digeser dengan mouse atau jari, kotak lain menyingkir. Geseran di bawah 6px dianggap klik.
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
  // Untuk kata kunci, yang paling awal digambar paling tinggi, jadi data terurut justru menurun.
  for (const s of $$('label[for^="kondisi-"] svg')) s.style.transform = pilih("key") === "tanggal" ? "" : "scaleX(-1)";
}

function aturAlgo() {
  const algo = pilih("algo");
  for (const a of ALGO) {
    $("jalur-" + a).classList.toggle("d-none", !["both", a].includes(algo));
    $("jalur-" + a).classList.toggle("col-md-6", algo === "both");
  }
  const judul = pilih("lihatan") === "judul";
  $("panggung").classList.toggle("invisible", judul);
  $("tampilRinci").classList.toggle("invisible", !judul);
  $("pilihBentuk").classList.toggle("d-none", judul);
  $("pilihRinci").classList.toggle("d-none", !judul || algo !== "both");
  if (sim) rincian();
}

addEventListener("change", e => {
  const nama = e.target.name || e.target.id;
  if (["key", "kondisi"].includes(nama)) { aturForm(); muat(); }
  if (nama === "algo" || nama === "lihatan") aturAlgo();
  if (nama === "bentuk") ubahBentuk();
  if (nama === "rinci" && sim) rincian();
  if (nama === "urut") gambarHasil();
  if (nama === "jalan" && sim) { lukis($("jalanan")); tarik($("jalanan")); }
  if (nama === "meja" && meja) { hentiMeja(); gambarMeja(mejaTuju = 0); putarMeja.berhenti(); putarMeja.putar(); }
  if (nama === "pohon" && penjelasan) { putarPohon.berhenti(); hentiPohon(); pohonKe = pohonT = Math.log2(pilih("pohon")); lukis($("pohon")); if (!tanpaGerak.matches) putarPohon.putar(); }
  if (nama === "petak") { clearTimeout(penunda.petak0); clearTimeout(penunda.petak1); gambarPetak(); }
  if (nama === "contohMerge") { putarMerge.berhenti(); mergeKe = 0; gambarMerge(0); }
  if (["pakaiTeori", "pakaiLog"].includes(nama)) gambarUji();
  if (nama === "gayaUji") { tulisContoh(); gambarUji(); if (!gayaBatang()) $$("[data-grafik]").forEach(el => tarik(el)); }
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
  $("key-kata").checked = true;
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
$("next").onclick = $("rinciMulai").onclick = () => lompat(langkah + 1);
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
  : document.documentElement.requestFullscreen().catch(() => tampilPesan("Browser menolak layar penuh. Tekan F11 sebagai gantinya."));
document.addEventListener("fullscreenchange", aturPenuh);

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
$("saring").oninput = () => gambarHasil(false);

$("formUkur").onsubmit = e => { e.preventDefault(); hentikan ? hentikan.abort() : ukurRentang(); };
$("nUji").oninput = () => geserUji(+$("nUji").value);

$("nTumbuh").oninput = () => penjelasan && geserTumbuh($("nTumbuh").value - 2);
$("susun").style.touchAction = "pan-y";
$("susun").onpointerdown = geserSusun;
$("susun").onclick = e => { const i = [...$("susun").children].indexOf(e.target.closest("button")); if (i >= 0 && !(baruDigeser && e.detail)) klikSusun(i); };   // detail 0 = dari keyboard
$("semuaSusun").onclick = e => { const b = e.target.closest("button"); if (b) muatSusun(b.dataset.isi); };
$("tabelTumbuh").onclick = e => { clearTimeout(penunda.luas); gambarLuas([...$("tabelTumbuh").children].indexOf(e.target.closest("tr"))); };
for (const b of $$("[data-susun]")) b.onclick = () => penjelasan && muatSusun(penjelasan.kasus[b.dataset.susun]?.awal ?? [8, 7, 6, 5, 4, 3, 2, 1]);

for (const el of $$("[data-mini]")) el.innerHTML = batangMini(el.dataset.mini.split(" "));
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
  // Isi halaman baru lengkap sekarang, dan gambarnya memakan tempat di bingkai berikutnya.
  // Setelah itu barulah letak yang benar untuk tempat terakhir dibaca atau tautan langsung seperti /#proses bisa dihitung.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (history.state) {
      const geser = $(history.state.bagian).getBoundingClientRect().top + history.state.jarak;
      if (Math.abs(geser) > 1) scrollBy({ top: geser, behavior: "instant" });   // Firefox malah bergeser kalau digulir ke tempat yang sama
    } else if (location.hash) $(location.hash.slice(1))?.scrollIntoView();
  }));
  muatLaut();   // terakhir, karena datanya paling besar
});

// Tempat terakhir dibaca: bagian yang memuat tepi atas layar dan seberapa jauh ia sudah digulir. Dipakai saat halaman dimuat ulang.
// Dicatat di beforeunload, karena catatan yang dibuat saat pagehide sudah tidak tersimpan.
addEventListener("beforeunload", () => {
  const s = $$("section[id]").findLast(s => s.getBoundingClientRect().top < 100);
  if (s) history.replaceState({ bagian: s.id, jarak: -s.getBoundingClientRect().top }, "");
});
