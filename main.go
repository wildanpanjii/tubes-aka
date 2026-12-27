package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strings"
	"sync"
)

// Server hanya menerima pengaturan. Seluruh berita diambil dari CSV Kaggle di komputer ini.
var beritaUrut []Berita
var isiLaut []byte
var isiPenjelasan []byte
var kunciUkur sync.Mutex

func main() {
	var err error
	berita, err = muatCSV(lokasiCSV)
	if err != nil {
		fmt.Println("Dataset tidak bisa dibaca.", err)
		fmt.Println("Unduh dari", alamatKaggle, "lalu taruh di", lokasiCSV)
		os.Exit(1)
	}
	kode, err := os.ReadFile("sort.go")
	if err != nil {
		fmt.Println(err)
		os.Exit(1)
	}
	fmt.Println("Jumlah berita Kaggle:", len(berita))
	// Siapkan grafik yang sama untuk semua pengunjung sebelum melayani permintaan.
	urut, deret := buatLaut()
	beritaUrut = urut
	isiLaut, err = json.Marshal(deret)
	if err != nil {
		fmt.Println(err)
		os.Exit(1)
	}
	isiPenjelasan, err = json.Marshal(isiHalaman(string(kode)))
	if err != nil {
		fmt.Println(err)
		os.Exit(1)
	}
	http.Handle("/", http.FileServer(http.Dir("static")))
	http.HandleFunc("/api/run", run)
	http.HandleFunc("/api/data", dataBerita)
	http.HandleFunc("/api/simulasi", simulasi)
	http.HandleFunc("/api/laut", lautBerita)
	http.HandleFunc("/api/ukuran", ukuran)
	http.HandleFunc("/api/teori", teori)
	http.HandleFunc("/api/penjelasan", penjelasan)
	http.HandleFunc("/api/jejak", jejakSusunan)
	http.HandleFunc("/api/sebaran", sebaran)
	port := os.Getenv("PORT")
	if port == "" {
		port = "8765"
	}
	fmt.Println("Buka http://localhost:" + port)
	fmt.Println(http.ListenAndServe("127.0.0.1:"+port, nil))
	os.Exit(1)
}

func kirim(w http.ResponseWriter, isi any) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(isi)
}

func pilihanValid(sumber, kunci, kondisi string, bolehTerburuk bool) bool {
	return (sumber == "" || sumber == "kaggle") &&
		(kunci == "tanggal" || kunci == "kata") &&
		(kondisi == "acak" || kondisi == "terurut" || kondisi == "terbalik" || (bolehTerburuk && kondisi == "terburuk"))
}

// GET /api/run?n=1000&algo=both&key=tanggal&kondisi=acak
func run(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	n := bilangan(q.Get("n"))
	kunci, kondisi, versi := q.Get("key"), q.Get("kondisi"), q.Get("algo")
	if kondisi == "" {
		kondisi = "acak"
	}
	nama := []string{versi}
	if versi == "both" {
		nama = versiSort[:]
	} else if versi != "iteratif" && versi != "rekursif" {
		http.Error(w, "algoritma tidak valid", http.StatusBadRequest)
		return
	}
	if n < 1 || n > len(berita) || !pilihanValid(q.Get("sumber"), kunci, kondisi, true) {
		http.Error(w, fmt.Sprintf("parameter tidak valid (n: 1-%d)", len(berita)), http.StatusBadRequest)
		return
	}

	// Jangan jalankan dua pengukuran sekaligus.
	kunciUkur.Lock()
	defer kunciUkur.Unlock()
	daftar := make([]hasil, len(nama))
	for i := 0; i < len(nama); i++ {
		if r.Context().Err() != nil {
			return
		}
		data := siapkanData(n, benih, kunci, q.Get("cari"), kondisi, nama[i])
		ms, terurut := ukur(nama[i], data, kunci)
		daftar[i] = analisisHasil(nama[i], kunci, data, terurut, ms)
	}
	pemenang, selisih := tercepat(daftar)
	kirim(w, map[string]any{"hasil": daftar, "nlogn": nLogN(n), "pemenang": pemenang, "selisih": selisih})
}

// GET /api/data?n=10&seed=42&key=tanggal&kondisi=acak
func dataBerita(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	n, seed := bilangan(q.Get("n")), benih
	if q.Has("seed") {
		seed = bilangan(q.Get("seed"))
	}
	kunci, kondisi := q.Get("key"), q.Get("kondisi")
	if kondisi == "" {
		kondisi = "acak"
	}
	if n < 2 || n > 200 || n > len(berita) || seed < 1 || seed >= 2147483647 || !pilihanValid(q.Get("sumber"), kunci, kondisi, false) {
		http.Error(w, "parameter tidak valid (n: 2-200)", http.StatusBadRequest)
		return
	}
	kirim(w, siapkanData(n, int64(seed), kunci, q.Get("cari"), kondisi, "iteratif"))
}

