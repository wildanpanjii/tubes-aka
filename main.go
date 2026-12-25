package main

import (
	"cmp"
	"embed"
	"encoding/json"
	"fmt"
	"io/fs"
	"log"
	"math/bits"
	"net/http"
	"os"
	"runtime"
	"slices"
	"strconv"
	"sync"
	"time"
)

//go:embed static
var static embed.FS

var pembanding = map[string]Pembanding{
	"tanggal": func(a, b Berita) int { return cmp.Compare(a.Tanggal, b.Tanggal) },
	"judul":   func(a, b Berita) int { return cmp.Compare(a.judulKecil, b.judulKecil) }, // abjad A-Z
	"kata": func(a, b Berita) int { // yang memuat kata kunci dulu, lalu abjad A-Z
		return cmp.Or(cmp.Compare(b.Skor, a.Skor), cmp.Compare(a.judulKecil, b.judulKecil))
	},
}

// gabungan = berita Kaggle + katalog Gutenberg dijadikan satu sumber.
const gabungan = "gabungan"

var algoritma = map[string]func([]Berita, Pembanding, Catat){
	"iteratif": mergeSortIteratif,
	"rekursif": mergeSortRekursif,
}

// ukur mengembalikan waktu satu kali sort dalam milidetik: median dari 5 putaran
// (ditambah 1 pemanasan). Data kecil disort berkali-kali lalu dirata-rata agar
// terbaca timer. Penyalinan data tidak ikut diukur.
func ukur(sort func([]Berita, Pembanding, Catat), data []Berita, c Pembanding) (float64, []Berita) {
	batch := max(1, 200000/len(data))
	salinan := make([][]Berita, batch)
	var waktu []float64
	for putaran := 0; putaran <= 5; putaran++ {
		for i := range salinan {
			salinan[i] = slices.Clone(data)
		}
		runtime.GC() // agar pembersihan memori tidak terjadi di tengah pengukuran
		mulai := time.Now()
		for _, s := range salinan {
			sort(s, c, nil)
		}
		if putaran > 0 {
			waktu = append(waktu, float64(time.Since(mulai).Nanoseconds())/1e6/float64(batch))
		}
	}
	slices.Sort(waktu)
	return waktu[len(waktu)/2], salinan[0]
}

type hasil struct {
	Algoritma string  `json:"algoritma"`
	Ms        float64 `json:"ms"`
	Benar     bool    `json:"benar"`
	Banding   int     `json:"perbandingan"`
	Rasio     float64 `json:"rasio"` // nanodetik per satuan n·log₂ n, 0 jika n = 1
}

// Satu pengukuran pada satu waktu, agar permintaan tidak saling mengganggu.
var kunciUkur sync.Mutex

// GET /api/run?n=1000&algo=both&key=tanggal&kondisi=acak&cari=corona&sumber=gabungan
func run(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	n, err := strconv.Atoi(q.Get("n"))
	c := pembanding[q.Get("key")]
	nama := []string{q.Get("algo")}
	if q.Get("algo") == "both" {
		nama = []string{"iteratif", "rekursif"}
	}
	if err != nil || n < 1 || n > len(semua[q.Get("sumber")]) || c == nil || algoritma[nama[0]] == nil {
		http.Error(w, fmt.Sprintf("parameter tidak valid (n: 1-%d)", len(semua[q.Get("sumber")])), http.StatusBadRequest)
		return
	}

	kunciUkur.Lock()
	defer kunciUkur.Unlock()
	if r.Context().Err() != nil { // sudah dibatalkan selama menunggu giliran
		return
	}

	data := buatData(q.Get("sumber"), n, 42)
	beriSkor(data, q.Get("cari"))
	susun(data, q.Get("kondisi"), c)

	f := nLogN(n)
	var daftar []hasil
	for _, x := range nama {
		if q.Get("kondisi") == "terburuk" { // susunannya berbeda untuk tiap algoritma
			slices.SortStableFunc(data, c)
			susunTerburuk(data, belah[x])
		}
		acuan := slices.Clone(data)
		slices.SortStableFunc(acuan, c)
		ms, terurut := ukur(algoritma[x], data, c)
		banding := 0
		algoritma[x](slices.Clone(data), hitung(c, &banding), nil) // di luar waktu ukur
		rasio := 0.0
		if f > 0 {
			rasio = ms * 1e6 / f
		}
		daftar = append(daftar, hasil{x, ms, slices.Equal(terurut, acuan), banding, rasio})
	}

	pemenang, selisih := tercepat(daftar)
	kirim(w, map[string]any{"hasil": daftar, "nlogn": f, "pemenang": pemenang, "selisih": selisih})
}

