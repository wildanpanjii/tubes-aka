package main

import (
	"math"
	"strings"
	"testing"
)

func contohData(n int) []Berita {
	var judul [3]string
	var data []Berita
	var i int

	judul = [3]string{"Corona di Jakarta", "Harga naik", "Corona corona lagi"}
	data = make([]Berita, n)
	for i = 0; i < n; i++ {
		data[i] = Berita{ID: i, Judul: judul[i%3], Tanggal: int64((i * 7919) % 311)}
	}
	beriSkor(data, "corona")
	return data
}

// Acuan independen untuk data uji kecil. Sisipkan tiap berita setelah kunci yang sama.
func acuan(data []Berita, kunci string) []Berita {
	var urut []Berita
	var a, b Berita
	var i, j int

	urut = make([]Berita, len(data))
	for i, b = range data {
		j = i
		for j > 0 {
			a = urut[j-1]
			if kunci == "tanggal" && a.Tanggal <= b.Tanggal {
				break
			}
			if kunci == "kata" && (a.Skor > b.Skor || a.Skor == b.Skor && a.judulKecil <= b.judulKecil) {
				break
			}
			urut[j] = a
			j--
		}
		urut[j] = b
	}
	return urut
}

func TestKeduaVersiSamaDenganSortStabil(t *testing.T) {
	var A, tmp tabBerita
	var data, mau []Berita
	var kunci, nama string
	var n, i int

	for _, n = range []int{0, 1, 2, 3, 5, 8, 17, 100, 1023, 1024, 1025} {
		data = contohData(n)
		for _, kunci = range []string{"tanggal", "kata"} {
			mau = acuan(data, kunci)
			for _, nama = range versiSort {
				copy(A[:], data)
				if nama == "iteratif" {
					mergeSortIteratif(&A, &tmp, 0, n, kunci, nil)
				} else {
					mergeSortRekursif(&A, &tmp, 0, n, 1, kunci, nil)
				}
				for i = 0; i < n; i++ {
					if A[i] != mau[i] {
						t.Fatalf("%s salah untuk n=%d kunci=%s indeks=%d", nama, n, kunci, i)
					}
				}
				if !hasilBenar(data, A[:n], kunci) {
					t.Fatalf("hasil valid ditolak, %s n=%d", nama, n)
				}
			}
		}
	}
}

func TestHasilBenar(t *testing.T) {
	var a, b, c Berita
	var salah []Berita

	a = Berita{ID: 0, Tanggal: 3}
	b = Berita{ID: 1, Tanggal: 3}
	c = Berita{ID: 2, Tanggal: 1}
	for _, salah = range [][]Berita{{a, b, c}, {c, b, a}, {c, a, a}, {c, a}, {c, a, {ID: 1, Tanggal: 4}}} {
		if hasilBenar([]Berita{a, b, c}, salah, "tanggal") {
			t.Error("hasil salah diterima", salah)
		}
	}
}

func TestKataKunci(t *testing.T) {
	var data []Berita
	var nama, mau string
	var i int

	for _, nama = range versiSort {
		data = []Berita{{Judul: "Dana desa"}, {Judul: "corona CORONA"}, {Judul: "'Bali' ramai"}, {Judul: "Anies corona"}}
		beriSkor(data, " Corona ")
		urutkan(data, nama, "kata", nil)
		for i, mau = range []string{"Anies corona", "corona CORONA", "'Bali' ramai", "Dana desa"} {
			if data[i].Judul != mau || (data[i].Skor == 1) != (i < 2) {
				t.Fatalf("%s posisi %d: %+v", nama, i, data[i])
			}
		}
	}
}

func TestSampelTanpaPengulangan(t *testing.T) {
	var a, b []int
	var ada []bool
	var i, id int

	a = acakIndeks(91017, 91017, benih)
	b = acakIndeks(91017, 40, benih)
	ada = make([]bool, len(a))
	for i, id = range a {
		if id < 0 || id >= len(a) || ada[id] || i < len(b) && id != b[i] {
			t.Fatal("sampel tidak konsisten", i, id)
		}
		ada[id] = true
	}
}

