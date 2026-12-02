import { EducationalMaterial, FirebaseConfig, HardwareLogEntry } from '../types';
import { INITIAL_MATERIALS, summarizeToTftPoints } from '../data/initialMaterials';

export const PERMANENT_FIREBASE_RTDB_URL =
  'https://holo-d2288-default-rtdb.asia-southeast1.firebasedatabase.app';
export const PERMANENT_DEVICE_ID = 'HOLO-DEVICE-01';

const KEYS = {
  MATERIALS: 'hololearn_materials_v2',
  FIREBASE: 'hololearn_firebase_config_v2',
  LOGS: 'hololearn_hardware_logs_v2',
};

const DB_NAME = 'hololearn_media_vault_v1';
const STORE_NAME = 'blobs';

function openMediaDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const AUDIO_DB_NAME = 'hololearn_audio_vault_v1';
const AUDIO_STORE = 'audio_cache';

function openAudioDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(AUDIO_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(AUDIO_STORE)) {
          db.createObjectStore(AUDIO_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const DEFAULT_MEDIA_MAP: Record<
  string,
  { mediaUrl: string; mediaType: any; duration: number; tftSummaryPoints: string[] }
> = {
  mat_solarsystem_01: {
    mediaUrl: 'assets/video_solarsystem.mp4',
    mediaType: 'video/mp4',
    duration: 27,
    tftSummaryPoints: INITIAL_MATERIALS[0].tftSummaryPoints,
  },
  mat_heart_02: {
    mediaUrl: 'assets/video_heart.mp4',
    mediaType: 'video/mp4',
    duration: 23,
    tftSummaryPoints: INITIAL_MATERIALS[1].tftSummaryPoints,
  },
  mat_atom_03: {
    mediaUrl: 'assets/video_atom.mp4',
    mediaType: 'video/mp4',
    duration: 20,
    tftSummaryPoints: INITIAL_MATERIALS[2].tftSummaryPoints,
  },
  mat_dna_04: {
    mediaUrl: 'assets/diagram_dna.png',
    mediaType: 'image/png',
    duration: 23,
    tftSummaryPoints: INITIAL_MATERIALS[3].tftSummaryPoints,
  },
};

export const storageService = {
  async saveAudioBlob(key: string, blob: Blob): Promise<void> {
    try {
      const db = await openAudioDB();
      if (!db) return;
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      tx.objectStore(AUDIO_STORE).put(blob, key);
    } catch (e) {
      console.warn('Could not save audio to IndexedDB', e);
    }
  },

  async getAudioBlob(key: string): Promise<Blob | null> {
    try {
      const db = await openAudioDB();
      if (!db) return null;
      return new Promise((resolve) => {
        const tx = db.transaction(AUDIO_STORE, 'readonly');
        const req = tx.objectStore(AUDIO_STORE).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  },

  async saveMediaBlob(id: string, blob: Blob): Promise<void> {
    try {
      const db = await openMediaDB();
      if (!db) return;
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, id);
    } catch (e) {
      console.warn('Could not save media blob to IndexedDB', e);
    }
  },

  async getMediaBlob(id: string): Promise<Blob | null> {
    try {
      const db = await openMediaDB();
      if (!db) return null;
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  },

  async deleteMediaBlob(id: string): Promise<void> {
    try {
      const db = await openMediaDB();
      if (!db) return;
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
    } catch (e) {
      console.warn('Could not delete media blob from IndexedDB', e);
    }
  },

  async restoreMediaUrls(materials: EducationalMaterial[]): Promise<EducationalMaterial[]> {
    const updated = await Promise.all(
      materials.map(async (m) => {
        // Keep permanent HTTPS cloud URLs untouched
        if (m.mediaUrl && m.mediaUrl.startsWith('http')) {
          return m;
        }
        const blob = await storageService.getMediaBlob(m.id);
        if (blob) {
          const freshUrl = URL.createObjectURL(blob);
          return {
            ...m,
            mediaUrl: freshUrl,
            thumbnailUrl:
              m.thumbnailUrl && !m.thumbnailUrl.startsWith('blob:') ? m.thumbnailUrl : freshUrl,
          };
        } else if (m.mediaUrl && m.mediaUrl.startsWith('blob:')) {
          const fallback = DEFAULT_MEDIA_MAP[m.id]?.mediaUrl || 'assets/video_solarsystem.mp4';
          return {
            ...m,
            mediaUrl: fallback,
          };
        }
        return m;
      })
    );
    return updated;
  },

  getMaterials(): EducationalMaterial[] {
    try {
      const raw = localStorage.getItem(KEYS.MATERIALS);
      if (!raw) {
        localStorage.setItem(KEYS.MATERIALS, JSON.stringify(INITIAL_MATERIALS));
        return INITIAL_MATERIALS;
      }
      const parsed: EducationalMaterial[] = JSON.parse(raw);
      const migrated = parsed.map((m) => {
        const def = DEFAULT_MEDIA_MAP[m.id];
        let next = { ...m };

        if (
          def &&
          (m.mediaUrl.endsWith('.svg') || m.mediaUrl === 'assets/sample_edu_video.mp4')
        ) {
          next = {
            ...next,
            mediaUrl: def.mediaUrl,
            mediaType: def.mediaType,
            duration: def.duration,
            resolution: (m.resolution || '320×240').replace('x', '×'),
          };
        }

        // Migrate TFT-2 structured summary points if missing
        if (!Array.isArray(next.tftSummaryPoints) || next.tftSummaryPoints.length === 0) {
          next.tftSummaryPoints = def
            ? def.tftSummaryPoints
            : summarizeToTftPoints(next.explanation);
        }

        return next;
      });
      return migrated;
    } catch (e) {
      console.warn('Failed to read materials from localStorage, using defaults', e);
      return INITIAL_MATERIALS;
    }
  },

  saveMaterials(materials: EducationalMaterial[]) {
    try {
      localStorage.setItem(KEYS.MATERIALS, JSON.stringify(materials));
    } catch (e) {
      console.error('Failed to save materials to localStorage', e);
    }
  },

  getFirebaseConfig(): FirebaseConfig {
    const env = (import.meta as any).env || {};
    const defaultCfg: FirebaseConfig = {
      apiKey: env.VITE_FIREBASE_API_KEY || '',
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || '',
      databaseURL: env.VITE_FIREBASE_DATABASE_URL || PERMANENT_FIREBASE_RTDB_URL,
      databaseSecret: '',
      projectId: env.VITE_FIREBASE_PROJECT_ID || '',
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || '',
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
      appId: env.VITE_FIREBASE_APP_ID || '',
      deviceId: env.VITE_FIREBASE_DEVICE_ID || PERMANENT_DEVICE_ID,
      cloudinaryCloudName: env.VITE_CLOUDINARY_CLOUD_NAME || '',
      cloudinaryUploadPreset: env.VITE_CLOUDINARY_UPLOAD_PRESET || '',
      isConfigured: true,
    };

    let merged: FirebaseConfig = { ...defaultCfg };

    try {
      const raw = localStorage.getItem(KEYS.FIREBASE);
      if (raw) {
        merged = { ...defaultCfg, ...JSON.parse(raw) };
      }
    } catch {
      merged = { ...defaultCfg };
    }

    if (!merged.databaseURL || !merged.databaseURL.trim().startsWith('http')) {
      merged.databaseURL = PERMANENT_FIREBASE_RTDB_URL;
    }
    if (!merged.deviceId || !merged.deviceId.trim()) {
      merged.deviceId = PERMANENT_DEVICE_ID;
    }

    // Allow 1-click pairing via URL query params (?rtdb=...&device=...&cloud=...&preset=...)
    if (typeof window !== 'undefined' && window.location.search) {
      try {
        const params = new URLSearchParams(window.location.search);
        const rtdbParam = params.get('rtdb');
        const deviceParam = params.get('device');
        const cloudParam = params.get('cloud');
        const presetParam = params.get('preset');

        if (rtdbParam && rtdbParam.trim().startsWith('http')) {
          merged.databaseURL = rtdbParam.trim();
          if (deviceParam && deviceParam.trim()) {
            merged.deviceId = deviceParam.trim();
          }
          if (cloudParam && cloudParam.trim()) {
            merged.cloudinaryCloudName = cloudParam.trim();
          }
          if (presetParam && presetParam.trim()) {
            merged.cloudinaryUploadPreset = presetParam.trim();
          }
          merged.isConfigured = true;
          localStorage.setItem(KEYS.FIREBASE, JSON.stringify(merged));
        }
      } catch {
        // Ignore malformed URL params
      }
    }

    merged.isConfigured = Boolean(
      merged.databaseURL && merged.databaseURL.trim().startsWith('http')
    );
    return merged;
  },

  saveFirebaseConfig(cfg: FirebaseConfig) {
    try {
      const normalized: FirebaseConfig = {
        ...cfg,
        isConfigured: Boolean(cfg.databaseURL && cfg.databaseURL.trim().startsWith('http')),
      };
      localStorage.setItem(KEYS.FIREBASE, JSON.stringify(normalized));
    } catch (e) {
      console.error('Failed to save firebase config', e);
    }
  },

  getLogs(): HardwareLogEntry[] {
    const defaultLogs: HardwareLogEntry[] = [
      {
        id: 'log_1',
        timestamp: Date.now() - 1000 * 60 * 2,
        level: 'success',
        message: 'Sistem HOLOLEARN (Visual, Teks TFT, & Narasi) siap digunakan.',
      },
      {
        id: 'log_2',
        timestamp: Date.now() - 1000 * 60 * 5,
        level: 'info',
        message: '4 materi pembelajaran bawaan berhasil dimuat.',
      },
    ];

    try {
      const raw = localStorage.getItem(KEYS.LOGS);
      if (!raw) return defaultLogs;
      return JSON.parse(raw);
    } catch {
      return defaultLogs;
    }
  },

  saveLogs(logs: HardwareLogEntry[]) {
    try {
      localStorage.setItem(KEYS.LOGS, JSON.stringify(logs.slice(0, 50)));
    } catch (e) {
      console.error('Failed to save logs', e);
    }
  },
};
