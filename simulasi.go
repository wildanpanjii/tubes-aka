package main

type langkah struct {
	Lo           int   `json:"lo"`
	Mid          int   `json:"mid"`
	Hi           int   `json:"hi"`
	Tingkat      int   `json:"tingkat"`
	Urutan       []int `json:"urutan"`
	Perbandingan int   `json:"perbandingan"`
}

type catatan struct {
	Langkah      []langkah `json:"langkah"`
	Perbandingan int       `json:"perbandingan"`
	Kedalaman    int       `json:"kedalaman"`
	Benar        bool      `json:"benar"`
	Ms           float64   `json:"ms"`
	batas        int       // 0 untuk menghitung saja, selain itu ukuran blok terkecil yang direkam
}

// I.S. A[kiri..kanan-1] baru selesai digabung.
// F.S. Jumlah perbandingan bertambah dan urutan ID dicatat jika diperlukan.
func catat(c *catatan, A *tabBerita, kiri, tengah, kanan, tingkat, jumlah int) {
	var i int
	var urutan []int

	c.Perbandingan = c.Perbandingan + jumlah
	if c.batas > 0 && kanan-kiri >= c.batas {
		urutan = make([]int, kanan-kiri)
		for i = kiri; i < kanan; i++ {
			urutan[i-kiri] = A[i].ID
		}
		c.Langkah = append(c.Langkah, langkah{kiri, tengah, kanan, tingkat, urutan, c.Perbandingan})
	}
}

// I.S. Data berisi paling banyak NMAX berita.
// F.S. Data terurut oleh versi yang dipilih. Waktu diukur terpisah.
func urutkan(data []Berita, versi, kunci string, c *catatan) {
	var A, tmp tabBerita
	var i, n int

	n = len(data)
	for i = 0; i < n; i++ {
		A[i] = data[i]
	}
	if versi == "iteratif" {
		mergeSortIteratif(&A, &tmp, 0, n, kunci, c)
	} else {
		mergeSortRekursif(&A, &tmp, 0, n, 1, kunci, c)
	}
	for i = 0; i < n; i++ {
		data[i] = A[i]
	}
}

// Periksa urutan, kelengkapan, dan kestabilan dengan ID dari posisi awal.
func hasilBenar(awal, hasil []Berita, kunci string) bool {
	var i, id int
	var ada []bool

	if len(awal) != len(hasil) {
		return false
	}
	ada = make([]bool, len(awal))
	for i = 0; i < len(hasil); i++ {
		id = hasil[i].ID
		if id < 0 || id >= len(awal) || ada[id] || hasil[i] != awal[id] {
			return false
		}
		ada[id] = true
		if i > 0 {
			if !dahulukanKiri(hasil[i-1], hasil[i], kunci) {
				return false
			}
			if dahulukanKiri(hasil[i], hasil[i-1], kunci) && id < hasil[i-1].ID {
				return false
			}
		}
	}
	return true
}

func telusuri(versi string, data []Berita, kunci string) catatan {
	var c catatan
	var salinan []Berita
	var i int

	salinan = make([]Berita, len(data))
	for i = 0; i < len(data); i++ {
		salinan[i] = data[i]
	}
	c.batas = 1
	urutkan(salinan, versi, kunci, &c)
	c.Benar = hasilBenar(data, salinan, kunci)
	if versi == "rekursif" {
		c.Kedalaman = 1
		for i = 0; i < len(c.Langkah); i++ {
			if c.Langkah[i].Tingkat >= c.Kedalaman {
				c.Kedalaman = c.Langkah[i].Tingkat + 1
			}
		}
	}
	return c
}

// Pada grafik semua berita, blok yang lebih kecil dari satu piksel tidak perlu disimpan.
const kecilLaut = 100

// Siapkan peringkat tiap judul dan perubahan peringkat untuk kedua animasi.
func buatLaut() ([]Berita, []int) {
	var data, urut []Berita
	var peringkat, deret []int
	var i, j, k, n int
	var c catatan
	var l langkah

	n = len(berita)
	peringkat = make([]int, n)
	for i = 0; i < len(versiSort); i++ {
		data = buatData(n, benih)
		c = catatan{batas: kecilLaut}
		if n < kecilLaut {
			c.batas = n
		}
		urutkan(data, versiSort[i], "tanggal", &c)
		// Kedua versi stabil, jadi satu daftar peringkat cukup untuk dua animasi.
		if i == 0 {
			urut = data
			for j = 0; j < n; j++ {
				peringkat[urut[j].ID] = j
			}
			deret = append(deret, n)
			deret = append(deret, peringkat...)
		}
		for j = 0; j < len(c.Langkah); j++ {
			l = c.Langkah[j]
			deret = append(deret, l.Lo, l.Hi)
			for k = 0; k < len(l.Urutan); k++ {
				deret = append(deret, peringkat[l.Urutan[k]])
			}
		}
	}
	return urut, deret
}
