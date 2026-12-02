/**
 * ============================================================================
 *  HOLOLEARN - Firmware ESP32-S3-WROOM-1-N16R8 (v3.1.0)
 * ============================================================================
 *  Hardware & Pinout disesuaikan dengan rangkaian fisik:
 *    - Shared SPI (SPI2_HOST) : SCK = 12, MOSI (SDI) = 11
 *    - TFT 2.8" (Hologram)    : CS = 10, DC = 9, RST = 8
 *    - TFT 2.4" (Teks Poin)   : CS = 5,  DC = 6, RST = 7
 *    - Audio MAX98357A (I2S)  : BCLK = 15, LRC = 16, DIN = 17 (VIN 5V, GND)
 *    - LED RGB Onboard        : WS2812 di GPIO 48
 *
 *  Cara Kerja Wi-Fi, DNS Lokal (holo.local) & Auto-Redirect ke Web Vercel:
 *    1. Saat ESP32 belum terhubung Wi-Fi rumah, ESP32 memancarkan Wi-Fi AP:
 *         SSID : Hololearn
 *         Pass : hololearn123
 *    2. Hubungkan HP/Laptop ke Wi-Fi "Hololearn", lalu buka:
 *         http://holo.local   (atau http://192.168.4.1)
 *    3. Masukkan SSID & Password Wi-Fi rumah/internet di halaman tersebut.
 *    4. Setelah Wi-Fi rumah terhubung, halaman http://holo.local otomatis
 *       mengalihkan pengguna ke Web Vercel HOLOLEARN, dan ESP32 langsung
 *       siap dikontrol lewat Firebase Realtime Database permanen.
 *
 *  PENGATURAN WAJIB DI ARDUINO IDE (Menu Tools):
 *    - Board            : ESP32S3 Dev Module
 *    - Core ESP32       : versi 3.x (wajib untuk ESP_I2S.h & rgbLedWrite)
 *    - USB CDC On Boot  : Enabled (port USB native) / Disabled (UART CH343P)
 *    - Flash Size       : 16MB (128Mb)
 *    - Partition Scheme : 16M Flash (3MB APP/9.9MB FATFS) atau Huge APP (3MB No OTA)
 *    - PSRAM            : OPI PSRAM  <-- WAJIB OPI (Octal) untuk N16R8!
 *
 *  LIBRARY YANG PERLU DIINSTALL (Library Manager):
 *    1. LovyanGFX   (by lovyan03)
 *    2. ArduinoJson (by Benoit Blanchon) - mendukung v6 & v7
 * ============================================================================
 */

#define LGFX_USE_V1
#include <LovyanGFX.hpp>
#include <ESP_I2S.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <WebServer.h>
#include <DNSServer.h>
#include <ESPmDNS.h>
#include <Preferences.h>
#include <ArduinoJson.h>
#include "mbedtls/base64.h"

// ============================================================================
// 1. KONFIGURASI PERMANEN WI-FI AP, DNS LOKAL, FIREBASE & VERCEL
// ============================================================================
const char* AP_SSID           = "Hololearn";
const char* AP_PASS           = "hololearn123"; // minimal 8 karakter
const char* LOCAL_MDNS_HOST   = "holo";         // Diakses lewat http://holo.local

// Link Firebase Realtime Database & Web Vercel tertanam permanen
const char* FIREBASE_RTDB_URL = "https://holo-d2288-default-rtdb.asia-southeast1.firebasedatabase.app";
const char* FIREBASE_SECRET   = "";             // Kosongkan jika memakai Test Mode Rules
const char* DEVICE_ID         = "HOLO-DEVICE-01";
const char* VERCEL_WEB_URL    = "https://holooo.vercel.app";

// ============================================================================
// 2. MODUL PERANGKAT KERAS
// ============================================================================
#define ENABLE_RGB_LED   1   // LED RGB onboard di GPIO 48
#define ENABLE_DUAL_TFT  1   // 2x TFT ILI9341 320x240 via LovyanGFX
#define ENABLE_I2S_AUDIO 1   // Amplifier I2S MAX98357A + Speaker

// Ubah ke 1 jika ingin membalik tampilan TFT 2.8" secara horizontal (cermin akrilik 45 derajat)
#define HOLO_MIRROR_X    0

// ============================================================================
// 3. KONFIGURASI PIN PERANGKAT KERAS ESP32-S3 (SESUAI RANGKAIAN FISIK)
// ============================================================================
#define RGB_LED_PIN      48

// Jalur SPI Bersama
#define PIN_SCK          12
#define PIN_MOSI         11

// TFT 2.8" (Visual Hologram)
#define T28_CS           10
#define T28_DC            9
#define T28_RST           8

// TFT 2.4" (Teks Penjelasan)
#define T24_CS            5
#define T24_DC            6
#define T24_RST           7

// Audio Amplifier MAX98357A (I2S)
#define I2S_BCLK         15
#define I2S_LRC          16
#define I2S_DIN          17

#define AUDIO_OUT_RATE   24000

// ============================================================================
// DRIVER LAYAR LOVYANGFX (IDENTIK DENGAN KONFIGURASI RANGKAIAN)
// ============================================================================
#if ENABLE_DUAL_TFT
class LGFX : public lgfx::LGFX_Device {
  lgfx::Panel_ILI9341 _panel;
  lgfx::Bus_SPI       _bus;
public:
  LGFX(int cs, int dc, int rst) {
    {
      auto cfg = _bus.config();
      cfg.spi_host    = SPI2_HOST;
      cfg.spi_mode    = 0;
      cfg.freq_write  = 27000000; // turunkan ke 20000000 jika layar glitch
      cfg.freq_read   = 16000000;
      cfg.spi_3wire   = false;
      cfg.use_lock    = true;
      cfg.dma_channel = SPI_DMA_CH_AUTO;
      cfg.pin_sclk    = PIN_SCK;
      cfg.pin_mosi    = PIN_MOSI;
      cfg.pin_miso    = -1;
      cfg.pin_dc      = dc;
      _bus.config(cfg);
      _panel.setBus(&_bus);
    }
    {
      auto cfg = _panel.config();
      cfg.pin_cs          = cs;
      cfg.pin_rst         = rst;
      cfg.pin_busy        = -1;
      cfg.panel_width     = 240;
      cfg.panel_height    = 320;
      cfg.offset_x        = 0;
      cfg.offset_y        = 0;
      cfg.offset_rotation = 0;
      cfg.readable        = false;
      cfg.invert          = false;
      cfg.rgb_order       = false;
      cfg.dlen_16bit      = false;
      cfg.bus_shared      = true;
      _panel.config(cfg);
    }
    setPanel(&_panel);
  }
};

LGFX tft28(T28_CS, T28_DC, T28_RST); // Visual hologram (2.8")
LGFX tft24(T24_CS, T24_DC, T24_RST); // Teks penjelasan (2.4")
LGFX_Sprite holoSprite(&tft28);
bool holoSpriteReady = false;
#endif

#if ENABLE_I2S_AUDIO
I2SClass i2s;
#endif

WebServer   server(80);
DNSServer   dnsServer;
Preferences prefs;

// ============================================================================
// VARIABEL KONFIGURASI TERSIMPAN & STATE GLOBAL
// ============================================================================
String savedSsid   = "";
String savedPass   = "";
String rtdbBaseUrl = "";
String deviceId    = "";
String vercelUrl   = "";

String lastCommandId     = "";
String currentStatus     = "idle";
String currentMaterialId = "";
String currentTitle      = "";
String currentTftText    = "";
String currentMediaUrl   = "";
String currentAudioUrl   = "";

uint32_t telemetrySeq      = 0;
unsigned long lastPollMs      = 0;
unsigned long lastHeartbeatMs = 0;
unsigned long lastLedAnimMs   = 0;
unsigned long lastWifiRetryMs = 0;
unsigned long lastHoloAnimMs  = 0;
unsigned long lastPageSwitchMs = 0;

bool staConnectRequested = false;
bool wasWifiConnected    = false;
bool apActive            = false;
unsigned long apOffRequestedAt = 0;

const unsigned long COMMAND_POLL_INTERVAL_MS = 750;
const unsigned long HEARTBEAT_INTERVAL_MS    = 5000;
const unsigned long WIFI_RETRY_INTERVAL_MS   = 20000;
const unsigned long TFT_PAGE_INTERVAL_MS     = 9000;

// Buffer PSRAM untuk gambar TFT 2.8" (maks 2 MB)
uint8_t* mediaBuffer         = nullptr;
size_t   mediaBufferCapacity = 0;
size_t   mediaBufferUsed     = 0;

