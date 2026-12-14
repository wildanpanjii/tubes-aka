package main

// Berita adalah satu data yang diurutkan.
type Berita struct {
	ID      int    `json:"id"`
	Judul   string `json:"judul"`
	Kata    string `json:"kata"`
	Tanggal int64  `json:"tanggal"` // detik Unix
}

// Pembanding bernilai negatif jika a harus berada sebelum b.
type Pembanding func(a, b Berita) int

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
func mergeSortRekursif(a []Berita, cmp Pembanding) {
	rekursif(a, make([]Berita, len(a)), cmp)
}

func rekursif(a, tmp []Berita, cmp Pembanding) {
	if len(a) <= 1 {
		return
	}
	mid := len(a) / 2
	rekursif(a[:mid], tmp, cmp)
	rekursif(a[mid:], tmp, cmp)
	merge(a, tmp, mid, cmp)
}

// ---------- Versi ITERATIF (bottom-up) ----------
func mergeSortIteratif(a []Berita, cmp Pembanding) {
	n := len(a)
	tmp := make([]Berita, n)
	for w := 1; w < n; w *= 2 { // ukuran blok: 1, 2, 4, ...
		for lo := 0; lo < n-w; lo += 2 * w {
			hi := min(lo+2*w, n)
			merge(a[lo:hi], tmp, w, cmp)
		}
	}
}
