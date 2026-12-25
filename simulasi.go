package main

import (
	"encoding/json"
	"net/http"
	"slices"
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
// Waktunya diukur terpisah, tanpa pencatatan.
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
	j.Ms, _ = ukur(sort, data, c)
	return j
}

// POST /api/simulasi {"key":"tanggal","cari":"","data":[...]}
func simulasi(w http.ResponseWriter, r *http.Request) {
	var minta struct {
		Key  string   `json:"key"`
		Cari string   `json:"cari"`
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

	kunciUkur.Lock()
	defer kunciUkur.Unlock()

	kirim(w, map[string]any{
		"data":     minta.Data, // sudah berisi skor
		"iteratif": telusuri("iteratif", minta.Data, c),
		"rekursif": telusuri("rekursif", minta.Data, c),
		"tinggi":   tinggiBatang(minta.Key, minta.Data, c),
		"buffer":   len(minta.Data) * int(unsafe.Sizeof(Berita{})), // memori tambahan merge
	})
}
