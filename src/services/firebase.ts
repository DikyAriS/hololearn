import { initializeApp, getApps, deleteApp, FirebaseApp } from 'firebase/app';
import { getDatabase, ref, set, onValue, Database } from 'firebase/database';
import {
  getStorage,
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
  FirebaseStorage,
} from 'firebase/storage';
import { EducationalMaterial, FirebaseConfig, DeviceCommand, CommandType } from '../types';
import { optimizeImageForHologram } from './videoValidator';

export const PUBLIC_PAGES_BASE = 'https://dikyaris.github.io/hololearn/';

const BUILTIN_AUDIO_IDS = new Set([
  'mat_solarsystem_01',
  'mat_heart_02',
  'mat_atom_03',
  'mat_dna_04',
]);

let appInstance: FirebaseApp | null = null;
let dbInstance: Database | null = null;
let storageInstance: FirebaseStorage | null = null;
let restBaseUrl: string = '';
let activeDatabaseUrl: string = '';

export function normalizeRtdbUrl(rawUrl?: string): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.origin;
  } catch {
    return trimmed.replace(/\.json.*$/i, '').replace(/\/+$/, '');
  }
}

export function resolvePublicAssetUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|data:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('blob:')) return '';

  const cleanRel = trimmed.replace(/^\/+/, '');
  if (
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1' &&
    window.location.protocol.startsWith('http')
  ) {
    try {
      return new URL(cleanRel, window.location.href).href;
    } catch {
      // Fallback below
    }
  }
  return `${PUBLIC_PAGES_BASE}${cleanRel}`;
}

export function resolveMaterialAudioUrl(material?: EducationalMaterial | null): string {
  if (!material) return '';
  if (material.audioUrl && /^https?:\/\//i.test(material.audioUrl)) {
    return material.audioUrl;
  }
  if (BUILTIN_AUDIO_IDS.has(material.id)) {
    return resolvePublicAssetUrl(`assets/audio/${material.id}.wav`);
  }
  return '';
}

function buildRestUrl(config: FirebaseConfig, path: string): string {
  const base = normalizeRtdbUrl(config.databaseURL) || restBaseUrl;
  if (!base) return '';
  const cleanPath = path.replace(/^\/+/, '').replace(/\.json$/i, '');
  const authQuery = config.databaseSecret?.trim()
    ? `?auth=${encodeURIComponent(config.databaseSecret.trim())}`
    : '';
  return `${base}/${cleanPath}.json${authQuery}`;
}

async function rtdbRestPut(config: FirebaseConfig, path: string, payload: unknown): Promise<void> {
  const url = buildRestUrl(config, path);
  if (!url) throw new Error('URL Firebase Realtime Database belum diisi.');

  const res = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        'Akses ditolak (HTTP ' +
          res.status +
          ') — pastikan Rules Realtime Database mengizinkan .read dan .write.'
      );
    }
    throw new Error(`HTTP ${res.status} saat menulis ke Firebase RTDB`);
  }
}

async function rtdbRestGet<T = any>(config: FirebaseConfig, path: string): Promise<T | null> {
  const url = buildRestUrl(config, path);
  if (!url) throw new Error('URL Firebase Realtime Database belum diisi.');

  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        'Akses ditolak (HTTP ' +
          res.status +
          ') — pastikan Rules Realtime Database mengizinkan .read dan .write.'
      );
    }
    throw new Error(`HTTP ${res.status} saat membaca Firebase RTDB`);
  }
  return (await res.json()) as T | null;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Gagal membaca data gambar'));
    reader.readAsDataURL(blob);
  });
}

function uploadToCloudinary(
  fileOrBlob: Blob,
  fileName: string,
  cloudName: string,
  uploadPreset: string,
  onProgress: (pct: number) => void
): Promise<{ secureUrl: string; publicId: string; resourceType: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append('file', fileOrBlob, fileName);
    formData.append('upload_preset', uploadPreset);

    xhr.open('POST', `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/auto/upload`);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const json = JSON.parse(xhr.responseText);
          resolve({
            secureUrl: json.secure_url || json.url,
            publicId: json.public_id || '',
            resourceType: json.resource_type || 'auto',
          });
        } catch {
          reject(new Error('Respons Cloudinary tidak valid'));
        }
      } else {
        let msg = `Cloudinary upload gagal (HTTP ${xhr.status})`;
        try {
          const err = JSON.parse(xhr.responseText);
          if (err?.error?.message) msg = err.error.message;
        } catch {}
        reject(new Error(msg));
      }
    };

    xhr.onerror = () => reject(new Error('Koneksi ke Cloudinary gagal'));
    xhr.send(formData);
  });
}