// susun menata data sesuai kondisi: acak (biarkan), terurut, atau terbalik.
func susun(data []Berita, kondisi string, c Pembanding) {
	switch kondisi {
	case "terurut":
		slices.SortStableFunc(data, c)
	case "terbalik":
		slices.SortStableFunc(data, func(a, b Berita) int { return c(b, a) })
	}
}

// belah adalah titik tengah pada penggabungan terakhir n data.
var belah = map[string]func(n int) int{
	"iteratif": func(n int) int { return 1 << (bits.Len(uint(n-1)) - 1) }, // blok penuh terbesar: 1, 2, 4, ...
	"rekursif": func(n int) int { return n / 2 },
}

// susunTerburuk menata a yang sudah terurut menjadi kasus terburuk Merge Sort, yaitu proses
// merge yang dibalik: isi kiri dan kanan berselang-seling, sehingga tiap penggabungan n data
// perlu n-1 perbandingan. Nilai kembar mengurangi jumlah itu, karena sisi kanan yang nilainya
// sama dengan akhir sisi kiri langsung disalin; maka dari tiap pasangan yang kecil masuk kanan.
func susunTerburuk(a []Berita, belah func(n int) int) {
	n := len(a)
	if n < 2 {
		return
	}
	mid := belah(n)
	kiri, kanan := make([]Berita, 0, mid), make([]Berita, 0, n-mid)
	for i, b := range a {
		sisa := n - i // dihitung dari belakang agar dua data terakhir selalu berbeda sisi
		keKiri := sisa%2 == 1
		if sisa > 2*min(mid, n-mid) { // kelebihan isi sisi yang lebih besar
			keKiri = mid > n-mid
		}
		if keKiri {
			kiri = append(kiri, b)
		} else {
			kanan = append(kanan, b)
		}
	}
	copy(a, kiri)
	copy(a[mid:], kanan)
	susunTerburuk(a[:mid], belah)
	susunTerburuk(a[mid:], belah)
}

// GET /api/data?n=14&seed=1&key=tanggal&kondisi=acak
func dataBerita(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	n, err := strconv.Atoi(q.Get("n"))
	seed, err2 := strconv.ParseUint(q.Get("seed"), 10, 64)
	c := pembanding[q.Get("key")]
	if err != nil || err2 != nil || c == nil || n < 2 || n > 200 || len(semua[q.Get("sumber")]) < n {
		http.Error(w, "parameter tidak valid (n: 2-200)", http.StatusBadRequest)
		return
	}
	data := buatData(q.Get("sumber"), n, seed)
	beriSkor(data, q.Get("cari"))
	susun(data, q.Get("kondisi"), c)
	kirim(w, data)
}

func kirim(w http.ResponseWriter, isi any) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(isi)
}

func main() {
	for nama, s := range sumberData {
		isi, err := muatCSV(s.lokasi, s)
		if err != nil {
			log.Fatalf("Dataset tidak bisa dibaca: %v\nUnduh dari %s lalu taruh di %s", err, s.unduh, s.lokasi)
		}
		semua[nama] = isi
		log.Printf("%s: %d judul dimuat", nama, len(isi))
	}
	semua[gabungan] = slices.Concat(semua["kaggle"], semua["gutenberg"])
	log.Printf("%s: %d judul", gabungan, len(semua[gabungan]))
	// Dihitung sekarang, supaya halaman langsung terisi dan pengukuran waktu tidak terganggu.
	laut()
	semuaSusunan()
	beritaUrut()
	halaman, err := fs.Sub(static, "static")
	if err != nil {
		log.Fatal(err)
	}
	http.Handle("/", http.FileServerFS(halaman))
	http.HandleFunc("/api/run", run)
	http.HandleFunc("/api/data", dataBerita)
	http.HandleFunc("/api/simulasi", simulasi)
	http.HandleFunc("/api/laut", lautBerita)
	http.HandleFunc("/api/ukuran", ukuran)
	http.HandleFunc("/api/teori", teori)
	http.HandleFunc("/api/penjelasan", penjelasan)
	http.HandleFunc("/api/jejak", jejakSusunan)
	http.HandleFunc("/api/sebaran", sebaran)
	port := cmp.Or(os.Getenv("PORT"), "8765")
	log.Println("Buka http://localhost:" + port)
	log.Fatal(http.ListenAndServe("127.0.0.1:"+port, nil))
}
