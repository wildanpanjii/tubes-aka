package main

import "time"

// ukur memakai satu putaran pemanasan dan lima putaran pengukuran.
// Durasi beberapa kelompok dijumlahkan agar data kecil terbaca oleh jam.
func ukur(versi string, data []Berita, kunci string) (float64, []Berita) {
	var A, tmp tabBerita
	var n, salinan, ulang, putaran, i, awal int
	var mulai time.Time
	var lama time.Duration
	var waktu [5]float64

	n = len(data)
	salinan = NMAX / n
	for putaran = 0; putaran <= 5; putaran++ {
		lama = 0
		ulang = 0
		for lama < 5*time.Millisecond {
			// Setiap pengurutan dimulai dari salinan yang sama, di luar waktu ukur.
			for i = 0; i < salinan; i++ {
				copy(A[i*n:(i+1)*n], data)
			}
			mulai = time.Now()
			if versi == "iteratif" {
				for i = 0; i < salinan; i++ {
					awal = i * n
					mergeSortIteratif(&A, &tmp, awal, awal+n, kunci, nil)
				}
			} else {
				for i = 0; i < salinan; i++ {
					awal = i * n
					mergeSortRekursif(&A, &tmp, awal, awal+n, 1, kunci, nil)
				}
			}
			lama = lama + time.Since(mulai)
			ulang = ulang + salinan
		}
		if putaran > 0 {
			waktu[putaran-1] = float64(lama.Nanoseconds()) / 1000000 / float64(ulang)
		}
	}
	return median(waktu), A[:n]
}
