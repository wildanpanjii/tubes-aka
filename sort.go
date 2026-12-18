package main

// Berita adalah satu data yang diurutkan.
type Berita struct {
	ID         int    `json:"id"`
	Judul      string `json:"judul"`
	Kategori   string `json:"kategori"`
	Tanggal    int64  `json:"tanggal"` // detik Unix
	Skor       int    `json:"skor"`    // relevansi terhadap kata kunci
	judulKecil string // huruf kecil, agar urutan abjad tidak membedakan huruf besar
}

// Pembanding bernilai negatif jika a harus berada sebelum b.
type Pembanding func(a, b Berita) int

// Catat dipanggil setiap selesai satu penggabungan, hanya untuk animasi.
// lo..mid..hi adalah bagian yang digabung, tingkat adalah kedalaman rekursi
// (rekursif) atau nomor putaran (iteratif). Saat mengukur waktu nilainya nil.
type Catat func(lo, mid, hi, tingkat int, hasil []Berita)

// merge menggabungkan a[:mid] dan a[mid:] yang masing-masing sudah terurut.
// Dipakai oleh kedua versi. Stabil.
func merge(a, tmp []Berita, mid int, cmp Pembanding) {
	i, j, k := 0, mid, 0
	for i < mid && j < len(a) {
		if cmp(a[j], a[i]) < 0 {
			tmp[k] = a[j]
			j++
		} else {
			tmp[k] = a[i]
			i++
		}
		k++
	}
	k += copy(tmp[k:], a[i:mid])
	copy(tmp[k:], a[j:])
	copy(a, tmp[:len(a)])
}

// ---------- Versi REKURSIF (top-down) ----------
func mergeSortRekursif(a []Berita, cmp Pembanding, catat Catat) {
	rekursif(a, make([]Berita, len(a)), 0, 1, cmp, catat)
}

// a adalah potongan data yang dimulai di indeks lo.
func rekursif(a, tmp []Berita, lo, kedalaman int, cmp Pembanding, catat Catat) {
	if len(a) <= 1 { // basis
		return
	}
	mid := len(a) / 2
	rekursif(a[:mid], tmp, lo, kedalaman+1, cmp, catat)
	rekursif(a[mid:], tmp, lo+mid, kedalaman+1, cmp, catat)
	merge(a, tmp, mid, cmp)
	if catat != nil {
		catat(lo, lo+mid, lo+len(a), kedalaman, a)
	}
}

// ---------- Versi ITERATIF (bottom-up) ----------
func mergeSortIteratif(a []Berita, cmp Pembanding, catat Catat) {
	n := len(a)
	tmp := make([]Berita, n)
	putaran := 1
	for w := 1; w < n; w *= 2 { // ukuran blok: 1, 2, 4, ...
		for lo := 0; lo < n-w; lo += 2 * w {
			hi := min(lo+2*w, n)
			merge(a[lo:hi], tmp, w, cmp)
			if catat != nil {
				catat(lo, lo+w, hi, putaran, a[lo:hi])
			}
		}
		putaran++
	}
}
