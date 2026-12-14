package main

import (
	"cmp"
	"embed"
	"encoding/json"
	"fmt"
	"io/fs"
	"log"
	"math/rand/v2"
	"net/http"
	"slices"
	"strconv"
	"sync"
	"time"
)

//go:embed static
var static embed.FS

var kataKunci = []string{"ekonomi", "politik", "pendidikan", "kesehatan", "teknologi", "olahraga",
	"budaya", "hukum", "lingkungan", "pariwisata", "pemilu", "banjir", "harga", "pasar", "bencana"}

var pembanding = map[string]Pembanding{
	"tanggal": func(a, b Berita) int { return cmp.Compare(a.Tanggal, b.Tanggal) },
	"kata":    func(a, b Berita) int { return cmp.Compare(a.Kata, b.Kata) },
}

var algoritma = map[string]func([]Berita, Pembanding, Catat){
	"iteratif": mergeSortIteratif,
	"rekursif": mergeSortRekursif,
}

// buatData menghasilkan berita dummy. Seed yang sama memberi data yang sama.
func buatData(n int, seed uint64) []Berita {
	r := rand.New(rand.NewPCG(seed, 42))
	awal := time.Date(2020, 1, 1, 0, 0, 0, 0, time.UTC)
	data := make([]Berita, n)
	for i := range data {
		kata := kataKunci[r.IntN(len(kataKunci))]
		data[i] = Berita{
			ID:      i,
			Judul:   fmt.Sprintf("Berita #%d tentang %s", i+1, kata),
			Kata:    kata,
			Tanggal: awal.AddDate(0, 0, r.IntN(1826)).Unix(), // 5 tahun
		}
	}
	return data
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
}

// Satu pengukuran pada satu waktu, agar permintaan tidak saling mengganggu.
var kunciUkur sync.Mutex

// GET /api/run?n=1000&algo=both&key=tanggal&kondisi=acak
func run(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	n, err := strconv.Atoi(q.Get("n"))
	c := pembanding[q.Get("key")]
	nama := []string{q.Get("algo")}
	if q.Get("algo") == "both" {
		nama = []string{"iteratif", "rekursif"}
	}
	if err != nil || n < 1 || n > 200000 || c == nil || algoritma[nama[0]] == nil {
		http.Error(w, "parameter tidak valid (n: 1-200000)", http.StatusBadRequest)
		return
	}

	kunciUkur.Lock()
	defer kunciUkur.Unlock()

	data := buatData(n, 42)
	susun(data, q.Get("kondisi"), c)
	acuan := slices.Clone(data)
	slices.SortStableFunc(acuan, c)

	var daftar []hasil
	for _, x := range nama {
		ms, terurut := ukur(algoritma[x], data, c)
		banding := 0
		algoritma[x](slices.Clone(data), hitung(c, &banding), nil) // di luar waktu ukur
		daftar = append(daftar, hasil{x, ms, slices.Equal(terurut, acuan), banding})
	}

	kirim(w, map[string]any{"hasil": daftar, "contoh": acuan[:min(3, n)]})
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

// GET /api/data?n=14&seed=1&key=tanggal&kondisi=acak
func dataBerita(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	n, err := strconv.Atoi(q.Get("n"))
	seed, err2 := strconv.ParseUint(q.Get("seed"), 10, 64)
	c := pembanding[q.Get("key")]
	if err != nil || err2 != nil || c == nil || n < 2 || n > 200 {
		http.Error(w, "parameter tidak valid (n: 2-200)", http.StatusBadRequest)
		return
	}
	data := buatData(n, seed)
	susun(data, q.Get("kondisi"), c)
	kirim(w, data)
}

func kirim(w http.ResponseWriter, isi any) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(isi)
}

func main() {
	halaman, err := fs.Sub(static, "static")
	if err != nil {
		log.Fatal(err)
	}
	http.Handle("/", http.FileServerFS(halaman))
	http.HandleFunc("/api/run", run)
	http.HandleFunc("/api/data", dataBerita)
	http.HandleFunc("/api/simulasi", simulasi)
	log.Println("Buka http://localhost:8765")
	log.Fatal(http.ListenAndServe("127.0.0.1:8765", nil))
}
