# Panduan Menghubungkan Website HOLOLEARN ke ESP32-S3-WROOM-1-N16R8

Website HOLOLEARN dapat diakses **24/7 kapanpun** melalui GitHub Pages:
- **URL Website Live:** `https://dikyaris.github.io/hololearn/`

Semua koneksi menggunakan jalur **100% gratis tanpa kartu kredit** (Firebase Realtime Database paket **Spark** + GitHub Pages).

---

## Langkah 1 — Buat Jembatan Cloud Gratis (Firebase Realtime Database, ±2 Menit)

1. Buka [https://console.firebase.google.com](https://console.firebase.google.com) dan login dengan akun Google.
2. Klik **Create a project** (beri nama misal `hololearn-edu`, pakai paket gratis **Spark Plan**).
3. Di menu sebelah kiri, klik **Build → Realtime Database → Create Database**.
4. Pilih lokasi terdekat (**Singapore `asia-southeast1`**).
5. Saat diminta Security Rules, pilih **Start in test mode** → klik **Enable**.
   *(Pastikan di tab **Rules** nilainya mengizinkan read & write selama pengujian: `{ "rules": { ".read": true, ".write": true } }`)*
6. Salin **URL Database** yang muncul di atas tabel, contohnya:
   `https://hololearn-edu-default-rtdb.asia-southeast1.firebasedatabase.app`

---

## Langkah 2 — Hubungkan Website ke Firebase

1. Buka website **`https://dikyaris.github.io/hololearn/`** dari laptop atau HP.
2. Klik tombol **Hubungkan ESP32** di pojok kanan atas (atau ikon roda gigi → **Koneksi Perangkat & Cloud**).
3. Isi 2 kolom wajib berikut:
   - **ID Perangkat:** `HOLO-DEVICE-01`
   - **URL Firebase Realtime Database:** tempel URL dari Langkah 1.
4. Klik **Uji Koneksi Cloud** untuk memastikan status hijau (`Terhubung ke Firebase Realtime Database`).
5. Klik **Simpan & Hubungkan**.
   *(Tip: Klik **Salin Link Sinkron HP** jika ingin membuka link yang sama di HP tanpa mengetik ulang URL Firebase).*

---

## Langkah 3 — Upload Firmware ke ESP32-S3-WROOM-1-N16R8

1. Buka **Arduino IDE** (versi 2.x disarankan).
2. Jika belum ada board ESP32, masuk ke **File → Preferences**, tambahkan URL berikut di *Additional Boards Manager URLs*:
   `https://espressif.github.io/arduino-esp32/package_esp32_index.json`
   Lalu buka **Tools → Board → Boards Manager**, cari **esp32** (by Espressif Systems), dan klik **Install**.
3. Install 2 library dari **Library Manager** (ikon buku di sidebar kiri):
   - **`ArduinoJson`** (by Benoit Blanchon)
   - **`Adafruit NeoPixel`** (by Adafruit)
4. Buka file firmware di proyek ini:
   `firmware/hololearn_esp32s3/hololearn_esp32s3.ino`
5. Ubah 3 baris konfigurasi di bagian atas kode:
   ```cpp
   const char* WIFI_SSID         = "NAMA_WIFI_ANDA";
   const char* WIFI_PASSWORD     = "PASSWORD_WIFI_ANDA";
   const char* FIREBASE_RTDB_URL = "https://URL-FIREBASE-ANDA.firebasedatabase.app";
   ```
6. Colok ESP32-S3 ke laptop melalui port USB-C **UART / COM** (chip CH343P), lalu atur menu **Tools** persis seperti ini:
   - **Board:** `ESP32S3 Dev Module`
   - **Port:** `/dev/ttyACM0` atau `/dev/ttyUSB0` (di Linux) / `COMx` (di Windows)
   - **Flash Size:** `16MB (128Mb)`
   - **PSRAM:** **`OPI PSRAM`** *(Wajib OPI / Octal untuk seri N16R8 agar tidak bootloop dan 8 MB PSRAM aktif)*
   - **USB CDC On Boot:** `Disabled` jika memakai port UART/COM, atau `Enabled` jika memakai port USB-OTG native.
7. Klik **Upload**. Setelah selesai, buka **Serial Monitor (`115200 baud`)**.

---

## Langkah 4 — Uji Kontrol Real-Time (Board Saja)

Begitu ESP32-S3 terhubung Wi-Fi:
- Di website, indikator di pojok kanan atas otomatis berubah menjadi **`ESP32 Online`** (titik hijau berkedip).
- Klik **Uji Kesiapan Perangkat** → LED RGB **GPIO 48** di board ESP32-S3 akan **berkedip biru 3 kali** dan website menampilkan latency asli (ms).
- Pilih materi di website lalu klik **Tampilkan**:
  - LED GPIO 48 berubah kuning sebentar (mengunduh media ke PSRAM) lalu **bernapas warna Cyan/Teal**.
  - Serial Monitor menampilkan teks TFT-2, URL media, dan naskah narasi secara real-time.
- Klik **Jeda** → LED menjadi **Hijau stabil**.
- Klik **Bersihkan Layar** → LED berkedip **Ungu** lalu kembali ke hijau standby.

---

## Langkah Lanjutan — Saat 2 Layar TFT & Speaker Sudah Dipasang

Ketika komponen fisik sudah dirakit, cukup ubah `#define ENABLE_DUAL_TFT 1` dan `#define ENABLE_I2S_AUDIO 1` di file `.ino`, lalu install library `Adafruit GFX`, `Adafruit ILI9341`, `JPEGDEC`, dan `ESP32-audioI2S`.

| Komponen | Pin ESP32-S3 | Keterangan |
| :--- | :--- | :--- |
| **LED RGB Onboard** | `GPIO 48` | Sudah terhubung internal di board |
| **TFT-1 & TFT-2 SPI** | `MOSI: 11`, `SCLK: 12`, `MISO: 13`, `DC: 9` | Jalur SPI dipakai bersama kedua layar |
| **TFT-1 (Hologram)** | `CS: 10`, `RST: 14`, `VCC: 3.3V` | Mengarah ke akrilik pemantul |
| **TFT-2 (Teks Poin)** | `CS: 21`, `RST: 47`, `VCC: 3.3V` | Mengarah ke siswa/audiens |
| **Audio MAX98357A** | `BCLK: 4`, `LRC: 5`, `DIN: 6` | Gunakan catu daya `5V` eksternal / solder pad 5V |

### Opsional: Upload Video MP4 Baru Tanpa Kartu Kredit
Jika dosen ingin mengunggah file MP4 baru dari laptop/HP (di luar 4 materi bawaan & gambar baru), buat akun gratis **Cloudinary** (tanpa kartu kredit), buat **Upload Preset (Unsigned)**, lalu masukkan *Cloud Name* dan *Upload Preset* di bagian **Opsional** pada modal **Koneksi Perangkat & Cloud** di website. Video yang diunggah akan otomatis dikonversi ke `320×240 H.264 Baseline` untuk ESP32-S3.
