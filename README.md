# TUBES_AKA
Tugas Besar Analisis Kompleksitas Algoritma, kelas IF-49-12.

## Anggota
- Wildan Panji Maulana, 103012500060
- Muhammad Zikri Fachrezi, 103012500040

## Merge Sort iteratif dan rekursif

Aplikasi ini membandingkan waktu dan jumlah perbandingan Merge Sort iteratif (*bottom-up*) dan rekursif (*top-down*) pada judul berita. Go mengolah data. HTML dan Bootstrap menyusun halaman. JavaScript menampilkan animasi, tabel, dan grafik.

## Dataset dan cara menjalankan

Unduh [Indonesian News Title Dataset dari Kaggle](https://www.kaggle.com/datasets/ibamibrahim/indonesian-news-title), ekstrak, lalu tempatkan `indonesian-news-title.csv` di folder `data`. CSV berisi 91.017 berita dalam kolom `date,url,title,category`. Dataset tidak disertakan di Git.

Jalankan perintah berikut di folder proyek dengan Go 1.25 atau lebih baru.

    go run .

Angka waktu pada laporan diukur dengan Go 1.25.1 untuk `windows/amd64` (64-bit). Kalau Go yang terpasang versi 32-bit, jalankan `go env -w GOARCH=amd64` sekali agar hasilnya sebanding.

Buka http://localhost:8765. Variabel lingkungan `PORT` dapat digunakan untuk memilih port lain. Bootstrap sudah tersedia di folder `static`, jadi aplikasi bisa dipakai tanpa internet setelah CSV tersedia.

## Struktur program

### Komputasi dan pengurutan

| Berkas | Tugas | Paket yang diimpor |
|---|---|---|
| `sort.go` | Tipe berita, aturan pembanding, penggabungan, Merge Sort iteratif dan rekursif | Tidak ada |
| `data.go` | Sampel tanpa pengulangan, pencarian kata dengan linear search buatan sendiri dan penyusunan kondisi awal | `strings` |
| `simulasi.go` | Menjalankan pengurutan, merekam langkah dan memeriksa hasil | Tidak ada |
| `analisis.go` | Membaca ukuran, mencari median dan pemenang, menghitung n log₂ n, garis teori dan tinggi batang | `math`, `strconv`, `strings` |
| `penjelasan.go` | Simulasi delapan angka, sebaran berita per hari dan pohon rekursi | `strings` |

Semua algoritma (Merge Sort, Insertion Sort, linear search) ditulis sendiri. Pustaka `sort` dan `slices` tidak dipakai.

Untuk melihat impor kelima berkas dan menjalankan tesnya secara terpisah, gunakan kedua perintah ini.

    go list -f "{{.Imports}}" sort.go data.go simulasi.go analisis.go penjelasan.go
    go test sort.go data.go simulasi.go analisis.go penjelasan.go sort_test.go

### Bagian pendukung

| Berkas | Tugas |
|---|---|
| `csv.go` | `os` membuka file, `encoding/csv` membaca baris termasuk judul yang mengandung koma, `time` membaca tanggal, dan `fmt` menyusun pesan kesalahan. |
| `waktu.go` | `time` membaca jam sebelum dan sesudah pengurutan. |
| `main.go` | `net/http` melayani halaman dan API, `net/url` menyediakan tipe untuk isi parameter alamat web, `encoding/json` mengirim dan menerima data, `os` membaca kode dan port, `log` menghentikan program saat gagal, `strconv` mengubah angka menjadi teks, `sync` mencegah dua pengukuran berjalan bersamaan. Berkas ini juga memakai `fmt` dan `strings`. |
| `static/index.html`, `static/app.js` | Isi halaman dan visualisasi data dari Go. |
| `static/bootstrap.min.css`, `static/bootstrap.bundle.min.js` | Tema, komponen, penanda menu, dan tab Bootstrap. |
| `sort_test.go`, `main_test.go` | Tes algoritma, pembacaan CSV, dan layanan web. Jalankan `go test ./...` untuk seluruh tes. |

## Cara pakai

1. **Kasus** menampilkan sepuluh berita. Ikuti satu judul untuk melihat perpindahan posisinya. Cari sebuah kata untuk melihat sebarannya per tanggal.
2. **Data** menyediakan dua pilihan, tanggal publikasi atau kata kunci. Atur kondisi awal dan jumlah sampel antara 4 dan 200 berita.
3. **Algoritma** menunjukkan proses penggabungan, baris Go yang sedang bekerja, pseudocode, dan perbedaan urutan kerja kedua versi.
4. **Proses** memutar animasi kedua versi atau satu versi saja. Pilih batang lurus atau melingkar, atur jeda, lalu klik batang untuk mengikuti judul. Klik peta penggabungan untuk berpindah langkah. Di bawahnya tersedia animasi seluruh dataset.
5. **Hasil** menampilkan posisi setiap judul, daftar sebelum dan sesudah pengurutan, jumlah perbandingan, kedalaman rekursi, serta waktu pengurutan.
6. **Adu waktu** membandingkan dua algoritma atau menguji salah satunya. Masukkan ukuran antara 1 dan 91.017, pisahkan dengan koma, lalu klik **Mulai adu**. Pilih grafik batang atau garis dan lihat tabel untuk tiap kondisi.
7. **Analisis** membandingkan susunan delapan angka dengan seluruh 40.320 kemungkinan, lalu menampilkan pohon rekursi, rumus pertumbuhan, dan kesimpulan.

## Cara kerja algoritma

Kode menggunakan pola prosedur ALPRO. I.S. menjelaskan keadaan awal dan F.S. menjelaskan keadaan akhir. Parameter `A` dan `tmp` bertipe `*tabBerita` agar prosedur dapat mengubah array yang sama seperti parameter `in/out`. Kapasitas setiap array adalah `NMAX = 100000`. Untuk satu pengurutan berukuran n, hanya n posisi yang dipakai. Batas kanan tidak ikut diproses. Misalnya, pada rentang 0 sampai 8, indeks yang diproses ialah 0 sampai 7.

- **Pembanding** memakai tanggal dari yang paling lama. Pada mode kata kunci, judul yang memuat kata diberi skor 1 dan didahulukan. Skor 0 berarti tidak memuat kata. Di dalam masing-masing kelompok, judul diurutkan A–Z tanpa membedakan huruf besar dan kecil. Kata dicocokkan sebagai bagian dari teks.
- **Penggabungan** memakai indeks `i` untuk kiri, `j` untuk kanan, dan `k` untuk array sementara. Jika kedua kunci sama, data kiri diambil lebih dulu agar urutan awal tetap terjaga. Setiap perbandingan mengisi tepat satu posisi. Karena itu, jumlah perbandingan adalah `k - kiri` sebelum sisa data disalin.
- **Iteratif** memulai dari blok berukuran satu. Ukuran blok berlipat dua setiap putaran. Ada ⌈log₂ n⌉ putaran dengan biaya O(n) per putaran.
- **Rekursif** membagi rentang menjadi dua selama isinya lebih dari satu. Setiap bagian diurutkan lebih dulu, lalu digabung. Untuk n pangkat dua, relasinya T(n) = 2T(n/2) + cn.

Keduanya membutuhkan waktu Θ(n log n) dan menggunakan n posisi pada array sementara. Versi rekursif juga menggunakan tumpukan pemanggilan O(log n).

## Pengukuran dan pemeriksaan

1. Sampel diambil tanpa pengulangan. Angka awal 42 menghasilkan urutan indeks yang sama setiap kali dijalankan. Rumus Park–Miller menghitung angka acak semu berikutnya dengan `(16807 * benih) % 2147483647`. Angka ini menentukan posisi yang akan ditukar dari bagian yang belum diambil.
2. Ada empat kondisi awal, yaitu terurut, acak, terburuk, dan terbalik. Untuk kondisi terburuk, `susunTerburuk` menyusun dua bagian secara berselang-seling. Batas belah dapat berbeda untuk kedua algoritma. Untuk m kunci unik, penggabungan tersebut memerlukan m − 1 perbandingan. Kunci yang sama dapat mengurangi jumlahnya. Kondisi ini menguji jumlah perbandingan, sehingga waktunya belum tentu paling lama.
3. Setelah satu putaran pemanasan, `ukur` menjalankan lima putaran. Penyalinan sampel dilakukan sebelum jam dimulai. Pengurutan diulang sampai akumulasi waktu pengurutan mencapai sedikitnya 5 ms per putaran, lalu dibagi jumlah pengulangan. Untuk n = 1, yang terukur terutama biaya pemanggilan fungsi.
4. Lima waktu rata-rata tersebut diurutkan dengan Insertion Sort. Nilai ketiga adalah median yang ditampilkan. Perekaman animasi dan penjumlahan perbandingan dilakukan terpisah.
5. `hasilBenar` memeriksa isi setiap berita, memastikan setiap ID muncul tepat sekali, dan memeriksa urutan serta kestabilan hasil. Waktu aktual dipengaruhi beban komputer.

## Tampilan
Satu batang adalah satu berita. Pada mode tanggal, panjang dan warnanya menunjukkan tanggal publikasinya, dari biru (paling lama) sampai merah (paling baru), jadi data yang sudah terurut terlihat sebagai tangga warna yang rapi.

| Warna | Kode | Dipakai untuk |
|---|---|---|
| Biru, toska, kuning, jingga, merah | `#26529c`, `#0d98a4`, `#efbc3a`, `#f07d31`, `#ca3735` | umur berita, dari paling lama ke paling baru |
| Toska | `#46e2cb` | Iteratif |
| Jingga | `#ff9c60` | Rekursif |
| Putih | `#ffffff` | judul, teks informasi, sumbu, dan penanda berita |
| Putih kebiruan | `#f4f9ff` | latar menu atas |
| Biru tua | `#0a2a55` | tulisan menu atas |
| Biru laut | `#0076b9` | latar bagian pembuka dan Kesimpulan |
| Biru laut dalam | `#03162f` | latar paling bawah, di Referensi |

Setiap bagian memiliki panel kaca transparan. Latar halaman berangsur gelap ke bawah, sedangkan warna menu atas tetap.

`static/bootstrap.min.css` adalah Bootstrap 5.3.3 yang warna, huruf, sudut, dan jaraknya diatur lewat variabel resmi Bootstrap. JavaScript mengambil warnanya dari sana (`--bs-iteratif`, `--bs-rekursif`, dan seterusnya), jadi gambar dan halamannya selalu sewarna. Judul dan teks memakai huruf bawaan sistem, yaitu Segoe UI di Windows dan SF Pro di perangkat Apple. Animasi berhenti jika komputer diatur untuk mengurangi gerakan.
