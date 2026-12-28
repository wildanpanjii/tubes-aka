package main

import (
	"encoding/csv"
	"fmt"
	"os"
	"time"
)

const lokasiCSV = "data/indonesian-news-title.csv"
const alamatKaggle = "https://www.kaggle.com/datasets/ibamibrahim/indonesian-news-title"

// muatCSV membaca kolom date, url, title, category milik Indonesian News Title Dataset.
func muatCSV(lokasi string) ([]Berita, error) {
	var f *os.File
	var pembaca *csv.Reader
	var kolom []string
	var baris [][]string
	var data []Berita
	var tanggal time.Time
	var i int
	var err error

	f, err = os.Open(lokasi)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	pembaca = csv.NewReader(f)
	kolom, err = pembaca.Read()
	if err != nil || len(kolom) != 4 || kolom[0] != "date" || kolom[1] != "url" || kolom[2] != "title" || kolom[3] != "category" {
		return nil, fmt.Errorf("%s harus memiliki kolom date, url, title, category", lokasi)
	}
	baris, err = pembaca.ReadAll()
	if err != nil {
		return nil, err
	}
	if len(baris) == 0 || len(baris) > NMAX {
		return nil, fmt.Errorf("jumlah berita harus antara 1 dan %d", NMAX)
	}
	data = make([]Berita, len(baris))
	for i = 0; i < len(baris); i++ {
		tanggal, err = time.Parse("01/02/2006", baris[i][0])
		if err != nil {
			return nil, fmt.Errorf("tanggal baris %d: %w", i+2, err)
		}
		data[i] = Berita{ID: i, Judul: baris[i][2], Kategori: baris[i][3], Tanggal: tanggal.Unix()}
	}
	return data, nil
}
