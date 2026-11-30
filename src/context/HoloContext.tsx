import React, { createContext, useContext, useState, useEffect, useRef, useMemo, ReactNode } from 'react';
import { EducationalMaterial, DeviceTelemetry, HardwareLogEntry, FirebaseConfig } from '../types';
import { storageService } from '../services/storageService';
import { firebaseService } from '../services/firebase';
import { audioService } from '../services/audioService';
import { summarizeToTftPoints } from '../data/initialMaterials';

interface HoloContextType {
  materials: EducationalMaterial[];
  selectedMaterial: EducationalMaterial | null;
  isPlaying: boolean;
  isSpeaking: boolean;
  isDisplayCleared: boolean;
  currentTime: number;
  volume: number;
  isMuted: boolean;
  isRepeat: boolean;
  deviceTelemetry: DeviceTelemetry;
  firebaseConfig: FirebaseConfig;
  hardwareLogs: HardwareLogEntry[];
  searchQuery: string;
  selectedCategory: string;
  simMode: 'sync' | 'local';
  toast: { text: string; icon: string; id: number } | null;
  mobileTab: 'catalog' | 'stage';
  setMobileTab: (tab: 'catalog' | 'stage') => void;

  // Modals state
  isCreateModalOpen: boolean;
  isEditModalOpen: boolean;
  isDeleteModalOpen: boolean;
  isTranscoderModalOpen: boolean;
  isFirebaseModalOpen: boolean;
  isGeminiModalOpen: boolean;
  isNotifOpen: boolean;
  isUserMenuOpen: boolean;
  materialToEdit: EducationalMaterial | null;
  materialToDelete: EducationalMaterial | null;

  // Actions
  setSearchQuery: (q: string) => void;
  setSelectedCategory: (cat: string) => void;
  setSimMode: (mode: 'sync' | 'local') => void;
  selectMaterial: (material: EducationalMaterial) => void;
  playMaterial: (material?: EducationalMaterial) => Promise<void>;
  replayMaterial: () => Promise<void>;
  stopPlayback: () => void;
  stopVoice: () => void;
  togglePlayPause: () => void;
  seek: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleRepeat: () => void;
  clearDisplay: () => Promise<void>;
  nextMaterial: () => void;
  prevMaterial: () => void;
  createMaterial: (
    newMat: Partial<EducationalMaterial>,
    file?: File,
    onProgress?: (pct: number) => void
  ) => Promise<void>;
  updateMaterial: (
    id: string,
    updates: Partial<EducationalMaterial>,
    file?: File,
    onProgress?: (pct: number) => void
  ) => Promise<void>;
  deleteMaterial: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => void;
  saveFirebaseConfig: (cfg: FirebaseConfig) => void;
  pingDevice: () => Promise<void>;
  addLog: (msg: string, level?: 'info' | 'success' | 'warn' | 'error') => void;
  clearLogs: () => void;
  showToast: (msg: string, icon?: string) => void;

  // Modal open/close controls
  openCreateModal: () => void;
  closeCreateModal: () => void;
  openEditModal: (mat: EducationalMaterial) => void;
  closeEditModal: () => void;
  openDeleteModal: (mat: EducationalMaterial) => void;
  closeDeleteModal: () => void;
  openTranscoderModal: () => void;
  closeTranscoderModal: () => void;
  openFirebaseModal: () => void;
  closeFirebaseModal: () => void;
  openGeminiModal: () => void;
  closeGeminiModal: () => void;
  toggleNotifPopover: () => void;
  toggleUserMenuPopover: () => void;
  closeAllPopovers: () => void;
}

const HoloContext = createContext<HoloContextType | undefined>(undefined);

