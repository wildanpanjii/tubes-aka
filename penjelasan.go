package main

import "strings"

const skala = 10000

// bandingan adalah satu perbandingan di dalam merge.
type bandingan struct {
	Kiri  int `json:"kiri"`
	Kanan int `json:"kanan"`
	Ambil int `json:"ambil"` // yang lebih dulu, disalin ke tmp
}

type putaran struct {
	Isi     []int       `json:"isi"`
	Langkah []bandingan `json:"langkah"`
	Banding int         `json:"banding"` // perbandingan pada putaran ini saja
}

type kasus struct {
	Awal     []int     `json:"awal"`
	Putaran  []putaran `json:"putaran"`
	Total    int       `json:"total"`
	Iteratif int       `json:"iteratif"` // perbandingan untuk skala data
	Rekursif int       `json:"rekursif"`
}

// Pada contoh 8 data, angka mewakili tanggal sekaligus label di layar.
func deret(nilai []int) []Berita {
	var data []Berita
	var i int

	data = make([]Berita, len(nilai))
	for i = 0; i < len(nilai); i++ {
		data[i].ID = nilai[i]
		data[i].Tanggal = int64(nilai[i])
	}
	return data
}

// Gunakan urutan hasil merge untuk menampilkan pasangan yang dibandingkan.
func jejakPutaran(nilai []int) kasus {
	var c catatan
	var contoh kasus
	var isi [8]int
	var l langkah
	var p *putaran
	var i, j, k, m int

	contoh.Awal = nilai
	copy(isi[:], nilai)
	c.batas = 1
	urutkan(deret(nilai), "iteratif", "tanggal", &c)
	contoh.Total = c.Perbandingan
	for m = 0; m < len(c.Langkah); m++ {
		l = c.Langkah[m]
		if len(contoh.Putaran) < l.Tingkat {
			contoh.Putaran = append(contoh.Putaran, putaran{Isi: make([]int, 8)})
		}
		p = &contoh.Putaran[l.Tingkat-1]
		i = l.Lo
		j = l.Mid
		k = 0
		for i < l.Mid && j < l.Hi {
			p.Langkah = append(p.Langkah, bandingan{isi[i], isi[j], l.Urutan[k]})
			if l.Urutan[k] == isi[i] {
				i++
			} else {
				j++
			}
			k++
		}
		p.Banding = len(p.Langkah)
		copy(isi[l.Lo:l.Hi], l.Urutan)
		copy(p.Isi, isi[:])
	}
	return contoh
}

// kelompokSusunan berisi susunan 8 data yang memerlukan jumlah perbandingan yang sama.
type kelompokSusunan struct {
	Banding int     `json:"banding"`
	Susunan int     `json:"susunan"`
	Persen  float64 `json:"persen"`
	Contoh  []int   `json:"contoh"`
}

// Bangkitkan semua susunan dengan menukar satu posisi, lalu kembalikan setelah rekursi.
func tukarSusunan(nilai *[8]int, k int, kelompok *[18]kelompokSusunan, A, tmp *tabBerita) {
	var i, temp int
	var c catatan
	var g *kelompokSusunan

	if k == 8 {
		for i = 0; i < 8; i++ {
			A[i].Tanggal = int64(nilai[i])
		}
		mergeSortIteratif(A, tmp, 0, 8, "tanggal", &c)
		g = &kelompok[c.Perbandingan]
		if g.Susunan == 0 {
			g.Banding = c.Perbandingan
			g.Contoh = make([]int, 8)
			copy(g.Contoh, nilai[:])
		}
		g.Susunan++
	} else {
		for i = k; i < 8; i++ {
			temp = nilai[k]
			nilai[k] = nilai[i]
			nilai[i] = temp
			tukarSusunan(nilai, k+1, kelompok, A, tmp)
			nilai[i] = nilai[k]
			nilai[k] = temp
		}
	}
}

// Untuk delapan nilai, jumlah perbandingan maksimal 4 + 6 + 7 = 17.
func semuaSusunan() ([]kelompokSusunan, float64) {
	var A, tmp tabBerita
	var nilai [8]int
	var kelompok [18]kelompokSusunan
	var hasil []kelompokSusunan
	var i, jumlah, total int

	nilai = [8]int{1, 2, 3, 4, 5, 6, 7, 8}
	tukarSusunan(&nilai, 0, &kelompok, &A, &tmp)
	for i = 0; i < len(kelompok); i++ {
		jumlah = jumlah + kelompok[i].Susunan
		total = total + i*kelompok[i].Susunan
	}
	for i = 0; i < len(kelompok); i++ {
		if kelompok[i].Susunan > 0 {
			kelompok[i].Persen = 100 * float64(kelompok[i].Susunan) / float64(jumlah)
			hasil = append(hasil, kelompok[i])
		}
	}
	return hasil, float64(total) / float64(jumlah)
}

