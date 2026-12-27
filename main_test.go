package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// Tes server memakai data kecil agar dapat dijalankan tanpa mengunduh CSV.
func TestMain(m *testing.M) {
	berita = contohData(2000)
	urut, deret := buatLaut()
	beritaUrut = urut
	isiLaut, _ = json.Marshal(deret)
	os.Exit(m.Run())
}

func TestMuatCSV(t *testing.T) {
	f := filepath.Join(t.TempDir(), "a.csv")
	tulis := func(isi string) {
		if err := os.WriteFile(f, []byte(isi), 0600); err != nil {
			t.Fatal(err)
		}
	}
	tulis("date,url,title,category\n02/26/2020,u,\"Corona, lagi\",news\n")
	d, err := muatCSV(f)
	if err != nil || len(d) != 1 || d[0].Judul != "Corona, lagi" || d[0].Tanggal != 1582675200 {
		t.Fatal(d, err)
	}
	for _, salah := range []string{"", "date,url,title,category\n", "x,url,title,category\n1,2,3,4", "date,url,title,category\n13/32/2020,u,salah,news"} {
		tulis(salah)
		if _, err := muatCSV(f); err == nil {
			t.Error("CSV salah diterima", salah)
		}
	}
}

func TestHanyaBerita(t *testing.T) {
	for _, q := range []string{"key=judul", "key=tanggal&sumber=gutenberg", "key=kata&sumber=gabungan", "key=lain"} {
		for _, f := range []http.HandlerFunc{dataBerita, run} {
			w := httptest.NewRecorder()
			f(w, httptest.NewRequest("GET", "/?n=10&algo=both&"+q, nil))
			if w.Code != http.StatusBadRequest {
				t.Fatal(q, w.Code)
			}
		}
	}
	for _, kunci := range []string{"tanggal", "kata"} {
		w := httptest.NewRecorder()
		dataBerita(w, httptest.NewRequest("GET", "/api/data?n=40&kondisi=acak&cari=corona&key="+kunci, nil))
		var data []Berita
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &data) != nil || len(data) != 40 {
			t.Fatal(kunci, w.Code)
		}
	}
}

func TestSimulasi(t *testing.T) {
	ambil := func(isi string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		simulasi(w, httptest.NewRequest("POST", "/api/simulasi", strings.NewReader(isi)))
		return w
	}
	for _, salah := range []string{
		`{"n":40,"key":"judul","kondisi":"acak"}`,
		`{"n":10,"key":"kata","kondisi":"acak","data":[{}]}`,
		`{"n":10,"key":"kata","kondisi":"acak","sumber":"lain"}`,
		`{"n":201,"key":"tanggal","kondisi":"acak"}`,
	} {
		if ambil(salah).Code != http.StatusBadRequest {
			t.Fatal("simulasi salah diterima", salah)
		}
	}
	var s struct {
		Iteratif, Rekursif catatan
		Data               []Berita
		Tinggi             []float64
	}
	w := ambil(`{"n":40,"key":"kata","cari":"corona","kondisi":"terbalik"}`)
	if json.Unmarshal(w.Body.Bytes(), &s) != nil || len(s.Data) != 40 || len(s.Tinggi) != 40 || !s.Iteratif.Benar || !s.Rekursif.Benar {
		t.Fatal("simulasi", w.Code)
	}
	w = ambil(`{"n":40,"key":"kata","cari":"corona","kondisi":"terbalik","ukur":true}`)
	if json.Unmarshal(w.Body.Bytes(), &s) != nil || s.Iteratif.Ms <= 0 || s.Rekursif.Ms <= 0 {
		t.Fatal("pengukuran", w.Body.String())
	}
}

func TestRun(t *testing.T) {
	ambil := func(query string) (*httptest.ResponseRecorder, []hasil) {
		w := httptest.NewRecorder()
		run(w, httptest.NewRequest("GET", "/api/run?"+query, nil))
		var j struct{ Hasil []hasil }
		json.NewDecoder(w.Body).Decode(&j)
		return w, j.Hasil
	}
	for _, k := range []string{"acak", "terurut", "terbalik", "terburuk"} {
		w, h := ambil("n=501&algo=both&key=kata&cari=corona&kondisi=" + k)
		if w.Code != http.StatusOK || len(h) != 2 || !h[0].Benar || !h[1].Benar || h[0].Ms <= 0 || h[1].Ms <= 0 {
			t.Fatal(k, w.Code, h)
		}
	}
	if _, h := ambil("n=1&algo=rekursif&key=tanggal&kondisi=acak"); len(h) != 1 || h[0].Algoritma != "rekursif" || h[0].Rasio != 0 || h[0].Ms <= 0 || h[0].Banding != 0 {
		t.Fatal(h)
	}
	if w, _ := ambil("n=2001&algo=both&key=tanggal&kondisi=acak"); w.Code != http.StatusBadRequest {
		t.Fatal("n terlalu besar harus ditolak", w.Code)
	}
}

