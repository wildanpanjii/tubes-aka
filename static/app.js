const $ = id => document.getElementById(id);
const pilih = nama => document.querySelector(`input[name="${nama}"]:checked`).value;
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
  $("pesan").classList.toggle("d-none", !teks);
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
    $("panggung").classList.remove("d-none");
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
    $("panggung").classList.add("d-none");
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
function buatBatang() {
  const kunci = b => sim.key === "tanggal" ? b.tanggal : b.skor;
  const unik = [...new Set(sim.data.map(kunci))].sort((x, y) => x - y);
  const n = sim.data.length;
  const skala = maks => {                        // nilai sedikit: tanda sumbu tidak boleh berulang
    const bagi = Math.min(4, maks);
    return Array.from({ length: bagi + 1 }, (_, i) => `<span>${Math.round(maks * (bagi - i) / bagi)}</span>`);
  };
  // Batang tipis ditumpuk 1px agar pembulatan piksel tidak menyisakan celah.
  const lebar = n <= 100 ? `${100 / n}%` : `calc(${100 / n}% + 1px)`;
  for (const a of ALGO) {
    $("y-" + a).innerHTML = skala(unik.length).join("");
    $("x-" + a).innerHTML = skala(n).reverse().join("");
    $("batang-" + a).classList.toggle("bercelah", n <= 100);
    $("batang-" + a).innerHTML = sim.data.map((b, id) => {
      const tinggi = 100 * (unik.indexOf(kunci(b)) + 1) / unik.length;
      return `<div class="bar" style="left:${100 * id / n}%;width:${lebar};height:${tinggi}%" title="${aman(`${label(b)} | ${b.judul}`)}"></div>`;
    }).join("");
  }
}

function gambar() {
  if (!sim) return;
  const total = +$("geser").max, n = sim.data.length;
  $("geser").value = langkah;
  $("posisi").textContent = `Langkah ${langkah} dari ${total}`;
  document.documentElement.style.setProperty("--durasi", (kurangiGerak.matches ? 0 : Math.min(pilih("speed") * 0.8, 600)) + "ms");

  for (const a of ALGO) {
    const semua = sim.keadaan[a];
    const i = Math.min(langkah, semua.length - 1);
    const { urutan, sisi, l } = semua[i];
    const habis = i === semua.length - 1;
    // Batang tidak dibuat ulang, hanya posisinya diubah, sehingga CSS menggesernya.
    const batang = $("batang-" + a).children;
    urutan.forEach((id, pos) => {
      batang[id].style.left = (100 * pos / n) + "%";
      batang[id].className = "bar " + (habis ? "selesai" : (sisi[pos] || ""));
    });
    // Sorotan latar menunjukkan rentang yang sedang digabung.
    const r = $("rentang-" + a);
    r.hidden = !l || habis;
    if (l) {
      r.style.left = (100 * l.lo / n) + "%";
      r.style.width = (100 * (l.hi - l.lo) / n) + "%";
      r.style.setProperty("--tengah", (100 * (l.mid - l.lo) / (l.hi - l.lo)) + "%");
    }
    const tahap = !l ? "data awal" : habis ? "selesai" :
      a === "iteratif" ? `ukuran blok ${2 ** (l.tingkat - 1)}` : `kedalaman ${l.tingkat} dari ${sim.rekursif.kedalaman}`;
    $("info-" + a).innerHTML = `${tahap}, <b>${l ? l.perbandingan : 0}</b> perbandingan`;
    $("batang-" + a).setAttribute("aria-label", `Diagram batang ${NAMA[a]}, langkah ${i} dari ${semua.length - 1}, ${tahap}`);
  }
  rincian();
}

const baris = (id, kelas = "") => {
  const b = sim.data[id];
  return `<li class="${kelas}"><b>${label(b)}</b><span title="${aman(b.judul)}">${aman(b.judul)}</span></li>`;
};

// Judul berita pada penggabungan yang sedang ditampilkan.
function rincian() {
  const a = pilih("algo") === "both" ? pilih("rinci") : pilih("algo");
  const semua = sim.keadaan[a];
  const { l, kiri, kanan, sisi } = semua[Math.min(langkah, semua.length - 1)];
  $("rinci").classList.toggle("d-none", !l);
  $("rinciKosong").classList.toggle("d-none", !!l);
  if (!l) return;
  const daftar = (ids, kelas) => ids.slice(0, 5).map((id, i) => baris(id, kelas(i))).join("") +
    (ids.length > 5 ? `<li class="sisa">dan ${ids.length - 5} lainnya</li>` : "");
  $("daftarKiri").innerHTML = daftar(kiri, () => "kiri");
  $("daftarKanan").innerHTML = daftar(kanan, () => "kanan");
  $("daftarGabung").innerHTML = daftar(l.urutan, i => sisi[l.lo + i]);
}

