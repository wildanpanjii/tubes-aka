package main

import (
	_ "embed"
	"maps"
	"math/rand/v2"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"sync"
)

// Isi bagian Kasus, Algoritma, dan Analisis.

//go:embed sort.go
var kodeSumber string

// potongKode mengambil bagian sort.go mulai dari teks awal sampai sebelum teks akhir.
func potongKode(awal, akhir string) string {
	_, isi, _ := strings.Cut(strings.ReplaceAll(kodeSumber, "\r\n", "\n"), awal)
	isi, _, _ = strings.Cut(isi, akhir)
	return strings.TrimSpace(awal + isi)
}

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

const skala = 10000

var tanggal = pembanding["tanggal"]

// deret membuat berita dengan tanggal sesuai nilai yang diberikan.
func deret(nilai []int) []Berita {
	data := make([]Berita, len(nilai))
	for i, x := range nilai {
		data[i] = Berita{ID: x, Tanggal: int64(x)}
	}
	return data
}

// jejakPutaran menjalankan versi iteratif dan mencatat isi array serta perbandingan tiap putaran.
func jejakPutaran(nilai []int) kasus {
	k := kasus{Awal: nilai}
	isi := slices.Clone(nilai)
	var langkah []bandingan                        // milik penggabungan yang sedang berjalan
	catatBanding := func(kanan, kiri Berita) int { // merge memanggil cmp(kanan, kiri)
		x, ambil := tanggal(kanan, kiri), kiri.ID
		if x < 0 {
			ambil = kanan.ID
		}
		langkah = append(langkah, bandingan{kiri.ID, kanan.ID, ambil})
		return x
	}
	mergeSortIteratif(deret(nilai), catatBanding, func(lo, mid, hi, tingkat int, hasil []Berita) {
		for i, b := range hasil {
			isi[lo+i] = b.ID
		}
		if len(k.Putaran) < tingkat {
			k.Putaran = append(k.Putaran, putaran{})
		}
		p := &k.Putaran[tingkat-1]
		p.Isi = slices.Clone(isi)
		p.Langkah = append(p.Langkah, langkah...)
		p.Banding = len(p.Langkah)
		k.Total += len(langkah)
		langkah = nil
	})
	return k
}

// GET /api/jejak?isi=2,6,1,3,8,5,4,7: jejak untuk susunan 8 data yang dibuat pengguna.
func jejakSusunan(w http.ResponseWriter, r *http.Request) {
	nilai := []int{}
	for s := range strings.SplitSeq(r.URL.Query().Get("isi"), ",") {
		x, _ := strconv.Atoi(s) // yang bukan angka menjadi 0 dan ditolak di bawah
		nilai = append(nilai, x)
	}
	urut := slices.Clone(nilai)
	slices.Sort(urut)
	if !slices.Equal(urut, []int{1, 2, 3, 4, 5, 6, 7, 8}) {
		http.Error(w, "isi harus angka 1 sampai 8, masing-masing satu kali", http.StatusBadRequest)
		return
	}
	kirim(w, jejakPutaran(nilai))
}

// kelompokSusunan berisi susunan 8 data yang memerlukan jumlah perbandingan yang sama.
type kelompokSusunan struct {
	Banding int     `json:"banding"`
	Susunan int     `json:"susunan"`
	Persen  float64 `json:"persen"`
	Contoh  []int   `json:"contoh"`
}

// semuaSusunan mengurutkan seluruh 8! = 40.320 susunan 8 data, satu kali saat pertama diminta.
// Hasilnya dikelompokkan menurut jumlah perbandingan, beserta rata-ratanya (average case yang tepat).
var semuaSusunan = sync.OnceValues(func() (kelompok []kelompokSusunan, rata float64) {
	nilai, banyak := []int{1, 2, 3, 4, 5, 6, 7, 8}, 0
	perBanding := map[int]*kelompokSusunan{}
	var tukar func(k int)
	tukar = func(k int) {
		if k == len(nilai) {
			banding := 0
			mergeSortIteratif(deret(nilai), hitung(tanggal, &banding), nil)
			if perBanding[banding] == nil {
				perBanding[banding] = &kelompokSusunan{Banding: banding, Contoh: slices.Clone(nilai)}
			}
			perBanding[banding].Susunan++
			banyak++
			rata += float64(banding)
			return
		}
		for i := k; i < len(nilai); i++ {
			nilai[k], nilai[i] = nilai[i], nilai[k]
			tukar(k + 1)
			nilai[k], nilai[i] = nilai[i], nilai[k]
		}
	}
	tukar(0)
	for _, b := range slices.Sorted(maps.Keys(perBanding)) {
		k := perBanding[b]
		k.Persen = 100 * float64(k.Susunan) / float64(banyak)
		kelompok = append(kelompok, *k)
	}
	return kelompok, rata / float64(banyak)
})

