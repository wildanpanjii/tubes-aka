package main

import (
	"encoding/binary"
	"encoding/json"
	"net/http"
	"slices"
	"strconv"
	"sync"
	"unsafe"
)

type langkah struct {
	Lo           int   `json:"lo"`
	Mid          int   `json:"mid"`
	Hi           int   `json:"hi"`
	Tingkat      int   `json:"tingkat"`
	Urutan       []int `json:"urutan"` // ID berita di posisi lo..hi-1 setelah digabung
	Perbandingan int   `json:"perbandingan"`
}

type jejak struct {
	Langkah      []langkah `json:"langkah"`
	Ms           float64   `json:"ms"`
	Perbandingan int       `json:"perbandingan"`
	Kedalaman    int       `json:"kedalaman"` // kedalaman call stack, 0 untuk iteratif
	Benar        bool      `json:"benar"`
}

// hitung membungkus pembanding agar jumlah pemanggilannya tercatat.
func hitung(c Pembanding, jumlah *int) Pembanding {
	return func(a, b Berita) int {
		*jumlah++
		return c(a, b)
	}
}

// telusuri menjalankan satu algoritma sambil mencatat setiap langkahnya.
// Waktunya tidak diukur di sini, agar animasi langsung tampil.
func telusuri(nama string, data []Berita, c Pembanding) jejak {
	j := jejak{Langkah: []langkah{}}
	sort := algoritma[nama]
	salinan := slices.Clone(data)
	sort(salinan, hitung(c, &j.Perbandingan), func(lo, mid, hi, tingkat int, hasil []Berita) {
		urutan := make([]int, len(hasil))
		for i, b := range hasil {
			urutan[i] = b.ID
		}
		j.Langkah = append(j.Langkah, langkah{lo, mid, hi, tingkat, urutan, j.Perbandingan})
		if nama == "rekursif" {
			j.Kedalaman = max(j.Kedalaman, tingkat+1) // +1 untuk pemanggilan basis
		}
	})
	if nama == "rekursif" {
		j.Kedalaman = max(j.Kedalaman, 1)
	}
	acuan := slices.Clone(data)
	slices.SortStableFunc(acuan, c)
	j.Benar = slices.Equal(salinan, acuan)
	return j
}

// POST /api/simulasi {"key":"tanggal","cari":"","ukur":false,"data":[...]}
func simulasi(w http.ResponseWriter, r *http.Request) {
	var minta struct {
		Key  string   `json:"key"`
		Cari string   `json:"cari"`
		Ukur bool     `json:"ukur"` // mengukur waktu perlu sekitar 2 detik, jadi diminta terpisah dari animasi
		Data []Berita `json:"data"`
	}
	err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&minta)
	c := pembanding[minta.Key]
	if r.Method != http.MethodPost || err != nil || c == nil || len(minta.Data) < 2 || len(minta.Data) > 200 {
		http.Error(w, "data tidak valid (2-200 berita)", http.StatusBadRequest)
		return
	}
	for i := range minta.Data {
		minta.Data[i].ID = i
	}
	beriSkor(minta.Data, minta.Cari)

	iteratif, rekursif := telusuri("iteratif", minta.Data, c), telusuri("rekursif", minta.Data, c)
	if minta.Ukur {
		kunciUkur.Lock()
		defer kunciUkur.Unlock()
		if r.Context().Err() != nil { // sudah dibatalkan selama menunggu giliran
			return
		}
		iteratif.Ms, _ = ukur(mergeSortIteratif, minta.Data, c)
		rekursif.Ms, _ = ukur(mergeSortRekursif, minta.Data, c)
	}

	kirim(w, map[string]any{
		"data":     minta.Data, // sudah berisi skor
		"iteratif": iteratif,
		"rekursif": rekursif,
		"tinggi":   tinggiBatang(minta.Key, minta.Data, c),
		"buffer":   len(minta.Data) * int(unsafe.Sizeof(Berita{})), // memori tambahan merge
	})
}

// kecilLaut: penggabungan yang lebih kecil dari ini tidak dicatat, karena di layar lebih sempit dari satu piksel.
const kecilLaut = 100

// laut menjalankan kedua algoritma pada semua berita yang diacak. Tiap berita diwakili peringkatnya, yaitu letaknya
// di urut. isi adalah deret uint32: banyaknya berita, urutan awal, lalu penggabungan tiap algoritma (lo, hi, dan
// hasilnya) sampai penggabungan yang mencakup semua berita.
var laut = sync.OnceValues(func() (urut []Berita, isi []byte) {
	data := buatData("kaggle", len(semua["kaggle"]), 1)
	urut = slices.Clone(data)
	mergeSortIteratif(urut, tanggal, nil)
	peringkat := make([]uint32, len(data))
	for i, b := range urut {
		peringkat[b.ID] = uint32(i)
	}
	tulis := func(x int) { isi = binary.LittleEndian.AppendUint32(isi, uint32(x)) }
	tulisUrutan := func(data []Berita) {
		for _, b := range data {
			tulis(int(peringkat[b.ID]))
		}
	}
	tulis(len(data))
	tulisUrutan(data)
	for _, sort := range []func([]Berita, Pembanding, Catat){mergeSortIteratif, mergeSortRekursif} {
		sort(slices.Clone(data), tanggal, func(lo, mid, hi, tingkat int, hasil []Berita) {
			if hi-lo >= kecilLaut {
				tulis(lo)
				tulis(hi)
				tulisUrutan(hasil)
			}
		})
	}
	return urut, isi
})

// GET /api/laut: isi laut dalam bentuk biner. GET /api/laut?ke=5: satu berita menurut peringkatnya, mulai dari 0.
func lautBerita(w http.ResponseWriter, r *http.Request) {
	urut, isi := laut()
	if !r.URL.Query().Has("ke") {
		w.Header().Set("Content-Type", "application/octet-stream")
		w.Write(isi)
		return
	}
	ke, err := strconv.Atoi(r.URL.Query().Get("ke"))
	if err != nil || ke < 0 || ke >= len(urut) {
		http.Error(w, "peringkat tidak ada", http.StatusBadRequest)
		return
	}
	kirim(w, urut[ke])
}
