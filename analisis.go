package main

import (
	"cmp"
	"encoding/json"
	"math"
	"net/http"
	"slices"
	"strconv"
	"strings"
)

// nLogN adalah hitungan teoretis merge sort: T(n) = 2T(n/2) + n, yang menghasilkan n·log₂ n.
func nLogN(n int) float64 {
	return float64(n) * math.Log2(float64(n))
}

// titik adalah hasil ukur satu ukuran data di satu grafik; Ms berisi waktu tiap garisnya.
type titik struct {
	N  int       `json:"n"`
	Ms []float64 `json:"ms"`
}

// garisTeori menghitung c · n · log₂ n untuk tiap titik. Konstanta c dicari dengan
// kuadrat terkecil terhadap rata-rata waktu: c = Σ(t·f) / Σ(f²), dengan f = n·log₂ n.
func garisTeori(data []titik) []float64 {
	var tf, ff float64
	for _, d := range data {
		t := 0.0
		for _, ms := range d.Ms {
			t += ms / float64(len(d.Ms))
		}
		f := nLogN(d.N)
		tf += t * f
		ff += f * f
	}
	garis := make([]float64, len(data))
	if ff > 0 { // nol jika baru ada n = 1
		for i, d := range data {
			garis[i] = tf / ff * nLogN(d.N)
		}
	}
	return garis
}

// tercepat mengembalikan algoritma yang waktunya paling kecil dan selisihnya dalam persen
// terhadap yang paling lambat. Nama kosong jika seri atau hanya satu algoritma.
// Selisih di bawah 0,05% juga dianggap seri, karena akan tertulis 0%.
func tercepat(daftar []hasil) (string, float64) {
	banding := func(a, b hasil) int { return cmp.Compare(a.Ms, b.Ms) }
	a, b := slices.MinFunc(daftar, banding), slices.MaxFunc(daftar, banding)
	selisih := 100 * (b.Ms - a.Ms) / b.Ms
	if a.Ms == b.Ms || selisih < 0.05 {
		return "", 0
	}
	return a.Algoritma, selisih
}

// tinggiBatang menghitung tinggi batang animasi (0-100) untuk tiap ID.
func tinggiBatang(key string, data []Berita, c Pembanding) []float64 {
	n := len(data)
	urut := slices.Clone(data)
	mergeSortIteratif(urut, c, nil)
	tinggi := make([]float64, n)
	if key != "tanggal" {
		// Judul bukan angka, sehingga dipakai urutan akhir agar perpindahannya terlihat.
		for pos, b := range urut {
			tinggi[b.ID] = 100 * float64(n-pos) / float64(n)
		}
		return tinggi
	}
	// Peringkat tanggal: tanggal yang sama mendapat tinggi yang sama.
	peringkat := 0
	for i, b := range urut {
		if i == 0 || c(urut[i-1], b) != 0 {
			peringkat++
		}
		tinggi[b.ID] = float64(peringkat)
	}
	for i := range tinggi {
		tinggi[i] *= 100 / float64(peringkat)
	}
	return tinggi
}

// GET /api/ukuran?daftar=10.000,10,10 menghasilkan [10,10000]: terurut, tanpa kembar, yang bukan angka dilewati.
// Titik pemisah ribuan boleh ditulis.
func ukuran(w http.ResponseWriter, r *http.Request) {
	daftar := []int{}
	for s := range strings.SplitSeq(r.URL.Query().Get("daftar"), ",") {
		if n, err := strconv.Atoi(strings.ReplaceAll(strings.TrimSpace(s), ".", "")); err == nil && n >= 1 {
			daftar = append(daftar, n)
		}
	}
	slices.Sort(daftar)
	kirim(w, slices.Compact(daftar))
}

// POST /api/teori [[{"n":1000,"ms":[0.1,0.2]}]], satu daftar titik per grafik.
func teori(w http.ResponseWriter, r *http.Request) {
	var grafik [][]titik
	err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&grafik)
	salah := func(d titik) bool { return d.N < 1 || len(d.Ms) == 0 }
	if err != nil || slices.ContainsFunc(grafik, func(g []titik) bool { return slices.ContainsFunc(g, salah) }) {
		http.Error(w, "titik grafik tidak valid", http.StatusBadRequest)
		return
	}
	garis := make([][]float64, len(grafik))
	for i, g := range grafik {
		garis[i] = garisTeori(g)
	}
	kirim(w, garis)
}
