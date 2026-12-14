const $ = id => document.getElementById(id);
const pilih = id => $(id).value;
const ALGO = ["iteratif", "rekursif"];
const NAMA = { iteratif: "Iteratif", rekursif: "Rekursif" };
const WARNA = { iteratif: "#1d4ed8", rekursif: "#7e22ce" };
const kurangiGerak = matchMedia("(prefers-reduced-motion: reduce)");

let sim = null;        // jawaban /api/simulasi beserta keadaan tiap langkah
let langkah = 0;
let timer = null;
let permintaan = 0;    // nomor permintaan terakhir, jawaban lama diabaikan
let semuaUrutan = false;
let hasilUkur = null;

const aman = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const tgl = b => b.tanggal ? new Date(b.tanggal * 1000).toISOString().slice(0, 10) : "";
const label = b => sim.key === "tanggal" ? tgl(b) : `skor ${b.skor}`;

async function minta(url, opsi) {
  const res = await fetch(url, opsi);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

function tampilPesan(teks) {
  $("pesan").textContent = teks;
}

// ---------- Data dan simulasi ----------
function dataDariInput() {
  const isi = $("teks").value.split(",").map(s => s.trim()).filter(Boolean);
  if (isi.length < 2 || isi.length > 200) throw new Error("Ketik 2 sampai 200 nilai, pisahkan dengan koma.");
  return isi.map((s, i) => {
    if (pilih("key") === "kata") return { judul: s };
    const waktu = /^\d{4}-\d{2}-\d{2}$/.test(s) ? Date.parse(s) : NaN;
    if (isNaN(waktu)) throw new Error(`"${s}" bukan tanggal. Tulis seperti 2024-03-05.`);
    return { judul: `Berita #${i + 1}`, tanggal: waktu / 1000 };
  });
}

// Dipanggil setiap pengaturan berubah, jadi tidak perlu tombol "mulai".
async function muat() {
  berhenti();
  const nomor = ++permintaan;
  const key = pilih("key"), cari = $("cari").value;
  try {
    const data = pilih("asal") === "ketik" ? dataDariInput() : await minta("/api/data?" + new URLSearchParams(
      { n: $("n").value, seed: 1, sumber: $("sumber").value, key, kondisi: pilih("kondisi"), cari }));
    const jawab = await minta("/api/simulasi", { method: "POST", body: JSON.stringify({ key, cari, data }) });
    if (nomor !== permintaan) return;
    sim = { ...jawab, data: jawab.data || data, key, keadaan: {} };
    for (const a of ALGO) sim.keadaan[a] = susunKeadaan(sim[a], sim.data.length);
    tampilPesan("");
    $("panggung").hidden = false;
    $("geser").max = Math.max(...ALGO.map(a => sim[a].langkah.length));
    langkah = 0;
    semuaUrutan = false;
    buatBatang();
    gambar();
    ringkasan();
    urutanAkhir();
  } catch (e) {
    if (nomor !== permintaan) return;
    sim = null;
    $("panggung").hidden = true;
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

// Satu batang per berita. Tingginya mengikuti peringkat nilainya.
const ISI = { belum: "#a9b2c3", kiri: "#d97706", kanan: "#0f766e", selesai: "#1e293b" };
const animasi = {};
const lebarHalaman = () => Math.max(280, Math.min(document.documentElement.clientWidth - 24, 1100));

function buatBatang() {
  const kunci = b => sim.key === "tanggal" ? b.tanggal : b.skor;
  const unik = [...new Set(sim.data.map(kunci))].sort((x, y) => x - y);
  sim.unik = unik.length;
  sim.tinggi = sim.data.map(b => (unik.indexOf(kunci(b)) + 1) / unik.length);
  sim.posisi = {};
  for (const a of ALGO) {
    cancelAnimationFrame(animasi[a]);
    sim.posisi[a] = sim.data.map((_, id) => id);     // letak batang saat ini, per id berita
  }
}

function lukis(a, keadaan, habis) {
  const c = $("batang-" + a), g = c.getContext("2d");
  c.width = lebarHalaman();
  c.height = pilih("algo") === "both" ? 220 : 360;
  const kiri = 36, atas = 8, W = c.width - kiri - 8, H = c.height - atas - 22;
  const n = sim.data.length, { urutan, sisi, l } = keadaan;
  if (l && !habis) {                                 // sorotan rentang yang sedang digabung
    g.fillStyle = "#fdf0d5";
    g.fillRect(kiri + W * l.lo / n, atas, W * (l.mid - l.lo) / n, H);
    g.fillStyle = "#d9efec";
    g.fillRect(kiri + W * l.mid / n, atas, W * (l.hi - l.mid) / n, H);
  }
  urutan.forEach((id, pos) => {
    g.fillStyle = ISI[habis ? "selesai" : (sisi[pos] || "belum")];
    const tinggi = H * sim.tinggi[id];
    g.fillRect(kiri + W * sim.posisi[a][id] / n, atas + H - tinggi, n <= 100 ? W / n - 1 : W / n + 0.5, tinggi);
  });
  g.strokeStyle = g.fillStyle = "#1e293b";
  g.beginPath(); g.moveTo(kiri, atas); g.lineTo(kiri, atas + H); g.lineTo(kiri + W, atas + H); g.stroke();
  g.font = "11px sans-serif";
  const bagi = Math.min(4, sim.unik);                // tanda sumbu tidak boleh berulang
  g.textAlign = "right";
  for (let k = 0; k <= bagi; k++)
    g.fillText(Math.round(sim.unik * k / bagi), kiri - 6, atas + H - H * k / bagi + 4);
  g.textAlign = "center";
  for (let k = 0; k <= 4; k++) {
    g.fillText(Math.round(n * k / 4), Math.min(kiri + W * k / 4, c.width - 10), atas + H + 15);
  }
}

function geserBatang(a, keadaan, habis, durasi) {
  cancelAnimationFrame(animasi[a]);
  const dari = sim.posisi[a], ke = [];
  keadaan.urutan.forEach((id, pos) => ke[id] = pos);
  const mulaiPada = performance.now(), milik = sim;
  const bingkai = kini => {
    if (milik !== sim) return;                       // data sudah diganti
    const t = durasi ? Math.min(1, Math.max(0, (kini - mulaiPada) / durasi)) : 1;
    const halus = t * (2 - t);
    sim.posisi[a] = dari.map((v, id) => v + (ke[id] - v) * halus);
    lukis(a, keadaan, habis);
    if (t < 1) animasi[a] = requestAnimationFrame(bingkai);
  };
  bingkai(mulaiPada);
}

function legenda() {
  const c = $("legenda"), g = c.getContext("2d");
  const kolom = lebarHalaman() < 520 ? 2 : 4;
  c.width = kolom * 130;
  c.height = 4 / kolom * 20;
  g.font = "12px sans-serif";
  [["belum", "Belum digabung"], ["kiri", "Dari bagian kiri"], ["kanan", "Dari bagian kanan"], ["selesai", "Selesai"]]
    .forEach(([warna, teks], i) => {
      const x = (i % kolom) * 130, y = Math.floor(i / kolom) * 20 + 4;
      g.fillStyle = ISI[warna]; g.fillRect(x, y, 11, 11);
      g.fillStyle = "#1e293b"; g.fillText(teks, x + 16, y + 10);
    });
}

function gambar() {
  if (!sim) return;
  const total = +$("geser").max;
  $("geser").value = langkah;
  $("posisi").textContent = `Langkah ${langkah} dari ${total}`;
  const durasi = kurangiGerak.matches ? 0 : Math.min(pilih("speed") * 0.8, 600);

  for (const a of ALGO) {
    const semua = sim.keadaan[a];
    const i = Math.min(langkah, semua.length - 1);
    const { l } = semua[i];
    const habis = i === semua.length - 1;
    if (["both", a].includes(pilih("algo"))) geserBatang(a, semua[i], habis, durasi);
    const tahap = !l ? "data awal" : habis ? "selesai" :
      a === "iteratif" ? `ukuran blok ${2 ** (l.tingkat - 1)}` : `kedalaman ${l.tingkat} dari ${sim.rekursif.kedalaman}`;
    $("info-" + a).textContent = `${tahap}, ${l ? l.perbandingan : 0} perbandingan`;
    $("batang-" + a).setAttribute("aria-label", `Diagram batang ${NAMA[a]}, langkah ${i} dari ${semua.length - 1}, ${tahap}`);
  }
  rincian();
}

const baris = (id, kelas = "") => {
  const b = sim.data[id];
  return `<li><b>${label(b)}</b> ${aman(b.judul)}${kelas ? ` <i>(dari ${kelas})</i>` : ""}</li>`;
};

// Judul berita pada penggabungan yang sedang ditampilkan.
function rincian() {
  const a = pilih("algo") === "both" ? pilih("rinci") : pilih("algo");
  const semua = sim.keadaan[a];
  const { l, kiri, kanan, sisi } = semua[Math.min(langkah, semua.length - 1)];
  $("rinci-isi").hidden = !l;
  $("rinciKosong").hidden = !!l;
  if (!l) return;
  const daftar = (ids, kelas = () => "") => ids.slice(0, 5).map((id, i) => baris(id, kelas(i))).join("") +
    (ids.length > 5 ? `<li>dan ${ids.length - 5} lainnya</li>` : "");
  $("daftarKiri").innerHTML = daftar(kiri);
  $("daftarKanan").innerHTML = daftar(kanan);
  $("daftarGabung").innerHTML = daftar(l.urutan, i => sisi[l.lo + i]);
}

function ringkasan() {
  const kolom = ALGO.filter(a => ["both", a].includes(pilih("algo")));
  const tr = (judul, isi) => `<tr><th scope="row">${judul}</th>${kolom.map(a => `<td>${isi(a)}</td>`).join("")}</tr>`;
  $("ringkas").innerHTML =
    `<thead><tr><th scope="col">Ukuran</th>${kolom.map(a => `<th scope="col">${NAMA[a]}</th>`).join("")}</tr></thead><tbody>` +
    tr("Waktu (ms)", a => sim[a].ms.toFixed(5)) +
    tr("Perbandingan", a => sim[a].perbandingan) +
    tr("Kedalaman call stack", a => sim[a].kedalaman) +
    tr("Buffer gabung (byte)", () => sim.buffer) +
    tr("Hasil urut", a => sim[a].benar ? "Benar" : "Salah") +
    "</tbody>";
}

function urutanAkhir() {
  const ids = sim.keadaan.iteratif.at(-1).urutan;
  $("urutan").innerHTML = ids.slice(0, semuaUrutan ? ids.length : 8).map(id => baris(id)).join("");
  $("semua").hidden = ids.length <= 8;
  $("semua").textContent = semuaUrutan ? "Tampilkan 8 teratas" : `Tampilkan semua ${ids.length}`;
}

// ---------- Pemutar ----------
function berhenti() {
  clearTimeout(timer);
  timer = null;
  $("putar").textContent = "Putar";
}

function putar() {
  if (!sim) return;
  if (timer) { berhenti(); return; }
  const total = +$("geser").max;
  if (langkah >= total) langkah = 0;
  $("putar").textContent = "Jeda";
  const maju = () => {
    gambar();
    if (langkah >= total) { berhenti(); return; }
    timer = setTimeout(() => { langkah++; maju(); }, +pilih("speed"));
  };
  maju();
}

function lompat(ke) {
  berhenti();
  langkah = Math.max(0, Math.min(+$("geser").max, ke));
  gambar();
}

// ---------- Running time per ukuran ----------
async function ukurRentang() {
  const sizes = $("sizes").value.split(",").map(s => parseInt(s, 10)).filter(n => n >= 1);
  if (!sizes.length) { $("status").textContent = "Isi minimal satu ukuran, misalnya 1000."; return; }
  $("ukur").disabled = true;
  const rows = [];
  const umum = { sumber: $("sumber").value, algo: pilih("algo"), key: pilih("key"), kondisi: pilih("kondisi"), cari: $("cari").value };
  try {
    for (const n of sizes) {
      $("status").textContent = `Mengukur ${n} data (${rows.length + 1} dari ${sizes.length}) ...`;
      rows.push({ n, ...await minta("/api/run?" + new URLSearchParams({ n, ...umum })) });
    }
    hasilUkur = rows;
    $("hasilUkur").hidden = false;
    tabel(rows);
    garis(rows);
    $("status").textContent = `Selesai. Data ${umum.kondisi}, diurutkan menurut ${umum.key === "tanggal" ? "tanggal terbit" : `kata kunci "${umum.cari}"`}.`;
  } catch (e) {
    $("status").textContent = "Gagal mengukur: " + e.message;
  } finally {
    $("ukur").disabled = false;
  }
}

function tabel(rows) {
  const algos = rows[0].hasil.map(h => h.algoritma);
  $("head").innerHTML = "<tr><th>Jumlah data</th>" +
    algos.map(a => `<th>${NAMA[a]} (ms)</th><th>Perbandingan ${NAMA[a].toLowerCase()}</th>`).join("") + "<th>Hasil urut</th></tr>";
  $("body").innerHTML = rows.map(r => {
    const benar = r.hasil.every(h => h.benar);
    return `<tr><th scope="row">${r.n}</th>` + r.hasil.map(h => `<td>${h.ms.toFixed(5)}</td><td>${h.perbandingan}</td>`).join("") +
      `<td>${benar ? "Benar" : "Salah"}</td></tr>`;
  }).join("");
}

function garis(rows) {
  const c = $("garis"), g = c.getContext("2d");
  const W = c.width = lebarHalaman(), H = c.height = 360;
  const p = { kiri: 56, kanan: 16, atas: 36, bawah: 40 };
  const maxX = Math.max(...rows.map(r => r.n));
  const maxY = Math.max(...rows.flatMap(r => r.hasil.map(h => h.ms))) || 1;
  const X = n => p.kiri + (n / maxX) * (W - p.kiri - p.kanan);
  const Y = v => H - p.bawah - (v / maxY) * (H - p.atas - p.bawah);
  g.font = "12px system-ui"; g.fillStyle = "#475569"; g.strokeStyle = "#e2e8f0";
  g.textAlign = "right";
  for (let k = 0; k <= 4; k++) {
    const y = Y(maxY * k / 4);
    g.beginPath(); g.moveTo(p.kiri, y); g.lineTo(W - p.kanan, y); g.stroke();
    g.fillText((maxY * k / 4).toPrecision(3), p.kiri - 8, y + 4);
  }
  g.textAlign = "center";
  let terakhir = -Infinity;                         // lewati label yang bertumpuk
  for (const r of rows) {
    if (X(r.n) - terakhir < 44) continue;
    terakhir = X(r.n);
    g.fillText(r.n, Math.min(terakhir, W - 20), H - p.bawah + 18);
  }
  g.fillText("Jumlah data (n)", W / 2, H - 6);
  g.textAlign = "left";
  g.fillText("Waktu (ms)", 4, 14);
  rows[0].hasil.forEach(({ algoritma }, i) => {
    g.strokeStyle = g.fillStyle = WARNA[algoritma];
    g.lineWidth = 2;
    g.setLineDash(i ? [7, 4] : []);                 // garis kedua putus-putus agar tidak tertutup
    g.beginPath();
    rows.forEach((r, j) => g[j ? "lineTo" : "moveTo"](X(r.n), Y(r.hasil[i].ms)));
    g.stroke();
    g.setLineDash([]);
    rows.forEach(r => g.fillRect(X(r.n) - 3, Y(r.hasil[i].ms) - 3, 6, 6));
    g.fillRect(p.kiri + 40 + i * 100, 6, 10, 10);   // legenda
    g.fillStyle = "#1e293b";
    g.fillText(NAMA[algoritma], p.kiri + 56 + i * 100, 15);
  });
  c.setAttribute("aria-label", "Grafik running time. Pada data terbesar: " +
    rows.at(-1).hasil.map(h => `${NAMA[h.algoritma]} ${h.ms.toFixed(3)} ms`).join(", "));
}

// ---------- Pengaturan ----------
let diUkur = false;

function aturTampilan() {
  const ketik = !diUkur && pilih("asal") === "ketik";
  for (const el of document.querySelectorAll(".hanya-amati, .perlu-dataset"))
    el.hidden = (diUkur && el.matches(".hanya-amati")) || (ketik && el.matches(".perlu-dataset"));
  $("boxKetik").hidden = !ketik;
  $("boxCari").hidden = pilih("key") !== "kata";
  $("pilihRinci").hidden = pilih("algo") !== "both";
  for (const a of ALGO) $("jalur-" + a).hidden = !["both", a].includes(pilih("algo"));
  $("amati").hidden = diUkur;
  $("ukurWaktu").hidden = !diUkur;
  $("tombolAmati").setAttribute("aria-pressed", !diUkur);
  $("tombolUkur").setAttribute("aria-pressed", diUkur);
}

function pindah(keUkur) {
  diUkur = keUkur;
  berhenti();
  aturTampilan();
  if (keUkur && hasilUkur) garis(hasilUkur);
  if (!keUkur) gambar();
}

$("atur").onsubmit = e => { e.preventDefault(); muat(); };
$("atur").onchange = e => {
  const nama = e.target.id;
  if (nama === "sumber") $("cari").value = $("sumber").value === "kaggle" ? "corona" : "history"; // kata yang ada di datasetnya
  aturTampilan();
  if (nama !== "algo") return muat();
  berhenti();
  if (sim) { gambar(); ringkasan(); }
};
$("n").oninput = () => $("nVal").textContent = $("n").value;
$("putar").onclick = putar;
$("awal").onclick = () => lompat(0);
$("prev").onclick = () => lompat(langkah - 1);
$("next").onclick = () => lompat(langkah + 1);
$("akhir").onclick = () => lompat(+$("geser").max);
$("geser").oninput = () => lompat(+$("geser").value);
$("rinci").onchange = () => sim && rincian();
$("semua").onclick = () => { semuaUrutan = !semuaUrutan; urutanAkhir(); };
$("formUkur").onsubmit = e => { e.preventDefault(); ukurRentang(); };
$("tombolAmati").onclick = () => pindah(false);
$("tombolUkur").onclick = () => pindah(true);
addEventListener("resize", () => {
  legenda();
  if (diUkur) { if (hasilUkur) garis(hasilUkur); }
  else gambar();
});
// Pintasan keyboard di tab Amati, selama fokus tidak di dalam kontrol.
addEventListener("keydown", e => {
  if (diUkur || e.target.closest("input, select, textarea, button")) return;
  const aksi = { " ": putar, ArrowLeft: () => lompat(langkah - 1), ArrowRight: () => lompat(langkah + 1) }[e.key];
  if (aksi && sim) { e.preventDefault(); aksi(); }
});
// pageshow terjadi setelah browser mengembalikan isi form saat halaman dimuat ulang.
addEventListener("pageshow", () => {
  $("nVal").textContent = $("n").value;
  legenda();
  aturTampilan();
  muat();
});
