## Kelompok - ? 
# Anggota:
    - Wildan Panji pranowo 1030125..
    - Muhammad Zikri Fachrezi 103012500040

# TUBES_AKA
Menghitung frekuensi kemunculan suatu istilah/tokoh dalam kumpulan artikel berita pada Indonesian News Title Dataset.

## Merge Sort: Iteratif vs Rekursif

Website perbandingan efisiensi Merge Sort iteratif (bottom-up) dan rekursif (top-down), dengan animasi batang langkah demi langkah, ringkasan statistik, dan grafik running time. Dibuat dengan Go, HTML, CSS, JavaScript, dan Bootstrap.

## Struktur File

| File | Penjelasan |
|---|---|
| `sort.go` | `merge` dan kedua versi Merge Sort |
| `data.go` | membaca dataset, mengambil sampel, menghitung relevansi |
| `main.go` | data berita, pengukuran waktu, server |
| `simulasi.go` | pencatatan langkah untuk animasi |
| `static/index.html`, `style.css` | isi halaman dan tampilan |
| `static/app.js` | visualisasi data: animasi, tabel, grafik |
| `static/cerita.js` | efek scroll di pembuka (mati otomatis jika gerak dikurangi) |
| `sort_test.go` | tes kebenaran |

## Dataset
Dua dataset, keduanya tidak disertakan di repo ini. Unduh lalu taruh di folder `data`:

| Sumber | File | Isi |
|---|---|---|
| [Indonesian News Title Dataset](https://www.kaggle.com/datasets/ibamibrahim/indonesian-news-title) (Kaggle, perlu login, ekstrak zip-nya) | `data/indonesian-news-title.csv` | 91.017 judul berita |
| [Katalog Project Gutenberg](https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv) | `data/pg_catalog.csv` | 78.518 judul buku |

Katalog Gutenberg diperbarui berkala, jadi jumlahnya bisa berubah.

## Cara Menjalankan

Pasang Go (1.25 atau lebih baru), lalu di folder proyek:

    go run .

Buka http://localhost:8765 (port bisa diganti lewat variabel `PORT`). Bootstrap diambil dari internet. Tes: `go test ./...`

## Cara Pakai
1. Pilih dataset, lalu atur urutan (tanggal publikasi, atau relevansi: banyaknya kata kunci muncul di judul), dataset, ukuran (2 sampai 200), kondisi data, dan kecepatan animasi.
2. Klik **Mulai Simulasi**. Putar, jeda, atau geser langkahnya.
3. Lihat tab **Ringkasan Statistik** dan **Grafik Perbandingan**.
4. Tab **Running Time per Ukuran**: pilih algoritma dan daftar ukuran, lalu **Ukur running time**.

## Lokasi Algoritma (`sort.go`)

### Penggabungan: `merge`, baris 21–36
Dipakai kedua versi. Membandingkan elemen terdepan bagian kiri dan kanan, menyalin yang lebih kecil ke buffer, lalu menyalin hasilnya kembali. Jika sama, elemen kiri didahulukan (stabil).

### Rekursif: `mergeSortRekursif` dan `rekursif`, baris 39–55

    MergeSortRekursif(A)
        jika panjang(A) <= 1 maka kembali        // basis
        mid <- panjang(A) div 2
        MergeSortRekursif(A[0 .. mid-1])
        MergeSortRekursif(A[mid .. akhir])
        Merge(A, mid)

T(n) = 2T(n/2) + cn = Θ(n log n). Memori: buffer O(n) dan call stack O(log n).

### Iteratif: `mergeSortIteratif`, baris 58–72

    MergeSortIteratif(A, n)
        w <- 1
        selama w < n
            untuk lo <- 0; lo < n - w; lo <- lo + 2w
                Merge(A[lo .. min(lo+2w, n)-1], w)
            w <- 2w

⌈log₂ n⌉ putaran, masing-masing O(n), sehingga Θ(n log n). Memori: buffer O(n), tanpa call stack rekursi.

## Pengukuran Performa
- Fungsi `ukur` di `main.go` memakai `time.Now()` / `time.Since()` di server.
- Data kecil disalin banyak kali lalu disort sekaligus, hasilnya dirata-rata. Diambil median 5 putaran setelah 1 pemanasan. Waktu menyalin tidak ikut diukur.
- Animasi dan hitungan perbandingan dijalankan terpisah, jadi tidak ikut memengaruhi waktu.
- Hasil urut dicocokkan dengan `slices.SortStableFunc`.
- Data uji adalah sampel acak tanpa pengulangan dari dataset yang dipilih, dengan seed tetap. Ukuran maksimum sebanyak isi dataset.
