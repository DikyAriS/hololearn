/**
 * ============================================================================
 *  HOLOLEARN - Firmware ESP32-S3-WROOM-1-N16R8 (v2.0.0)
 * ============================================================================
 *  Target Board  : ESP32-S3-WROOM-1-N16R8 (16 MB Flash, 8 MB Octal PSRAM)
 *  LED Status    : WS2812 RGB onboard di GPIO 48
 *
 *  PENGATURAN WAJIB DI ARDUINO IDE (Menu Tools):
 *    - Board            : ESP32S3 Dev Module
 *    - USB CDC On Boot  : Enabled (jika pakai port USB native) / Disabled (jika port UART CH343P)
 *    - Flash Size       : 16MB (128Mb)
 *    - Partition Scheme : 16M Flash (3MB APP/9.9MB FATFS) atau Huge APP (3MB No OTA)
 *    - PSRAM            : OPI PSRAM   <-- WAJIB OPI (Octal) untuk seri N16R8!
 *
 *  LIBRARY YANG PERLU DIINSTALL (Library Manager):
 *    1. ArduinoJson (by Benoit Blanchon) - mendukung v6 & v7
 *    2. Adafruit NeoPixel (by Adafruit)
 *    (Opsional saat layar TFT & Audio dipasang):
 *    3. Adafruit GFX Library + Adafruit ILI9341 + JPEGDEC
 *    4. ESP32-audioI2S (oleh schreibfaul1) untuk MAX98357A
 * ============================================================================
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

// ============================================================================
// 1. KONFIGURASI WIFI & FIREBASE (WAJIB DIISI SESUAI MILIK ANDA)
// ============================================================================
const char* WIFI_SSID         = "GANTI_NAMA_WIFI_ANDA";
const char* WIFI_PASSWORD     = "GANTI_PASSWORD_WIFI_ANDA";
const char* FIREBASE_RTDB_URL = "https://GANTI-PROJECT-ANDA-default-rtdb.asia-southeast1.firebasedatabase.app";
const char* FIREBASE_SECRET   = "";              // Kosongkan jika memakai Test Mode Rules
const char* DEVICE_ID         = "HOLO-DEVICE-01"; // Harus sama dengan ID Perangkat di Website

// ============================================================================
// 2. MODUL PERANGKAT KERAS (UBAH 0 -> 1 JIKA KOMPONEN SUDAH DIPASANG)
// ============================================================================
#define ENABLE_RGB_LED   1   // LED status onboard GPIO 48 (Aktif sekarang untuk uji real-time)
#define ENABLE_DUAL_TFT  0   // Ubah ke 1 jika 2x TFT SPI (ILI9341 320x240) sudah dipasang
#define ENABLE_I2S_AUDIO 0   // Ubah ke 1 jika amplifier MAX98357A + Speaker sudah dipasang

// Opsi mirror horizontal untuk pantulan kaca/akrilik 45 derajat (Pepper's Ghost)
#define HOLO_MIRROR_X    1

// ============================================================================
// 3. KONFIGURASI PIN PERANGKAT KERAS ESP32-S3
// ============================================================================
#define RGB_LED_PIN      48
#define RGB_LED_COUNT    1

// Pin SPI Bersama untuk 2 Layar TFT (ILI9341 320x240)
#define TFT_MOSI_PIN     11
#define TFT_SCLK_PIN     12
#define TFT_MISO_PIN     13
#define TFT_DC_PIN       9
#define TFT1_CS_PIN      10  // TFT-1: Visual Hologram
#define TFT1_RST_PIN     14
#define TFT2_CS_PIN      21  // TFT-2: Teks Ringkasan Poin
#define TFT2_RST_PIN     47

// Pin I2S Audio Amplifier MAX98357A
#define I2S_BCLK_PIN     4
#define I2S_LRC_PIN      5
#define I2S_DOUT_PIN     6

#if ENABLE_RGB_LED
  #include <Adafruit_NeoPixel.h>
  Adafruit_NeoPixel rgbLed(RGB_LED_COUNT, RGB_LED_PIN, NEO_GRB + NEO_KHZ800);
#endif

#if ENABLE_DUAL_TFT
  #include <SPI.h>
  #include <Adafruit_GFX.h>
  #include <Adafruit_ILI9341.h>
  #include <JPEGDEC.h>
  #include "mbedtls/base64.h"

  Adafruit_ILI9341 tft1 = Adafruit_ILI9341(TFT1_CS_PIN, TFT_DC_PIN, TFT1_RST_PIN);
  Adafruit_ILI9341 tft2 = Adafruit_ILI9341(TFT2_CS_PIN, TFT_DC_PIN, TFT2_RST_PIN);
  JPEGDEC jpeg;

  int jpegDrawCallback(JPEGDRAW* pDraw) {
    tft1.drawRGBBitmap(pDraw->x, pDraw->y, pDraw->pPixels, pDraw->iWidth, pDraw->iHeight);
    return 1;
  }
#endif

#if ENABLE_I2S_AUDIO
  #include <Audio.h>
  Audio audio;
#endif

// ============================================================================
// VARIABEL GLOBAL STATE & TELEMETRI
// ============================================================================
String rtdbBaseUrl;
String lastCommandId = "";
String currentStatus = "idle";
String currentMaterialId = "";
String currentTitle = "";
String currentTftText = "";
String currentMediaUrl = "";
String currentAudioUrl = "";

uint32_t telemetrySeq = 0;
unsigned long lastPollMs = 0;
unsigned long lastHeartbeatMs = 0;
unsigned long lastLedAnimMs = 0;

const unsigned long COMMAND_POLL_INTERVAL_MS = 750;
const unsigned long HEARTBEAT_INTERVAL_MS    = 5000;

// Buffer PSRAM untuk unduh media (maks 2.5 MB)
uint8_t* mediaBuffer = nullptr;
size_t mediaBufferCapacity = 0;
size_t mediaBufferUsed = 0;

// ============================================================================
// HELPER WARNA LED RGB (GPIO 48)
// ============================================================================
void setRgbColor(uint8_t r, uint8_t g, uint8_t b) {
#if ENABLE_RGB_LED
  rgbLed.setPixelColor(0, rgbLed.Color(r, g, b));
  rgbLed.show();
#endif
}

void blinkRgb(uint8_t r, uint8_t g, uint8_t b, int times, int delayMs = 110) {
#if ENABLE_RGB_LED
  for (int i = 0; i < times; i++) {
    setRgbColor(r, g, b);
    delay(delayMs);
    setRgbColor(0, 0, 0);
    delay(delayMs);
  }
#endif
}

void updateStatusLedAnimation() {
#if ENABLE_RGB_LED
  unsigned long now = millis();
  if (now - lastLedAnimMs < 40) return;
  lastLedAnimMs = now;

  if (WiFi.status() != WL_CONNECTED) {
    // Kedip merah lambat jika Wi-Fi terputus
    bool on = ((now / 400) % 2) == 0;
    setRgbColor(on ? 90 : 5, 0, 0);
    return;
  }

  if (currentStatus == "playing") {
    // Efek bernapas Cyan/Teal halus saat menayangkan hologram
    float phase = (now % 2400) / 2400.0f;
    float wave = 0.5f - 0.5f * cosf(phase * 2.0f * PI);
    uint8_t g = (uint8_t)(25 + wave * 120);
    uint8_t b = (uint8_t)(30 + wave * 140);
    setRgbColor(0, g, b);
  } else if (currentStatus == "loading") {
    setRgbColor(120, 80, 0); // Kuning: sedang memproses / mengunduh media
  } else if (currentStatus == "error") {
    setRgbColor(140, 0, 0);  // Merah: gagal
  } else {
    setRgbColor(0, 55, 18);  // Hijau Emerald: online & standby
  }
#endif
}

// ============================================================================
// HELPER URL & HTTP FIREBASE RTDB
// ============================================================================
String buildRtdbUrl(const String& path) {
  String url = rtdbBaseUrl;
  if (!path.startsWith("/")) url += "/";
  url += path;
  if (!url.endsWith(".json")) url += ".json";
  if (strlen(FIREBASE_SECRET) > 0) {
    url += "?auth=" + String(FIREBASE_SECRET);
  }
  return url;
}

bool httpGetString(const String& url, String& outBody) {
  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  http.setTimeout(6000);
  if (!http.begin(client, url)) return false;

  int code = http.GET();
  if (code == HTTP_CODE_OK) {
    outBody = http.getString();
    http.end();
    return true;
  }
  if (code != HTTP_CODE_NOT_FOUND) {
    Serial.printf("[HTTP] GET %s -> kode %d\n", url.c_str(), code);
  }
  http.end();
  return false;
}

bool sendTelemetryPatch(const String& ackCmdId = "") {
  if (WiFi.status() != WL_CONNECTED) return false;

  telemetrySeq++;

#if ARDUINOJSON_VERSION_MAJOR >= 7
  JsonDocument doc;
#else
  DynamicJsonDocument doc(768);
#endif

  doc["status"]          = currentStatus;
  if (currentMaterialId.length() > 0) {
    doc["currentMaterialId"] = currentMaterialId;
  } else {
    doc["currentMaterialId"] = nullptr;
  }
  doc["chipModel"]       = "ESP32-S3-WROOM-1-N16R8";
  doc["firmwareVersion"] = "HOLO-FW v2.0.0";
  doc["flashMb"]         = 16;
  doc["psramMb"]         = (uint32_t)(ESP.getPsramSize() / (1024 * 1024));
  doc["cpuFreqMhz"]      = ESP.getCpuFreqMHz();
  doc["ws2812Gpio"]      = RGB_LED_PIN;
  doc["freePsramBytes"]  = ESP.getFreePsram();
  doc["totalPsramBytes"] = ESP.getPsramSize();
  doc["wifiSsid"]        = WiFi.SSID();
  doc["ipAddress"]       = WiFi.localIP().toString();
  doc["wifiRssi"]        = WiFi.RSSI();
  doc["uptimeSec"]       = millis() / 1000;
  doc["seq"]             = telemetrySeq;
  doc["lastSeen"]        = millis();
  if (ackCmdId.length() > 0) {
    doc["ackCommandId"] = ackCmdId;
  }

  String payload;
  serializeJson(doc, payload);

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  http.setTimeout(5000);
  String url = buildRtdbUrl("/device/" + String(DEVICE_ID));
  if (!http.begin(client, url)) return false;
  http.addHeader("Content-Type", "application/json");

  int code = http.PATCH(payload);
  http.end();

  if (code >= 200 && code < 300) {
    return true;
  }
  Serial.printf("[FIREBASE] PATCH telemetri gagal (HTTP %d)\n", code);
  return false;
}

// ============================================================================
// DOWNLOAD MEDIA KE PSRAM (GAMBAR / HEADER VIDEO)
// ============================================================================
bool fetchMediaIntoPsram(const String& url) {
  mediaBufferUsed = 0;
  if (url.length() == 0) return false;

  if (!mediaBuffer) {
    size_t targetSize = psramFound() ? (2 * 1024 * 1024) : (64 * 1024);
    mediaBuffer = (uint8_t*)(psramFound() ? ps_malloc(targetSize) : malloc(targetSize));
    if (mediaBuffer) mediaBufferCapacity = targetSize;
  }

  if (url.startsWith("data:image/jpeg;base64,")) {
#if ENABLE_DUAL_TFT
    String b64 = url.substring(strlen("data:image/jpeg;base64,"));
    size_t outLen = 0;
    if (mediaBuffer && b64.length() > 0) {
      int rc = mbedtls_base64_decode(
        mediaBuffer, mediaBufferCapacity, &outLen,
        (const unsigned char*)b64.c_str(), b64.length()
      );
      if (rc == 0) {
        mediaBufferUsed = outLen;
        Serial.printf("[MEDIA] Gambar DataURL didekode ke PSRAM (%u bytes)\n", (unsigned)outLen);
        return true;
      }
    }
#else
    Serial.printf("[MEDIA] Gambar DataURL diterima (%d chars)\n", url.length());
    return true;
#endif
  }

  if (!url.startsWith("http")) return false;

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  http.setFollowRedirects(HTTPC_STRICT_FOLLOW_REDIRECTS);
  http.setTimeout(10000);

  if (!http.begin(client, url)) {
    Serial.println("[MEDIA] Gagal membuka koneksi URL media");
    return false;
  }

  int code = http.GET();
  if (code != HTTP_CODE_OK) {
    Serial.printf("[MEDIA] Gagal mengunduh media (HTTP %d): %s\n", code, url.c_str());
    http.end();
    return false;
  }

  int totalLen = http.getSize();
  WiFiClient* stream = http.getStreamPtr();
  uint8_t chunk[1024];
  size_t downloaded = 0;

  unsigned long startMs = millis();
  while (http.connected() && (totalLen > 0 ? (int)downloaded < totalLen : true)) {
    size_t avail = stream->available();
    if (avail > 0) {
      int readLen = stream->readBytes(chunk, min(avail, sizeof(chunk)));
      if (readLen <= 0) break;

      if (mediaBuffer && (mediaBufferUsed + readLen) <= mediaBufferCapacity) {
        memcpy(mediaBuffer + mediaBufferUsed, chunk, readLen);
        mediaBufferUsed += readLen;
      }
      downloaded += readLen;
    } else {
      if (millis() - startMs > 8000) break;
      delay(2);
    }
    if (totalLen <= 0 && !stream->available() && !http.connected()) break;
  }

  http.end();
  Serial.printf("[MEDIA] Unduh selesai: %u bytes (tersimpan di PSRAM: %u bytes)\n",
                (unsigned)downloaded, (unsigned)mediaBufferUsed);
  return downloaded > 0;
}

// ============================================================================
// RENDER KE 2 LAYAR TFT & SPEAKER I2S (SAAT SUDAH DIPASANG)
// ============================================================================
void renderTft2Summary(const String& title, const String& pointsText) {
#if ENABLE_DUAL_TFT
  tft2.fillScreen(ILI9341_BLACK);
  tft2.fillRect(0, 0, 320, 34, tft2.color565(18, 86, 94));
  tft2.setTextColor(ILI9341_WHITE);
  tft2.setTextSize(2);
  tft2.setCursor(10, 9);
  tft2.println(title.substring(0, 24));

  tft2.setTextColor(tft2.color565(180, 240, 245));
  tft2.setTextSize(1);
  tft2.setCursor(10, 48);
  tft2.println(pointsText);
#endif
}

void renderTft1Visual(const String& title, const String& mediaUrl, const String& mediaType) {
#if ENABLE_DUAL_TFT
  tft1.fillScreen(ILI9341_BLACK);
  if (mediaBufferUsed > 4 && mediaBuffer[0] == 0xFF && mediaBuffer[1] == 0xD8) {
    if (jpeg.openRAM(mediaBuffer, mediaBufferUsed, jpegDrawCallback)) {
      jpeg.decode(0, 0, 0);
      jpeg.close();
      return;
    }
  }
  // Fallback banner jika media berupa video MP4 (membutuhkan decoder MJPEG/H264 lanjutan)
  tft1.drawRect(8, 8, 304, 224, tft1.color565(70, 180, 190));
  tft1.setTextColor(tft1.color565(110, 235, 240));
  tft1.setTextSize(2);
  tft1.setCursor(20, 88);
  tft1.println(title.substring(0, 22));
  tft1.setTextSize(1);
  tft1.setCursor(20, 122);
  tft1.println(mediaType.startsWith("video") ? "Media Video Ready (PSRAM)" : "Visual Siap");
#endif
}

void clearDisplaysAndAudio() {
#if ENABLE_DUAL_TFT
  tft1.fillScreen(ILI9341_BLACK);
  tft2.fillScreen(ILI9341_BLACK);
#endif
#if ENABLE_I2S_AUDIO
  audio.stopSong();
#endif
}

void startNarrationAudio(const String& audioUrl) {
#if ENABLE_I2S_AUDIO
  if (audioUrl.startsWith("http")) {
    audio.stopSong();
    audio.connecttohost(audioUrl.c_str());
    Serial.printf("[AUDIO] Memutar narasi I2S: %s\n", audioUrl.c_str());
  }
#endif
}

// ============================================================================
// EKSEKUSI PERINTAH DARI WEBSITE HOLOLEARN
// ============================================================================
void handleCommandPayload(const String& jsonStr) {
  if (jsonStr == "null" || jsonStr.length() < 5) return;

#if ARDUINOJSON_VERSION_MAJOR >= 7
  JsonDocument doc;
#else
  DynamicJsonDocument doc(4096);
#endif

  DeserializationError err = deserializeJson(doc, jsonStr);
  if (err) {
    Serial.printf("[JSON] Gagal parse command: %s\n", err.c_str());
    return;
  }

  String cmdId = doc["commandId"] | "";
  String type  = doc["type"] | "";
  if (cmdId.length() == 0 || cmdId == lastCommandId) {
    return; // Perintah sudah pernah dieksekusi
  }
  lastCommandId = cmdId;

  Serial.println("\n================ PERINTAH BARU DARI WEBSITE ================");
  Serial.printf("Command ID : %s\n", cmdId.c_str());
  Serial.printf("Tipe       : %s\n", type.c_str());

  if (type == "ping") {
    Serial.println("[PING] Website menguji koneksi -> berkedip biru & kirim ACK...");
    blinkRgb(0, 140, 255, 3, 90);
    sendTelemetryPatch(cmdId);
    Serial.println("============================================================\n");
    return;
  }

  if (type == "show" || type == "replay") {
    currentStatus = "loading";
    setRgbColor(120, 80, 0); // Kuning: memuat materi
    sendTelemetryPatch();

    currentMaterialId = doc["materialId"] | "";
    currentTitle      = doc["title"] | "Materi Tanpa Judul";
    currentTftText    = doc["tftDisplayText"] | "";
    String mediaType  = doc["mediaType"] | "video/mp4";
    String espUrl     = doc["espMediaUrl"] | "";
    String fallbackUrl = doc["mediaUrl"] | "";
    currentMediaUrl   = espUrl.length() > 0 ? espUrl : fallbackUrl;
    currentAudioUrl   = doc["audioUrl"] | "";
    String narration  = doc["narrationScript"] | "";

    Serial.printf("Materi ID  : %s\n", currentMaterialId.c_str());
    Serial.printf("Judul      : %s\n", currentTitle.c_str());
    Serial.printf("Media URL  : %s\n", currentMediaUrl.c_str());
    Serial.printf("Audio URL  : %s\n", currentAudioUrl.length() ? currentAudioUrl.c_str() : "(Tidak ada / Browser TTS)");
    Serial.println("--- Teks Layar TFT-2 ---");
    Serial.println(currentTftText);
    Serial.println("--- Naskah Narasi ---");
    Serial.println(narration);

    // Uji unduh media ke 8 MB PSRAM
    if (currentMediaUrl.length() > 0) {
      fetchMediaIntoPsram(currentMediaUrl);
    }

    renderTft2Summary(currentTitle, currentTftText);
    renderTft1Visual(currentTitle, currentMediaUrl, mediaType);
    startNarrationAudio(currentAudioUrl);

    currentStatus = "playing";
    blinkRgb(0, 220, 230, 2, 80);
    sendTelemetryPatch(cmdId);
  } else if (type == "stop") {
    Serial.println("[STOP] Penayangan dihentikan oleh website.");
#if ENABLE_I2S_AUDIO
    audio.stopSong();
#endif
    currentStatus = "idle";
    setRgbColor(0, 55, 18);
    sendTelemetryPatch(cmdId);
  } else if (type == "clear") {
    Serial.println("[CLEAR] Kedua layar dibersihkan & audio dihentikan.");
    clearDisplaysAndAudio();
    currentMaterialId = "";
    currentTitle = "";
    currentStatus = "idle";
    blinkRgb(130, 40, 200, 2, 95); // Ungu: layar dibersihkan
    setRgbColor(0, 55, 18);
    sendTelemetryPatch(cmdId);
  }

  Serial.println("============================================================\n");
}

// ============================================================================
// SETUP & LOOP UTAMA
// ============================================================================
void connectWifi() {
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  Serial.printf("[WIFI] Menghubungkan ke %s", WIFI_SSID);
  int tries = 0;
  while (WiFi.status() != WL_CONNECTED && tries < 40) {
    setRgbColor(120, 50, 0);
    delay(250);
    setRgbColor(0, 0, 0);
    delay(250);
    Serial.print(".");
    tries++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\n[WIFI] Terhubung! IP: %s | RSSI: %d dBm\n",
                  WiFi.localIP().toString().c_str(), WiFi.RSSI());
    blinkRgb(0, 180, 80, 2, 100);
  } else {
    Serial.println("\n[WIFI] Gagal terhubung! Akan dicoba ulang otomatis.");
    setRgbColor(140, 0, 0);
  }
}

void setup() {
  Serial.begin(115200);
  delay(800);

  Serial.println("\n==================================================");
  Serial.println("  HOLOLEARN ESP32-S3-WROOM-1-N16R8 FIRMWARE v2.0");
  Serial.println("==================================================");
  Serial.printf("Chip Model : %s (CPU %u MHz)\n", ESP.getChipModel(), ESP.getCpuFreqMHz());
  Serial.printf("Flash Size : %u MB\n", (unsigned)(ESP.getFlashChipSize() / (1024 * 1024)));
  Serial.printf("PSRAM Size : %u bytes\n", (unsigned)ESP.getPsramSize());
  if (!psramFound() || ESP.getPsramSize() == 0) {
    Serial.println("[PERINGATAN] PSRAM 8MB belum aktif!");
    Serial.println("TIPS: Di Arduino IDE pilih Tools -> PSRAM -> OPI PSRAM");
  } else {
    Serial.printf("[OK] Octal PSRAM aktif! Bebas: %u bytes\n", (unsigned)ESP.getFreePsram());
  }

#if ENABLE_RGB_LED
  rgbLed.begin();
  rgbLed.setBrightness(45);
  rgbLed.show();
#endif

#if ENABLE_DUAL_TFT
  SPI.begin(TFT_SCLK_PIN, TFT_MISO_PIN, TFT_MOSI_PIN);
  tft1.begin();
  tft2.begin();
  tft1.setRotation(HOLO_MIRROR_X ? 3 : 1);
  tft2.setRotation(1);
  tft1.fillScreen(ILI9341_BLACK);
  tft2.fillScreen(ILI9341_BLACK);
  renderTft2Summary("HOLOLEARN Siaga", "Menunggu perintah dari website...");
#endif

#if ENABLE_I2S_AUDIO
  audio.setPinout(I2S_BCLK_PIN, I2S_LRC_PIN, I2S_DOUT_PIN);
  audio.setVolume(16); // 0..21
#endif

  rtdbBaseUrl = String(FIREBASE_RTDB_URL);
  rtdbBaseUrl.trim();
  while (rtdbBaseUrl.endsWith("/")) {
    rtdbBaseUrl.remove(rtdbBaseUrl.length() - 1);
  }

  connectWifi();
  if (WiFi.status() == WL_CONNECTED) {
    sendTelemetryPatch();
  }
}

void loop() {
#if ENABLE_I2S_AUDIO
  audio.loop();
#endif

  updateStatusLedAnimation();

  if (WiFi.status() != WL_CONNECTED) {
    static unsigned long lastReconnectMs = 0;
    if (millis() - lastReconnectMs > 8000) {
      lastReconnectMs = millis();
      connectWifi();
    }
    return;
  }

  unsigned long now = millis();

  // 1. Poll perintah terbaru dari website setiap 750ms
  if (now - lastPollMs >= COMMAND_POLL_INTERVAL_MS) {
    lastPollMs = now;
    String cmdPayload;
    String cmdUrl = buildRtdbUrl("/commands/" + String(DEVICE_ID));
    if (httpGetString(cmdUrl, cmdPayload)) {
      handleCommandPayload(cmdPayload);
    }
  }

  // 2. Kirim heartbeat status & memori PSRAM setiap 5 detik
  if (now - lastHeartbeatMs >= HEARTBEAT_INTERVAL_MS) {
    lastHeartbeatMs = now;
    sendTelemetryPatch();
  }
}
