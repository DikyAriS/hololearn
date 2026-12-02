# Panduan HOLOLEARN — Web Vercel (`holooo.vercel.app`) & ESP32-S3 (`http://holo.local`)

Website HOLOLEARN dapat diakses langsung melalui:
- **URL Web Utama (Vercel):** `https://holooo.vercel.app`
- **Bridge Cloud (Tertanam Permanen):** `https://holo-d2288-default-rtdb.asia-southeast1.firebasedatabase.app`
- **ID Perangkat Default:** `HOLO-DEVICE-01`

Karena link Firebase Realtime Database dan URL Vercel sudah tertanam permanen di website maupun di firmware ESP32-S3, pengguna **tidak perlu memasukkan link Firebase secara manual**.

---

## Cara Kerja Pengguna (5 Langkah Praktis)

1. **Nyalakan ESP32-S3**  
   Saat belum terhubung ke Wi-Fi rumah, ESP32 memancarkan Wi-Fi Access Point:
   - **Nama Wi-Fi (SSID):** `Hololearn`
   - **Password:** `hololearn123`
2. **Sambungkan HP/Laptop ke Wi-Fi `Hololearn`**  
   Lalu buka browser dan ketik alamat lokal:
   - **`http://holo.local`** *(atau cadangan `http://192.168.4.1`)*
3. **Masukkan Wi-Fi Rumah (2.4 GHz)**  
   Pilih nama Wi-Fi rumah/internet dari hasil pemindaian (atau ketik manual), masukkan kata sandinya, lalu klik **Hubungkan & Masuk Web**.
4. **Redirect Otomatis ke Web Vercel (`https://holooo.vercel.app`)**  
   Begitu ESP32 terhubung ke Wi-Fi rumah, ESP32 menutup mode setup AP agar HP/Laptop kembali ke internet normal, lalu halaman `http://holo.local` otomatis mengalihkan browser ke **`https://holooo.vercel.app`**.
5. **Siap Dikontrol Real-Time**  
   Indikator di pojok kanan atas Web Vercel berubah menjadi **`ESP32 Online`** dan materi hologram, teks penjelasan, serta audio narasi langsung siap dikontrol.

*(Jika suatu saat ingin mengganti Wi-Fi rumah saat ESP32 sudah online di jaringan yang sama, cukup buka **`http://holo.local/setup`**.)*

---

## Persiapan Upload Firmware ke ESP32-S3-WROOM-1-N16R8

1. Buka **Arduino IDE** (versi 2.x disarankan) dengan **ESP32 Core versi 3.x** (`Boards Manager → esp32 by Espressif Systems`).
2. Install **2 library** dari **Library Manager**:
   - **`LovyanGFX`** (by lovyan03)
   - **`ArduinoJson`** (by Benoit Blanchon)
3. Buka file firmware di proyek ini:  
   `firmware/hololearn_esp32s3/hololearn_esp32s3.ino`
4. Atur menu **Tools** di Arduino IDE:
   - **Board:** `ESP32S3 Dev Module`
   - **Flash Size:** `16MB (128Mb)`
   - **PSRAM:** **`OPI PSRAM`** *(Wajib OPI / Octal untuk seri N16R8)*
   - **USB CDC On Boot:** `Enabled` (port USB native) atau `Disabled` (port UART CH343P)
5. Klik **Upload**.

---

## Rangkaian Pin ESP32-S3 (Sesuai Hardware Fisik)

| Komponen | Pin ESP32-S3 | Keterangan |
| :--- | :--- | :--- |
| **SPI Bersama (TFT)** | `SCK: 12`, `MOSI (SDI): 11` | Dipakai bersama oleh TFT 2.8" dan TFT 2.4" |
| **TFT 2.8" (Hologram)** | `CS: 10`, `DC: 9`, `RST: 8` | Layar proyeksi piramida hologram |
| **TFT 2.4" (Teks Poin)** | `CS: 5`, `DC: 6`, `RST: 7` | Menampilkan instruksi `http://holo.local` & ringkasan teks |
| **Audio MAX98357A** | `BCLK: 15`, `LRC: 16`, `DIN: 17` | Catu daya `VIN: 5V`, `GND` |
| **LED RGB Onboard** | `GPIO 48` | Indikator status Wi-Fi & pemutaran materi |
