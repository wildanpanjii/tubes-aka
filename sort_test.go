package main

import (
	"encoding/json"
	"math/bits"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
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
	for _, k := range []string{"acak", "terurut", "terbalik"} {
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