func TestLangkahAnimasi(t *testing.T) {
	var data, mau []Berita
	var b Berita
	var j catatan
	var l langkah
	var ids []int
	var kunci, nama string
	var n, i, dalam int

	for _, n = range []int{2, 3, 14, 33, 64, 200} {
		data = contohData(n)
		for _, kunci = range []string{"tanggal", "kata"} {
			mau = acuan(data, kunci)
			for _, nama = range versiSort {
				j = telusuri(nama, data, kunci)
				ids = make([]int, n)
				for i, l = range j.Langkah {
					if l.Lo >= l.Mid || l.Mid >= l.Hi || l.Hi-l.Lo != len(l.Urutan) {
						t.Fatal("batas langkah", i)
					}
					copy(ids[l.Lo:l.Hi], l.Urutan)
				}
				for i, b = range mau {
					if ids[i] != b.ID {
						t.Fatalf("%s n=%d: animasi salah", nama, n)
					}
				}
				dalam = 0
				if nama == "rekursif" {
					dalam = int(math.Ceil(math.Log2(float64(n)))) + 1
				}
				if !j.Benar || len(j.Langkah) != n-1 || j.Kedalaman != dalam {
					t.Errorf("%s n=%d: benar=%v langkah=%d kedalaman=%d", nama, n, j.Benar, len(j.Langkah), j.Kedalaman)
				}
			}
		}
	}
}

func TestAnalisis(t *testing.T) {
	var g []float64
	var nama string
	var selisih, ms, x float64
	var data []Berita
	var i int

	if median([5]float64{30, 1, 2, 50, 10}) != 10 {
		t.Error("median tidak tepat")
	}
	// Waktu yang persis 2·n·log₂ n menghasilkan garis teori yang sama persis; n = 1 bernilai 0.
	g = garisTeori([]titik{{1, []float64{0.5}}, {8, []float64{40, 56}}, {16, []float64{128}}})
	if g[0] != 0 || math.Abs(g[1]-48) > 1e-9 || math.Abs(g[2]-128) > 1e-9 {
		t.Error("garis teori", g)
	}
	g = garisTeori([]titik{{1, []float64{0.5}}})
	if g[0] != 0 {
		t.Error("garis teori n=1", g)
	}
	nama, selisih = tercepat([]hasil{{Algoritma: "iteratif", Ms: 2}, {Algoritma: "rekursif", Ms: 1.5}})
	if nama != "rekursif" || selisih != 25 {
		t.Error("tercepat", nama, selisih)
	}
	for _, ms = range []float64{2, 1.9995} { // sama persis, dan selisih yang akan tertulis 0%
		nama, _ = tercepat([]hasil{{Algoritma: "iteratif", Ms: 2}, {Algoritma: "rekursif", Ms: ms}})
		if nama != "" {
			t.Error("seri", ms, nama)
		}
	}
	data = []Berita{{Tanggal: 30}, {Tanggal: 10}, {Tanggal: 30}, {Tanggal: 5}}
	for i, x = range tinggiBatang("tanggal", data, []int{3, 1, 0, 2}) {
		if math.Abs(x-[]float64{100, 200.0 / 3, 100, 100.0 / 3}[i]) > 1e-9 {
			t.Error("tinggi tanggal", i, x)
		}
	}
	for i, x = range tinggiBatang("kata", data, []int{1, 3, 0, 2}) {
		if x != []float64{50, 100, 25, 75}[i] {
			t.Error("tinggi kata", i, x)
		}
	}
}

func TestTerburuk(t *testing.T) {
	var A, tmp tabBerita
	var c catatan
	var l langkah
	var nama string
	var n, i, maks int

	for n = 1; n <= 300; n++ {
		for _, nama = range versiSort {
			for i = 0; i < n; i++ {
				A[i] = Berita{ID: i, Tanggal: int64(i)}
			}
			susunTerburuk(A[:n], tmp[:n], 0, n, nama)
			c = catatan{batas: 1}
			if nama == "iteratif" {
				mergeSortIteratif(&A, &tmp, 0, n, "tanggal", &c)
			} else {
				mergeSortRekursif(&A, &tmp, 0, n, 1, "tanggal", &c)
			}
			maks = 0
			for _, l = range c.Langkah {
				maks += l.Hi - l.Lo - 1
			}
			for i = 0; i < n; i++ {
				if A[i].ID != i {
					t.Fatal("isi berubah", nama, n)
				}
			}
			if c.Perbandingan != maks {
				t.Fatalf("%s n=%d: %d perbandingan, seharusnya %d", nama, n, c.Perbandingan, maks)
			}
		}
	}
}

