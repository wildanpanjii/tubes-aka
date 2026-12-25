package main

import (
	"encoding/csv"
	"fmt"
	"math/rand/v2"
	"os"
	"slices"
	"strings"
	"time"
	"unicode"
)

type sumber struct {
	lokasi, unduh string
	baca          func(baris []string) (b Berita, pakai bool, err error)
	kolom         []string // awal baris judul, untuk memastikan filenya benar
}

var sumberData = map[string]sumber{
	// date,url,title,category
	"kaggle": {
		lokasi: "data/indonesian-news-title.csv",
		unduh:  "https://www.kaggle.com/datasets/ibamibrahim/indonesian-news-title",
		kolom:  []string{"date", "url", "title", "category"},
		baca: func(b []string) (Berita, bool, error) {
			t, err := time.Parse("01/02/2006", b[0])
			return Berita{Judul: b[2], Kategori: b[3], Tanggal: t.Unix()}, true, err
		},
	},
	// Text#,Type,Issued,Title,Language,...; hanya yang bertipe Text (buku)
	"gutenberg": {
		lokasi: "data/pg_catalog.csv",
		unduh:  "https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv",
		kolom:  []string{"Text#", "Type", "Issued", "Title", "Language"},
		baca: func(b []string) (Berita, bool, error) {
			if b[1] != "Text" {
				return Berita{}, false, nil
			}
			t, err := time.Parse("2006-01-02", b[2])
			judul := strings.Join(strings.Fields(b[3]), " ") // judul bisa beberapa baris
			return Berita{Judul: judul, Kategori: b[4], Tanggal: t.Unix()}, true, err
		},
	},
}

// semua berisi isi tiap dataset, diisi sekali saat program mulai.
var semua = map[string][]Berita{}

// muatCSV membaca satu dataset.
func muatCSV(lokasi string, s sumber) ([]Berita, error) {
	f, err := os.Open(lokasi)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	baris, err := csv.NewReader(f).ReadAll()
	if err != nil {
		return nil, err
	}
	if len(baris) < 2 || len(baris[0]) < len(s.kolom) || !slices.Equal(baris[0][:len(s.kolom)], s.kolom) {
		return nil, fmt.Errorf("%s: kolomnya harus diawali %v", lokasi, s.kolom)
	}
	hasil := make([]Berita, 0, len(baris)-1)
	for i, b := range baris[1:] {
		berita, pakai, err := s.baca(b)
		if err != nil {
			return nil, fmt.Errorf("%s baris %d: %w", lokasi, i+2, err)
		}
		if pakai {
			hasil = append(hasil, berita)
		}
	}
	return hasil, nil
}

// buatData mengambil n berita acak (tanpa pengulangan). Seed yang sama memberi
// data yang sama.
func buatData(nama string, n int, seed uint64) []Berita {
	asal := semua[nama]
	r := rand.New(rand.NewPCG(seed, 42))
	data := make([]Berita, n)
	for i, j := range r.Perm(len(asal))[:n] {
		data[i] = asal[j]
		data[i].ID = i
	}
	return data
}

// beriSkor menandai judul yang memuat kata kunci dan mengisi judulKecil untuk urutan abjad.
// Tanda baca di depan judul, misalnya tanda kutip, diabaikan agar urutannya tetap A-Z.
func beriSkor(data []Berita, cari string) {
	cari = strings.ToLower(strings.TrimSpace(cari))
	for i := range data {
		data[i].Skor = 0
		kecil := strings.ToLower(data[i].Judul)
		data[i].judulKecil = strings.TrimLeftFunc(kecil, func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) })
		if cari != "" && strings.Contains(kecil, cari) {
			data[i].Skor = 1
		}
	}
}