// Pagination teks untuk TFT 2.4"
static const int MAX_TFT_PAGES = 16;
String tftPages[MAX_TFT_PAGES];
int    tftPageCount = 0;
int    tftPageIdx   = 0;

// Animasi hologram 2D untuk media MP4 pada TFT 2.8"
bool     holoAnimActive = false;
uint16_t holoAnimFrame  = 0;

// Kontrol Audio Core 0
volatile bool audioStartReq = false;
volatile bool audioStopReq  = false;
volatile bool audioPlaying  = false;
volatile int  audioVolume   = 80; // 0..100
String        pendingAudioUrl = "";

// ============================================================================
// HELPER WARNA LED RGB (GPIO 48) - TANPA LIBRARY EKSTERNAL
// ============================================================================
void setRgbColor(uint8_t r, uint8_t g, uint8_t b) {
#if ENABLE_RGB_LED
  uint8_t rs = (uint16_t)r * 45 / 255;
  uint8_t gs = (uint16_t)g * 45 / 255;
  uint8_t bs = (uint16_t)b * 45 / 255;
  #if defined(ESP_ARDUINO_VERSION_MAJOR) && ESP_ARDUINO_VERSION_MAJOR >= 3
    rgbLedWrite(RGB_LED_PIN, rs, gs, bs);
  #else
    neopixelWrite(RGB_LED_PIN, rs, gs, bs);
  #endif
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
    // Biru/Amber berkedip pelan saat menunggu setup Wi-Fi di AP Hololearn
    bool on = ((now / 500) % 2) == 0;
    if (savedSsid.length() == 0) {
      setRgbColor(on ? 40 : 5, on ? 90 : 10, on ? 220 : 25); // Biru: mode Setup AP
    } else {
      setRgbColor(on ? 150 : 10, on ? 60 : 5, 0);             // Oranye: menghubungkan Wi-Fi
    }
    return;
  }

  if (currentStatus == "playing") {
    float phase = (now % 2400) / 2400.0f;
    float wave  = 0.5f - 0.5f * cosf(phase * 2.0f * PI);
    uint8_t g = (uint8_t)(40 + wave * 180);
    uint8_t b = (uint8_t)(60 + wave * 195);
    setRgbColor(0, g, b);
  } else if (currentStatus == "loading") {
    setRgbColor(200, 140, 0); // Kuning: memuat materi
  } else if (currentStatus == "error") {
    setRgbColor(220, 0, 0);   // Merah: error
  } else {
    setRgbColor(0, 140, 50);  // Hijau Emerald: online & standby
  }
#endif
}

// ============================================================================
// HELPER KONFIGURASI & FIREBASE RTDB
// ============================================================================
String normalizeRtdb(String url) {
  url.trim();
  while (url.endsWith("/")) {
    url.remove(url.length() - 1);
  }
  return url;
}

bool isFirebaseConfigured() {
  return rtdbBaseUrl.startsWith("http") &&
         rtdbBaseUrl.indexOf("GANTI-PROJECT") < 0 &&
         rtdbBaseUrl.indexOf("URL-FIREBASE") < 0;
}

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

String jsonEscape(const String& in) {
  String out;
  out.reserve(in.length() + 8);
  for (size_t i = 0; i < in.length(); i++) {
    char c = in[i];
    if (c == '\\') out += "\\\\";
    else if (c == '"') out += "\\\"";
    else if (c == '\n') out += "\\n";
    else if (c == '\r') out += "\\r";
    else if (c == '\t') out += "\\t";
    else out += c;
  }
  return out;
}

void loadConfigFromPreferences() {
  prefs.begin("hololearn", true);
  savedSsid = prefs.getString("ssid", "");
  savedPass = prefs.getString("pass", "");
  prefs.end();

  rtdbBaseUrl = normalizeRtdb(String(FIREBASE_RTDB_URL));
  deviceId    = String(DEVICE_ID);
  vercelUrl   = String(VERCEL_WEB_URL);
}

void saveWifiCredentials(const String& ssid, const String& pass) {
  prefs.begin("hololearn", false);
  prefs.putString("ssid", ssid);
  prefs.putString("pass", pass);
  prefs.end();

  savedSsid = ssid;
  savedPass = pass;
}

void startMdnsService() {
  MDNS.end();
  if (MDNS.begin(LOCAL_MDNS_HOST)) {
    MDNS.addService("http", "tcp", 80);
    Serial.printf("[DNS] mDNS aktif: http://%s.local\n", LOCAL_MDNS_HOST);
  }
}

void enableSoftAp() {
  if (apActive) return;
  WiFi.mode(WIFI_AP_STA);
  WiFi.setSleep(false);
  WiFi.softAP(AP_SSID, AP_PASS);
  dnsServer.setTTL(5);
  dnsServer.start(53, "holo.local", WiFi.softAPIP());
  apActive = true;
  startMdnsService();
  Serial.printf("[AP] Wi-Fi Setup : %s / %s\n", AP_SSID, AP_PASS);
  Serial.printf("[AP] Portal Lokal: http://%s.local (atau http://%s)\n",
                LOCAL_MDNS_HOST, WiFi.softAPIP().toString().c_str());
}

void disableSoftAp() {
  if (!apActive) return;
  dnsServer.stop();
  WiFi.softAPdisconnect(true);
  WiFi.mode(WIFI_STA);
  apActive = false;
  startMdnsService();
  Serial.println("[AP] SoftAP ditutup; ESP32 berjalan penuh di Wi-Fi rumah.");
}

