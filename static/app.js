const $ = id => document.getElementById(id);
const ALGO = ["iteratif", "rekursif"];
const NAMA = { iteratif: "Iteratif", rekursif: "Rekursif" };
const WARNA = { iteratif: "#0e7480", rekursif: "#5f43c4" };
const TINTA = "#1c2433";
const kurangiGerak = matchMedia("(prefers-reduced-motion: reduce)");

let data = [];        // berita yang dipakai simulasi
let seed = 1;
let sim = null;       // jawaban /api/simulasi beserta keadaan tiap langkah
let langkah = 0;
let timer = null;

const aman = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const tgl = b => b.tanggal ? new Date(b.tanggal * 1000).toISOString().slice(0, 10) : "";
const nilai = b => $("key").value === "tanggal" ? tgl(b) : b.skor;
const info = b => aman(`${b.judul} | ${b.kategori} | ${tgl(b)}`);

async function minta(url, opsi) {
  const res = await fetch(url, opsi);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

function tampilPesan(teks, jenis = "info") {
  $("pesan").className = "alert alert-" + jenis;
  $("pesan").textContent = teks;
}

// ---------- Data ----------
function dataDariInput() {
  const isi = $("teks").value.split(",").map(s => s.trim()).filter(Boolean);
  if (isi.length < 2 || isi.length > 200) throw new Error("Masukkan 2 sampai 200 nilai.");
  return isi.map((s, i) => {
    if ($("key").value === "kata") return { judul: s };
    const waktu = /^\d{4}-\d{2}-\d{2}$/.test(s) ? Date.parse(s) : NaN;
    if (isNaN(waktu)) throw new Error(`"${s}" bukan tanggal YYYY-MM-DD.`);
    return { judul: `Berita #${i + 1}`, tanggal: waktu / 1000 };
  });
}

async function muatData() {
  if ($("jInput").checked) return dataDariInput();
  return minta("/api/data?" + new URLSearchParams(
    { n: $("n").value, seed, sumber: $("sumber").value, key: $("key").value, kondisi: $("kondisi").value, cari: $("cari").value }));
}

async function segarkan() {
  berhenti();
  sim = null;
  $("simulasi").classList.add("d-none");
  $("stat").innerHTML = "";
  $("simpulan").classList.add("d-none");
  $("statKosong").classList.remove("d-none");
  for (const id of ["barWaktu", "barLangkah"]) $(id).getContext("2d").clearRect(0, 0, 440, 320);
  try {
    data = await muatData();
    $("preview").textContent = data.slice(0, 50).map((b, i) => `${i}. ${$("key").value === "tanggal" ? tgl(b) : b.judul}`).join("\n") +
      (data.length > 50 ? "\n..." : "") + `\n\nJumlah: ${data.length} berita`;
    tampilPesan("Data siap. Pilih Mulai simulasi.");
  } catch (e) {
    data = [];
    $("preview").textContent = "";
    tampilPesan(e.message, "warning");
  }
}

// ---------- Simulasi ----------
// Keadaan array setelah tiap langkah, beserta asal tiap kotak yang baru digabung.
function susunKeadaan(jejak, n) {
  let urutan = Array.from({ length: n }, (_, i) => i);
  const hasil = [{ urutan, sisi: {} }];
  for (const l of jejak.langkah) {
    const lama = urutan;
    const kiri = new Set(lama.slice(l.lo, l.mid));
    urutan = lama.slice();
    urutan.splice(l.lo, l.urutan.length, ...l.urutan);
    const sisi = {};
    l.urutan.forEach((id, i) => sisi[l.lo + i] = kiri.has(id) ? "kiri" : "kanan");
    hasil.push({ urutan, sisi, l });
  }
  return hasil;
}

function gambarLangkah() {
  $("geser").value = langkah;
  $("geserVal").textContent = langkah;
  for (const a of ALGO) {
    const semua = sim.keadaan[a];
    const total = semua.length - 1;
    const i = Math.min(langkah, total);
    const { urutan, sisi, l } = semua[i];
    const habis = i === total;

    // Batang tidak dibuat ulang, hanya posisinya diubah, sehingga CSS menggesernya.
    const batang = $("kotak-" + a).children;
    urutan.forEach((id, pos) => {
      batang[id].style.left = (100 * pos / urutan.length) + "%";
      batang[id].className = "bar " + (habis ? "selesai" : (sisi[pos] || ""));
    });

    let info = `<p><b>Langkah:</b> ${i} / ${total}</p>`;
    if (l) {
      info += `<p><b>Digabung:</b> indeks ${l.lo}..${l.mid - 1} dengan ${l.mid}..${l.hi - 1}</p>`;
      info += a === "iteratif"
        ? `<p><b>Putaran:</b> ${l.tingkat} (ukuran blok ${2 ** (l.tingkat - 1)}), tanpa call stack rekursi</p>`
        : `<p><b>Kedalaman rekursi:</b> ${l.tingkat} / ${sim.rekursif.kedalaman}</p>`;
      info += `<p><b>Perbandingan sejauh ini:</b> ${l.perbandingan}</p>`;
    } else {
      info += "<p>Data awal, belum ada yang digabung.</p>";
    }
    $("info-" + a).innerHTML = info;
    $("kotak-" + a).setAttribute("aria-label", `Diagram batang ${NAMA[a]}, langkah ${i} dari ${total}`);
    $("progres-" + a).style.width = (100 * i / total) + "%";
  }
}

// Satu batang per berita. Tingginya mengikuti peringkat nilainya.
function buatBatang() {
  const kunci = b => $("key").value === "tanggal" ? b.tanggal : b.skor;
  const unik = [...new Set(sim.data.map(kunci))].sort((x, y) => x < y ? -1 : 1);
  const n = sim.data.length;
  for (const a of ALGO) {
    const wadah = $("kotak-" + a);
    wadah.classList.toggle("berlabel", n <= 20);
    wadah.classList.toggle("bercelah", n <= 100);
    const skala = maks => [4, 3, 2, 1, 0].map(k => `<span>${Math.round(maks * k / 4)}</span>`);
    $("y-" + a).innerHTML = skala(unik.length).join("");
    $("x-" + a).innerHTML = skala(n).reverse().join("");
    // Batang tipis ditumpuk 1px agar pembulatan piksel tidak menyisakan celah.
    const lebar = n <= 100 ? `${100 / n}%` : `calc(${100 / n}% + 1px)`;
    wadah.innerHTML = sim.data.map((b, id) => {
      const tinggi = 100 * (unik.indexOf(kunci(b)) + 1) / unik.length;
      return `<div class="bar" style="left:${100 * id / n}%;width:${lebar};height:${tinggi}%" ` +
        `title="${info(b)}"><span>${aman(nilai(b))}</span></div>`;
    }).join("");
  }
  aturDurasi();
}

// Geseran harus selesai sebelum langkah berikutnya.
function aturDurasi() {
  document.documentElement.style.setProperty("--durasi", (kurangiGerak.matches ? 0 : Math.min(+$("speed").value * 0.8, 600)) + "ms");
}

function berhenti() {
  clearTimeout(timer);
  timer = null;
  $("putar").textContent = "Putar Ulang";
}

function putar() {
  if (timer) { berhenti(); return; }
  const total = +$("geser").max;
  if (langkah >= total) langkah = 0;
  $("putar").textContent = "Jeda";
  const maju = () => {
    gambarLangkah();
    if (langkah >= total) { berhenti(); return; }
    timer = setTimeout(() => { langkah++; maju(); }, +$("speed").value);
  };
  maju();
}

function lompat(ke) {
  berhenti();
  langkah = Math.max(0, Math.min(+$("geser").max, ke));
  gambarLangkah();
}

async function mulai() {
  berhenti();
  $("mulai").disabled = true;
  $("mulai").textContent = "Menjalankan...";
  try {
    data = await muatData();
    tampilPesan("Menjalankan kedua algoritma ...");
    const jawab = await minta("/api/simulasi", { method: "POST", body: JSON.stringify({ key: $("key").value, cari: $("cari").value, data }) });
    if (jawab.data) data = jawab.data;
    sim = { ...jawab, data, keadaan: {} };
    for (const a of ALGO) sim.keadaan[a] = susunKeadaan(sim[a], data.length);
    buatBatang();
    $("geser").max = Math.max(...ALGO.map(a => sim[a].langkah.length));
    $("simulasi").classList.remove("d-none");
    tampilPesan(`Simulasi ${data.length} berita. Hasil urut kedua algoritma: ` +
      (ALGO.every(a => sim[a].benar) ? "benar." : "SALAH."), "success");
    tampilStatistik();
    langkah = 0;
    putar();
  } catch (e) {
    tampilPesan(e.message, "warning");
  } finally {
    $("mulai").disabled = false;
    $("mulai").textContent = "Mulai simulasi";
  }
}

// ---------- Statistik dan grafik batang ----------
const kartu = (judul, isi) => `<div class="status"><div class="small">${judul}</div><div class="angka">${isi}</div></div>`;

function tampilStatistik() {
  const { iteratif: it, rekursif: rk, buffer } = sim;
  const cepat = it.ms < rk.ms ? "Iteratif" : "Rekursif";
  const selisih = Math.abs(it.ms - rk.ms);
  const persen = 100 * selisih / (Math.max(it.ms, rk.ms) || 1);
  $("statKosong").classList.add("d-none");
  $("stat").innerHTML = [
    kartu("Waktu iteratif", it.ms.toFixed(5) + " ms") + kartu("Perbandingan iteratif", it.perbandingan),
    kartu("Waktu rekursif", rk.ms.toFixed(5) + " ms") + kartu("Perbandingan rekursif", rk.perbandingan) + kartu("Kedalaman rekursi", rk.kedalaman),
    kartu("Lebih cepat", cepat) + kartu("Selisih", `${selisih.toFixed(5)} ms (${persen.toFixed(2)}%)`) + kartu("Buffer penggabungan", buffer + " byte"),
  ].map(kolom => `<div class="col-md-4">${kolom}</div>`).join("");
  $("simpulan").classList.remove("d-none");
  $("simpulan").innerHTML = `<h3 class="h5">Kesimpulan Analisis</h3>
    <p><b>Data:</b> ${sim.data.length} berita, diurutkan menurut ${$("key").value === "tanggal" ? "tanggal publikasi" : "relevansi kata kunci \"" + aman($("cari").value) + "\""}.</p>
    <p><b>Waktu:</b> ${cepat} lebih cepat ${persen.toFixed(2)}% pada percobaan ini. Untuk data kecil selisihnya mudah berubah.</p>
    <p><b>Memori:</b> keduanya memakai buffer O(n). Rekursif menambah call stack sedalam ${rk.kedalaman} (O(log n)).</p>`;
  batang($("barWaktu"), "Waktu eksekusi (ms)", ALGO.map(a => ({ label: NAMA[a], v: sim[a].ms, warna: WARNA[a] })));
  batang($("barLangkah"), "Perbandingan dan kedalaman", [
    { label: "Banding iteratif", v: it.perbandingan, warna: WARNA.iteratif },
    { label: "Banding rekursif", v: rk.perbandingan, warna: WARNA.rekursif },
    { label: "Kedalaman rekursi", v: rk.kedalaman, warna: WARNA.rekursif },
  ]);
}

function batang(c, judul, isi) {
  const g = c.getContext("2d"), W = c.width, H = c.height, p = 40;
  g.clearRect(0, 0, W, H);
  c.setAttribute("aria-label", judul + ": " + isi.map(x => `${x.label} ${x.v}`).join(", "));
  g.textAlign = "center"; g.font = "13px system-ui"; g.fillStyle = TINTA;
  g.fillText(judul, W / 2, 20);
  const maks = Math.max(...isi.map(x => x.v)) || 1, lebar = (W - 2 * p) / isi.length;
  isi.forEach((x, i) => {
    const tinggi = (x.v / maks) * (H - 2 * p - 30), kiri = p + i * lebar;
    g.fillStyle = x.warna;
    g.fillRect(kiri + lebar * .2, H - p - tinggi, lebar * .6, tinggi);
    g.fillStyle = TINTA;
    g.fillText(Number.isInteger(x.v) ? x.v : x.v.toFixed(5), kiri + lebar / 2, H - p - tinggi - 6);
    g.fillText(x.label, kiri + lebar / 2, H - p + 18);
  });
}

// ---------- Running time per ukuran ----------
async function ukurRentang() {
  const sizes = $("sizes").value.split(",").map(s => parseInt(s, 10)).filter(n => n >= 1);
  if (!sizes.length) { $("status").textContent = "Ukuran tidak valid."; return; }
  $("ukur").disabled = true;
  const rows = [];
  try {
    for (const n of sizes) {
      $("status").textContent = `Mengukur n = ${n} ...`;
      const q = new URLSearchParams({ n, sumber: $("sumber").value, algo: $("algo").value, key: $("key").value, kondisi: $("kondisi").value, cari: $("cari").value });
      rows.push({ n, ...await minta("/api/run?" + q) });
    }
    tabel(rows);
    garis(rows);
    $("status").textContent = "Selesai.";
  } catch (e) {
    $("status").textContent = "Gagal: " + e.message;
  } finally {
    $("ukur").disabled = false;
  }
}

function tabel(rows) {
  const algos = rows[0].hasil.map(h => h.algoritma);
  $("head").innerHTML = "<tr><th>n</th>" +
    algos.map(a => `<th>${NAMA[a]} (ms)</th><th>Perbandingan ${NAMA[a].toLowerCase()}</th>`).join("") +
    "<th>Hasil urut</th></tr>";
  $("body").innerHTML = rows.map(r => {
    const benar = r.hasil.every(h => h.benar);
    return `<tr><td>${r.n}</td>` + r.hasil.map(h => `<td>${h.ms.toFixed(5)}</td><td>${h.perbandingan}</td>`).join("") +
      `<td class="${benar ? "text-success" : "text-danger"}">${benar ? "✓ benar" : "✗ salah"}</td></tr>`;
  }).join("");
}

function garis(rows) {
  const c = $("garis"), g = c.getContext("2d"), W = c.width, H = c.height, p = 55;
  c.classList.remove("d-none");
  c.setAttribute("aria-label", "Grafik running time. Pada n terbesar: " +
    rows.at(-1).hasil.map(h => `${NAMA[h.algoritma]} ${h.ms.toFixed(3)} ms`).join(", "));
  g.clearRect(0, 0, W, H);
  const maxX = Math.max(...rows.map(r => r.n));
  const maxY = Math.max(...rows.flatMap(r => r.hasil.map(h => h.ms))) || 1;
  const X = n => p + (n / maxX) * (W - 2 * p);
  const Y = v => H - p - (v / maxY) * (H - 2 * p);

  g.strokeStyle = "#64748b"; g.lineWidth = 1;
  g.beginPath(); g.moveTo(p, p); g.lineTo(p, H - p); g.lineTo(W - p, H - p); g.stroke();
  g.fillStyle = TINTA; g.font = "12px system-ui";
  g.fillText("Running time (ms)", 5, p - 20);
  g.fillText("Input size (n)", W / 2 - 40, H - 12);
  for (let k = 0; k <= 4; k++) g.fillText((maxY * k / 4).toPrecision(3), 5, Y(maxY * k / 4) + 4);
  let terakhir = -Infinity;                      // lewati label yang bertumpuk
  for (const r of rows) {
    if (X(r.n) - terakhir < 40) continue;
    terakhir = X(r.n);
    g.fillText(r.n, terakhir - 8, H - p + 16);
  }

  rows[0].hasil.forEach(({ algoritma }, i) => {
    g.strokeStyle = g.fillStyle = WARNA[algoritma];
    g.lineWidth = 2; g.beginPath();
    rows.forEach((r, j) => g[j ? "lineTo" : "moveTo"](X(r.n), Y(r.hasil[i].ms)));
    g.stroke();
    rows.forEach(r => g.fillRect(X(r.n) - 3, Y(r.hasil[i].ms) - 3, 6, 6));
    g.fillRect(p + 10 + i * 100, p - 10, 12, 12);        // legenda
    g.fillStyle = TINTA;
    g.fillText(NAMA[algoritma], p + 28 + i * 100, p);
  });
}

// ---------- Event ----------
$("mulai").onclick = mulai;
$("putar").onclick = putar;
$("awal").onclick = () => lompat(0);
$("prev").onclick = () => lompat(langkah - 1);
$("next").onclick = () => lompat(langkah + 1);
$("akhir").onclick = () => lompat(+$("geser").max);
$("geser").oninput = () => lompat(+$("geser").value);
$("ukur").onclick = ukurRentang;
$("speed").oninput = () => {
  $("speedVal").textContent = $("speed").value;
  aturDurasi();
};
$("n").oninput = () => $("nVal").textContent = $("n").value;
$("baru").onclick = () => { seed++; segarkan(); };
for (const id of ["n", "kondisi", "teks", "cari"]) $(id).onchange = segarkan;
$("key").onchange = terapkanForm;
$("sumber").onchange = () => {
  $("cari").value = $("sumber").value === "kaggle" ? "corona" : "history"; // kata yang ada di datasetnya
  segarkan();
};
function terapkanForm() {
  $("boxAcak").classList.toggle("d-none", $("jInput").checked);
  $("boxInput").classList.toggle("d-none", !$("jInput").checked);
  $("boxCari").classList.toggle("d-none", $("key").value !== "kata");
  $("nVal").textContent = $("n").value;
  $("speedVal").textContent = $("speed").value;
  segarkan();
}
for (const id of ["jAcak", "jInput"]) $(id).onchange = terapkanForm;
// pageshow terjadi setelah browser mengembalikan isi form saat halaman dimuat ulang.
addEventListener("pageshow", terapkanForm);