type hariTerbit struct {
	Tanggal int64  `json:"tanggal"`
	Jumlah  int    `json:"jumlah"`
	Cocok   int    `json:"cocok"`  // judul yang memuat kata kunci
	Contoh  string `json:"contoh"` // judul pertama yang cocok
}

// Berita sudah terurut sehingga tanggal yang sama bersebelahan.
func hitungSebaran(data []Berita, cari string) []hariTerbit {
	var hari []hariTerbit
	var i, j int

	cari = strings.ToLower(strings.TrimSpace(cari))
	j = -1
	for i = 0; i < len(data); i++ {
		if j < 0 || hari[j].Tanggal != data[i].Tanggal {
			hari = append(hari, hariTerbit{Tanggal: data[i].Tanggal})
			j++
		}
		hari[j].Jumlah++
		if cari != "" && strings.Contains(strings.ToLower(data[i].Judul), cari) {
			hari[j].Cocok++
			if hari[j].Cocok == 1 {
				hari[j].Contoh = data[i].Judul
			}
		}
	}
	return hari
}

func hitungKasus(nama, versi string) int {
	var besar []int
	var data []Berita
	var c catatan
	var i int

	besar = make([]int, skala)
	for i = 0; i < skala; i++ {
		besar[i] = i
	}
	if nama == "rata" {
		besar = acakIndeks(skala, skala, benih)
	}
	data = deret(besar)
	if nama == "terburuk" {
		susunTerburuk(data, make([]Berita, skala), 0, skala, versi)
	}
	urutkan(data, versi, "tanggal", &c)
	return c.Perbandingan
}

func buatKasus(nama string) kasus {
	var kecil []int
	var contoh []Berita
	var k kasus
	var i int

	kecil = []int{1, 2, 3, 4, 5, 6, 7, 8}
	if nama == "rata" {
		kecil = []int{2, 6, 1, 3, 8, 5, 4, 7}
	} else if nama == "terburuk" {
		contoh = deret(kecil)
		susunTerburuk(contoh, make([]Berita, 8), 0, 8, "iteratif")
		for i = 0; i < 8; i++ {
			kecil[i] = contoh[i].ID
		}
	}
	k = jejakPutaran(kecil)
	k.Iteratif = hitungKasus(nama, "iteratif")
	k.Rekursif = hitungKasus(nama, "rekursif")
	return k
}

type tumbuh struct {
	N       int     `json:"n"`
	Log     float64 `json:"log"`
	NLogN   float64 `json:"nlogn"`
	Kuadrat float64 `json:"kuadrat"`
	Kali    float64 `json:"kali"` // n² dibagi n·log₂ n
}

func buatTumbuh(n int) tumbuh {
	var f, kuadrat float64
	f = nLogN(n)
	kuadrat = float64(n) * float64(n)
	if f == 0 {
		return tumbuh{N: n, Kuadrat: kuadrat}
	}
	return tumbuh{n, f / float64(n), f, kuadrat, kuadrat / f}
}

type ringkasanBerita struct {
	Jumlah  int   `json:"jumlah"`
	Hari    int   `json:"hari"`
	PerHari int   `json:"perHari"`
	Awal    int64 `json:"awal"`
	Akhir   int64 `json:"akhir"`
}

func ringkas(urut []Berita) ringkasanBerita {
	var info ringkasanBerita

	info.Jumlah = len(urut)
	info.Hari = len(hitungSebaran(urut, ""))
	info.PerHari = (info.Jumlah + info.Hari/2) / info.Hari
	info.Awal = urut[0].Tanggal
	info.Akhir = urut[info.Jumlah-1].Tanggal
	return info
}

// tingkatPohon adalah satu baris pohon rekursi: 2^k bagian yang masing-masing berisi n/2^k data.
type tingkatPohon struct {
	Bagian  int `json:"bagian"`
	Isi     int `json:"isi"`
	Langkah int `json:"langkah"` // biaya menggabungkan seluruh bagian; 0 pada basis
	Total   int `json:"total"`   // jumlah langkah dari basis sampai tingkat ini
}

// buatPohon menyusun pohon rekursi untuk n pangkat dua, dari akar sampai basis.
func buatPohon(n int) []tingkatPohon {
	var pohon []tingkatPohon
	var isi, k int
	for isi = n; isi >= 1; isi = isi / 2 {
		pohon = append(pohon, tingkatPohon{Bagian: n / isi, Isi: isi})
	}
	for k = len(pohon) - 2; k >= 0; k-- {
		pohon[k].Langkah = pohon[k].Bagian * pohon[k].Isi
		pohon[k].Total = pohon[k+1].Total + pohon[k].Langkah
	}
	return pohon
}