export const firebaseService = {
  init(config: FirebaseConfig): boolean {
    const cleanUrl = normalizeRtdbUrl(config.databaseURL);
    if (!cleanUrl) {
      restBaseUrl = '';
      activeDatabaseUrl = '';
      dbInstance = null;
      storageInstance = null;
      return false;
    }

    restBaseUrl = cleanUrl;

    // If Web API Key is provided, also initialize Firebase Web SDK for low-latency WebSocket sync
    if (config.apiKey && config.apiKey.trim()) {
      try {
        const existing = getApps();
        if (existing.length > 0 && activeDatabaseUrl && activeDatabaseUrl !== cleanUrl) {
          deleteApp(existing[0]).catch(() => {});
          appInstance = null;
          dbInstance = null;
          storageInstance = null;
        }

        if (getApps().length === 0) {
          appInstance = initializeApp({
            apiKey: config.apiKey.trim(),
            authDomain: config.authDomain?.trim() || undefined,
            databaseURL: cleanUrl,
            projectId: config.projectId?.trim() || undefined,
            storageBucket: config.storageBucket?.trim() || undefined,
            messagingSenderId: config.messagingSenderId?.trim() || undefined,
            appId: config.appId?.trim() || undefined,
          });
        } else {
          appInstance = getApps()[0];
        }

        activeDatabaseUrl = cleanUrl;
        dbInstance = getDatabase(appInstance, cleanUrl);
        storageInstance = config.storageBucket?.trim()
          ? getStorage(appInstance)
          : null;
      } catch (e) {
        console.warn('Firebase SDK init fallback to REST mode:', e);
        dbInstance = null;
        storageInstance = null;
      }
    } else {
      dbInstance = null;
      storageInstance = null;
      activeDatabaseUrl = cleanUrl;
    }

    return true;
  },

  isReady(): boolean {
    return Boolean(restBaseUrl || dbInstance);
  },

  async testConnection(
    config: FirebaseConfig
  ): Promise<{ ok: boolean; latencyMs: number; message: string }> {
    const cleanUrl = normalizeRtdbUrl(config.databaseURL);
    if (!cleanUrl) {
      return {
        ok: false,
        latencyMs: 0,
        message: 'URL Firebase Realtime Database tidak valid (harus diawali https://...).',
      };
    }

    const testCfg: FirebaseConfig = { ...config, databaseURL: cleanUrl };
    const devId = (config.deviceId || 'HOLO-DEVICE-01').trim();
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

    try {
      const payload = { checkedAt: Date.now(), source: 'hololearn-web' };
      await rtdbRestPut(testCfg, `diagnostics/${devId}_check`, payload);
      const readBack = await rtdbRestGet(testCfg, `diagnostics/${devId}_check`);
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const latencyMs = Math.max(1, Math.round(t1 - t0));

      if (!readBack) {
        return {
          ok: false,
          latencyMs,
          message: 'Koneksi merespons kosong. Periksa kembali URL & Rules Firebase RTDB.',
        };
      }

      return {
        ok: true,
        latencyMs,
        message: `Terhubung ke Firebase Realtime Database (${latencyMs} ms). Siap sinkron dengan ESP32-S3!`,
      };
    } catch (err: any) {
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      return {
        ok: false,
        latencyMs: Math.round(t1 - t0),
        message: err?.message || 'Gagal menghubungi Firebase Realtime Database.',
      };
    }
  },

  async sendCommand(
    config: FirebaseConfig,
    type: CommandType,
    material?: EducationalMaterial | null
  ): Promise<DeviceCommand> {
    const formattedTftText = material?.tftSummaryPoints?.length
      ? material.tftSummaryPoints.map((pt, i) => `${i + 1}. ${pt}`).join('\n')
      : '';

    const publicMediaUrl = resolvePublicAssetUrl(material?.mediaUrl);
    const resolvedEspMedia =
      material?.espMediaUrl &&
      (/^(https?:\/\/|data:)/i.test(material.espMediaUrl) ||
        !material.espMediaUrl.startsWith('blob:'))
        ? resolvePublicAssetUrl(material.espMediaUrl)
        : publicMediaUrl;
    const resolvedAudioUrl = resolveMaterialAudioUrl(material);

    const cmd: DeviceCommand = {
      type,
      materialId: material ? material.id : null,
      title: material?.title || '',
      category: material?.category || '',
      mediaType: material?.mediaType,
      mediaUrl: publicMediaUrl,
      espMediaUrl: resolvedEspMedia,
      audioUrl: resolvedAudioUrl,
      narrationScript: material?.explanation || '',
      tftSummaryPoints: material ? material.tftSummaryPoints : [],
      tftDisplayText: formattedTftText,
      isVideoAudioEnabled: Boolean(material?.isVideoAudioEnabled),
      commandId: `cmd_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: Date.now(),
    };

    const devId = config.deviceId?.trim() || 'HOLO-DEVICE-01';
    const cleanUrl = normalizeRtdbUrl(config.databaseURL);

    if (cleanUrl) {
      const intentPayload = {
        status:
          type === 'show' || type === 'replay'
            ? 'playing'
            : type === 'clear'
            ? 'idle'
            : type === 'ping'
            ? 'online'
            : 'stopped',
        materialId: material ? material.id : null,
        tftDisplayText: formattedTftText,
        updatedAt: Date.now(),
      };

      if (dbInstance && activeDatabaseUrl === cleanUrl) {
        try {
          await set(ref(dbInstance, `commands/${devId}`), cmd);
          await set(ref(dbInstance, `device/${devId}/intent`), intentPayload);
          return cmd;
        } catch (err) {
          console.warn('SDK write failed, retrying via RTDB REST:', err);
        }
      }

      try {
        await rtdbRestPut(config, `commands/${devId}`, cmd);
        await rtdbRestPut(config, `device/${devId}/intent`, intentPayload);
      } catch (err) {
        console.error('Failed to dispatch command to Firebase RTDB', err);
      }
    }

    return cmd;
  },

  async syncMaterial(config: FirebaseConfig, material: EducationalMaterial): Promise<void> {
    const cleanUrl = normalizeRtdbUrl(config.databaseURL);
    if (!cleanUrl) return;

    const formattedTftText = material.tftSummaryPoints
      .map((pt, i) => `${i + 1}. ${pt}`)
      .join('\n');

    const publicMediaUrl = resolvePublicAssetUrl(material.mediaUrl);
    const espMediaUrl =
      material.espMediaUrl && !material.espMediaUrl.startsWith('blob:')
        ? resolvePublicAssetUrl(material.espMediaUrl)
        : publicMediaUrl;
    const audioUrl = resolveMaterialAudioUrl(material);

    const payload = {
      id: material.id,
      title: material.title,
      category: material.category,
      tftSummaryPoints: material.tftSummaryPoints,
      tftDisplayText: formattedTftText,
      narrationScript: material.explanation,
      explanation: material.explanation,
      mediaType: material.mediaType,
      mediaUrl: publicMediaUrl,
      espMediaUrl,
      audioUrl,
      thumbnailUrl: resolvePublicAssetUrl(material.thumbnailUrl),
      codec: material.codec,
      resolution: material.resolution,
      width: material.width,
      height: material.height,
      fps: material.fps,
      duration: material.duration,
      fileSize: material.fileSize,
      isCompatible: material.isCompatible,
      isVideoAudioEnabled: Boolean(material.isVideoAudioEnabled),
      status: material.status,
      createdAt: material.createdAt,
      updatedAt: Date.now(),
    };

    try {
      if (dbInstance && activeDatabaseUrl === cleanUrl) {
        await set(ref(dbInstance, `materials/${material.id}`), payload);
      } else {
        await rtdbRestPut(config, `materials/${material.id}`, payload);
      }
    } catch (e) {
      console.error('Failed to sync material to RTDB', e);
    }
  },

  async syncAllMaterials(config: FirebaseConfig, materials: EducationalMaterial[]): Promise<void> {
    if (!normalizeRtdbUrl(config.databaseURL)) return;
    await Promise.all(
      materials.map((m) => this.syncMaterial(config, m).catch(() => undefined))
    );
  },

  async fetchMaterials(config: FirebaseConfig): Promise<EducationalMaterial[] | null> {
    const cleanUrl = normalizeRtdbUrl(config.databaseURL);
    if (!cleanUrl) return null;

    try {
      const raw = await rtdbRestGet<Record<string, any>>(config, 'materials');
      if (!raw || typeof raw !== 'object') return [];

      return Object.values(raw)
        .filter((item) => item && typeof item === 'object' && item.id && item.title)
        .map((item) => ({
          id: String(item.id),
          title: String(item.title),
          category: String(item.category || 'Umum'),
          tftSummaryPoints: Array.isArray(item.tftSummaryPoints) ? item.tftSummaryPoints : [],
          explanation: String(item.explanation || item.narrationScript || ''),
          mediaType: item.mediaType || 'video/mp4',
          mediaUrl: String(item.mediaUrl || 'assets/video_solarsystem.mp4'),
          espMediaUrl: item.espMediaUrl ? String(item.espMediaUrl) : undefined,
          audioUrl: item.audioUrl ? String(item.audioUrl) : undefined,
          thumbnailUrl: String(item.thumbnailUrl || item.mediaUrl || 'assets/thumb_solarsystem.svg'),
          codec: String(item.codec || 'H.264 Baseline'),
          resolution: String(item.resolution || '320×240'),
          width: Number(item.width || 320),
          height: Number(item.height || 240),
          fps: Number(item.fps ?? 18),
          duration: Number(item.duration || 20),
          fileSize: Number(item.fileSize || 0),
          isCompatible: item.isCompatible ?? true,
          status: item.status || 'ready',
          isFavorite: Boolean(item.isFavorite),
          isVideoAudioEnabled: Boolean(item.isVideoAudioEnabled),
          createdAt: Number(item.createdAt || Date.now()),
          updatedAt: Number(item.updatedAt || Date.now()),
        }));
    } catch (e) {
      console.warn('Could not fetch materials from RTDB', e);
      return null;
    }
  },

  async deleteMaterialFromRTDB(config: FirebaseConfig, materialId: string): Promise<void> {
    const cleanUrl = normalizeRtdbUrl(config.databaseURL);
    if (!cleanUrl) return;
    try {
      if (dbInstance && activeDatabaseUrl === cleanUrl) {
        await set(ref(dbInstance, `materials/${materialId}`), null);
      } else {
        await rtdbRestPut(config, `materials/${materialId}`, null);
      }
    } catch (e) {
      console.error('Failed to remove material from RTDB', e);
    }
  },

  listenDeviceStatus(
    config: FirebaseConfig,
    onStatusChange: (data: any) => void
  ): () => void {
    const cleanUrl = normalizeRtdbUrl(config.databaseURL);
    if (!cleanUrl) {
      return () => {};
    }

    const devId = config.deviceId?.trim() || 'HOLO-DEVICE-01';

    if (dbInstance && activeDatabaseUrl === cleanUrl) {
      const deviceRef = ref(dbInstance, `device/${devId}`);
      const unsubscribe = onValue(deviceRef, (snapshot) => {
        if (snapshot.exists()) {
          onStatusChange(snapshot.val());
        }
      });
      return unsubscribe;
    }

    // REST SSE + 2500ms polling fallback when apiKey is omitted (zero-config Spark plan)
    let stopped = false;
    let eventSource: EventSource | null = null;
    const sseUrl = buildRestUrl(config, `device/${devId}`);

    if (typeof EventSource !== 'undefined' && sseUrl) {
      try {
        eventSource = new EventSource(sseUrl);
        eventSource.addEventListener('put', (evt: MessageEvent) => {
          if (stopped) return;
          try {
            const parsed = JSON.parse(evt.data);
            if (parsed?.path === '/' && parsed?.data && typeof parsed.data === 'object') {
              onStatusChange(parsed.data);
            } else {
              rtdbRestGet(config, `device/${devId}`)
                .then((val) => {
                  if (!stopped && val) onStatusChange(val);
                })
                .catch(() => {});
            }
          } catch {}
        });
        eventSource.addEventListener('patch', () => {
          if (stopped) return;
          rtdbRestGet(config, `device/${devId}`)
            .then((val) => {
              if (!stopped && val) onStatusChange(val);
            })
            .catch(() => {});
        });
      } catch {
        eventSource = null;
      }
    }

    const pollOnce = () => {
      if (stopped) return;
      rtdbRestGet(config, `device/${devId}`)
        .then((val) => {
          if (!stopped && val) onStatusChange(val);
        })
        .catch(() => {});
    };

    pollOnce();
    const intervalId = setInterval(pollOnce, 2500);

    return () => {
      stopped = true;
      clearInterval(intervalId);
      if (eventSource) {
        try {
          eventSource.close();
        } catch {}
      }
    };
  },

  async uploadMedia(
    file: File,
    pathName: string,
    onProgress: (pct: number) => void,
    config?: FirebaseConfig
  ): Promise<{ mediaUrl: string; espMediaUrl?: string }> {
    const cloudName = config?.cloudinaryCloudName?.trim();
    const uploadPreset = config?.cloudinaryUploadPreset?.trim();

    // 1. Free Cloudinary Tier (100% free, no credit card, automatic 320x240 H.264 ESP32 transcoding)
    if (cloudName && uploadPreset) {
      const uploaded = await uploadToCloudinary(
        file,
        pathName || file.name,
        cloudName,
        uploadPreset,
        onProgress
      );

      let espMediaUrl = uploaded.secureUrl;
      if (uploaded.publicId) {
        if (file.type.startsWith('video/') || uploaded.resourceType === 'video') {
          espMediaUrl = `https://res.cloudinary.com/${cloudName}/video/upload/w_320,h_240,c_pad,b_black,fps_15,vc_h264:baseline:3.0,br_450k/${uploaded.publicId}.mp4`;
        } else {
          espMediaUrl = `https://res.cloudinary.com/${cloudName}/image/upload/w_320,h_240,c_pad,b_black,f_jpg,q_85/${uploaded.publicId}.jpg`;
        }
      }
      return { mediaUrl: uploaded.secureUrl, espMediaUrl };
    }

    // 2. Firebase Cloud Storage (when storageBucket + apiKey are configured)
    if (storageInstance && config?.storageBucket?.trim()) {
      const fileRef = storageRef(storageInstance, `materials/${Date.now()}_${pathName}`);
      const uploadTask = uploadBytesResumable(fileRef, file);

      return new Promise((resolve, reject) => {
        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            onProgress(Math.round(progress));
          },
          (error) => {
            reject(error);
          },
          async () => {
            const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
            resolve({ mediaUrl: downloadUrl, espMediaUrl: downloadUrl });
          }
        );
      });
    }

    // 3. Zero-Storage Free Fallback
    const localUrl = URL.createObjectURL(file);
    if (file.type.startsWith('image/')) {
      try {
        onProgress(45);
        const optimized = await optimizeImageForHologram(file, 320, 240);
        const compactDataUrl = await blobToDataUrl(optimized);
        onProgress(100);
        return {
          mediaUrl: localUrl,
          espMediaUrl: compactDataUrl.length < 180000 ? compactDataUrl : '',
        };
      } catch {
        onProgress(100);
        return { mediaUrl: localUrl, espMediaUrl: '' };
      }
    }

    onProgress(100);
    return { mediaUrl: localUrl, espMediaUrl: '' };
  },

  async uploadAudioBlob(
    materialId: string,
    wavBlob: Blob,
    config?: FirebaseConfig
  ): Promise<string> {
    const cloudName = config?.cloudinaryCloudName?.trim();
    const uploadPreset = config?.cloudinaryUploadPreset?.trim();

    if (cloudName && uploadPreset) {
      try {
        const res = await uploadToCloudinary(
          wavBlob,
          `${materialId}.wav`,
          cloudName,
          uploadPreset,
          () => {}
        );
        return res.secureUrl;
      } catch (e) {
        console.warn('Failed to upload WAV audio to Cloudinary', e);
      }
    }

    if (storageInstance && config?.storageBucket?.trim()) {
      try {
        const fileRef = storageRef(storageInstance, `audio/${materialId}_${Date.now()}.wav`);
        const task = uploadBytesResumable(fileRef, wavBlob);
        await new Promise<void>((resolve, reject) => {
          task.on('state_changed', undefined, reject, () => resolve());
        });
        return await getDownloadURL(task.snapshot.ref);
      } catch (e) {
        console.warn('Failed to upload WAV audio to Firebase Storage', e);
      }
    }

    return '';
  },

  async deleteStorageFile(fileUrl: string): Promise<void> {
    if (!storageInstance || !fileUrl.startsWith('https://firebasestorage.googleapis.com')) return;
    try {
      const fileRef = storageRef(storageInstance, fileUrl);
      await deleteObject(fileRef);
    } catch (e) {
      console.warn('Could not delete storage file', e);
    }
  },
};
