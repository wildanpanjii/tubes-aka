package main

import (
	"context"
	"encoding/binary"
	"encoding/json"
	"math"
	"math/bits"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

// Tes tidak bergantung pada file dataset: datanya dibuat di sini.
func TestMain(m *testing.M) {
	for i := range 2000 {
		judul := []string{"Corona di Jakarta", "Harga naik", "Corona corona lagi"}[i%3]
		semua["kaggle"] = append(semua["kaggle"], Berita{Judul: judul, Tanggal: int64((i * 7919) % 311)})
	}
	semua[gabungan] = slices.Concat(semua["kaggle"], semua["kaggle"])
	os.Exit(m.Run())
}

func TestMuatCSV(t *testing.T) {
	f := filepath.Join(t.TempDir(), "a.csv")
	os.WriteFile(f, []byte("date,url,title,category\n02/26/2020,u,\"Corona, lagi\",news\n"), 0o600)
	d, err := muatCSV(f, sumberData["kaggle"])
	if err != nil || len(d) != 1 || d[0].Judul != "Corona, lagi" || d[0].Tanggal != 1582675200 {
		t.Fatal(d, err)
	}
	beriSkor(d, " CORONA ")
	if d[0].Skor != 1 {
		t.Fatal("skor", d[0].Skor)
	}
}

func TestKeduaVersiSamaDenganSortStabil(t *testing.T) {
	for _, n := range []int{0, 1, 2, 3, 5, 8, 17, 100, 1023, 1024, 1025} {
		for namaKunci, c := range pembanding {
			data := buatData("kaggle", n, 42)
			beriSkor(data, "corona")
			acuan := slices.Clone(data)
			slices.SortStableFunc(acuan, c)
			for nama, sort := range algoritma {
				hasil := slices.Clone(data)
				sort(hasil, c, nil)
				if !slices.Equal(hasil, acuan) {
					t.Errorf("%s salah untuk n=%d kunci=%s", nama, n, namaKunci)
				}
			}
		}
	}
}

// Animasi memutar ulang langkah yang dicatat; hasilnya harus terurut juga.
func TestLangkahAnimasi(t *testing.T) {
	for _, n := range []int{2, 3, 14, 33, 64} {
		data := buatData("kaggle", n, 7)
		c := pembanding["tanggal"]
		acuan := slices.Clone(data)
		slices.SortStableFunc(acuan, c)
		for nama := range algoritma {
			j := telusuri(nama, data, c)
			ids := make([]int, n)
			for i := range ids {
				ids[i] = i
			}
			for _, l := range j.Langkah {
				copy(ids[l.Lo:l.Hi], l.Urutan)
			}
			for i, b := range acuan {
				if ids[i] != b.ID {
					t.Fatalf("%s n=%d: langkah tidak menghasilkan urutan benar", nama, n)
				}
			}
			dalam := 0
			if nama == "rekursif" {
				dalam = bits.Len(uint(n-1)) + 1 // ceil(log2 n) + 1
			}
			if !j.Benar || len(j.Langkah) != n-1 || j.Kedalaman != dalam {
				t.Errorf("%s n=%d: benar=%v langkah=%d kedalaman=%d", nama, n, j.Benar, len(j.Langkah), j.Kedalaman)
			}
		}
	}
}

func TestMuatGutenberg(t *testing.T) {
	f := filepath.Join(t.TempDir(), "p.csv")
	os.WriteFile(f, []byte("Text#,Type,Issued,Title,Language\n1,Text,1971-12-01,\"Judul\r\nDua Baris\",en\n2,Sound,1972-01-01,Lagu,en\n"), 0o600)
	d, err := muatCSV(f, sumberData["gutenberg"])
	if err != nil || len(d) != 1 || d[0].Judul != "Judul Dua Baris" || d[0].Kategori != "en" {
		t.Fatal(d, err)
	}
}

// /api/run: tiap kondisi data dan pilihan algoritma menghasilkan jawaban benar; parameter salah ditolak.
func TestRun(t *testing.T) {
	ambil := func(query string) (*httptest.ResponseRecorder, []hasil) {
		w := httptest.NewRecorder()
		run(w, httptest.NewRequest("GET", "/api/run?"+query, nil))
		var j struct{ Hasil []hasil }
		json.NewDecoder(w.Body).Decode(&j)
		return w, j.Hasil
	}
	for _, k := range []string{"acak", "terurut", "terbalik", "terburuk"} {
		w, h := ambil("n=500&algo=both&key=judul&sumber=" + gabungan + "&kondisi=" + k)
		if w.Code != http.StatusOK || len(h) != 2 || !h[0].Benar || !h[1].Benar {
			t.Fatal(k, w.Code, h)
		}
	}
	if _, h := ambil("n=100&algo=rekursif&key=tanggal&sumber=" + gabungan + "&kondisi=acak"); len(h) != 1 || h[0].Algoritma != "rekursif" {
		t.Fatal(h)
	}
	if w, _ := ambil("n=999999&algo=both&key=tanggal&sumber=" + gabungan + "&kondisi=acak"); w.Code != http.StatusBadRequest {
		t.Fatal("n terlalu besar harus ditolak", w.Code)
	}
}

// Permintaan yang dibatalkan tidak diukur, sehingga antrean berikutnya tidak menunggu.
func TestDibatalkan(t *testing.T) {
	ctx, batal := context.WithCancel(t.Context())
	batal()
	w := httptest.NewRecorder()
	run(w, httptest.NewRequestWithContext(ctx, "GET", "/api/run?n=10&algo=both&key=tanggal&sumber=kaggle", nil))
	if w.Body.Len() != 0 {
		t.Error("tetap diukur", w.Body.String())
	}
}

func TestAnalisis(t *testing.T) {
	// Waktu yang persis 2·n·log₂ n menghasilkan garis teori yang sama persis; n = 1 bernilai 0.
	g := garisTeori([]titik{{1, []float64{0.5}}, {8, []float64{40, 56}}, {16, []float64{128}}})
	if g[0] != 0 || math.Abs(g[1]-48) > 1e-9 || math.Abs(g[2]-128) > 1e-9 {
		t.Error("garis teori", g)
	}
	if g := garisTeori([]titik{{1, []float64{0.5}}}); g[0] != 0 {
		t.Error("garis teori n=1", g)
	}
	if nama, selisih := tercepat([]hasil{{Algoritma: "iteratif", Ms: 2}, {Algoritma: "rekursif", Ms: 1.5}}); nama != "rekursif" || selisih != 25 {
		t.Error("tercepat", nama, selisih)
	}
	for _, ms := range []float64{2, 1.9995} { // sama persis, dan selisih yang akan tertulis 0%
		if nama, _ := tercepat([]hasil{{Algoritma: "iteratif", Ms: 2}, {Algoritma: "rekursif", Ms: ms}}); nama != "" {
			t.Error("seri", ms, nama)
		}
	}
	data := []Berita{{ID: 0, Tanggal: 30, Skor: 0}, {ID: 1, Tanggal: 10, Skor: 2}, {ID: 2, Tanggal: 30, Skor: 0}, {ID: 3, Tanggal: 5, Skor: 1}}
	for key, mau := range map[string][]float64{"tanggal": {100, 200.0 / 3, 100, 100.0 / 3}, "kata": {50, 100, 25, 75}} {
		for i, x := range tinggiBatang(key, data, pembanding[key]) {
			if math.Abs(x-mau[i]) > 1e-9 {
				t.Error("tinggi", key, i, x, mau[i])
			}
		}
	}
	w := httptest.NewRecorder()
	ukuran(w, httptest.NewRequest("GET", "/api/ukuran?daftar=10.000,1000,+10,x,10,,-5,0,2", nil))
	if s := strings.TrimSpace(w.Body.String()); s != "[2,10,1000,10000]" {
		t.Error("ukuran", s)
	}
	w = httptest.NewRecorder()
	teori(w, httptest.NewRequest("POST", "/api/teori", strings.NewReader(`[[{"n":0,"ms":[1]}]]`)))
	if w.Code != http.StatusBadRequest {
		t.Error("titik tidak valid harus ditolak", w.Code)
	}
}

// Kasus terburuk: tiap penggabungan m data perlu tepat m-1 perbandingan jika nilainya unik.
func TestTerburuk(t *testing.T) {
	c := pembanding["tanggal"]
	for n := 1; n <= 300; n++ {
		for nama, sort := range algoritma {
			data := make([]Berita, n)
			for i := range data {
				data[i] = Berita{ID: i, Tanggal: int64(i)}
			}
			terurut := slices.Clone(data)
			susunTerburuk(data, belah[nama])
			jumlah, maks := 0, 0
			sort(data, hitung(c, &jumlah), func(lo, mid, hi, tingkat int, hasil []Berita) { maks += hi - lo - 1 })
			if jumlah != maks || !slices.Equal(data, terurut) {
				t.Fatalf("%s n=%d: %d perbandingan, seharusnya %d", nama, n, jumlah, maks)
			}
		}
	}
}

// Dengan nilai kembar pun, kasus terburuk tidak boleh lebih ringan dari kondisi lain.
func TestTerburukNilaiKembar(t *testing.T) {
	for key, c := range pembanding {
		for nama, sort := range algoritma {
			for _, n := range []int{100, 1000, 1024, 2000} {
				banding := map[string]int{}
				for _, kondisi := range []string{"acak", "terurut", "terbalik", "terburuk"} {
					data := buatData("kaggle", n, 42)
					beriSkor(data, "corona")
					susun(data, kondisi, c)
					if kondisi == "terburuk" {
						slices.SortStableFunc(data, c)
						susunTerburuk(data, belah[nama])
					}
					jumlah := 0
					sort(data, hitung(c, &jumlah), nil)
					banding[kondisi] = jumlah
				}
				for kondisi, jumlah := range banding {
					if jumlah > banding["terburuk"] {
						t.Errorf("%s %s n=%d: %s %d > terburuk %d", nama, key, n, kondisi, jumlah, banding["terburuk"])
					}
				}
			}
		}
	}
}

// Contoh 8 data dan potongan kode di layar Algoritma dan Analisis.
func TestPenjelasan(t *testing.T) {
	for nama, mau := range map[string][]int{"terbaik": {4, 4, 4, 12}, "rata": {4, 6, 6, 16}, "terburuk": {4, 6, 7, 17}} {
		k := buatKasus(nama)
		dapat := []int{}
		for _, p := range k.Putaran {
			dapat = append(dapat, p.Banding)
		}
		if dapat = append(dapat, k.Total); !slices.Equal(dapat, mau) || !slices.IsSorted(k.Putaran[2].Isi) {
			t.Error(nama, dapat, k)
		}
	}
	// n·⌈log₂ n⌉ - 2^⌈log₂ n⌉ + 1 untuk n = 10000
	if k := buatKasus("terburuk"); k.Rekursif != 10000*14-16384+1 {
		t.Error("worst case rekursif", k.Rekursif)
	}
	w := httptest.NewRecorder()
	penjelasan(w, httptest.NewRequest("GET", "/api/penjelasan", nil))
	var j struct {
		Kode  map[string]string
		Kerja map[string][]langkah
	}
	if err := json.NewDecoder(w.Body).Decode(&j); err != nil || len(j.Kode) != 3 {
		t.Fatal(err, j)
	}
	// Iteratif selesai per putaran, rekursif menuntaskan separuh kiri lebih dulu.
	for nama, mau := range map[string][]int{"iteratif": {0, 2, 4, 6, 0, 4, 0}, "rekursif": {0, 2, 0, 4, 6, 4, 0}} {
		dapat := []int{}
		for _, l := range j.Kerja[nama] {
			dapat = append(dapat, l.Lo)
		}
		if !slices.Equal(dapat, mau) {
			t.Error("urutan kerja", nama, dapat)
		}
	}
	for nama, kode := range j.Kode {
		if !strings.Contains(kode, "merge(a") || !strings.HasSuffix(kode, "}") {
			t.Error("potongan kode", nama, kode)
		}
	}
}

// Judul diurutkan A-Z tanpa membedakan huruf besar dan tanda kutip; kata kunci mendahulukan yang memuatnya.
func TestUrutanAbjad(t *testing.T) {
	for key, mau := range map[string][]string{
		"judul": {"Anies corona", "'Bali' ramai", "corona CORONA", "Dana desa"},
		"kata":  {"Anies corona", "corona CORONA", "'Bali' ramai", "Dana desa"},
	} {
		for nama, sort := range algoritma {
			data := []Berita{{Judul: "Dana desa"}, {Judul: "corona CORONA"}, {Judul: "'Bali' ramai"}, {Judul: "Anies corona"}}
			beriSkor(data, "Corona")
			sort(data, pembanding[key], nil)
			for i, b := range data {
				if b.Judul != mau[i] {
					t.Errorf("%s %s posisi %d: %s, seharusnya %s", nama, key, i, b.Judul, mau[i])
				}
			}
		}
	}
}

// Jejak susunan buatan pengguna: tiap perbandingan mengambil yang lebih kecil, susunan salah ditolak.
func TestJejakSusunan(t *testing.T) {
	ambil := func(isi string) (int, kasus) {
		w := httptest.NewRecorder()
		jejakSusunan(w, httptest.NewRequest("GET", "/api/jejak?isi="+isi, nil))
		var k kasus
		json.NewDecoder(w.Body).Decode(&k)
		return w.Code, k
	}
	kode, k := ambil("8,7,6,5,4,3,2,1")
	if kode != http.StatusOK || k.Total != 12 || len(k.Putaran) != 3 || !slices.IsSorted(k.Putaran[2].Isi) {
		t.Fatal(kode, k)
	}
	for _, p := range k.Putaran {
		for _, l := range p.Langkah {
			if l.Ambil != min(l.Kiri, l.Kanan) {
				t.Error("yang disalin bukan yang lebih kecil", l)
			}
		}
	}
	for _, isi := range []string{"", "1,2,3", "1,1,2,3,4,5,6,7", "a,2,3,4,5,6,7,8", "1,2,3,4,5,6,7,8,9"} {
		if kode, _ := ambil(isi); kode != http.StatusBadRequest {
			t.Errorf("%q harus ditolak, bukan %d", isi, kode)
		}
	}
}

func TestSebaran(t *testing.T) {
	w := httptest.NewRecorder()
	sebaran(w, httptest.NewRequest("GET", "/api/sebaran?cari=corona", nil))
	var hari []hariTerbit
	json.NewDecoder(w.Body).Decode(&hari)
	jumlah, cocok := 0, 0
	for _, h := range hari {
		jumlah += h.Jumlah
		cocok += h.Cocok
		if (h.Cocok > 0) != strings.Contains(strings.ToLower(h.Contoh), "corona") {
			t.Error("contoh", h)
		}
	}
	if len(hari) != 311 || jumlah != 2000 || cocok != 1333 {
		t.Error(len(hari), jumlah, cocok)
	}
	if !slices.IsSortedFunc(hari, func(a, b hariTerbit) int { return int(a.Tanggal - b.Tanggal) }) {
		t.Error("tanggal tidak berurutan")
	}
}

func TestPohon(t *testing.T) {
	for _, n := range []int{8, 16, 32} {
		pohon := buatPohon(n)
		if akar, mau := pohon[0], int(nLogN(n)+.5); akar.Total != mau || akar.Isi != n {
			t.Errorf("n=%d: akar %+v, mau total %d", n, akar, mau)
		}
		if basis := pohon[len(pohon)-1]; basis != (tingkatPohon{Bagian: n, Isi: 1}) {
			t.Errorf("n=%d: basis %+v", n, basis)
		}
	}
}

// Seluruh 8! susunan: lengkap, batasnya best dan worst case, dan contohnya cocok untuk kedua versi.
// Rata-rata menggabungkan m + m data acak adalah 2m - 2m/(m+1), jadi untuk 8 data 4 + 16/3 + 32/5 = 236/15.
func TestSemuaSusunan(t *testing.T) {
	kelompok, rata := semuaSusunan()
	total := 0
	for i, k := range kelompok {
		total += k.Susunan
		for nama, sort := range algoritma {
			jumlah := 0
			sort(deret(k.Contoh), hitung(tanggal, &jumlah), nil)
			if jumlah != k.Banding || k.Banding != 12+i {
				t.Errorf("%s %v: %d perbandingan, kelompok %d", nama, k.Contoh, jumlah, k.Banding)
			}
		}
	}
	if len(kelompok) != 6 || total != 40320 || math.Abs(rata-236.0/15) > 1e-9 {
		t.Error(len(kelompok), total, rata)
	}
}

// Laut: dimainkan ulang dari urutan awal, tiap penggabungan hanya menata ulang isi bagiannya, dan akhirnya terurut.
func TestLaut(t *testing.T) {
	ambil := func(query string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		lautBerita(w, httptest.NewRequest("GET", "/api/laut"+query, nil))
		return w
	}
	var deret []int
	for isi := ambil("").Body.Bytes(); len(isi) > 0; isi = isi[4:] {
		deret = append(deret, int(binary.LittleEndian.Uint32(isi)))
	}
	n, awal, sisa := deret[0], deret[1:deret[0]+1], deret[deret[0]+1:]
	for _, nama := range []string{"iteratif", "rekursif"} {
		kini := slices.Clone(awal)
		for lo, hi := 0, 0; hi-lo < n; {
			lo, hi = sisa[0], sisa[1]
			hasil := sisa[2 : 2+hi-lo]
			sebelum := slices.Sorted(slices.Values(kini[lo:hi]))
			if hi-lo < kecilLaut || !slices.Equal(sebelum, hasil) {
				t.Fatalf("%s: penggabungan %d sampai %d salah", nama, lo, hi)
			}
			copy(kini[lo:], hasil)
			sisa = sisa[2+hi-lo:]
		}
		if len(kini) != 2000 || !slices.IsSorted(kini) || kini[n-1] != n-1 {
			t.Error(nama, "tidak terurut")
		}
	}
	if len(sisa) > 0 {
		t.Error("ada sisa", len(sisa))
	}
	var pertama, terakhir Berita
	json.NewDecoder(ambil("?ke=0").Body).Decode(&pertama)
	json.NewDecoder(ambil("?ke=1999").Body).Decode(&terakhir)
	if pertama.Tanggal != 0 || terakhir.Tanggal != 310 {
		t.Error("judul menurut peringkat", pertama, terakhir)
	}
	for _, ke := range []string{"-1", "2000", "x", ""} {
		if kode := ambil("?ke=" + ke).Code; kode != http.StatusBadRequest {
			t.Errorf("ke=%q harus ditolak, bukan %d", ke, kode)
		}
	}
}
