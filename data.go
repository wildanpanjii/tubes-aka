package main

import "strings"

const benih = 42

var versiSort = [2]string{"iteratif", "rekursif"}

// berita berisi seluruh baris Kaggle. Sampel selalu disalin sebelum diubah.
var berita []Berita

// acakIndeks memilih n indeks berbeda dengan menukar satu posisi setiap langkah.
// Benih yang sama menghasilkan sampel yang sama untuk kedua algoritma.
func acakIndeks(total, n int, benih int64) []int {
	var indeks []int
	var i, j, temp int

	indeks = make([]int, total)
	for i = 0; i < total; i++ {
		indeks[i] = i
	}
	for i = 0; i < n; i++ {
		// Rumus Park-Miller menghasilkan bilangan acak semu dari benih positif.
		benih = (16807 * benih) % 2147483647
		j = i + int(benih%int64(total-i))
		temp = indeks[i]
		indeks[i] = indeks[j]
		indeks[j] = temp
	}
	return indeks[:n]
}

func buatData(n int, benih int64) []Berita {
	var indeks []int
	var data []Berita
	var i int

	indeks = acakIndeks(len(berita), n, benih)
	data = make([]Berita, n)
	for i = 0; i < n; i++ {
		data[i] = berita[indeks[i]]
		data[i].ID = i
	}
	return data
}

func siapkanData(n int, benih int64, kunci, cari, kondisi, versi string) []Berita {
	var data []Berita

	data = buatData(n, benih)
	if kunci == "kata" {
		beriSkor(data, cari)
	}
	susun(data, kondisi, kunci, versi)
	return data
}

// memuat mencari cari di dalam teks dengan linear search (sequential search).
// Setiap posisi awal diperiksa satu per satu sampai ketemu atau teks habis.
func memuat(teks, cari string) bool {
	var i int
	var ketemu bool

	i = 0
	for !ketemu && i+len(cari) <= len(teks) {
		ketemu = teks[i:i+len(cari)] == cari
		i++
	}
	return ketemu
}

// I.S. Data berisi berita dengan judul asli.
// F.S. Skor bernilai 1 jika judul memuat kata kunci dan 0 jika tidak.
func beriSkor(data []Berita, cari string) {
	var i int
	var kecil string

	cari = strings.ToLower(strings.TrimSpace(cari))
	for i = 0; i < len(data); i++ {
		kecil = strings.ToLower(data[i].Judul)
		data[i].judulKecil = strings.TrimLeft(kecil, " \t'\"#(“‘")
		data[i].Skor = 0
		if cari != "" && memuat(kecil, cari) {
			data[i].Skor = 1
		}
	}
}

// I.S. Data berisi sampel acak.
// F.S. Data sesuai kondisi awal dan ID menyatakan posisi sebelum pengujian.
func susun(data []Berita, kondisi, kunci, versi string) {
	var i, j int
	var temp Berita

	if kondisi != "acak" {
		urutkan(data, "iteratif", kunci, nil)
	}
	if kondisi == "terbalik" {
		for i = 0; i < len(data)/2; i++ {
			j = len(data) - 1 - i
			temp = data[i]
			data[i] = data[j]
			data[j] = temp
		}
	} else if kondisi == "terburuk" {
		susunTerburuk(data, make([]Berita, len(data)), 0, len(data), versi)
	}
	for i = 0; i < len(data); i++ {
		data[i].ID = i
	}
}

// I.S. Data dari kiri sampai kanan-1 sudah terurut.
// F.S. Dua bagian berselang-seling agar merge membandingkan sebanyak mungkin.
// Pada versi iteratif, bagian kiri terakhir adalah blok pangkat dua terbesar di bawah n.
func susunTerburuk(data, tmp []Berita, kiri, kanan int, versi string) {
	var n, tengah, i, j, k, sisa int
	var keKiri bool

	n = kanan - kiri
	if n > 1 {
		tengah = n / 2
		if versi == "iteratif" {
			tengah = 1
			for 2*tengah < n {
				tengah = 2 * tengah
			}
		}
		tengah = kiri + tengah
		i = kiri
		j = tengah
		for k = kiri; k < kanan; k++ {
			sisa = kanan - k
			keKiri = sisa%2 == 1
			// Jika ukurannya berbeda, isi kelebihan bagian yang lebih besar dulu.
			if sisa > 2*(kanan-tengah) {
				keKiri = true
			} else if sisa > 2*(tengah-kiri) {
				keKiri = false
			}
			if keKiri {
				tmp[i] = data[k]
				i++
			} else {
				tmp[j] = data[k]
				j++
			}
		}
		for k = kiri; k < kanan; k++ {
			data[k] = tmp[k]
		}
		susunTerburuk(data, tmp, kiri, tengah, versi)
		susunTerburuk(data, tmp, tengah, kanan, versi)
	}
}