type hariTerbit struct {
	Tanggal int64  `json:"tanggal"`
	Jumlah  int    `json:"jumlah"`
	Cocok   int    `json:"cocok"`  // judul yang memuat kata kunci
	Contoh  string `json:"contoh"` // judul pertama yang cocok
}

// beritaUrut berisi semua berita menurut tanggal, diurutkan satu kali saat pertama diminta.
var beritaUrut = sync.OnceValue(func() []Berita {
	data := slices.Clone(semua["kaggle"])
	mergeSortIteratif(data, tanggal, nil)
	return data
})

// GET /api/sebaran?cari=corona: banyaknya judul per tanggal dan yang memuat kata kunci.
func sebaran(w http.ResponseWriter, r *http.Request) {
	data := slices.Clone(beritaUrut())
	beriSkor(data, r.URL.Query().Get("cari"))
	hari := []hariTerbit{}
	for _, b := range data {
		if len(hari) == 0 || hari[len(hari)-1].Tanggal != b.Tanggal {
			hari = append(hari, hariTerbit{Tanggal: b.Tanggal})
		}
		h := &hari[len(hari)-1]
		h.Jumlah++
		h.Cocok += b.Skor
		if h.Cocok == 1 && b.Skor == 1 {
			h.Contoh = b.Judul
		}
	}
	kirim(w, hari)
}

func buatKasus(nama string) kasus {
	kecil := map[string][]int{
		"terbaik":  {1, 2, 3, 4, 5, 6, 7, 8},
		"rata":     {2, 6, 1, 3, 8, 5, 4, 7},
		"terburuk": {1, 2, 3, 4, 5, 6, 7, 8},
	}[nama]
	besar := make([]int, skala)
	for i := range besar {
		besar[i] = i
	}
	if nama == "terburuk" {
		contoh := deret(kecil)
		susunTerburuk(contoh, belah["iteratif"])
		for i, b := range contoh {
			kecil[i] = b.ID
		}
	}
	k := jejakPutaran(kecil)
	for algo, jumlah := range map[string]*int{"iteratif": &k.Iteratif, "rekursif": &k.Rekursif} {
		data := deret(besar)
		switch nama {
		case "rata":
			for i, j := range rand.New(rand.NewPCG(42, 42)).Perm(skala) {
				data[i].Tanggal = int64(j)
			}
		case "terburuk":
			susunTerburuk(data, belah[algo])
		}
		algoritma[algo](data, hitung(tanggal, jumlah), nil)
	}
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
	f, kuadrat := nLogN(n), float64(n)*float64(n)
	return tumbuh{n, f / float64(n), f, kuadrat, kuadrat / f}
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
	pohon := []tingkatPohon{}
	for isi := n; isi >= 1; isi /= 2 {
		pohon = append(pohon, tingkatPohon{Bagian: n / isi, Isi: isi})
	}
	for k := len(pohon) - 2; k >= 0; k-- {
		pohon[k].Langkah = pohon[k].Bagian * pohon[k].Isi
		pohon[k].Total = pohon[k+1].Total + pohon[k].Langkah
	}
	return pohon
}

// GET /api/penjelasan
func penjelasan(w http.ResponseWriter, r *http.Request) {
	berita := semua["kaggle"]
	hari := map[int64]bool{}
	for _, b := range berita {
		hari[b.Tanggal] = true
	}
	tabel := []tumbuh{}
	for _, n := range []int{10, 100, 1000, 10000, len(berita)} {
		tabel = append(tabel, buatTumbuh(n))
	}
	kurva := []tumbuh{}
	for n := 2; n <= 50; n++ {
		kurva = append(kurva, buatTumbuh(n))
	}
	kasus := map[string]kasus{"terbaik": buatKasus("terbaik"), "rata": buatKasus("rata"), "terburuk": buatKasus("terburuk")}
	kelompok, rata := semuaSusunan()
	kerja := map[string][]langkah{} // urutan penggabungan pada contoh 8 data
	for nama := range algoritma {
		kerja[nama] = telusuri(nama, deret(kasus["rata"].Awal), tanggal).Langkah
	}
	kirim(w, map[string]any{
		"berita": map[string]any{
			"jumlah": len(berita), "hari": len(hari), "perHari": (len(berita) + len(hari)/2) / len(hari),
			"awal": slices.MinFunc(berita, tanggal).Tanggal, "akhir": slices.MaxFunc(berita, tanggal).Tanggal,
		},
		"kode": map[string]string{
			"merge":    potongKode("// merge menggabungkan", "// ---------- Versi REKURSIF"),
			"rekursif": potongKode("func mergeSortRekursif", "// ---------- Versi ITERATIF"),
			"iteratif": potongKode("func mergeSortIteratif", "\x00"),
		},
		"kasus": kasus,
		"kerja": kerja,
		"tabel": tabel,
		"kurva": kurva,
		"semua": map[string]any{"kelompok": kelompok, "rata": rata},
		"pohon": map[int][]tingkatPohon{8: buatPohon(8), 16: buatPohon(16), 32: buatPohon(32)},
	})
}