// POST /api/simulasi memberi animasi lebih dulu. Waktu diminta setelah pilihan pengguna tetap.
func simulasi(w http.ResponseWriter, r *http.Request) {
	var minta struct {
		N                  int
		Key, Cari, Kondisi string
		Ukur               bool
	}
	pembaca := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20))
	pembaca.DisallowUnknownFields()
	if r.Method != http.MethodPost || pembaca.Decode(&minta) != nil ||
		minta.N < 2 || minta.N > 200 || minta.N > len(berita) || !pilihanValid("", minta.Key, minta.Kondisi, false) {
		http.Error(w, "pengaturan tidak valid (2-200 berita)", http.StatusBadRequest)
		return
	}
	data := siapkanData(minta.N, benih, minta.Key, minta.Cari, minta.Kondisi, "iteratif")
	if minta.Ukur {
		kunciUkur.Lock()
		defer kunciUkur.Unlock()
		var a, b catatan
		if r.Context().Err() != nil {
			return
		}
		a.Ms, _ = ukur("iteratif", data, minta.Key)
		if r.Context().Err() != nil {
			return
		}
		b.Ms, _ = ukur("rekursif", data, minta.Key)
		kirim(w, map[string]any{"iteratif": a, "rekursif": b})
		return
	}
	iteratif := telusuri("iteratif", data, minta.Key)
	rekursif := telusuri("rekursif", data, minta.Key)
	akhir := iteratif.Langkah[len(iteratif.Langkah)-1].Urutan
	kirim(w, map[string]any{
		"data": data, "iteratif": iteratif, "rekursif": rekursif,
		"tinggi": tinggiBatang(minta.Key, data, akhir),
		"buffer": len(data),
	})
}

func ukuran(w http.ResponseWriter, r *http.Request) {
	daftar := daftarUkuran(r.URL.Query().Get("daftar"))
	if len(daftar) > 0 && daftar[len(daftar)-1] > len(berita) {
		http.Error(w, fmt.Sprintf("Maksimal %d berita.", len(berita)), http.StatusBadRequest)
		return
	}
	kirim(w, daftar)
}

func teori(w http.ResponseWriter, r *http.Request) {
	var grafik [][]titik
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&grafik) != nil {
		http.Error(w, "grafik tidak valid", http.StatusBadRequest)
		return
	}
	garis := make([][]float64, len(grafik))
	for i := 0; i < len(grafik); i++ {
		for j := 0; j < len(grafik[i]); j++ {
			d := grafik[i][j]
			if d.N < 1 || len(d.Ms) == 0 {
				http.Error(w, "titik grafik tidak valid", http.StatusBadRequest)
				return
			}
		}
		garis[i] = garisTeori(grafik[i])
	}
	kirim(w, garis)
}

func jejakSusunan(w http.ResponseWriter, r *http.Request) {
	var ada [9]bool
	bagian := strings.Split(r.URL.Query().Get("isi"), ",")
	if len(bagian) != 8 {
		http.Error(w, "isikan delapan angka", http.StatusBadRequest)
		return
	}
	nilai := make([]int, 8)
	for i := 0; i < 8; i++ {
		x := bilangan(bagian[i])
		if x < 1 || x > 8 || ada[x] {
			http.Error(w, "isi harus angka 1 sampai 8, masing-masing satu kali", http.StatusBadRequest)
			return
		}
		ada[x] = true
		nilai[i] = x
	}
	kirim(w, jejakPutaran(nilai))
}

func sebaran(w http.ResponseWriter, r *http.Request) {
	kirim(w, hitungSebaran(beritaUrut, r.URL.Query().Get("cari")))
}

func lautBerita(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	if !q.Has("ke") {
		w.Header().Set("Content-Type", "application/json")
		w.Write(isiLaut)
		return
	}
	ke := bilangan(q.Get("ke"))
	if ke < 0 || ke >= len(beritaUrut) || fmt.Sprint(ke) != q.Get("ke") {
		http.Error(w, "peringkat tidak ada", http.StatusBadRequest)
		return
	}
	kirim(w, beritaUrut[ke])
}

func penjelasan(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Write(isiPenjelasan)
}

// Tampilkan prosedur yang sama dengan yang dipakai server.
func potongKode(kode, awal, akhir string) string {
	_, isi, _ := strings.Cut(kode, awal)
	isi, _, _ = strings.Cut(isi, akhir)
	return strings.TrimSpace(awal + isi)
}

func isiHalaman(kode string) map[string]any {
	kode = strings.ReplaceAll(kode, "\r\n", "\n")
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
	kerja := map[string][]langkah{}
	for _, nama := range versiSort {
		c := catatan{batas: 1}
		urutkan(deret(kasus["rata"].Awal), nama, "tanggal", &c)
		kerja[nama] = c.Langkah
	}
	return map[string]any{
		"berita": ringkas(beritaUrut),
		"kode": map[string]string{
			"pembanding": potongKode(kode, "// dahulukanKiri", "// merge mengembalikan"),
			"merge":      potongKode(kode, "// merge mengembalikan", "// I.S. A[kiri..kanan-1]"),
			"rekursif":   potongKode(kode, "// I.S. A[kiri..kanan-1]", "// I.S. A[awal..akhir-1]"),
			"iteratif":   potongKode(kode, "// I.S. A[awal..akhir-1]", "\x00"),
		},
		"kasus": kasus, "kerja": kerja, "tabel": tabel, "kurva": kurva,
		"semua": map[string]any{"kelompok": kelompok, "rata": rata},
		"pohon": map[int][]tingkatPohon{8: buatPohon(8), 16: buatPohon(16), 32: buatPohon(32)},
	}
}
