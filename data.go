package main

import (
	"encoding/csv"
	"fmt"
	"math/rand/v2"
	"os"
	"strings"
	"time"
)

const lokasiDataset = "data/indonesian-news-title.csv"

// semua berisi seluruh berita dari dataset, diisi sekali saat program mulai.
var semua []Berita

// muatCSV membaca Indonesian News Title Dataset: date,url,title,category.
func muatCSV(lokasi string) ([]Berita, error) {
	f, err := os.Open(lokasi)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	baris, err := csv.NewReader(f).ReadAll()
	if err != nil {
		return nil, err
	}
	if len(baris) < 2 || len(baris[0]) != 4 || baris[0][0] != "date" {
		return nil, fmt.Errorf("%s bukan dataset dengan kolom date,url,title,category", lokasi)
	}
	hasil := make([]Berita, 0, len(baris)-1)
	for i, b := range baris[1:] {
		t, err := time.Parse("01/02/2006", b[0])
		if err != nil {
			return nil, fmt.Errorf("baris %d: %w", i+2, err)
		}
		hasil = append(hasil, Berita{Judul: b[2], Kategori: b[3], Tanggal: t.Unix()})
	}
	return hasil, nil
}

// buatData mengambil n berita acak (tanpa pengulangan). Seed yang sama memberi
// data yang sama.
func buatData(n int, seed uint64) []Berita {
	r := rand.New(rand.NewPCG(seed, 42))
	data := make([]Berita, n)
	for i, j := range r.Perm(len(semua))[:n] {
		data[i] = semua[j]
		data[i].ID = i
	}
	return data
}

// beriSkor mengisi relevansi: berapa kali kata kunci muncul di judul.
func beriSkor(data []Berita, cari string) {
	cari = strings.ToLower(strings.TrimSpace(cari))
	for i := range data {
		data[i].Skor = 0
		if cari != "" {
			data[i].Skor = strings.Count(strings.ToLower(data[i].Judul), cari)
		}
	}
}
