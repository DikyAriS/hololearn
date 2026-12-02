import React, { useState, useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useHolo } from '../../context/HoloContext';
import { firebaseService, normalizeRtdbUrl, PUBLIC_PAGES_BASE } from '../../services/firebase';
import { PERMANENT_FIREBASE_RTDB_URL, PERMANENT_DEVICE_ID } from '../../services/storageService';
import {
  X,
  Wifi,
  CheckCircle2,
  AlertCircle,
  Share2,
  Activity,
  ChevronDown,
  Unplug,
} from 'lucide-react';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const FirebaseConfigModal: React.FC = () => {
  const {
    isFirebaseModalOpen,
    closeFirebaseModal,
    firebaseConfig,
    saveFirebaseConfig,
    deviceTelemetry,
    showToast,
  } = useHolo();

  const reduceMotion = useReducedMotion();

  const [rtdbUrl, setRtdbUrl] = useState(firebaseConfig.databaseURL);
  const [deviceId, setDeviceId] = useState(firebaseConfig.deviceId || 'HOLO-DEVICE-01');
  const [cloudinaryCloudName, setCloudinaryCloudName] = useState(
    firebaseConfig.cloudinaryCloudName || ''
  );
  const [cloudinaryUploadPreset, setCloudinaryUploadPreset] = useState(
    firebaseConfig.cloudinaryUploadPreset || ''
  );
  const [storageBucket, setStorageBucket] = useState(firebaseConfig.storageBucket);
  const [apiKey, setApiKey] = useState(firebaseConfig.apiKey);
  const [projectId, setProjectId] = useState(firebaseConfig.projectId);
  const [databaseSecret, setDatabaseSecret] = useState(firebaseConfig.databaseSecret || '');

  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (isFirebaseModalOpen) {
      setRtdbUrl(firebaseConfig.databaseURL || '');
      setDeviceId(firebaseConfig.deviceId || 'HOLO-DEVICE-01');
      setCloudinaryCloudName(firebaseConfig.cloudinaryCloudName || '');
      setCloudinaryUploadPreset(firebaseConfig.cloudinaryUploadPreset || '');
      setStorageBucket(firebaseConfig.storageBucket || '');
      setApiKey(firebaseConfig.apiKey || '');
      setProjectId(firebaseConfig.projectId || '');
      setDatabaseSecret(firebaseConfig.databaseSecret || '');
      setTestResult(null);
    }
  }, [isFirebaseModalOpen, firebaseConfig]);

  const buildCurrentConfig = () => {
    const cleanRtdb = normalizeRtdbUrl(rtdbUrl);
    return {
      ...firebaseConfig,
      databaseURL: cleanRtdb || rtdbUrl.trim(),
      deviceId: deviceId.trim() || 'HOLO-DEVICE-01',
      cloudinaryCloudName: cloudinaryCloudName.trim(),
      cloudinaryUploadPreset: cloudinaryUploadPreset.trim(),
      storageBucket: storageBucket.trim(),
      apiKey: apiKey.trim(),
      projectId: projectId.trim(),
      databaseSecret: databaseSecret.trim(),
      isConfigured: Boolean(cleanRtdb),
    };
  };

  const handleTestConnection = async () => {
    const cfg = buildCurrentConfig();
    if (!cfg.databaseURL) {
      setTestResult({
        ok: false,
        message: 'Masukkan URL Firebase Realtime Database terlebih dahulu.',
      });
      return;
    }
    setIsTesting(true);
    setTestResult(null);
    const res = await firebaseService.testConnection(cfg);
    setTestResult({ ok: res.ok, message: res.message });
    setIsTesting(false);
    if (res.ok) {
      showToast(`✓ Cloud terhubung (${res.latencyMs} ms)`);
    }
  };

  const handleCopySyncLink = async () => {
    const cleanRtdb = normalizeRtdbUrl(rtdbUrl);
    if (!cleanRtdb) {
      showToast('Isi URL Firebase Realtime Database terlebih dahulu', '⚠️');
      return;
    }

    const base =
      typeof window !== 'undefined' &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
        ? window.location.origin + window.location.pathname
        : PUBLIC_PAGES_BASE;

    const params = new URLSearchParams();
    params.set('rtdb', cleanRtdb);
    params.set('device', deviceId.trim() || 'HOLO-DEVICE-01');
    if (cloudinaryCloudName.trim() && cloudinaryUploadPreset.trim()) {
      params.set('cloud', cloudinaryCloudName.trim());
      params.set('preset', cloudinaryUploadPreset.trim());
    }

    const shareUrl = `${base}?${params.toString()}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Link sinkronisasi disalin! Buka link ini di HP Anda.');
    } catch {
      showToast('Salin URL dari address bar setelah menyimpan', 'ℹ️');
    }
  };

  const handleDisconnect = () => {
    saveFirebaseConfig({
      ...firebaseConfig,
      databaseURL: PERMANENT_FIREBASE_RTDB_URL,
      deviceId: PERMANENT_DEVICE_ID,
      apiKey: '',
      projectId: '',
      storageBucket: '',
      databaseSecret: '',
      isConfigured: true,
    });
    showToast('Dikembalikan ke link Firebase permanen');
    closeFirebaseModal();
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveFirebaseConfig(buildCurrentConfig());
    closeFirebaseModal();
  };

  return (
    <AnimatePresence>
      {isFirebaseModalOpen && (
        <motion.div
          key="firebase-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className="modal-backdrop active"
          onClick={closeFirebaseModal}
        >
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
            transition={{ type: 'spring', bounce: 0.12, duration: 0.34 }}
            className="modal-clay-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close-btn"
              title="Tutup"
              onClick={closeFirebaseModal}
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5 mb-1">
              <div className="modal-option-icon">
                <Wifi className="w-5 h-5 text-teal-800" />
              </div>
              <div>
                <h3 className="modal-title mb-0">Hubungkan ESP32-S3 & Cloud Gratis</h3>
                <p className="text-xs text-slate-700">
                  Cukup isi <strong>URL Realtime Database</strong> Firebase (Spark Plan gratis, tanpa kartu kredit) & samakan <strong>ID Perangkat</strong> dengan firmware ESP32-S3.
                </p>
              </div>
            </div>

            {firebaseConfig.isConfigured && (
              <div className="mt-3 px-3 py-2 rounded-xl bg-slate-900/15 border border-slate-900/10 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-900 font-semibold">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      deviceTelemetry.status === 'offline'
                        ? 'bg-amber-500'
                        : 'bg-emerald-500 animate-pulse'
                    }`}
                  />
                  <span>
                    {deviceTelemetry.status === 'offline'
                      ? `Cloud Aktif • Menunggu ${firebaseConfig.deviceId} menyala`
                      : `ESP32 Online (${deviceTelemetry.ipAddress || 'Wi-Fi'}) • ${
                          deviceTelemetry.latencyMs || 35
                        } ms`}
                  </span>
                </div>
                {deviceTelemetry.freePsramBytes > 0 && (
                  <span className="text-[11px] font-mono text-slate-700">
                    PSRAM {(deviceTelemetry.freePsramBytes / 1024 / 1024).toFixed(1)} MB
                  </span>
                )}
              </div>
            )}

            <form className="mt-4" onSubmit={handleSave}>
              <div className="clay-form-group">
                <label className="clay-label" htmlFor="cfgDeviceId">
                  <span>ID Perangkat</span>
                  <span className="hint">Samakan dengan DEVICE_ID di kode .ino</span>
                </label>
                <input
                  type="text"
                  id="cfgDeviceId"
                  className="clay-input font-mono"
                  value={deviceId}
                  onChange={(e) => setDeviceId(e.target.value)}
                  placeholder="HOLO-DEVICE-01"
                  required
                />
              </div>

              <div className="clay-form-group">
                <label className="clay-label" htmlFor="cfgRtdbUrl">
                  <span>URL Firebase Realtime Database</span>
                  <span className="hint">Wajib untuk kontrol jarak jauh</span>
                </label>
                <input
                  type="text"
                  id="cfgRtdbUrl"
                  className="clay-input font-mono text-xs"
                  value={rtdbUrl}
                  onChange={(e) => setRtdbUrl(e.target.value)}
                  placeholder="https://nama-project-default-rtdb.asia-southeast1.firebasedatabase.app"
                />
              </div>

              {/* Quick Cloud Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <button
                  type="button"
                  className="btn-clay-secondary text-xs h-8 px-3 flex items-center gap-1.5"
                  onClick={handleTestConnection}
                  disabled={isTesting}
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>{isTesting ? 'Menguji...' : 'Uji Koneksi Cloud'}</span>
                </button>

                <button
                  type="button"
                  className="btn-clay-secondary text-xs h-8 px-3 flex items-center gap-1.5"
                  onClick={handleCopySyncLink}
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Salin Link Sinkron HP</span>
                </button>

                {firebaseConfig.isConfigured && (
                  <button
                    type="button"
                    className="btn-clay-secondary text-xs h-8 px-3 flex items-center gap-1.5 text-rose-900"
                    onClick={handleDisconnect}
                  >
                    <Unplug className="w-3.5 h-3.5" />
                    <span>Putuskan</span>
                  </button>
                )}
              </div>

              {testResult && (
                <div
                  className={`mb-3 p-2.5 rounded-xl text-xs flex items-start gap-2 border ${
                    testResult.ok
                      ? 'bg-emerald-500/15 border-emerald-700/25 text-emerald-950'
                      : 'bg-rose-500/15 border-rose-700/25 text-rose-950'
                  }`}
                >
                  {testResult.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-700 flex-shrink-0 mt-0.5" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}

              {/* Optional Free Media Storage & Advanced Firebase Fields */}
              <details className="mb-3 rounded-xl bg-slate-900/10 border border-slate-900/10 px-3 py-2">
                <summary className="cursor-pointer text-xs font-bold text-slate-800 flex items-center justify-between select-none">
                  <span>Opsional: Upload Video Baru &amp; Audio Gratis (Tanpa Kartu Kredit)</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-700" />
                </summary>

                <div className="mt-3 space-y-2.5">
                  <p className="text-[11px] text-slate-700 leading-relaxed">
                    Untuk 4 materi bawaan &amp; gambar baru, tidak perlu setting apa pun di bawah ini. Isi <strong>Cloudinary (Gratis)</strong> hanya jika ingin mengunggah file MP4 baru dari laptop/HP agar otomatis diubah ke 320×240 untuk ESP32.
                  </p>

                  <div className="modal-form-grid-2">
                    <div className="clay-form-group mb-0">
                      <label className="clay-label" htmlFor="cfgCloudName">
                        <span>Cloudinary Cloud Name</span>
                      </label>
                      <input
                        type="text"
                        id="cfgCloudName"
                        className="clay-input text-xs"
                        value={cloudinaryCloudName}
                        onChange={(e) => setCloudinaryCloudName(e.target.value)}
                        placeholder="contoh: dxyz123abc"
                      />
                    </div>

                    <div className="clay-form-group mb-0">
                      <label className="clay-label" htmlFor="cfgCloudPreset">
                        <span>Unsigned Upload Preset</span>
                      </label>
                      <input
                        type="text"
                        id="cfgCloudPreset"
                        className="clay-input text-xs"
                        value={cloudinaryUploadPreset}
                        onChange={(e) => setCloudinaryUploadPreset(e.target.value)}
                        placeholder="contoh: hololearn_unsigned"
                      />
                    </div>
                  </div>

                  <div className="modal-form-grid-2">
                    <div className="clay-form-group mb-0">
                      <label className="clay-label" htmlFor="cfgApiKey">
                        <span>Firebase Web API Key (Opsional)</span>
                      </label>
                      <input
                        type="password"
                        id="cfgApiKey"
                        className="clay-input text-xs"
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder="AIzaSy..."
                      />
                    </div>

                    <div className="clay-form-group mb-0">
                      <label className="clay-label" htmlFor="cfgDbSecret">
                        <span>Database Secret / Auth (Opsional)</span>
                      </label>
                      <input
                        type="password"
                        id="cfgDbSecret"
                        className="clay-input text-xs"
                        value={databaseSecret}
                        onChange={(e) => setDatabaseSecret(e.target.value)}
                        placeholder="Kosongkan jika Test Rules"
                      />
                    </div>
                  </div>

                  <div className="modal-form-grid-2">
                    <div className="clay-form-group mb-0">
                      <label className="clay-label" htmlFor="cfgStorageBucket">
                        <span>Firebase Storage Bucket (Opsional)</span>
                      </label>
                      <input
                        type="text"
                        id="cfgStorageBucket"
                        className="clay-input text-xs"
                        value={storageBucket}
                        onChange={(e) => setStorageBucket(e.target.value)}
                        placeholder="nama-project.appspot.com"
                      />
                    </div>

                    <div className="clay-form-group mb-0">
                      <label className="clay-label" htmlFor="cfgProjectId">
                        <span>Project ID (Opsional)</span>
                      </label>
                      <input
                        type="text"
                        id="cfgProjectId"
                        className="clay-input text-xs"
                        value={projectId}
                        onChange={(e) => setProjectId(e.target.value)}
                        placeholder="hololearn-edu"
                      />
                    </div>
                  </div>
                </div>
              </details>

              <div className="media-validation-box mb-4">
                <div className="flex items-start gap-2 text-[11px] text-slate-800 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-teal-700 flex-shrink-0 mt-0.5" />
                  <div>
                    <strong>Cara Cepat 2 Menit (Gratis):</strong>
                    <ol className="list-decimal ml-4 mt-0.5 space-y-0.5">
                      <li>Buat project di <strong>console.firebase.google.com</strong> (paket Spark gratis).</li>
                      <li>Buka menu <strong>Build → Realtime Database → Create Database</strong> (pilih lokasi Singapore).</li>
                      <li>Pilih <strong>Start in test mode</strong> (atau atur Rules <code>".read": true, ".write": true</code> saat uji coba), lalu tempel URL-nya di atas.</li>
                    </ol>
                  </div>
                </div>
              </div>

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="btn-clay-secondary"
                  onClick={closeFirebaseModal}
                >
                  Batal
                </button>
                <button type="submit" className="btn-clay-primary">
                  Simpan &amp; Hubungkan
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
