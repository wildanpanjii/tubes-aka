package main

import (
	"slices"
	"testing"
)

func TestKeduaVersiSamaDenganSortStabil(t *testing.T) {
	for _, n := range []int{0, 1, 2, 3, 5, 8, 17, 100, 1023, 1024, 1025} {
		for namaKunci, c := range pembanding {
			data := buatData(n)
			acuan := slices.Clone(data)
			slices.SortStableFunc(acuan, c)
			for nama, sort := range algoritma {
				hasil := slices.Clone(data)
				sort(hasil, c)
				if !slices.Equal(hasil, acuan) {
					t.Errorf("%s salah untuk n=%d kunci=%s", nama, n, namaKunci)
				}
			}
		}
	}
}
