package main

import (
	"math/bits"
	"slices"
	"testing"
)

func TestKeduaVersiSamaDenganSortStabil(t *testing.T) {
	for _, n := range []int{0, 1, 2, 3, 5, 8, 17, 100, 1023, 1024, 1025} {
		for namaKunci, c := range pembanding {
			data := buatData(n, 42)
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
		data := buatData(n, 7)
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