export const HoloProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [materials, setMaterials] = useState<EducationalMaterial[]>(() => storageService.getMaterials());
  const [selectedMaterial, setSelectedMaterial] = useState<EducationalMaterial | null>(() => {
    const list = storageService.getMaterials();
    return list.length > 0 ? list[0] : null;
  });

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isDisplayCleared, setIsDisplayCleared] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [volume, setVolumeState] = useState<number>(0.85);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isRepeat, setIsRepeat] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [simMode, setSimMode] = useState<'sync' | 'local'>('sync');

  const [hardwareLogs, setHardwareLogs] = useState<HardwareLogEntry[]>(() => storageService.getLogs());
  const [firebaseConfig, setFirebaseConfig] = useState<FirebaseConfig>(() => storageService.getFirebaseConfig());

  const [deviceTelemetry, setDeviceTelemetry] = useState<DeviceTelemetry>(() => ({
    status: storageService.getFirebaseConfig().isConfigured ? 'offline' : 'idle',
    currentMaterialId: materials[0]?.id || null,
    lastSeen: 0,
    chipModel: 'ESP32-S3-WROOM-1-N16R8',
    flashMb: 16,
    psramMb: 8,
    cpuFreqMhz: 240,
    ws2812Gpio: 48,
    firmwareVersion: 'HOLO-FW v2.0.0',
    freePsramBytes: 0,
    totalPsramBytes: 8388608,
    latencyMs: 0,
  }));

  // Modal & popover states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);
  const [isTranscoderModalOpen, setIsTranscoderModalOpen] = useState<boolean>(false);
  const [isFirebaseModalOpen, setIsFirebaseModalOpen] = useState<boolean>(false);
  const [isGeminiModalOpen, setIsGeminiModalOpen] = useState<boolean>(false);
  const [isNotifOpen, setIsNotifOpen] = useState<boolean>(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState<boolean>(false);

  const [materialToEdit, setMaterialToEdit] = useState<EducationalMaterial | null>(null);
  const [materialToDelete, setMaterialToDelete] = useState<EducationalMaterial | null>(null);
  const [toast, setToast] = useState<{ text: string; icon: string; id: number } | null>(null);
  const [mobileTab, setMobileTab] = useState<'catalog' | 'stage'>('catalog');

  const playbackTimerRef = useRef<any>(null);
  const isRepeatRef = useRef<boolean>(isRepeat);
  useEffect(() => {
    isRepeatRef.current = isRepeat;
  }, [isRepeat]);

  // Clock-skew-safe heartbeat & ping tracking refs
  const lastRemoteSignatureRef = useRef<string | null>(null);
  const localLastHeartbeatAtRef = useRef<number>(0);
  const pendingPingRef = useRef<{
    cmdId: string;
    sentAt: number;
    timer: ReturnType<typeof setTimeout> | null;
    manual: boolean;
  } | null>(null);
  const materialsRef = useRef<EducationalMaterial[]>(materials);
  useEffect(() => {
    materialsRef.current = materials;
  }, [materials]);

  // Subscribe to audioService speaking state
  useEffect(() => {
    return audioService.subscribeSpeaking((speaking) => {
      setIsSpeaking(speaking);
    });
  }, []);

  // Restore IndexedDB blob URLs if needed upon load
  useEffect(() => {
    const list = storageService.getMaterials();
    storageService.restoreMediaUrls(list).then((restored) => {
      let changed = false;
      for (let i = 0; i < restored.length; i++) {
        if (restored[i].mediaUrl !== list[i]?.mediaUrl) {
          changed = true;
          break;
        }
      }
      if (changed) {
        setMaterials(restored);
        setSelectedMaterial((curr) => {
          if (!curr) return restored[0] || null;
          const match = restored.find((m) => m.id === curr.id);
          return match || restored[0] || null;
        });
      }
    });
  }, []);

  // Toast helper
  const showToast = (text: string, icon: string = '✓') => {
    setToast({ text, icon, id: Date.now() });
    setTimeout(() => {
      setToast((cur) => (cur && cur.text === text ? null : cur));
    }, 3000);
  };

  const addLog = (message: string, level: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    const entry: HardwareLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: Date.now(),
      level,
      message,
    };
    setHardwareLogs((prev) => [entry, ...prev.slice(0, 49)]);
  };

  const clearLogs = () => {
    setHardwareLogs([]);
    showToast('Riwayat aktivitas dibersihkan');
  };

  // Initialize Firebase RTDB & real ESP32-S3 telemetry listener + watchdog
  useEffect(() => {
    lastRemoteSignatureRef.current = null;
    localLastHeartbeatAtRef.current = 0;
    if (pendingPingRef.current?.timer) {
      clearTimeout(pendingPingRef.current.timer);
    }
    pendingPingRef.current = null;

    if (!firebaseConfig.isConfigured || !firebaseConfig.databaseURL) {
      setDeviceTelemetry((prev) => ({
        ...prev,
        status: 'idle',
        latencyMs: 0,
      }));
      return;
    }

    const ok = firebaseService.init(firebaseConfig);
    if (!ok) {
      setDeviceTelemetry((prev) => ({ ...prev, status: 'offline' }));
      return;
    }

    setDeviceTelemetry((prev) => ({ ...prev, status: 'offline' }));
    addLog(`Sinkronisasi Firebase RTDB aktif (${firebaseConfig.deviceId}).`, 'success');

    // Sync local catalog and merge any cloud-saved materials (laptop <-> HP sync)
    firebaseService.syncAllMaterials(firebaseConfig, materialsRef.current).catch(() => {});
    firebaseService.fetchMaterials(firebaseConfig).then((remoteMats) => {
      if (!remoteMats || remoteMats.length === 0) return;
      setMaterials((prev) => {
        const map = new Map<string, EducationalMaterial>();
        prev.forEach((m) => map.set(m.id, m));
        let changed = false;
        for (const rm of remoteMats) {
          const existing = map.get(rm.id);
          if (!existing) {
            map.set(rm.id, rm);
            changed = true;
          } else if (rm.updatedAt > existing.updatedAt) {
            map.set(rm.id, {
              ...existing,
              ...rm,
              mediaUrl: rm.mediaUrl || existing.mediaUrl,
            });
            changed = true;
          }
        }
        return changed ? Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt) : prev;
      });
    });

    const unsubscribe = firebaseService.listenDeviceStatus(firebaseConfig, (dev) => {
      if (!dev || typeof dev !== 'object') return;

      const hasHardwareFields =
        dev.seq !== undefined ||
        dev.uptimeSec !== undefined ||
        dev.ackCommandId !== undefined ||
        dev.ipAddress !== undefined ||
        dev.chipModel !== undefined;

      const sig = `${dev.seq ?? ''}_${dev.uptimeSec ?? ''}_${dev.ackCommandId ?? ''}_${
        dev.lastSeen ?? ''
      }_${dev.status ?? ''}_${dev.ipAddress ?? ''}`;

      if (lastRemoteSignatureRef.current === null) {
        lastRemoteSignatureRef.current = sig;

        if (hasHardwareFields) {
          setDeviceTelemetry((prev) => ({
            ...prev,
            chipModel: dev.chipModel || prev.chipModel,
            firmwareVersion: dev.firmwareVersion || prev.firmwareVersion,
            freePsramBytes:
              typeof dev.freePsramBytes === 'number' ? dev.freePsramBytes : prev.freePsramBytes,
            totalPsramBytes:
              typeof dev.totalPsramBytes === 'number' ? dev.totalPsramBytes : prev.totalPsramBytes,
            wifiSsid: dev.wifiSsid ?? prev.wifiSsid,
            ipAddress: dev.ipAddress ?? prev.ipAddress,
            wifiRssi: typeof dev.wifiRssi === 'number' ? dev.wifiRssi : prev.wifiRssi,
            uptimeSec: typeof dev.uptimeSec === 'number' ? dev.uptimeSec : prev.uptimeSec,
            seq: typeof dev.seq === 'number' ? dev.seq : prev.seq,
            ackCommandId: dev.ackCommandId ?? prev.ackCommandId,
            currentMaterialId: dev.currentMaterialId ?? prev.currentMaterialId,
          }));
        }

        // Silent liveness probe to verify ESP32 is online right now
        firebaseService.sendCommand(firebaseConfig, 'ping', null).then((cmd) => {
          pendingPingRef.current = {
            cmdId: cmd.commandId,
            sentAt: Date.now(),
            timer: null,
            manual: false,
          };
        });
        return;
      }

      if (sig === lastRemoteSignatureRef.current || !hasHardwareFields) {
        return;
      }

      lastRemoteSignatureRef.current = sig;
      localLastHeartbeatAtRef.current = Date.now();

      let measuredRtt: number | null = null;
      if (pendingPingRef.current && dev.ackCommandId === pendingPingRef.current.cmdId) {
        measuredRtt = Math.max(8, Date.now() - pendingPingRef.current.sentAt);
        if (pendingPingRef.current.timer) {
          clearTimeout(pendingPingRef.current.timer);
        }
        if (pendingPingRef.current.manual) {
          showToast(`✓ ESP32-S3 aktif & merespons (${measuredRtt} ms)`);
          addLog(
            `ESP32-S3 merespons ping dalam ${measuredRtt} ms (IP: ${dev.ipAddress || '-'}).`,
            'success'
          );
        } else {
          addLog(
            `ESP32-S3 terhubung real-time (${measuredRtt} ms • IP: ${dev.ipAddress || '-'}).`,
            'success'
          );
        }
        pendingPingRef.current = null;
      }

      setDeviceTelemetry((prev) => ({
        ...prev,
        status: dev.status || 'online',
        currentMaterialId: dev.currentMaterialId ?? prev.currentMaterialId,
        lastSeen: Date.now(),
        chipModel: dev.chipModel || prev.chipModel,
        firmwareVersion: dev.firmwareVersion || prev.firmwareVersion,
        freePsramBytes:
          typeof dev.freePsramBytes === 'number' ? dev.freePsramBytes : prev.freePsramBytes,
        totalPsramBytes:
          typeof dev.totalPsramBytes === 'number' ? dev.totalPsramBytes : prev.totalPsramBytes,
        wifiSsid: dev.wifiSsid ?? prev.wifiSsid,
        ipAddress: dev.ipAddress ?? prev.ipAddress,
        wifiRssi: typeof dev.wifiRssi === 'number' ? dev.wifiRssi : prev.wifiRssi,
        uptimeSec: typeof dev.uptimeSec === 'number' ? dev.uptimeSec : prev.uptimeSec,
        seq: typeof dev.seq === 'number' ? dev.seq : prev.seq,
        ackCommandId: dev.ackCommandId ?? prev.ackCommandId,
        latencyMs: measuredRtt ?? (prev.latencyMs > 0 ? prev.latencyMs : 45),
      }));
    });

    const watchdogId = setInterval(() => {
      if (
        localLastHeartbeatAtRef.current > 0 &&
        Date.now() - localLastHeartbeatAtRef.current > 16000
      ) {
        setDeviceTelemetry((prev) =>
          prev.status === 'offline' ? prev : { ...prev, status: 'offline' }
        );
      }
    }, 4000);

    return () => {
      unsubscribe();
      clearInterval(watchdogId);
      if (pendingPingRef.current?.timer) {
        clearTimeout(pendingPingRef.current.timer);
      }
      pendingPingRef.current = null;
    };
  }, [firebaseConfig]);

  // Persist materials
  useEffect(() => {
    storageService.saveMaterials(materials);
  }, [materials]);

  // Persist logs
  useEffect(() => {
    storageService.saveLogs(hardwareLogs);
  }, [hardwareLogs]);

  // Playback timer (synchronized with speech duration)
  useEffect(() => {
    if (isPlaying && selectedMaterial) {
      if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);

      playbackTimerRef.current = setInterval(() => {
        setCurrentTime((prev) => {
          const next = prev + 1;
          const maxDur = selectedMaterial.duration || 25;
          return Math.min(next, maxDur);
        });
      }, 1000);
    } else {
      if (playbackTimerRef.current) {
        clearInterval(playbackTimerRef.current);
        playbackTimerRef.current = null;
      }
    }

    return () => {
      if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);
    };
  }, [isPlaying, selectedMaterial]);

  // Pre-load audio in background for instant 0-delay playback
  useEffect(() => {
    if (selectedMaterial) {
      audioService.preloadSpeech(selectedMaterial.explanation, selectedMaterial.id);
    }
  }, [selectedMaterial?.id, selectedMaterial?.explanation]);

  // Pre-warm initial catalog materials audio on startup
  useEffect(() => {
    materials.slice(0, 4).forEach((m) => {
      audioService.preloadSpeech(m.explanation, m.id);
    });
  }, []);

  // Actions
  const selectMaterial = (material: EducationalMaterial) => {
    setSelectedMaterial(material);
    setIsDisplayCleared(false);
    setCurrentTime(0);
    audioService.preloadSpeech(material.explanation, material.id);
  };

  const playMaterial = async (material?: EducationalMaterial) => {
    const target = material || selectedMaterial || materials[0];
    if (!target) return;

    setSelectedMaterial(target);
    setIsDisplayCleared(false);
    setIsPlaying(true);
    setCurrentTime(0);

    audioService.init();
    audioService.speak(
      target.explanation,
      () => {
        if (isRepeatRef.current) {
          setCurrentTime(0);
          playMaterial(target);
        } else {
          stopPlayback();
          showToast('Penayangan materi selesai');
        }
      },
      (speechDuration) => {
        if (speechDuration > 0) {
          const roundedDur = Math.ceil(speechDuration);
          if (Math.abs((target.duration || 0) - roundedDur) > 1) {
            updateMaterial(target.id, { duration: roundedDur });
          }
        }
      },
      target.id
    );

    await firebaseService.sendCommand(firebaseConfig, 'show', target);
    setDeviceTelemetry((prev) => {
      if (!firebaseConfig.isConfigured) {
        return {
          ...prev,
          status: 'playing',
          currentMaterialId: target.id,
          lastSeen: Date.now(),
        };
      }
      if (prev.status === 'offline') {
        return prev;
      }
      return {
        ...prev,
        status: 'loading',
        currentMaterialId: target.id,
      };
    });

    addLog(`Mengirim perintah tampilkan "${target.title}" ke perangkat.`, 'success');
    showToast(`Menampilkan "${target.title}"`);
  };

  const replayMaterial = async () => {
    const target = selectedMaterial || materials[0];
    if (!target) return;

    setIsDisplayCleared(false);
    setCurrentTime(0);
    await firebaseService.sendCommand(firebaseConfig, 'replay', target);
    addLog(`Mengulang penayangan "${target.title}".`, 'info');
    await playMaterial(target);
  };

  const stopPlayback = async () => {
    setIsPlaying(false);
    setCurrentTime(0);
    audioService.stopAll();

    if (playbackTimerRef.current) {
      clearInterval(playbackTimerRef.current);
      playbackTimerRef.current = null;
    }

    await firebaseService.sendCommand(firebaseConfig, 'stop', selectedMaterial);
    setDeviceTelemetry((prev) => {
      if (!firebaseConfig.isConfigured) {
        return { ...prev, status: 'idle', lastSeen: Date.now() };
      }
      if (prev.status === 'offline') return prev;
      return { ...prev, status: 'loading' };
    });

    addLog('Penayangan dihentikan.', 'info');
  };

  const stopVoice = () => {
    audioService.stopSpeech();
  };

  const togglePlayPause = () => {
    if (isPlaying) {
      stopPlayback();
      showToast('Penayangan dijeda');
    } else {
      playMaterial();
    }
  };

  const seek = (seconds: number) => {
    if (!selectedMaterial) return;
    const clamped = Math.max(0, Math.min(seconds, selectedMaterial.duration));
    setCurrentTime(clamped);
  };

  const setVolume = (vol: number) => {
    setVolumeState(vol);
    audioService.setVolume(vol);
    if (vol === 0) {
      setIsMuted(true);
      audioService.setMuted(true);
    } else if (isMuted) {
      setIsMuted(false);
      audioService.setMuted(false);
    }
  };

  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    audioService.setMuted(nextMuted);
    showToast(nextMuted ? 'Audio narasi dibisukan' : 'Audio narasi diaktifkan');
  };

  const toggleRepeat = () => {
    setIsRepeat((prev) => {
      const next = !prev;
      showToast(next ? 'Putar berulang diaktifkan' : 'Putar berulang dinonaktifkan');
      return next;
    });
  };

  const clearDisplay = async () => {
    setIsPlaying(false);
    setIsDisplayCleared(true);
    setCurrentTime(0);
    audioService.stopAll();

    if (playbackTimerRef.current) {
      clearInterval(playbackTimerRef.current);
      playbackTimerRef.current = null;
    }

    await firebaseService.sendCommand(firebaseConfig, 'clear');
    setDeviceTelemetry((prev) => {
      if (!firebaseConfig.isConfigured) {
        return {
          ...prev,
          status: 'idle',
          currentMaterialId: null,
          lastSeen: Date.now(),
        };
      }
      if (prev.status === 'offline') return prev;
      return {
        ...prev,
        status: 'loading',
        currentMaterialId: null,
      };
    });

    addLog('Tampilan layar perangkat dibersihkan.', 'info');
    showToast('Layar berhasil dibersihkan');
  };

  const nextMaterial = () => {
    if (materials.length === 0) return;
    const curIdx = materials.findIndex((m) => m.id === selectedMaterial?.id);
    const nextIdx = (curIdx + 1) % materials.length;
    playMaterial(materials[nextIdx]);
  };

  const prevMaterial = () => {
    if (materials.length === 0) return;
    const curIdx = materials.findIndex((m) => m.id === selectedMaterial?.id);
    const prevIdx = (curIdx - 1 + materials.length) % materials.length;
    playMaterial(materials[prevIdx]);
  };

  const syncGeneratedAudioInBackground = (mat: EducationalMaterial) => {
    const hasCloudMediaStore = Boolean(
      firebaseConfig.cloudinaryCloudName?.trim() || firebaseConfig.storageBucket?.trim()
    );
    if (!firebaseConfig.isConfigured || !hasCloudMediaStore || !mat.explanation.trim()) return;

    audioService
      .getOrCreateWavBlob(mat.explanation, mat.id)
      .then((wavBlob) => {
        if (!wavBlob) return '';
        return firebaseService.uploadAudioBlob(mat.id, wavBlob, firebaseConfig);
      })
      .then((audioUrl) => {
        if (!audioUrl) return;
        setMaterials((prev) =>
          prev.map((m) => {
            if (m.id === mat.id) {
              const updated = { ...m, audioUrl, updatedAt: Date.now() };
              firebaseService.syncMaterial(firebaseConfig, updated);
              return updated;
            }
            return m;
          })
        );
      })
      .catch(() => {});
  };

  const createMaterial = async (
    newMat: Partial<EducationalMaterial>,
    file?: File,
    onProgress?: (pct: number) => void
  ) => {
    let finalMediaUrl = newMat.mediaUrl || 'assets/video_solarsystem.mp4';
    let finalEspMediaUrl = newMat.espMediaUrl;
    let finalThumbnailUrl = newMat.thumbnailUrl || 'assets/thumb_solarsystem.svg';

    if (file) {
      const uploaded = await firebaseService.uploadMedia(
        file,
        file.name,
        (pct) => {
          if (onProgress) onProgress(pct);
        },
        firebaseConfig
      );
      finalMediaUrl = uploaded.mediaUrl;
      finalEspMediaUrl = uploaded.espMediaUrl;
      finalThumbnailUrl = newMat.thumbnailUrl || uploaded.mediaUrl;
    } else if (onProgress) {
      onProgress(100);
    }

    const cleanPoints =
      newMat.tftSummaryPoints && newMat.tftSummaryPoints.filter(Boolean).length > 0
        ? newMat.tftSummaryPoints.map((p) => p.trim()).filter(Boolean)
        : summarizeToTftPoints(newMat.explanation || '');

    const created: EducationalMaterial = {
      id: `mat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: newMat.title || 'Materi Tanpa Judul',
      category: newMat.category || 'Umum',
      tftSummaryPoints: cleanPoints,
      explanation: newMat.explanation || '',
      mediaType:
        (newMat.mediaType as any) ||
        (file?.type.startsWith('video') ? 'video/mp4' : 'image/jpeg'),
      mediaUrl: finalMediaUrl,
      espMediaUrl: finalEspMediaUrl,
      thumbnailUrl: finalThumbnailUrl,
      codec: newMat.codec || (file?.type.startsWith('video') ? 'H.264 Baseline' : 'JPEG RGB565'),
      resolution: newMat.resolution || '320×240',
      width: newMat.width || 320,
      height: newMat.height || 240,
      fps: newMat.fps ?? (file?.type.startsWith('video') ? 18 : 0),
      duration:
        newMat.duration ||
        Math.max(15, Math.round((newMat.explanation || '').split(/\s+/).filter(Boolean).length * 0.45)),
      fileSize: file ? file.size : newMat.fileSize || 1200000,
      isCompatible: newMat.isCompatible ?? true,
      status: 'ready',
      isFavorite: false,
      isVideoAudioEnabled: newMat.isVideoAudioEnabled ?? false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    if (file) {
      await storageService.saveMediaBlob(created.id, file);
    }

    setMaterials((prev) => [created, ...prev]);
    setSelectedMaterial(created);
    setIsDisplayCleared(false);
    setCurrentTime(0);

    await firebaseService.syncMaterial(firebaseConfig, created);
    syncGeneratedAudioInBackground(created);

    if (
      file &&
      file.type.startsWith('video/') &&
      !finalEspMediaUrl &&
      firebaseConfig.isConfigured
    ) {
      addLog(
        `Video "${created.title}" disimpan lokal. Isi Cloudinary gratis di Pengaturan Cloud agar video baru bisa diunduh ESP32.`,
        'warn'
      );
    } else {
      addLog(`Materi baru "${created.title}" berhasil disimpan & disinkronkan.`, 'success');
    }
    showToast(`Materi "${created.title}" berhasil disimpan`);
  };

  const updateMaterial = async (
    id: string,
    updates: Partial<EducationalMaterial>,
    file?: File,
    onProgress?: (pct: number) => void
  ) => {
    let fileUpdates: Partial<EducationalMaterial> = {};

    if (file) {
      const uploaded = await firebaseService.uploadMedia(
        file,
        file.name,
        (pct) => {
          if (onProgress) onProgress(pct);
        },
        firebaseConfig
      );
      await storageService.saveMediaBlob(id, file);
      fileUpdates = {
        mediaUrl: uploaded.mediaUrl,
        espMediaUrl: uploaded.espMediaUrl,
        thumbnailUrl: updates.thumbnailUrl || uploaded.mediaUrl,
        mediaType: (file.type.startsWith('video') ? 'video/mp4' : 'image/jpeg') as any,
        fileSize: file.size,
      };
    }

    const mergedUpdates = { ...updates, ...fileUpdates };
    let updatedMatForAudio: EducationalMaterial | null = null;

    setMaterials((prev) =>
      prev.map((m) => {
        if (m.id === id) {
          const updated = { ...m, ...mergedUpdates, updatedAt: Date.now() };
          if (selectedMaterial?.id === id) {
            setSelectedMaterial(updated);
          }
          firebaseService.syncMaterial(firebaseConfig, updated);
          if (mergedUpdates.explanation) {
            updatedMatForAudio = updated;
          }
          return updated;
        }
        return m;
      })
    );

    if (updatedMatForAudio) {
      syncGeneratedAudioInBackground(updatedMatForAudio);
    }

    if (mergedUpdates.title || file) {
      addLog(`Materi "${mergedUpdates.title || selectedMaterial?.title || id}" diperbarui.`, 'info');
      showToast('Perubahan materi disimpan');
    }
  };

  const deleteMaterial = async (id: string) => {
    const mat = materials.find((m) => m.id === id);
    if (!mat) return;

    await storageService.deleteMediaBlob(id);
    await firebaseService.deleteMaterialFromRTDB(firebaseConfig, id);
    if (mat.mediaUrl.startsWith('http')) {
      await firebaseService.deleteStorageFile(mat.mediaUrl);
    }

    setMaterials((prev) => {
      const filtered = prev.filter((m) => m.id !== id);
      if (selectedMaterial?.id === id) {
        setSelectedMaterial(filtered.length > 0 ? filtered[0] : null);
        stopPlayback();
      }
      return filtered;
    });

    addLog(`Materi "${mat.title}" dihapus.`, 'warn');
    showToast(`Materi "${mat.title}" dihapus`);
  };

  const toggleFavorite = (id: string) => {
    setMaterials((prev) =>
      prev.map((m) => {
        if (m.id === id) {
          const isFav = !m.isFavorite;
          showToast(isFav ? 'Ditambahkan ke favorit' : 'Dihapus dari favorit');
          const updated = { ...m, isFavorite: isFav };
          if (selectedMaterial?.id === id) {
            setSelectedMaterial(updated);
          }
          return updated;
        }
        return m;
      })
    );
  };

  const saveFirebaseConfig = (cfg: FirebaseConfig) => {
    const normalized: FirebaseConfig = {
      ...cfg,
      isConfigured: Boolean(cfg.databaseURL && cfg.databaseURL.trim().startsWith('http')),
    };
    setFirebaseConfig(normalized);
    storageService.saveFirebaseConfig(normalized);
    const ok = firebaseService.init(normalized);
    if (ok && normalized.isConfigured) {
      showToast('Koneksi Cloud & Perangkat tersimpan');
      addLog(`Menghubungkan ke ${normalized.deviceId} via Firebase RTDB.`, 'success');
    } else {
      showToast('Mode Simulasi Lokal aktif');
      addLog('Beroperasi dalam Mode Simulasi Studio Lokal.', 'info');
    }
  };

  const pingDevice = async () => {
    if (!firebaseConfig.isConfigured) {
      showToast('Mode Simulasi Lokal aktif — buka Pengaturan Cloud untuk hubungkan ESP32', 'ℹ️');
      addLog('Mode Simulasi Lokal aktif. Hubungkan Firebase RTDB untuk uji ESP32 fisik.', 'info');
      return;
    }

    if (pendingPingRef.current?.timer) {
      clearTimeout(pendingPingRef.current.timer);
    }

    showToast(`📡 Mengirim sinyal uji (Ping) ke ${firebaseConfig.deviceId}...`, '📡');
    const sentAt = Date.now();
    const cmd = await firebaseService.sendCommand(firebaseConfig, 'ping', selectedMaterial);

    const timer = setTimeout(() => {
      if (pendingPingRef.current?.cmdId === cmd.commandId) {
        pendingPingRef.current = null;
        setDeviceTelemetry((prev) => ({ ...prev, status: 'offline' }));
        showToast('⚠️ ESP32 belum merespons — pastikan board menyala & terhubung Wi-Fi', '⚠️');
        addLog('Ping ke ESP32-S3 timeout (4.5s). Periksa Wi-Fi & daya board.', 'warn');
      }
    }, 4500);

    pendingPingRef.current = {
      cmdId: cmd.commandId,
      sentAt,
      timer,
      manual: true,
    };
  };

  // Modal open / close handlers
  const openCreateModal = () => {
    closeAllPopovers();
    setIsCreateModalOpen(true);
  };
  const closeCreateModal = () => setIsCreateModalOpen(false);

  const openEditModal = (mat: EducationalMaterial) => {
    closeAllPopovers();
    setMaterialToEdit(mat);
    setIsEditModalOpen(true);
  };
  const closeEditModal = () => {
    setMaterialToEdit(null);
    setIsEditModalOpen(false);
  };

  const openDeleteModal = (mat: EducationalMaterial) => {
    closeAllPopovers();
    setMaterialToDelete(mat);
    setIsDeleteModalOpen(true);
  };
  const closeDeleteModal = () => {
    setMaterialToDelete(null);
    setIsDeleteModalOpen(false);
  };

  const openTranscoderModal = () => {
    closeAllPopovers();
    setIsTranscoderModalOpen(true);
  };
  const closeTranscoderModal = () => setIsTranscoderModalOpen(false);

  const openFirebaseModal = () => {
    closeAllPopovers();
    setIsFirebaseModalOpen(true);
  };
  const closeFirebaseModal = () => setIsFirebaseModalOpen(false);

  const openGeminiModal = () => {
    closeAllPopovers();
    setIsGeminiModalOpen(true);
  };
  const closeGeminiModal = () => setIsGeminiModalOpen(false);

  const toggleNotifPopover = () => {
    setIsNotifOpen((prev) => !prev);
    setIsUserMenuOpen(false);
  };

  const toggleUserMenuPopover = () => {
    setIsUserMenuOpen((prev) => !prev);
    setIsNotifOpen(false);
  };

  const closeAllPopovers = () => {
    setIsNotifOpen(false);
    setIsUserMenuOpen(false);
  };

  const value = useMemo(
    () => ({
      materials,
      selectedMaterial,
      isPlaying,
      isSpeaking,
      isDisplayCleared,
      currentTime,
      volume,
      isMuted,
      isRepeat,
      deviceTelemetry,
      firebaseConfig,
      hardwareLogs,
      searchQuery,
      selectedCategory,
      simMode,
      toast,
      mobileTab,
      setMobileTab,
      isCreateModalOpen,
      isEditModalOpen,
      isDeleteModalOpen,
      isTranscoderModalOpen,
      isFirebaseModalOpen,
      isGeminiModalOpen,
      isNotifOpen,
      isUserMenuOpen,
      materialToEdit,
      materialToDelete,
      setSearchQuery,
      setSelectedCategory,
      setSimMode,
      selectMaterial,
      playMaterial,
      replayMaterial,
      stopPlayback,
      stopVoice,
      togglePlayPause,
      seek,
      setVolume,
      toggleMute,
      toggleRepeat,
      clearDisplay,
      nextMaterial,
      prevMaterial,
      createMaterial,
      updateMaterial,
      deleteMaterial,
      toggleFavorite,
      saveFirebaseConfig,
      pingDevice,
      addLog,
      clearLogs,
      showToast,
      openCreateModal,
      closeCreateModal,
      openEditModal,
      closeEditModal,
      openDeleteModal,
      closeDeleteModal,
      openTranscoderModal,
      closeTranscoderModal,
      openFirebaseModal,
      closeFirebaseModal,
      openGeminiModal,
      closeGeminiModal,
      toggleNotifPopover,
      toggleUserMenuPopover,
      closeAllPopovers,
    }),
    [
      materials,
      selectedMaterial,
      isPlaying,
      isSpeaking,
      isDisplayCleared,
      currentTime,
      volume,
      isMuted,
      isRepeat,
      deviceTelemetry,
      firebaseConfig,
      hardwareLogs,
      searchQuery,
      selectedCategory,
      simMode,
      toast,
      mobileTab,
      isCreateModalOpen,
      isEditModalOpen,
      isDeleteModalOpen,
      isTranscoderModalOpen,
      isFirebaseModalOpen,
      isGeminiModalOpen,
      isNotifOpen,
      isUserMenuOpen,
      materialToEdit,
      materialToDelete,
    ]
  );

  return <HoloContext.Provider value={value}>{children}</HoloContext.Provider>;
};

export const useHolo = () => {
  const context = useContext(HoloContext);
  if (!context) {
    throw new Error('useHolo must be used within a HoloProvider');
  }
  return context;
};