// Permintaan yang dibatalkan tidak diukur, sehingga antrean berikutnya tidak menunggu.
func TestDibatalkan(t *testing.T) {
	ctx, batal := context.WithCancel(t.Context())
	batal()
	w := httptest.NewRecorder()
	run(w, httptest.NewRequestWithContext(ctx, "GET", "/api/run?n=10&algo=both&key=tanggal", nil))
	if w.Body.Len() != 0 {
		t.Error("tetap diukur", w.Body.String())
	}
}

func TestUkuranDanTeori(t *testing.T) {
	w := httptest.NewRecorder()
	ukuran(w, httptest.NewRequest("GET", "/api/ukuran?daftar=2.000,1000,+10,x,10,,-5,0,2,11x", nil))
	if s := strings.TrimSpace(w.Body.String()); s != "[2,10,1000,2000]" {
		t.Error("ukuran", s)
	}
	w = httptest.NewRecorder()
	ukuran(w, httptest.NewRequest("GET", "/api/ukuran?daftar=1,2.001", nil))
	if w.Code != http.StatusBadRequest {
		t.Error("ukuran di atas jumlah data diterima")
	}
	w = httptest.NewRecorder()
	teori(w, httptest.NewRequest("POST", "/api/teori", strings.NewReader(`[[{"n":0,"ms":[1]}]]`)))
	if w.Code != http.StatusBadRequest {
		t.Error("titik tidak valid harus ditolak", w.Code)
	}
}

func TestKodeHalaman(t *testing.T) {
	kode, err := os.ReadFile("sort.go")
	if err != nil {
		t.Fatal(err)
	}
	isiPenjelasan, err = json.Marshal(isiHalaman(string(kode)))
	if err != nil {
		t.Fatal(err)
	}
	w := httptest.NewRecorder()
	penjelasan(w, httptest.NewRequest("GET", "/api/penjelasan", nil))
	var j struct {
		Kode  map[string]string
		Kerja map[string][]langkah
	}
	if err := json.NewDecoder(w.Body).Decode(&j); err != nil || len(j.Kode) != 4 {
		t.Fatal(err, j)
	}
	// Iteratif selesai per putaran, rekursif menuntaskan separuh kiri lebih dulu.
	for nama, mau := range map[string][7]int{"iteratif": {0, 2, 4, 6, 0, 4, 0}, "rekursif": {0, 2, 0, 4, 6, 4, 0}} {
		dapat := []int{}
		for _, l := range j.Kerja[nama] {
			dapat = append(dapat, l.Lo)
		}
		if len(dapat) != 7 || [7]int(dapat) != mau {
			t.Error("urutan kerja", nama, dapat)
		}
	}
	for nama, kode := range j.Kode {
		if !strings.Contains(kode, "func ") || !strings.HasSuffix(kode, "}") {
			t.Error("potongan kode", nama, kode)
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
	if kode != http.StatusOK || k.Total != 12 || len(k.Putaran) != 3 || [8]int(k.Putaran[2].Isi) != [8]int{1, 2, 3, 4, 5, 6, 7, 8} {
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
	for i := 1; i < len(hari); i++ {
		if hari[i-1].Tanggal >= hari[i].Tanggal {
			t.Error("tanggal tidak berurutan")
		}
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
	if err := json.Unmarshal(ambil("").Body.Bytes(), &deret); err != nil {
		t.Fatal(err)
	}
	n, awal, sisa := deret[0], deret[1:deret[0]+1], deret[deret[0]+1:]
	for _, nama := range []string{"iteratif", "rekursif"} {
		kini := append([]int{}, awal...)
		for lo, hi := 0, 0; hi-lo < n; {
			lo, hi = sisa[0], sisa[1]
			hasil := sisa[2 : 2+hi-lo]
			ada := make(map[int]bool)
			for _, id := range kini[lo:hi] {
				ada[id] = true
			}
			for i, id := range hasil {
				if !ada[id] || i > 0 && hasil[i-1] >= id {
					t.Fatal("urutan tidak valid", nama, lo, hi)
				}
			}
			if hi-lo < kecilLaut {
				t.Fatalf("%s: penggabungan %d sampai %d salah", nama, lo, hi)
			}
			copy(kini[lo:], hasil)
			sisa = sisa[2+hi-lo:]
		}
		if len(kini) != 2000 || kini[n-1] != n-1 {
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