func TestTerburukNilaiKembar(t *testing.T) {
	var data []Berita
	var c catatan
	var kunci, nama, kondisi string
	var n, maks int

	for _, kunci = range []string{"tanggal", "kata"} {
		for _, nama = range versiSort {
			for _, n = range []int{100, 1000, 1024, 2000} {
				maks = 0
				for _, kondisi = range []string{"terburuk", "acak", "terurut", "terbalik"} {
					data = contohData(n)
					susun(data, kondisi, kunci, nama)
					c = catatan{}
					urutkan(data, nama, kunci, &c)
					if kondisi == "terburuk" {
						maks = c.Perbandingan
					} else if c.Perbandingan > maks {
						t.Errorf("%s %s n=%d: %s %d > terburuk %d", nama, kunci, n, kondisi, c.Perbandingan, maks)
					}
				}
			}
		}
	}
}

func TestPenjelasan(t *testing.T) {
	var nama string
	var mau [4]int
	var k kasus
	var p []putaran
	var i, x int

	for nama, mau = range map[string][4]int{"terbaik": {4, 4, 4, 12}, "rata": {4, 6, 6, 16}, "terburuk": {4, 6, 7, 17}} {
		k = buatKasus(nama)
		p = k.Putaran
		if [4]int{p[0].Banding, p[1].Banding, p[2].Banding, k.Total} != mau {
			t.Error(nama, k)
		}
		for i, x = range p[2].Isi {
			if i+1 != x {
				t.Error(nama, p[2].Isi)
			}
		}
	}
	k = buatKasus("terburuk")
	if k.Rekursif != 10000*14-16384+1 {
		t.Error("worst case rekursif", k.Rekursif)
	}
}

func TestPohon(t *testing.T) {
	var pohon []tingkatPohon
	var akar, basis tingkatPohon
	var n, mau int

	for _, n = range []int{8, 16, 32} {
		pohon = buatPohon(n)
		akar = pohon[0]
		mau = int(nLogN(n) + .5)
		if akar.Total != mau || akar.Isi != n {
			t.Errorf("n=%d: akar %+v, mau total %d", n, akar, mau)
		}
		basis = pohon[len(pohon)-1]
		if basis != (tingkatPohon{Bagian: n, Isi: 1}) {
			t.Errorf("n=%d: basis %+v", n, basis)
		}
	}
}

// Seluruh 8! susunan: lengkap, batasnya best dan worst case, dan contohnya cocok untuk kedua versi.
// Rata-rata menggabungkan m + m data acak adalah 2m - 2m/(m+1), jadi untuk 8 data 4 + 16/3 + 32/5 = 236/15.
func TestSemuaSusunan(t *testing.T) {
	var kelompok []kelompokSusunan
	var k kelompokSusunan
	var rata float64
	var c catatan
	var nama string
	var i, total int

	kelompok, rata = semuaSusunan()
	for i, k = range kelompok {
		total += k.Susunan
		for _, nama = range versiSort {
			c = catatan{}
			urutkan(deret(k.Contoh), nama, "tanggal", &c)
			if c.Perbandingan != k.Banding || k.Banding != 12+i {
				t.Errorf("%s %v: %d perbandingan, kelompok %d", nama, k.Contoh, c.Perbandingan, k.Banding)
			}
		}
	}
	if len(kelompok) != 6 || total != 40320 || math.Abs(rata-236.0/15) > 1e-9 {
		t.Error(len(kelompok), total, rata)
	}
}

// Linear search buatan sendiri harus sama hasilnya dengan pustaka.
func TestMemuat(t *testing.T) {
	var k [2]string

	for _, k = range [][2]string{{"corona virus", "virus"}, {"corona", "corona"}, {"corona", "rona"}, {"corona", "x"}, {"ab", "abc"}, {"", "a"}, {"aab", "ab"}, {"“judul”", "judul"}} {
		if memuat(k[0], k[1]) != strings.Contains(k[0], k[1]) {
			t.Errorf("memuat(%q, %q) salah", k[0], k[1])
		}
	}
}
