package main

const NMAX = 100000

type Berita struct {
	ID         int    `json:"id"`
	Judul      string `json:"judul"`
	Kategori   string `json:"kategori"`
	Tanggal    int64  `json:"tanggal"`
	Skor       int    `json:"skor"`
	judulKecil string
}

type tabBerita [NMAX]Berita

// dahulukanKiri bernilai benar jika berita kiri dipilih lebih dulu.
// Jika kedua kunci sama, ambil yang kiri agar urutannya stabil.
func dahulukanKiri(a, b Berita, kunci string) bool {
	if kunci == "tanggal" {
		return a.Tanggal <= b.Tanggal
	}
	if a.Skor != b.Skor {
		return a.Skor > b.Skor
	}
	return a.judulKecil <= b.judulKecil
}

// merge mengembalikan banyak perbandingan kedua bagian.
// I.S. A[kiri..tengah-1] dan A[tengah..kanan-1] sudah terurut.
// F.S. A[kiri..kanan-1] terurut menurut kunci.
func merge(A, tmp *tabBerita, kiri, tengah, kanan int, kunci string) int {
	var i, j, k, jumlah int

	i = kiri
	j = tengah
	k = kiri
	for i < tengah && j < kanan {
		if dahulukanKiri(A[i], A[j], kunci) {
			tmp[k] = A[i]
			i++
		} else {
			tmp[k] = A[j]
			j++
		}
		k++
	}
	jumlah = k - kiri
	for i < tengah {
		tmp[k] = A[i]
		i++
		k++
	}
	for j < kanan {
		tmp[k] = A[j]
		j++
		k++
	}
	for k = kiri; k < kanan; k++ {
		A[k] = tmp[k]
	}
	return jumlah
}

// I.S. A[kiri..kanan-1] berisi berita yang akan diurutkan.
// F.S. Bagian tersebut terurut dengan Merge Sort rekursif.
func mergeSortRekursif(A, tmp *tabBerita, kiri, kanan, tingkat int, kunci string, c *catatan) {
	var tengah, jumlah int

	if kanan-kiri > 1 {
		tengah = (kiri + kanan) / 2
		mergeSortRekursif(A, tmp, kiri, tengah, tingkat+1, kunci, c)
		mergeSortRekursif(A, tmp, tengah, kanan, tingkat+1, kunci, c)
		jumlah = merge(A, tmp, kiri, tengah, kanan, kunci)
		if c != nil {
			catat(c, A, kiri, tengah, kanan, tingkat, jumlah)
		}
	}
}

// I.S. A[awal..akhir-1] berisi berita yang akan diurutkan.
// F.S. Bagian tersebut terurut dengan Merge Sort iteratif.
func mergeSortIteratif(A, tmp *tabBerita, awal, akhir int, kunci string, c *catatan) {
	var lebar, kiri, tengah, kanan, pass, jumlah int

	lebar = 1
	pass = 1
	for lebar < akhir-awal {
		kiri = awal
		for kiri+lebar < akhir {
			tengah = kiri + lebar
			kanan = tengah + lebar
			if kanan > akhir {
				kanan = akhir
			}
			jumlah = merge(A, tmp, kiri, tengah, kanan, kunci)
			if c != nil {
				catat(c, A, kiri, tengah, kanan, pass, jumlah)
			}
			kiri = kanan
		}
		lebar = lebar * 2
		pass++
	}
}
