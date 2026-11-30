/**
 * HOLOLEARN - Core Domain Models & Interfaces
 * In accordance with informasimyproject.txt technical requirements
 * Supports 3 distinct synchronized outputs:
 * 1. Visual Hologram (TFT-1): Video MP4 or Image
 * 2. Structured Summary Text (TFT-2): Concise key points tailored for small TFT LCD
 * 3. Spoken Narration Script (Speaker): Full natural explanation read via TTS
 */

export type MediaType = 'video/mp4' | 'image/jpeg' | 'image/png' | 'image/webp';

export interface EducationalMaterial {
  id: string;
  title: string;
  category: string;
  /** Structured concise bullet points displayed on the secondary hardware TFT screen (TFT-2) */
  tftSummaryPoints: string[];
  /** Full spoken narration script read aloud by the speaker (Output 3) */
  explanation: string;
  mediaType: MediaType;
  mediaUrl: string;
  /** 320x240 optimized video/image URL or compact JPEG data URL for ESP32-S3 */
  espMediaUrl?: string;
  /** Public WAV/MP3 URL for ESP32-S3 I2S speaker */
  audioUrl?: string;
  thumbnailUrl: string;
  codec: string;
  resolution: string; // e.g. "320×240"
  width: number;
  height: number;
  fps: number;
  duration: number; // in seconds
  fileSize: number; // in bytes
  isCompatible: boolean;
  status: 'ready' | 'processing' | 'converting' | 'error';
  isFavorite: boolean;
  isVideoAudioEnabled?: boolean; // Default false (muted), so TTS explanation narration is heard clearly
  createdAt: number;
  updatedAt: number;
}

export type DeviceOnlineStatus = 'online' | 'idle' | 'playing' | 'loading' | 'error' | 'offline';

export interface DeviceTelemetry {
  status: DeviceOnlineStatus;
  currentMaterialId: string | null;
  lastSeen: number; // timestamp in ms
  chipModel: string; // "ESP32-S3-WROOM-1-N16R8"
  flashMb: number; // 16
  psramMb: number; // 8
  cpuFreqMhz: number; // 240
  ws2812Gpio: number; // 48
  firmwareVersion: string;
  freePsramBytes: number;
  totalPsramBytes: number;
  wifiSsid?: string;
  ipAddress?: string;
  wifiRssi?: number;
  uptimeSec?: number;
  seq?: number;
  ackCommandId?: string;
  latencyMs: number;
}

export type CommandType = 'show' | 'stop' | 'clear' | 'replay' | 'ping';

export interface DeviceCommand {
  type: CommandType;
  materialId?: string | null;
  title?: string;
  category?: string;
  mediaType?: MediaType;
  mediaUrl?: string;
  espMediaUrl?: string;
  audioUrl?: string;
  narrationScript?: string;
  tftSummaryPoints?: string[];
  tftDisplayText?: string;
  isVideoAudioEnabled?: boolean;
  commandId: string;
  timestamp: number;
}

export interface HardwareLogEntry {
  id: string;
  timestamp: number;
  level: 'info' | 'success' | 'warn' | 'error';
  message: string;
}

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  databaseURL: string;
  databaseSecret?: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  deviceId: string;
  cloudinaryCloudName?: string;
  cloudinaryUploadPreset?: string;
  isConfigured: boolean;
}

export interface VideoAnalysisResult {
  valid: boolean;
  width: number;
  height: number;
  duration: number;
  fileSize: number;
  codec: string;
  fps: number;
  recommendations: string[];
  isDirectPlayable: boolean;
}
