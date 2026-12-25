# TUBES_AKA
Tugas Besar Analisis Kompleksitas Algoritma, kelas IF-49-12.

## Anggota
- Wildan Panji Maulana, 103012500060
- Muhammad Zikri Fachrezi, 103012500040

## Merge Sort: Iteratif vs Rekursif

Website perbandingan efisiensi Merge Sort iteratif (bottom-up) dan rekursif (top-down), dengan animasi langkah demi langkah, visual yang mengurutkan semua 91.017 judul sekaligus, dan grafik running time. Go mengerjakan semua logika dan hitungan, HTML dan Bootstrap menyusun halamannya, dan JavaScript menggambar visualisasi datanya. Selain itu tidak ada library lain.

## Struktur File

| File | Penjelasan |
|---|---|
| `sort.go` | `merge` dan kedua versi Merge Sort |
| `data.go` | membaca dataset, mengambil sampel, menandai kata kunci |
| `main.go` | pengukuran waktu, kondisi data (termasuk kasus terburuk), server |
| `analisis.go` | garis teori n log n, algoritma tercepat, tinggi batang, daftar ukuran uji |
| `penjelasan.go` | isi bagian Kasus, Algoritma, dan Analisis, termasuk sebaran judul per tanggal |
| `simulasi.go` | pencatatan langkah untuk animasi, termasuk untuk semua judul berita sekaligus |
| `static/index.html` | isi dan susunan halaman |
| `static/bootstrap.min.css` | Bootstrap 5.3.3 dengan warna sendiri, lihat [Tampilan](#tampilan) |
| `static/bootstrap.bundle.min.js` | JavaScript bawaan Bootstrap untuk penanda menu dan tab |
| `static/app.js` | visualisasi data: animasi, grafik, tabel |
| `sort_test.go` | tes kebenaran |

## Dataset
Dua dataset, keduanya tidak disertakan di repo ini. Unduh lalu taruh di folder `data`:

| Sumber | File | Isi |
|---|---|---|
| [Indonesian News Title Dataset](https://www.kaggle.com/datasets/ibamibrahim/indonesian-news-title) (Kaggle, perlu login, ekstrak zip-nya) | `data/indonesian-news-title.csv` | 91.017 judul berita |
| [Katalog Project Gutenberg](https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv) | `data/pg_catalog.csv` | 78.518 judul buku |

Katalog Gutenberg diperbarui berkala, jadi jumlahnya bisa berubah. Bagian Data menawarkan tiga sumber: Berita, Buku, atau Gabungan keduanya (sekitar 169.500 judul). Sampel acak diambil dari sumber yang dipilih.

## Cara Menjalankan

Pasang Go (1.25 atau lebih baru), lalu di folder proyek:

    go run .

Buka http://localhost:8765 (port bisa diganti lewat variabel `PORT`). Bootstrap sudah ada di repo, jadi halaman tidak memerlukan internet. Tes: `go test ./...`

## Cara Pakai
Semuanya ada di satu halaman yang digulir ke bawah, disusun menurut alur presentasi. Menu di header selalu terlihat dan menjadi jalan pintas ke tiap bagian. Perubahan pengaturan langsung diterapkan.

1. **Kasus**: sepuluh berita diurutkan sambil jalan. Klik satu judul untuk mengikutinya, atau geser prosesnya sendiri. Di bawahnya, cari sebuah kata untuk melihat kapan kata itu ramai diberitakan, lalu urutkan sampel dengan kata itu. Ada juga masukan dan keluaran, alasan memilih Merge Sort, dan alur program.
2. **Data**: pilih sumber (Berita, Buku, atau Gabungan), urutan (tanggal publikasi, judul A–Z, atau kata kunci: judul yang memuat kata itu dulu, lalu A–Z), kondisi awal, dan jumlah data (4 sampai 200). Bentuk datanya langsung terlihat di sebelahnya.
3. **Algoritma**: jalankan penggabungan selangkah demi selangkah sambil melihat baris kode yang bekerja, bandingkan urutan kerja kedua versi pada 8 berita, dan baca kode `sort.go` yang sedang dijalankan server.
4. **Proses**: pilih keduanya, iteratif, atau rekursif, lalu putar. Grafiknya bisa lurus atau melingkar, dan bisa dibuat layar penuh untuk presentasi. Jeda tiap langkah diatur di kontrol bawah, dari 1 sampai 2000 ms. Tunjuk satu pertemuan di peta penggabungan untuk melihat batang yang digabungnya, dan klik untuk melompat ke langkah itu. Klik satu batang untuk mengikuti judulnya. Setelah grafiknya diklik, panah kiri/kanan dan spasi juga bisa dipakai. Di bagian bawah, semua judul berita diurutkan sekaligus: tunjuk satu titik untuk membaca judulnya, klik untuk mengikutinya.
5. **Hasil**: garis perjalanan tiap judul dari posisi awal ke posisi akhir, dan daftar judul yang bisa disaring dan dibandingkan sebelum/sesudah diurutkan.
6. **Adu waktu**: pilih **Adu keduanya**, **Iteratif saja**, atau **Rekursif saja**, isi daftar ukuran (sampai 91.000 untuk berita, 78.000 untuk buku, 169.000 untuk gabungan), lalu klik **Mulai adu**. Pengukuran bisa dihentikan di tengah jalan, dan hasil tiap grafik bisa **dibalapkan** dalam gerak lambat. Tiap ukuran diuji pada empat kondisi: terbaik (sudah terurut), rata-rata (acak), terburuk, dan terbalik. Adu keduanya menggambar empat grafik (satu per kondisi, iteratif lawan rekursif); satu algoritma menggambar satu grafik dengan empat garis. Kasus terburuk disusun oleh `susunTerburuk` di `main.go`: isi kiri dan kanan berselang-seling, sehingga menggabungkan m data perlu m-1 perbandingan (sedikit di bawah itu jika banyak nilai kembar). Susunannya berbeda untuk tiap algoritma karena titik belahnya berbeda. "Terburuk" di sini berarti jumlah perbandingan, jadi waktunya belum tentu paling lama. Semua kondisi tetap Θ(n log n).
7. **Analisis**: susun sendiri 8 berita dengan menggeser atau mengklik angkanya untuk melihat best, average, dan worst case, lalu bandingkan dengan semua 40.320 susunan yang mungkin. Setelah itu arti O(n log n), pohon penggabungan, penurunan rumus, kesimpulan, dan referensi.

## Lokasi Algoritma (`sort.go`)

### Penggabungan: `merge`, baris 21–38
Dipakai kedua versi. Membandingkan elemen terdepan bagian kiri dan kanan, menyalin yang lebih kecil ke buffer, lalu menyalin hasilnya kembali. Jika sama, elemen kiri didahulukan (stabil).

### Rekursif: `mergeSortRekursif` dan `rekursif`, baris 40–57

    MergeSortRekursif(A)
        jika panjang(A) <= 1 maka kembali        // basis
        mid <- panjang(A) div 2
        MergeSortRekursif(A[0 .. mid-1])
        MergeSortRekursif(A[mid .. akhir])
        Merge(A, mid)

T(n) = 2T(n/2) + cn = Θ(n log n). Memori: buffer O(n) dan call stack O(log n).

### Iteratif: `mergeSortIteratif`, baris 59–74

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

## Tampilan
Sebagian besar gambar memakai dua bentuk yang sama: satu manik (lingkaran) adalah satu data, dan satu benang (garis lengkung) adalah perjalanannya. Saat dua bagian digabung, manik gelap berasal dari bagian kiri dan manik terang dari bagian kanan. Warna hanya dipakai untuk membedakan algoritma, selebihnya netral supaya nyaman di mata.

| Warna | Kode | Dipakai untuk |
|---|---|---|
| Toska | `#0c908a` | Iteratif |
| Madu | `#ab7225` | Rekursif |
| Tinta | `#203b43` | tombol, menu aktif, sorotan |
| Biru batu | `#4a7380` | data yang belum diolah, garis tepi |
| Kabut | `#f9fcfb`, `#edf4f3` | latar, bergantian tiap bagian |

`static/bootstrap.min.css` adalah Bootstrap 5.3.3 yang warna, sudut, dan jaraknya diatur lewat variabel resmi Bootstrap. JavaScript mengambil warnanya dari sana (`--bs-iteratif`, `--bs-rekursif`, dan seterusnya), jadi gambar dan halamannya selalu sewarna. Judul besarnya memakai huruf Franklin Gothic yang sudah ada di Windows, dan di perangkat lain diganti huruf bawaan sistem. Animasi berhenti jika komputer diatur untuk mengurangi gerakan.