function ringkasan() {
  const { buffer } = sim;
  const kolom = ALGO.filter(a => ["both", a].includes(pilih("algo")));
  const sel = (f, desimal) => {
    const maks = Math.max(sim.iteratif[f], sim.rekursif[f]) || 1;
    return kolom.map(a => `<td>${desimal ? sim[a][f].toFixed(5) : sim[a][f]}` +
      `<div class="ukuran-bar ${a === "iteratif" ? "iter" : "rek"}" style="width:${100 * sim[a][f] / maks}%"></div></td>`).join("");
  };
  const tr = (judul, isi) => `<tr><th scope="row">${judul}</th>${isi}</tr>`;
  $("ringkas").innerHTML =
    `<thead><tr><th scope="col"><span class="visually-hidden">Ukuran</span></th>${kolom.map(a => `<th scope="col">${NAMA[a]}</th>`).join("")}</tr></thead><tbody>` +
    tr("Waktu (ms)", sel("ms", true)) +
    tr("Perbandingan", sel("perbandingan")) +
    tr("Kedalaman call stack", kolom.map(a => `<td>${sim[a].kedalaman}</td>`).join("")) +
    tr("Buffer gabung (byte)", kolom.map(() => `<td>${buffer}</td>`).join("")) +
    tr("Hasil urut", kolom.map(a => `<td class="${sim[a].benar ? "text-success" : "text-danger"}">${sim[a].benar ? "Benar" : "Salah"}</td>`).join("")) +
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
    $("hasilUkur").classList.remove("d-none");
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
      `<td class="${benar ? "text-success" : "text-danger"}">${benar ? "Benar" : "Salah"}</td></tr>`;
  }).join("");
}

function garis(rows) {
  const c = $("garis"), g = c.getContext("2d");
  const W = c.clientWidth, H = c.clientHeight, rasio = devicePixelRatio || 1;
  if (!W) return;                                   // tab sedang tersembunyi
  c.width = W * rasio; c.height = H * rasio;
  g.scale(rasio, rasio);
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
function aturTampilan() {
  const ukur = $("ukurWaktu").classList.contains("active");
  const ketik = !ukur && pilih("asal") === "ketik";
  for (const el of document.querySelectorAll(".hanya-amati, .perlu-dataset"))
    el.classList.toggle("d-none", (ukur && el.matches(".hanya-amati")) || (ketik && el.matches(".perlu-dataset")));
  $("boxKetik").classList.toggle("d-none", !ketik);
  $("boxCari").classList.toggle("d-none", pilih("key") !== "kata");
  $("pilihRinci").classList.toggle("d-none", pilih("algo") !== "both");
  for (const a of ALGO) $("jalur-" + a).classList.toggle("d-none", !["both", a].includes(pilih("algo")));
  $("panggung").classList.toggle("satu", pilih("algo") !== "both");
}

$("atur").onsubmit = e => { e.preventDefault(); muat(); };
$("atur").onchange = e => {
  const nama = e.target.name || e.target.id;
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
$("pilihRinci").onchange = () => sim && rincian();
$("semua").onclick = () => { semuaUrutan = !semuaUrutan; urutanAkhir(); };
$("formUkur").onsubmit = e => { e.preventDefault(); ukurRentang(); };
$("keUkur").onclick = () => { bootstrap.Tab.getOrCreateInstance($("tombolUkur")).show(); $("tombolUkur").focus(); };
document.addEventListener("shown.bs.tab", () => {
  berhenti();
  aturTampilan();
  if (hasilUkur) garis(hasilUkur);
});
addEventListener("resize", () => hasilUkur && garis(hasilUkur));
// Pintasan keyboard di tab Amati, selama fokus tidak di dalam kontrol.
addEventListener("keydown", e => {
  if (!$("amati").classList.contains("active") || e.target.closest("input, select, textarea, button")) return;
  const aksi = { " ": putar, ArrowLeft: () => lompat(langkah - 1), ArrowRight: () => lompat(langkah + 1) }[e.key];
  if (aksi && sim) { e.preventDefault(); aksi(); }
});
// pageshow terjadi setelah browser mengembalikan isi form saat halaman dimuat ulang.
addEventListener("pageshow", () => {
  $("nVal").textContent = $("n").value;
  aturTampilan();
  muat();
});