// ============================================================================
// HALAMAN WEB LOKAL SETUP WI-FI (http://holo.local)
// ============================================================================
const char PORTAL_HTML[] PROGMEM = R"rawliteral(<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Setup Wi-Fi Hololearn</title>
<style>
:root{--bg:#0b1320;--card:#121d2f;--line:#23334d;--ink:#eef5ff;--mut:#8fa5c7;--pri:#14b8a6;--pri2:#3b82f6;--ok:#10b981;--warn:#f59e0b;--bad:#ef4444}
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:radial-gradient(circle at top,#132842,#0b1320 65%);color:var(--ink);min-height:100vh;padding:18px 14px 40px}
.wrap{max-width:460px;margin:0 auto}
.head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px}
.brand{font-size:20px;font-weight:800;letter-spacing:.3px;background:linear-gradient(90deg,#2dd4bf,#60a5fa);-webkit-background-clip:text;background-clip:text;color:transparent}
.pill{font-size:12px;font-weight:700;padding:5px 11px;border-radius:99px;border:1px solid transparent}
.pill.ok{background:rgba(16,185,129,.16);color:#6ee7b7;border-color:rgba(16,185,129,.35)}
.pill.warn{background:rgba(245,158,11,.16);color:#fcd34d;border-color:rgba(245,158,11,.35)}
.pill.bad{background:rgba(239,68,68,.16);color:#fca5a5;border-color:rgba(239,68,68,.35)}
.card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px;margin-bottom:14px;box-shadow:0 12px 30px rgba(0,0,0,.35)}
.card h2{margin:0 0 6px;font-size:16px}
.sub{margin:0 0 12px;font-size:13px;color:var(--mut);line-height:1.45}
.info-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12.5px}
.info-box{background:rgba(255,255,255,.04);border:1px solid var(--line);border-radius:12px;padding:9px 10px}
.info-box span{display:block;font-size:11px;color:var(--mut);margin-bottom:2px}
.info-box b{word-break:break-all}
label{display:block;font-size:12.5px;font-weight:700;color:#cbd5e1;margin:10px 0 5px}
input{width:100%;padding:11px 12px;border-radius:12px;border:1px solid var(--line);background:#0b1423;color:var(--ink);font-size:14px;outline:none}
input:focus{border-color:var(--pri)}
.pw-wrap{position:relative}
.pw-btn{position:absolute;right:8px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:var(--mut);font-size:12px;font-weight:700;cursor:pointer;padding:6px}
.row{display:flex;gap:8px;align-items:center;margin-top:14px}
.btn{flex:1;border:0;border-radius:12px;padding:12px 14px;font-size:14px;font-weight:700;color:#fff;background:linear-gradient(90deg,var(--pri),var(--pri2));cursor:pointer;text-align:center;text-decoration:none;display:inline-block}
.btn:disabled{opacity:.6;cursor:wait}
.btn2{border:1px solid var(--line);border-radius:12px;padding:9px 12px;font-size:12.5px;font-weight:700;color:var(--ink);background:#17253b;cursor:pointer}
.btn-danger{border:1px solid rgba(239,68,68,.4);border-radius:12px;padding:11px 12px;font-size:12.5px;font-weight:700;color:#fca5a5;background:rgba(239,68,68,.12);cursor:pointer}
.nets{display:flex;flex-direction:column;gap:6px;max-height:190px;overflow-y:auto;margin-top:8px}
.net{display:flex;align-items:center;justify-content:space-between;padding:9px 11px;border-radius:11px;border:1px solid var(--line);background:#0d1728;cursor:pointer;font-size:13px;text-align:left;color:var(--ink)}
.net:hover,.net.sel{border-color:var(--pri);background:rgba(20,184,166,.12)}
.net small{color:var(--mut);font-size:11.5px}
.msg{margin-top:12px;padding:12px;border-radius:12px;font-size:13px;line-height:1.5;display:none}
.msg.ok{display:block;background:rgba(16,185,129,.15);border:1px solid rgba(16,185,129,.4);color:#a7f3d0}
.msg.bad{display:block;background:rgba(239,68,68,.15);border:1px solid rgba(239,68,68,.4);color:#fecaca}
.msg.info{display:block;background:rgba(59,130,246,.15);border:1px solid rgba(59,130,246,.4);color:#bfdbfe}
.redirect-box{margin-top:12px;display:none}
.badge-cloud{display:inline-block;margin-top:10px;padding:5px 10px;border-radius:8px;font-size:11.5px;font-weight:600;background:rgba(20,184,166,.12);color:#5eead4;border:1px solid rgba(20,184,166,.3)}
</style>
</head>
<body>
<div class="wrap">
  <div class="head">
    <div class="brand">&#10024; holo.local</div>
    <div id="pill" class="pill warn">Memeriksa...</div>
  </div>

  <div class="card">
    <h2>Status Perangkat HOLOLEARN</h2>
    <div class="info-grid">
      <div class="info-box"><span>Wi-Fi Rumah</span><b id="st-ssid">-</b></div>
      <div class="info-box"><span>IP Internet (STA)</span><b id="st-ip">Belum terhubung</b></div>
    </div>
    <div class="badge-cloud">&#9729; Firebase Cloud &amp; Web Vercel sudah tertanam permanen</div>
  </div>

  <div class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
      <h2>Hubungkan Wi-Fi Rumah</h2>
      <button type="button" class="btn2" id="btn-scan" onclick="scanWifi()">Pindai Wi-Fi</button>
    </div>
    <p class="sub">Pilih Wi-Fi internet rumah (2.4 GHz) dan masukkan sandinya. Setelah terhubung, halaman ini otomatis membuka Web Kontrol HOLOLEARN.</p>

    <div id="nets" class="nets"></div>

    <form id="cfg-form" onsubmit="saveCfg(event)">
      <label for="ssid">Nama Wi-Fi (SSID)</label>
      <input id="ssid" name="ssid" type="text" placeholder="Ketik atau pilih Wi-Fi di atas" required>

      <label for="pass">Kata Sandi Wi-Fi</label>
      <div class="pw-wrap">
        <input id="pass" name="pass" type="password" placeholder="Kosongkan jika Wi-Fi tanpa sandi">
        <button type="button" class="pw-btn" onclick="togglePw()">Lihat</button>
      </div>

      <div class="row">
        <button type="submit" class="btn" id="btn-save">Hubungkan &amp; Masuk Web</button>
        <button type="button" class="btn-danger" onclick="forgetWifi()">Reset</button>
      </div>
    </form>

    <div id="msg" class="msg"></div>
    <div id="redirect-box" class="redirect-box">
      <a id="redirect-btn" class="btn" href="#">Buka Web Kontrol HOLOLEARN &rarr;</a>
    </div>
  </div>
</div>

<script>
const $ = id => document.getElementById(id);
const isSetupPath = location.pathname === '/setup';
let pollTimer = null;
let redirecting = false;

function togglePw(){
  const p = $('pass');
  p.type = p.type === 'password' ? 'text' : 'password';
}

function showMsg(text, cls){
  const m = $('msg');
  m.textContent = text;
  m.className = 'msg ' + cls;
}

async function beginAutoRedirect(targetUrl){
  if (redirecting || !targetUrl) return;
  redirecting = true;
  $('redirect-btn').href = targetUrl;
  $('redirect-box').style.display = 'block';
  showMsg('Wi-Fi Rumah Terhubung! Mengalihkan otomatis ke Web Kontrol HOLOLEARN...', 'ok');

  // Tutup AP Hololearn agar HP/Laptop otomatis kembali ke internet Wi-Fi rumah/seluler
  fetch('/api/ap-off', { method: 'POST' }).catch(() => {});

  for (let i = 0; i < 4; i++) {
    await new Promise(r => setTimeout(r, 900));
    try {
      await fetch(targetUrl, { mode: 'no-cors', cache: 'no-store' });
      window.location.replace(targetUrl);
      return;
    } catch (e) {}
  }
  window.location.replace(targetUrl);
}

async function fetchStatus(fillInputs){
  try {
    const r = await fetch('/api/status');
    const d = await r.json();
    const pill = $('pill');
    if (d.wifiConnected) {
      pill.textContent = 'Wi-Fi Terhubung';
      pill.className = 'pill ok';
    } else if (d.savedSsid) {
      pill.textContent = 'Menghubungkan...';
      pill.className = 'pill warn';
    } else {
      pill.textContent = 'Mode Setup AP';
      pill.className = 'pill bad';
    }
    $('st-ssid').textContent = d.savedSsid || '(Belum diatur)';
    $('st-ip').textContent = d.wifiConnected ? (d.staIp + ' (' + d.rssi + ' dBm)') : 'Belum terhubung';

    if (fillInputs && d.savedSsid) {
      $('ssid').value = d.savedSsid;
    }
    if (!isSetupPath && d.wifiConnected && d.redirectUrl) {
      beginAutoRedirect(d.redirectUrl);
    }
    return d;
  } catch (e) {
    return null;
  }
}

async function scanWifi(){
  const btn = $('btn-scan');
  const box = $('nets');
  btn.disabled = true;
  btn.textContent = 'Memindai...';
  box.innerHTML = '<div style="font-size:12.5px;color:#8fa5c7;padding:6px">Mencari jaringan Wi-Fi 2.4 GHz terdekat...</div>';
  try {
    const r = await fetch('/api/scan');
    const list = await r.json();
    if (!list.length) {
      box.innerHTML = '<div style="font-size:12.5px;color:#8fa5c7;padding:6px">Tidak ada Wi-Fi ditemukan. Ketik nama Wi-Fi secara manual di bawah.</div>';
    } else {
      box.innerHTML = '';
      list.forEach(n => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'net' + ($('ssid').value === n.ssid ? ' sel' : '');
        const left = document.createElement('span');
        left.textContent = n.ssid;
        const right = document.createElement('small');
        right.textContent = (n.enc ? 'Terkunci ' : 'Terbuka ') + n.rssi + ' dBm';
        b.appendChild(left);
        b.appendChild(right);
        b.onclick = () => {
          $('ssid').value = n.ssid;
          document.querySelectorAll('.net').forEach(x => x.classList.remove('sel'));
          b.classList.add('sel');
          $('pass').focus();
        };
        box.appendChild(b);
      });
    }
  } catch (e) {
    box.innerHTML = '<div style="font-size:12.5px;color:#fca5a5;padding:6px">Gagal memindai Wi-Fi.</div>';
  }
  btn.disabled = false;
  btn.textContent = 'Pindai Wi-Fi';
}

async function saveCfg(e){
  e.preventDefault();
  const btn = $('btn-save');
  btn.disabled = true;
  redirecting = false;
  $('redirect-box').style.display = 'none';
  showMsg('Menyimpan Wi-Fi dan mencoba menghubungkan ke internet...', 'info');

  const body = new URLSearchParams();
  body.set('ssid', $('ssid').value.trim());
  body.set('pass', $('pass').value);

  try {
    const r = await fetch('/api/save', {
      method: 'POST',
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body: body.toString()
    });
    const d = await r.json();
    if (d.ok) {
      showMsg('Menghubungkan ke "' + $('ssid').value.trim() + '"... Tunggu sebentar.', 'info');
      let tries = 0;
      clearInterval(pollTimer);
      pollTimer = setInterval(async () => {
        tries++;
        const st = await fetchStatus(false);
        if (st && st.wifiConnected) {
          clearInterval(pollTimer);
          beginAutoRedirect(st.redirectUrl);
        } else if (tries >= 14) {
          clearInterval(pollTimer);
          showMsg('Belum mendapat IP dari router. Periksa nama/password Wi-Fi (pastikan Wi-Fi 2.4 GHz) lalu coba lagi.', 'bad');
        }
      }, 1200);
    } else {
      showMsg(d.message || 'Gagal menyimpan pengaturan.', 'bad');
    }
  } catch (err) {
    showMsg('Koneksi ke ESP32 terputus sebentar saat berpindah kanal Wi-Fi. Tunggu 5 detik lalu muat ulang halaman.', 'info');
  }
  btn.disabled = false;
}

async function forgetWifi(){
  if (!confirm('Hapus Wi-Fi tersimpan di ESP32?')) return;
  try {
    await fetch('/api/forget', { method: 'POST' });
    $('ssid').value = '';
    $('pass').value = '';
    $('redirect-box').style.display = 'none';
    redirecting = false;
    await fetchStatus(false);
    showMsg('Wi-Fi tersimpan dihapus. Silakan pilih Wi-Fi baru.', 'info');
  } catch (e) {
    showMsg('Gagal menghapus Wi-Fi.', 'bad');
  }
}

fetchStatus(true);
scanWifi();
setInterval(() => fetchStatus(false), 5000);
</script>
</body>
</html>
)rawliteral";

// ============================================================================
// TAMPILAN TFT 2.4" (STATUS PORTAL / ONLINE / TEKS PENJELASAN MATERI)
// ============================================================================
void showIdleScreen() {
#if ENABLE_DUAL_TFT
  tft24.fillScreen(TFT_BLACK);
  bool wifiOk = (WiFi.status() == WL_CONNECTED);
  bool fbOk   = isFirebaseConfigured();

  uint16_t hdrColor = wifiOk ? (fbOk ? tft24.color565(13, 148, 136) : tft24.color565(202, 138, 4))
                             : tft24.color565(37, 99, 235);
  tft24.fillRect(0, 0, 320, 28, hdrColor);
  tft24.setTextFont(2);
  tft24.setTextColor(TFT_WHITE, hdrColor);
  tft24.setCursor(10, 6);
  tft24.print("HOLOLEARN");

  tft24.setCursor(185, 6);
  tft24.print(wifiOk ? (fbOk ? "[ONLINE]" : "[NO FIREBASE]") : "[SETUP WI-FI]");

  tft24.setTextColor(TFT_WHITE, TFT_BLACK);
  tft24.setCursor(10, 40);

  if (!wifiOk) {
    tft24.setTextColor(tft24.color565(125, 211, 252), TFT_BLACK);
    tft24.println("Hubungkan ESP32 ke Wi-Fi Internet:");
    tft24.println();
    tft24.setTextColor(TFT_WHITE, TFT_BLACK);
    tft24.print("1. Wi-Fi AP : "); tft24.println(AP_SSID);
    tft24.print("   Password : "); tft24.println(AP_PASS);
    tft24.println("2. Buka Web : http://holo.local");
    tft24.print("   (Cadangan: http://"); tft24.print(WiFi.softAPIP()); tft24.println(")");
    tft24.println("3. Masukkan nama & sandi Wi-Fi rumah");
    if (savedSsid.length() > 0) {
      tft24.println();
      tft24.setTextColor(tft24.color565(253, 224, 71), TFT_BLACK);
      tft24.print("Mencoba Wi-Fi: "); tft24.println(savedSsid);
    }
  } else if (!fbOk) {
    tft24.setTextColor(tft24.color565(253, 224, 71), TFT_BLACK);
    tft24.println("Wi-Fi Terhubung, tapi Firebase belum diisi!");
    tft24.println();
    tft24.setTextColor(TFT_WHITE, TFT_BLACK);
    tft24.print("IP Lokal : "); tft24.println(WiFi.localIP());
  } else {
    tft24.setTextColor(tft24.color565(110, 231, 183), TFT_BLACK);
    tft24.println("SIAP DIKONTROL DARI WEB VERCEL");
    tft24.println();
    tft24.setTextColor(TFT_WHITE, TFT_BLACK);
    tft24.print("Wi-Fi     : "); tft24.println(WiFi.SSID());
    tft24.print("IP ESP32  : "); tft24.println(WiFi.localIP());
    tft24.print("ID Device : "); tft24.println(deviceId);
    tft24.println();
    tft24.setTextColor(tft24.color565(148, 163, 184), TFT_BLACK);
    tft24.println("Web Kontrol : http://holo.local");
    tft24.println("Ubah Wi-Fi  : http://holo.local/setup");
  }
#endif
}

void paginateTftText(const String& text) {
  for (int i = 0; i < MAX_TFT_PAGES; i++) tftPages[i] = "";
  tftPageCount = 0;
  tftPageIdx   = 0;

  String clean = text;
  clean.replace("\r", "");
  if (clean.length() == 0) {
    tftPages[0] = "(Menunggu penjelasan materi...)";
    tftPageCount = 1;
    return;
  }

  // Word-wrap hingga ~34 karakter per baris, maksimal 8 baris per halaman
  const int maxCols = 34;
  const int maxRows = 8;
  String pageBuf = "";
  int rowCount = 0;

  int start = 0;
  while (start <= (int)clean.length() && tftPageCount < MAX_TFT_PAGES) {
    int nl = clean.indexOf('\n', start);
    String para = (nl >= 0) ? clean.substring(start, nl) : clean.substring(start);
    start = (nl >= 0) ? nl + 1 : clean.length() + 1;

    para.trim();
    if (para.length() == 0) continue;

    String line = "";
    int p = 0;
    while (p < (int)para.length()) {
      while (p < (int)para.length() && para[p] == ' ') p++;
      if (p >= (int)para.length()) break;
      int sp = para.indexOf(' ', p);
      String word = (sp >= 0) ? para.substring(p, sp) : para.substring(p);
      p = (sp >= 0) ? sp + 1 : para.length();

      if (line.length() == 0) {
        line = word;
      } else if ((int)(line.length() + 1 + word.length()) <= maxCols) {
        line += " " + word;
      } else {
        if (rowCount >= maxRows) {
          tftPages[tftPageCount++] = pageBuf;
          pageBuf = "";
          rowCount = 0;
          if (tftPageCount >= MAX_TFT_PAGES) break;
        }
        pageBuf += line + "\n";
        rowCount++;
        line = word;
      }
    }

    if (line.length() > 0 && tftPageCount < MAX_TFT_PAGES) {
      if (rowCount >= maxRows) {
        tftPages[tftPageCount++] = pageBuf;
        pageBuf = "";
        rowCount = 0;
      }
      if (tftPageCount < MAX_TFT_PAGES) {
        pageBuf += line + "\n";
        rowCount++;
      }
    }
  }

  if (pageBuf.length() > 0 && tftPageCount < MAX_TFT_PAGES) {
    tftPages[tftPageCount++] = pageBuf;
  }
  if (tftPageCount == 0) {
    tftPages[0] = clean.substring(0, 200);
    tftPageCount = 1;
  }
}

void drawTft24Page() {
#if ENABLE_DUAL_TFT
  tft24.fillScreen(TFT_BLACK);
  uint16_t hdrBg = tft24.color565(18, 95, 165);
  tft24.fillRect(0, 0, 320, 28, hdrBg);
  tft24.setTextFont(2);
  tft24.setTextColor(TFT_WHITE, hdrBg);
  tft24.setCursor(8, 6);
  String shortTitle = currentTitle.length() > 28 ? currentTitle.substring(0, 28) + "..." : currentTitle;
  tft24.print(shortTitle);

  tft24.setTextColor(tft24.color565(220, 242, 255), TFT_BLACK);
  tft24.setCursor(8, 36);
  String page = tftPages[tftPageIdx];
  int y = 36;
  int idx = 0;
  while (idx < (int)page.length() && y < 216) {
    int nl = page.indexOf('\n', idx);
    String ln = (nl >= 0) ? page.substring(idx, nl) : page.substring(idx);
    idx = (nl >= 0) ? nl + 1 : page.length();
    tft24.setCursor(8, y);
    tft24.print(ln);
    y += 22;
  }

  if (tftPageCount > 1) {
    tft24.setTextColor(tft24.color565(140, 160, 185), TFT_BLACK);
    tft24.setCursor(268, 220);
    tft24.printf("%d/%d", tftPageIdx + 1, tftPageCount);
  }
#endif
}

void renderTft2Summary(const String& title, const String& pointsText) {
#if ENABLE_DUAL_TFT
  currentTitle = title;
  paginateTftText(pointsText);
  lastPageSwitchMs = millis();
  drawTft24Page();
#endif
}

// ============================================================================
// HANDLER PORTAL WEB LOKAL (http://holo.local & http://192.168.4.1)
// ============================================================================
void setupWebPortal() {
  server.on("/", HTTP_GET, []() {
    if (WiFi.status() == WL_CONNECTED && !apActive) {
      server.sendHeader("Location", vercelUrl, true);
      server.send(302, "text/plain", "Mengalihkan ke Web Kontrol HOLOLEARN...");
      return;
    }
    server.send_P(200, "text/html", PORTAL_HTML);
  });

  server.on("/setup", HTTP_GET, []() {
    server.send_P(200, "text/html", PORTAL_HTML);
  });

  // Captive portal auto-open routes (Android / iOS / Windows)
  server.on("/generate_204", HTTP_GET, []() {
    server.sendHeader("Location", "http://holo.local/", true);
    server.send(302, "text/plain", "");
  });
  server.on("/hotspot-detect.html", HTTP_GET, []() {
    server.send_P(200, "text/html", PORTAL_HTML);
  });
  server.on("/ncsi.txt", HTTP_GET, []() {
    server.sendHeader("Location", "http://holo.local/", true);
    server.send(302, "text/plain", "");
  });

  server.on("/api/status", HTTP_GET, []() {
    bool wifiOk = (WiFi.status() == WL_CONNECTED);
    String json = "{";
    json += "\"wifiConnected\":" + String(wifiOk ? "true" : "false") + ",";
    json += "\"savedSsid\":\"" + jsonEscape(savedSsid) + "\",";
    json += "\"staIp\":\"" + (wifiOk ? WiFi.localIP().toString() : String("")) + "\",";
    json += "\"rssi\":" + String(wifiOk ? WiFi.RSSI() : 0) + ",";
    json += "\"redirectUrl\":\"" + jsonEscape(vercelUrl) + "\"";
    json += "}";
    server.send(200, "application/json", json);
  });

  server.on("/api/scan", HTTP_GET, []() {
    int n = WiFi.scanNetworks(false, false);
    String json = "[";
    bool first = true;
    for (int i = 0; i < n; i++) {
      String s = WiFi.SSID(i);
      if (s.length() == 0) continue;
      bool dup = false;
      for (int j = 0; j < i; j++) {
        if (WiFi.SSID(j) == s) { dup = true; break; }
      }
      if (dup) continue;
      if (!first) json += ",";
      first = false;
      json += "{\"ssid\":\"" + jsonEscape(s) + "\",";
      json += "\"rssi\":" + String(WiFi.RSSI(i)) + ",";
      json += "\"enc\":" + String(WiFi.encryptionType(i) != WIFI_AUTH_OPEN ? "true" : "false") + "}";
    }
    json += "]";
    WiFi.scanDelete();
    server.send(200, "application/json", json);
  });

  server.on("/api/save", HTTP_POST, []() {
    String ssid = server.hasArg("ssid") ? server.arg("ssid") : "";
    String pass = server.hasArg("pass") ? server.arg("pass") : "";
    ssid.trim();

    if (ssid.length() == 0) {
      server.send(400, "application/json", "{\"ok\":false,\"message\":\"Nama Wi-Fi (SSID) wajib diisi.\"}");
      return;
    }

    saveWifiCredentials(ssid, pass);

    // Kirim respons HTTP 200 terlebih dahulu agar browser menerimanya sebelum pindah kanal Wi-Fi
    server.send(200, "application/json", "{\"ok\":true,\"message\":\"Pengaturan Wi-Fi tersimpan.\"}");
    delay(150);
    staConnectRequested = true;
  });

  server.on("/api/ap-off", HTTP_POST, []() {
    server.send(200, "application/json", "{\"ok\":true}");
    apOffRequestedAt = millis() + 800;
  });

  server.on("/api/forget", HTTP_POST, []() {
    prefs.begin("hololearn", false);
    prefs.remove("ssid");
    prefs.remove("pass");
    prefs.end();
    savedSsid = "";
    savedPass = "";
    WiFi.disconnect(false, true);
    wasWifiConnected = false;
    enableSoftAp();
    server.send(200, "application/json", "{\"ok\":true}");
    if (currentStatus == "idle") {
      showIdleScreen();
    }
  });

  server.onNotFound([]() {
    if (WiFi.status() == WL_CONNECTED && !apActive) {
      server.sendHeader("Location", vercelUrl, true);
      server.send(302, "text/plain", "");
      return;
    }
    server.sendHeader("Location", "http://holo.local/", true);
    server.send(302, "text/plain", "");
  });

  server.begin();
}

// ============================================================================
// HTTP CLIENT HELPER (FIREBASE RTDB)
// ============================================================================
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
  if (WiFi.status() != WL_CONNECTED || !isFirebaseConfigured()) return false;

  telemetrySeq++;

#if ARDUINOJSON_VERSION_MAJOR >= 7
  JsonDocument doc;
#else
  DynamicJsonDocument doc(768);
#endif

  doc["status"] = currentStatus;
  if (currentMaterialId.length() > 0) {
    doc["currentMaterialId"] = currentMaterialId;
  } else {
    doc["currentMaterialId"] = nullptr;
  }
  doc["chipModel"]       = "ESP32-S3-WROOM-1-N16R8";
  doc["firmwareVersion"] = "HOLO-FW v3.0.0";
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
  String url = buildRtdbUrl("/device/" + deviceId);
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
// DOWNLOAD MEDIA KE PSRAM & RENDER VISUAL KE TFT 2.8" (LOVYANGFX)
// ============================================================================
String resolveVisualUrlForTft(const String& url) {
  // Jika URL Cloudinary video .mp4, ubah otomatis menjadi poster JPG 320x240 agar bisa tampil di TFT 2.8"
  if (url.indexOf("res.cloudinary.com") >= 0 && url.indexOf("/video/upload/") >= 0 && url.endsWith(".mp4")) {
    String jpgUrl = url;
    jpgUrl.replace("/video/upload/", "/video/upload/so_1,f_jpg,w_320,h_240,c_pad,b_black/");
    jpgUrl = jpgUrl.substring(0, jpgUrl.length() - 4) + ".jpg";
    return jpgUrl;
  }
  return url;
}

bool isVideoUrl(const String& url, const String& mediaType) {
  String lowerUrl = url;
  lowerUrl.toLowerCase();
  return mediaType.startsWith("video") || lowerUrl.endsWith(".mp4") || lowerUrl.endsWith(".webm");
}

bool fetchMediaIntoPsram(const String& url) {
  mediaBufferUsed = 0;
  if (url.length() == 0) return false;

  if (!mediaBuffer) {
    size_t targetSize = psramFound() ? (2 * 1024 * 1024) : (64 * 1024);
    mediaBuffer = (uint8_t*)(psramFound() ? ps_malloc(targetSize) : malloc(targetSize));
    if (mediaBuffer) mediaBufferCapacity = targetSize;
  }
  if (!mediaBuffer) return false;

  if (url.startsWith("data:image/jpeg;base64,")) {
    String b64 = url.substring(strlen("data:image/jpeg;base64,"));
    size_t outLen = 0;
    if (b64.length() > 0) {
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
    return false;
  }

  if (!url.startsWith("http")) return false;

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  http.setFollowRedirects(HTTPC_STRICT_FOLLOW_REDIRECTS);
  http.setTimeout(10000);

  if (!http.begin(client, url)) {
    Serial.println("[MEDIA] Gagal membuka URL media");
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
  while ((http.connected() || stream->available() > 0) &&
         (totalLen > 0 ? (int)downloaded < totalLen : true)) {
    size_t avail = stream->available();
    if (avail > 0) {
      int readLen = stream->readBytes(chunk, min(avail, sizeof(chunk)));
      if (readLen <= 0) break;

      if ((mediaBufferUsed + readLen) <= mediaBufferCapacity) {
        memcpy(mediaBuffer + mediaBufferUsed, chunk, readLen);
        mediaBufferUsed += readLen;
      }
      downloaded += readLen;
      startMs = millis();
    } else {
      if (millis() - startMs > 4000) break;
      delay(2);
    }
  }

  http.end();
  Serial.printf("[MEDIA] Unduh selesai: %u bytes (PSRAM: %u bytes)\n",
                (unsigned)downloaded, (unsigned)mediaBufferUsed);
  return mediaBufferUsed > 16;
}

void drawHoloAnimFrame() {
#if ENABLE_DUAL_TFT
  if (!holoAnimActive) return;
  unsigned long now = millis();
  if (now - lastHoloAnimMs < 66) return; // ~15 FPS
  lastHoloAnimMs = now;
  holoAnimFrame++;

  lgfx::LovyanGFX* canvas = holoSpriteReady ? (lgfx::LovyanGFX*)&holoSprite : (lgfx::LovyanGFX*)&tft28;
  int cx = holoSpriteReady ? 90 : 160;
  int cy = holoSpriteReady ? 90 : 112;
  if (holoSpriteReady) {
    holoSprite.fillSprite(TFT_BLACK);
  } else {
    tft28.fillRect(70, 22, 180, 180, TFT_BLACK);
  }

  float t = holoAnimFrame * 0.12f;

  if (currentMaterialId.indexOf("solar") >= 0) {
    // Tata Surya: Matahari + 3 orbit planet
    canvas->fillCircle(cx, cy, 16, tft24.color565(255, 190, 40));
    canvas->drawCircle(cx, cy, 34, tft24.color565(30, 80, 110));
    canvas->drawCircle(cx, cy, 56, tft24.color565(30, 80, 110));
    canvas->drawCircle(cx, cy, 78, tft24.color565(30, 80, 110));
    canvas->fillCircle(cx + (int)(cosf(t * 1.5f) * 34), cy + (int)(sinf(t * 1.5f) * 34), 5, tft24.color565(180, 180, 200));
    canvas->fillCircle(cx + (int)(cosf(t * 0.9f + 1.5f) * 56), cy + (int)(sinf(t * 0.9f + 1.5f) * 56), 7, tft24.color565(56, 189, 248));
    canvas->fillCircle(cx + (int)(cosf(t * 0.55f + 3.1f) * 78), cy + (int)(sinf(t * 0.55f + 3.1f) * 78), 9, tft24.color565(249, 115, 22));
  } else if (currentMaterialId.indexOf("heart") >= 0) {
    // Jantung berdenyut ritmis
    float beat = 1.0f + 0.14f * sinf(t * 2.8f);
    int r = (int)(22 * beat);
    canvas->fillCircle(cx - (int)(16 * beat), cy - 8, r, tft24.color565(225, 29, 72));
    canvas->fillCircle(cx + (int)(16 * beat), cy - 8, r, tft24.color565(225, 29, 72));
    canvas->fillTriangle(cx - (int)(36 * beat), cy - 2,
                         cx + (int)(36 * beat), cy - 2,
                         cx, cy + (int)(44 * beat), tft24.color565(225, 29, 72));
    canvas->drawCircle(cx, cy + 4, (int)(66 * beat), tft24.color565(244, 63, 94));
  } else if (currentMaterialId.indexOf("atom") >= 0) {
    // Model Atom Bohr: inti + 3 orbit elektron elips
    canvas->fillCircle(cx, cy, 10, tft24.color565(245, 158, 11));
    for (int k = 0; k < 3; k++) {
      float ang = k * 1.0472f;
      float ca = cosf(ang), sa = sinf(ang);
      for (int s = 0; s < 24; s++) {
        float a1 = s * 0.2618f;
        float a2 = (s + 1) * 0.2618f;
        int x1 = cx + (int)(cosf(a1) * 72 * ca - sinf(a1) * 26 * sa);
        int y1 = cy + (int)(cosf(a1) * 72 * sa + sinf(a1) * 26 * ca);
        int x2 = cx + (int)(cosf(a2) * 72 * ca - sinf(a2) * 26 * sa);
        int y2 = cy + (int)(cosf(a2) * 72 * sa + sinf(a2) * 26 * ca);
        canvas->drawLine(x1, y1, x2, y2, tft24.color565(34, 211, 238));
      }
      float ea = t * (1.2f + k * 0.3f) + k * 2.0f;
      int ex = cx + (int)(cosf(ea) * 72 * ca - sinf(ea) * 26 * sa);
      int ey = cy + (int)(cosf(ea) * 72 * sa + sinf(ea) * 26 * ca);
      canvas->fillCircle(ex, ey, 5, tft24.color565(167, 243, 208));
    }
  } else {
    // Hologram cincin 3D generik untuk materi MP4 lainnya
    for (int i = 0; i < 3; i++) {
      int rx = 30 + i * 20;
      int ry = max(8, (int)fabsf(sinf(t + i * 0.8f) * rx));
      canvas->drawEllipse(cx, cy, rx, ry, tft24.color565(45, 212, 191));
    }
    canvas->fillCircle(cx, cy, 10, tft24.color565(56, 189, 248));
  }

  if (holoSpriteReady) {
    holoSprite.pushSprite(70, 22);
  }
#endif
}

void renderTft28Visual(const String& title, const String& mediaUrl, const String& mediaType) {
#if ENABLE_DUAL_TFT
  holoAnimActive = false;
  tft28.fillScreen(TFT_BLACK);

  // Cek apakah buffer berisi JPEG (FF D8) atau PNG (89 50 4E 47)
  if (mediaBufferUsed > 24 && mediaBuffer[0] == 0xFF && mediaBuffer[1] == 0xD8) {
    tft28.drawJpg(mediaBuffer, mediaBufferUsed, 0, 0, 320, 240);
    return;
  }

  if (mediaBufferUsed > 24 &&
      mediaBuffer[0] == 0x89 && mediaBuffer[1] == 0x50 &&
      mediaBuffer[2] == 0x4E && mediaBuffer[3] == 0x47) {
    uint32_t pngW = ((uint32_t)mediaBuffer[16] << 24) | ((uint32_t)mediaBuffer[17] << 16) |
                    ((uint32_t)mediaBuffer[18] << 8)  |  (uint32_t)mediaBuffer[19];
    uint32_t pngH = ((uint32_t)mediaBuffer[20] << 24) | ((uint32_t)mediaBuffer[21] << 16) |
                    ((uint32_t)mediaBuffer[22] << 8)  |  (uint32_t)mediaBuffer[23];
    float scale = 1.0f;
    if (pngW > 0 && pngH > 0) {
      float sx = 320.0f / (float)pngW;
      float sy = 240.0f / (float)pngH;
      scale = (sx < sy) ? sx : sy;
    }
    int drawW = (int)(pngW * scale);
    int drawH = (int)(pngH * scale);
    int offX  = max(0, (320 - drawW) / 2);
    int offY  = max(0, (240 - drawH) / 2);
    tft28.drawPng(mediaBuffer, mediaBufferUsed, offX, offY, 320, 240, 0, 0, scale, scale);
    return;
  }

  // Untuk materi video MP4 (bawaan maupun upload), tampilkan animasi hologram Pepper's Ghost
  if (isVideoUrl(mediaUrl, mediaType)) {
    holoAnimActive = true;
    holoAnimFrame  = 0;
    tft28.setTextFont(2);
    tft28.setTextColor(tft28.color565(94, 234, 212), TFT_BLACK);
    tft28.setCursor(16, 214);
    tft28.print(title.substring(0, 34));
    drawHoloAnimFrame();
    return;
  }

  // Fallback banner jika gambar tidak tersedia
  tft28.drawRect(8, 8, 304, 224, tft28.color565(45, 212, 191));
  tft28.setTextFont(2);
  tft28.setTextColor(tft28.color565(125, 211, 252), TFT_BLACK);
  tft28.setCursor(20, 96);
  tft28.println(title.substring(0, 30));
  tft28.setCursor(20, 126);
  tft28.setTextColor(TFT_WHITE, TFT_BLACK);
  tft28.println("Visual Hologram Siap");
#endif
}

// ============================================================================
// AUDIO TASK CORE 0: STREAMING & RESAMPLING WAV HTTPS VIA ESP_I2S (MAX98357A)
// ============================================================================
void startNarrationAudio(const String& audioUrl) {
#if ENABLE_I2S_AUDIO
  audioStopReq = true;
  uint32_t t0 = millis();
  while (audioPlaying && millis() - t0 < 150) {
    delay(2);
  }
  if (audioUrl.startsWith("http")) {
    pendingAudioUrl = audioUrl;
    audioStartReq   = true;
    Serial.printf("[AUDIO] Menyiapkan narasi I2S: %s\n", audioUrl.c_str());
  }
#endif
}

void stopNarrationAudio() {
#if ENABLE_I2S_AUDIO
  audioStopReq  = true;
  audioStartReq = false;
#endif
}

void writeSilenceI2S() {
#if ENABLE_I2S_AUDIO
  static int16_t zero[256] = {0};
  i2s.write((uint8_t*)zero, sizeof(zero));
#endif
}

static inline uint16_t rd16(const uint8_t* p) {
  return (uint16_t)p[0] | ((uint16_t)p[1] << 8);
}

static inline uint32_t rd32(const uint8_t* p) {
  return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}

void audioTask(void*) {
#if ENABLE_I2S_AUDIO
  size_t audioBufCap = psramFound() ? (2600 * 1024) : (48 * 1024);
  uint8_t* audioBuf  = (uint8_t*)(psramFound() ? ps_malloc(audioBufCap) : malloc(audioBufCap));
  static int16_t outPair[512]; // 256 frame stereo

  for (;;) {
    if (audioStopReq) {
      audioPlaying = false;
      audioStopReq = false;
    }

    if (!audioStartReq) {
      writeSilenceI2S();
      vTaskDelay(5 / portTICK_PERIOD_MS);
      continue;
    }

    String url = pendingAudioUrl;
    audioStartReq = false;
    audioStopReq  = false;
    if (!audioBuf || !url.startsWith("http")) {
      writeSilenceI2S();
      continue;
    }

    WiFiClientSecure client;
    client.setInsecure();
    HTTPClient http;
    http.setFollowRedirects(HTTPC_STRICT_FOLLOW_REDIRECTS);
    http.setTimeout(10000);

    if (!http.begin(client, url)) {
      Serial.println("[AUDIO] Gagal koneksi URL audio");
      writeSilenceI2S();
      continue;
    }

    int code = http.GET();
    if (code != HTTP_CODE_OK) {
      Serial.printf("[AUDIO] HTTP audio gagal: %d\n", code);
      http.end();
      writeSilenceI2S();
      continue;
    }

    WiFiClient* stream = http.getStreamPtr();
    uint8_t hdr[12];
    if (stream->readBytes(hdr, 12) != 12 ||
        memcmp(hdr, "RIFF", 4) != 0 || memcmp(hdr + 8, "WAVE", 4) != 0) {
      Serial.println("[AUDIO] Format bukan WAV PCM valid");
      http.end();
      writeSilenceI2S();
      continue;
    }

    uint16_t wavChannels = 1;
    uint32_t wavRate     = 24000;
    uint16_t wavBits     = 16;
    uint32_t dataSize    = 0;
    bool     foundData   = false;

    while (http.connected() || stream->available() >= 8) {
      if (audioStopReq || audioStartReq) break;
      uint8_t chHdr[8];
      if (stream->readBytes(chHdr, 8) != 8) break;
      uint32_t chSize = rd32(chHdr + 4);

      if (memcmp(chHdr, "fmt ", 4) == 0 && chSize >= 16) {
        uint8_t fmt[16];
        if (stream->readBytes(fmt, 16) != 16) break;
        wavChannels = rd16(fmt + 2);
        wavRate     = rd32(fmt + 4);
        wavBits     = rd16(fmt + 14);
        uint32_t rem = chSize - 16;
        uint8_t skipBuf[64];
        while (rem > 0) {
          size_t toRead = min((uint32_t)sizeof(skipBuf), rem);
          size_t got = stream->readBytes(skipBuf, toRead);
          if (got == 0) break;
          rem -= got;
        }
      } else if (memcmp(chHdr, "data", 4) == 0) {
        dataSize  = chSize;
        foundData = true;
        break;
      } else {
        // Lewati chunk metadata lain (LIST, INFO, fact, dll.)
        uint32_t rem = chSize + (chSize & 1);
        uint8_t skipBuf[64];
        while (rem > 0) {
          size_t toRead = min((uint32_t)sizeof(skipBuf), rem);
          size_t got = stream->readBytes(skipBuf, toRead);
          if (got == 0) break;
          rem -= got;
        }
      }
    }

    if (!foundData || wavBits != 16 || wavChannels == 0 || wavRate == 0) {
      Serial.println("[AUDIO] Header WAV tidak didukung (wajib 16-bit PCM)");
      http.end();
      writeSilenceI2S();
      continue;
    }

    Serial.printf("[AUDIO] WAV %u Hz, %u ch, %u bytes\n",
                  (unsigned)wavRate, (unsigned)wavChannels, (unsigned)dataSize);

    size_t   downloaded = 0;
    size_t   bytesPerSampleFrame = wavChannels * 2;
    double   step = (double)wavRate / (double)AUDIO_OUT_RATE;
    double   posFrame = 0.0;
    bool     downloadDone = false;
    audioPlaying = true;
    unsigned long lastDataMs = millis();

    while (!audioStopReq && !audioStartReq) {
      // 1. Baca data jaringan ke PSRAM sebanyak yang tersedia (non-blocking burst)
      if (!downloadDone) {
        size_t avail = stream->available();
        if (avail > 0 && downloaded < audioBufCap) {
          size_t space = audioBufCap - downloaded;
          size_t maxTarget = (dataSize > 0 && dataSize > downloaded)
                             ? min(space, (size_t)(dataSize - downloaded))
                             : space;
          size_t toRead = min(avail, min((size_t)4096, maxTarget));
          if (toRead > 0) {
            int got = stream->readBytes(audioBuf + downloaded, toRead);
            if (got > 0) {
              downloaded += got;
              lastDataMs = millis();
            }
          }
        } else if (downloaded >= audioBufCap ||
                   (dataSize > 0 && downloaded >= dataSize) ||
                   (!http.connected() && stream->available() == 0) ||
                   (millis() - lastDataMs > 4000)) {
          downloadDone = true;
          http.end();
        }
      }

      // 2. Tunggu prebuffer minimal 6000 byte sebelum mulai bersuara
      size_t totalFramesDownloaded = downloaded / bytesPerSampleFrame;
      if (posFrame == 0.0 && !downloadDone && downloaded < 6000) {
        writeSilenceI2S();
        vTaskDelay(4 / portTICK_PERIOD_MS);
        continue;
      }

      // 3. Resample ke 24 kHz stereo + atur volume -> tulis ke I2S
      int outCount = 0;
      int vol = audioVolume;
      while (outCount < 256) {
        size_t idx0 = (size_t)posFrame;
        if (idx0 + 1 >= totalFramesDownloaded) break;
        double frac = posFrame - (double)idx0;

        const int16_t* p0 = (const int16_t*)(audioBuf + idx0 * bytesPerSampleFrame);
        const int16_t* p1 = (const int16_t*)(audioBuf + (idx0 + 1) * bytesPerSampleFrame);

        int32_t sL = (int32_t)(p0[0] + frac * (p1[0] - p0[0]));
        int32_t sR = (wavChannels > 1)
                     ? (int32_t)(p0[1] + frac * (p1[1] - p0[1]))
                     : sL;

        outPair[outCount * 2]     = (int16_t)((sL * vol) / 100);
        outPair[outCount * 2 + 1] = (int16_t)((sR * vol) / 100);
        outCount++;
        posFrame += step;
      }

      if (outCount > 0) {
        i2s.write((uint8_t*)outPair, outCount * 4);
      } else {
        if (downloadDone) break;
        writeSilenceI2S();
        vTaskDelay(3 / portTICK_PERIOD_MS);
      }
    }

    if (!downloadDone) {
      http.end();
    }
    audioPlaying = false;
    writeSilenceI2S();
  }
#else
  for (;;) { vTaskDelay(1000 / portTICK_PERIOD_MS); }
#endif
}

void clearDisplaysAndAudio() {
  holoAnimActive = false;
  stopNarrationAudio();
#if ENABLE_DUAL_TFT
  tft28.fillScreen(TFT_BLACK);
  showIdleScreen();
#endif
}

// ============================================================================
// EKSEKUSI PERINTAH DARI WEB VERCEL VIA FIREBASE RTDB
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
    return;
  }
  lastCommandId = cmdId;

  Serial.println("\n================ PERINTAH BARU DARI WEB VERCEL ================");
  Serial.printf("Command ID : %s\n", cmdId.c_str());
  Serial.printf("Tipe       : %s\n", type.c_str());

  if (type == "ping") {
    Serial.println("[PING] Website menguji koneksi -> berkedip biru & kirim ACK...");
    blinkRgb(0, 140, 255, 3, 90);
    sendTelemetryPatch(cmdId);
    Serial.println("===============================================================\n");
    return;
  }

  if (type == "show" || type == "replay") {
    currentStatus = "loading";
    setRgbColor(200, 140, 0);
    sendTelemetryPatch();

    currentMaterialId = doc["materialId"] | "";
    currentTitle      = doc["title"] | "Materi Tanpa Judul";
    currentTftText    = doc["tftDisplayText"] | "";
    String mediaType  = doc["mediaType"] | "video/mp4";
    String espUrl     = doc["espMediaUrl"] | "";
    String fallbackUrl = doc["mediaUrl"] | "";
    currentMediaUrl   = espUrl.length() > 0 ? espUrl : fallbackUrl;
    currentAudioUrl   = doc["audioUrl"] | "";

    Serial.printf("Materi ID  : %s\n", currentMaterialId.c_str());
    Serial.printf("Judul      : %s\n", currentTitle.c_str());
    Serial.printf("Media URL  : %s\n", currentMediaUrl.c_str());
    Serial.printf("Audio URL  : %s\n", currentAudioUrl.length() ? currentAudioUrl.c_str() : "(Tidak ada)");

    // Tampilkan teks terlebih dahulu di TFT 2.4" agar respons instan
    renderTft2Summary(currentTitle, currentTftText);

    // Unduh media jika gambar / poster JPG / DataURL
    mediaBufferUsed = 0;
    String visualUrl = resolveVisualUrlForTft(currentMediaUrl);
    if (visualUrl.startsWith("data:image/jpeg;base64,") ||
        (!isVideoUrl(visualUrl, mediaType) && visualUrl.startsWith("http"))) {
      fetchMediaIntoPsram(visualUrl);
    }

    renderTft28Visual(currentTitle, visualUrl, mediaType);
    startNarrationAudio(currentAudioUrl);

    currentStatus = "playing";
    blinkRgb(0, 220, 230, 2, 80);
    sendTelemetryPatch(cmdId);
  } else if (type == "stop") {
    Serial.println("[STOP] Penayangan dihentikan oleh website.");
    holoAnimActive = false;
    stopNarrationAudio();
    currentStatus = "idle";
    setRgbColor(0, 140, 50);
    sendTelemetryPatch(cmdId);
  } else if (type == "clear") {
    Serial.println("[CLEAR] Kedua layar dibersihkan & audio dihentikan.");
    currentMaterialId = "";
    currentTitle = "";
    currentStatus = "idle";
    clearDisplaysAndAudio();
    blinkRgb(160, 50, 230, 2, 95);
    setRgbColor(0, 140, 50);
    sendTelemetryPatch(cmdId);
  }

  Serial.println("===============================================================\n");
}

// ============================================================================
// KONEKSI WI-FI AP + STA
// ============================================================================
void startStaConnection(bool blockingFeedback) {
  if (savedSsid.length() == 0) {
    Serial.println("[WIFI] Belum ada Wi-Fi rumah tersimpan. Gunakan AP Hololearn (http://holo.local).");
    return;
  }

  Serial.printf("[WIFI] Menghubungkan ke Wi-Fi rumah: %s\n", savedSsid.c_str());
  WiFi.begin(savedSsid.c_str(), savedPass.c_str());

  if (!blockingFeedback) return;

  int tries = 0;
  while (WiFi.status() != WL_CONNECTED && tries < 24) {
    if (apActive) dnsServer.processNextRequest();
    server.handleClient();
    setRgbColor(180, 75, 0);
    delay(200);
    setRgbColor(0, 0, 0);
    delay(200);
    Serial.print(".");
    tries++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\n[WIFI] Terhubung! IP: %s | RSSI: %d dBm\n",
                  WiFi.localIP().toString().c_str(), WiFi.RSSI());
    wasWifiConnected = true;
    startMdnsService();
    blinkRgb(0, 200, 90, 2, 100);
  } else {
    Serial.println("\n[WIFI] Belum terhubung saat boot. Portal AP http://holo.local diaktifkan.");
  }
}

// ============================================================================
// SETUP & LOOP UTAMA
// ============================================================================
void setup() {
  Serial.begin(115200);
  delay(800);

  Serial.println("\n==================================================");
  Serial.println("  HOLOLEARN ESP32-S3-WROOM-1-N16R8 FIRMWARE v3.1");
  Serial.println("==================================================");
  Serial.printf("Chip Model : %s (CPU %u MHz)\n", ESP.getChipModel(), ESP.getCpuFreqMHz());
  Serial.printf("Flash Size : %u MB\n", (unsigned)(ESP.getFlashChipSize() / (1024 * 1024)));
  Serial.printf("PSRAM Size : %u bytes\n", (unsigned)ESP.getPsramSize());
  if (!psramFound() || ESP.getPsramSize() == 0) {
    Serial.println("[PERINGATAN] PSRAM 8MB belum aktif! Pilih Tools -> PSRAM -> OPI PSRAM");
  }

  loadConfigFromPreferences();

#if ENABLE_DUAL_TFT
  // Pastikan kedua CS HIGH sebelum inisialisasi SPI bersama (sesuai rangkaian)
  pinMode(T28_CS, OUTPUT); digitalWrite(T28_CS, HIGH);
  pinMode(T24_CS, OUTPUT); digitalWrite(T24_CS, HIGH);

  tft28.init();
  tft28.setRotation(HOLO_MIRROR_X ? 5 : 1);
  tft28.fillScreen(TFT_BLACK);

  tft24.init();
  tft24.setRotation(1);
  tft24.fillScreen(TFT_BLACK);

  if (psramFound()) {
    holoSprite.setPsram(true);
    holoSpriteReady = holoSprite.createSprite(180, 180);
  }
#endif

#if ENABLE_I2S_AUDIO
  i2s.setPins(I2S_BCLK, I2S_LRC, I2S_DIN);
  if (!i2s.begin(I2S_MODE_STD, AUDIO_OUT_RATE, I2S_DATA_BIT_WIDTH_16BIT, I2S_SLOT_MODE_STEREO)) {
    Serial.println("[AUDIO] I2S gagal inisialisasi");
  }
  xTaskCreatePinnedToCore(audioTask, "audio", 10240, nullptr, 2, nullptr, 0);
#endif

  setupWebPortal();

  if (savedSsid.length() > 0) {
    WiFi.mode(WIFI_STA);
    WiFi.setSleep(false);
    startStaConnection(true);
  }

  if (WiFi.status() != WL_CONNECTED) {
    enableSoftAp();
  }

#if ENABLE_DUAL_TFT
  showIdleScreen();
#endif

  if (WiFi.status() == WL_CONNECTED) {
    sendTelemetryPatch();
  }
}

void loop() {
  unsigned long now = millis();

  // 1. Layani Portal Setup Wi-Fi & mDNS / Redirect http://holo.local
  if (apActive) {
    dnsServer.processNextRequest();
  }
  server.handleClient();

  // 2. Tutup SoftAP secara bersih setelah klien menerima konfirmasi redirect
  if (apOffRequestedAt > 0 && (long)(now - apOffRequestedAt) >= 0) {
    apOffRequestedAt = 0;
    if (WiFi.status() == WL_CONNECTED) {
      disableSoftAp();
    }
  }

  // 3. Tangani permintaan konek Wi-Fi baru dari tombol "Hubungkan & Masuk Web"
  if (staConnectRequested) {
    staConnectRequested = false;
    WiFi.disconnect(false, false);
    delay(100);
    startStaConnection(false);
    if (currentStatus == "idle") showIdleScreen();
  }

  // 4. Perbarui layar TFT 2.4" & mDNS saat status koneksi Wi-Fi berubah
  bool wifiNow = (WiFi.status() == WL_CONNECTED);
  if (wifiNow != wasWifiConnected) {
    wasWifiConnected = wifiNow;
    if (wifiNow) {
      startMdnsService();
      if (isFirebaseConfigured()) {
        sendTelemetryPatch();
      }
    }
    if (currentStatus == "idle") {
      showIdleScreen();
    }
  }

  // 5. Animasi LED RGB & animasi hologram / pagination TFT
  updateStatusLedAnimation();
  drawHoloAnimFrame();

  if (currentStatus == "playing" && tftPageCount > 1 && (now - lastPageSwitchMs >= TFT_PAGE_INTERVAL_MS)) {
    lastPageSwitchMs = now;
    tftPageIdx = (tftPageIdx + 1) % tftPageCount;
    drawTft24Page();
  }

  // 6. Jika Wi-Fi rumah putus, hidupkan kembali AP Setup jika belum aktif & coba ulang berkala
  if (!wifiNow) {
    if (!apActive && (now - lastWifiRetryMs >= WIFI_RETRY_INTERVAL_MS)) {
      enableSoftAp();
      if (currentStatus == "idle") showIdleScreen();
    }
    if (savedSsid.length() > 0 && (!apActive || WiFi.softAPgetStationNum() == 0) &&
        (now - lastWifiRetryMs >= WIFI_RETRY_INTERVAL_MS)) {
      lastWifiRetryMs = now;
      startStaConnection(false);
    }
    return;
  }

  if (!isFirebaseConfigured()) {
    return;
  }

  // 7. Poll perintah terbaru dari Web Vercel (via Firebase RTDB) setiap 750 ms
  if (now - lastPollMs >= COMMAND_POLL_INTERVAL_MS) {
    lastPollMs = now;
    String cmdPayload;
    String cmdUrl = buildRtdbUrl("/commands/" + deviceId);
    if (httpGetString(cmdUrl, cmdPayload)) {
      handleCommandPayload(cmdPayload);
    }
  }

  // 8. Kirim heartbeat status & memori PSRAM setiap 5 detik
  if (now - lastHeartbeatMs >= HEARTBEAT_INTERVAL_MS) {
    lastHeartbeatMs = now;
    sendTelemetryPatch();
  }
}
