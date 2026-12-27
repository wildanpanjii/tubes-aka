package main

import (
	"fmt"
	"math"
	"strings"
)

type hasil struct {
	Algoritma string  `json:"algoritma"`
	Ms        float64 `json:"ms"`
	Benar     bool    `json:"benar"`
	Banding   int     `json:"perbandingan"`
	Rasio     float64 `json:"rasio"`
}

type titik struct {
	N  int       `json:"n"`
	Ms []float64 `json:"ms"`
}

// Urutkan lima waktu dengan Insertion Sort lalu ambil nilai tengah.
func median(waktu [5]float64) float64 {
	var pass, i int
	var temp float64

	for pass = 1; pass < 5; pass++ {
		temp = waktu[pass]
		i = pass
		for i > 0 && temp < waktu[i-1] {
			waktu[i] = waktu[i-1]
			i--
		}
		waktu[i] = temp
	}
	return waktu[2]
}

func nLogN(n int) float64 {
	return float64(n) * math.Log2(float64(n))
}

// Garis c · n · log₂ n. Konstanta c dihitung dengan metode kuadrat terkecil.
func garisTeori(data []titik) []float64 {
	var i, j int
	var rata, f, tf, ff float64
	var garis []float64

	garis = make([]float64, len(data))
	for i = 0; i < len(data); i++ {
		rata = 0
		for j = 0; j < len(data[i].Ms); j++ {
			rata = rata + data[i].Ms[j]
		}
		rata = rata / float64(len(data[i].Ms))
		f = nLogN(data[i].N)
		tf = tf + rata*f
		ff = ff + f*f
	}
	if ff > 0 {
		for i = 0; i < len(data); i++ {
			garis[i] = tf / ff * nLogN(data[i].N)
		}
	}
	return garis
}

// Periksa hasil yang benar-benar diukur. Hitung perbandingan lewat pengurutan terpisah.
func analisisHasil(versi, kunci string, data, terurut []Berita, ms float64) hasil {
	var h hasil
	var c catatan
	var f float64

	h.Algoritma = versi
	h.Ms = ms
	h.Benar = hasilBenar(data, terurut, kunci)
	urutkan(data, versi, kunci, &c)
	h.Banding = c.Perbandingan
	f = nLogN(len(data))
	if f > 0 {
		h.Rasio = ms * 1000000 / f
	}
	return h
}

// Selisih dihitung terhadap waktu yang lebih lama. Selisih di bawah 0,05% dibulatkan menjadi seri.
func tercepat(daftar []hasil) (string, float64) {
	var cepat, lambat int
	var selisih float64

	if len(daftar) != 2 || daftar[0].Ms == daftar[1].Ms {
		return "", 0
	}
	cepat = 0
	lambat = 1
	if daftar[1].Ms < daftar[0].Ms {
		cepat = 1
		lambat = 0
	}
	selisih = 100 * (daftar[lambat].Ms - daftar[cepat].Ms) / daftar[lambat].Ms
	if selisih < 0.05 {
		return "", 0
	}
	return daftar[cepat].Algoritma, selisih
}

// Urutan akhir sudah diketahui dari langkah terakhir Merge Sort.
func tinggiBatang(kunci string, data []Berita, urutan []int) []float64 {
	var i, id, n, peringkat int
	var tinggi []float64

	n = len(data)
	tinggi = make([]float64, n)
	for i = 0; i < n; i++ {
		id = urutan[i]
		if kunci == "tanggal" {
			if i == 0 || data[id].Tanggal != data[urutan[i-1]].Tanggal {
				peringkat++
			}
			tinggi[id] = float64(peringkat)
		} else {
			tinggi[id] = float64(n - i)
		}
	}
	if kunci == "kata" {
		peringkat = n
	}
	for i = 0; i < n; i++ {
		tinggi[i] = 100 * tinggi[i] / float64(peringkat)
	}
	return tinggi
}

// Baca bilangan bulat tanpa menerima teks tambahan di belakangnya.
func bilangan(s string) int {
	var n int
	var sisa string
	var banyak int

	banyak, _ = fmt.Sscanf(strings.TrimSpace(s), "%d%s", &n, &sisa)
	if banyak != 1 {
		return 0
	}
	return n
}

// Sisipkan setiap ukuran pada tempatnya, tanpa duplikat.
func daftarUkuran(teks string) []int {
	var daftar []int
	var bagian []string
	var i, j, k, n int

	daftar = []int{}
	bagian = strings.Split(teks, ",")
	for i = 0; i < len(bagian); i++ {
		n = bilangan(strings.ReplaceAll(bagian[i], ".", ""))
		if n > 0 {
			j = len(daftar)
			for j > 0 && daftar[j-1] > n {
				j--
			}
			if j == 0 || daftar[j-1] != n {
				daftar = append(daftar, 0)
				for k = len(daftar) - 1; k > j; k-- {
					daftar[k] = daftar[k-1]
				}
				daftar[j] = n
			}
		}
	}
	return daftar
}
