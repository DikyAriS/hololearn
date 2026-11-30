/**
 * Audio Synthesis & Narration Engine for HOLOLEARN
 * Powered by Google Gemini AI Text-To-Speech (TTS)
 * Models: gemini-2.5-flash-preview-tts
 * Features: Instant 0ms cached voice playback, IndexedDB persistent vault, and immediate fallback
 */

import { storageService } from './storageService';

export type GeminiVoiceName = 'Aoede' | 'Puck' | 'Charon' | 'Kore' | 'Fenrir';

export interface GeminiVoiceOption {
  id: GeminiVoiceName;
  name: string;
  gender: 'female' | 'male';
  description: string;
}

export const GEMINI_VOICES: GeminiVoiceOption[] = [
  { id: 'Aoede', name: 'Aoede', gender: 'female', description: 'Suara Wanita Ramah & Natural (Rekomendasi Edukasi)' },
  { id: 'Puck', name: 'Puck', gender: 'male', description: 'Suara Pria Edukatif & Antusias' },
  { id: 'Kore', name: 'Kore', gender: 'female', description: 'Suara Wanita Hangat & Santai' },
  { id: 'Charon', name: 'Charon', gender: 'male', description: 'Suara Pria Berwibawa & Dalam' },
  { id: 'Fenrir', name: 'Fenrir', gender: 'male', description: 'Suara Pria Dinamis & Tegas' },
];

class AudioService {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private isMuted: boolean = false;
  private volume: number = 0.85;

  // Gemini TTS State
  private apiKey: string = '';
  private selectedVoice: GeminiVoiceName = 'Aoede';
  private currentSource: AudioBufferSourceNode | null = null;
  private isSpeaking: boolean = false;
  private isGeminiLoading: boolean = false;
  private currentSpeechDuration: number = 0;
  private audioCache = new Map<string, AudioBuffer>();
  private speechListeners: Array<(isSpeaking: boolean) => void> = [];

  constructor() {
    // Read API key from env or localStorage
    const envKey = (import.meta as any).env?.VITE_GEMINI_API_KEY || '';
    const storedKey = typeof window !== 'undefined' ? localStorage.getItem('holo_gemini_api_key') : null;
    const storedVoice = typeof window !== 'undefined' ? (localStorage.getItem('holo_gemini_voice') as GeminiVoiceName) : null;

    this.apiKey = storedKey || envKey || '';
    if (storedVoice && GEMINI_VOICES.some(v => v.id === storedVoice)) {
      this.selectedVoice = storedVoice;
    }
  }

  public init(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime);

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.8;

      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.value = 12000;

      this.masterGain.connect(this.filterNode);
      this.filterNode.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      return this.ctx;
    } catch (err) {
      console.warn('Web Audio Context initialization error', err);
      return null;
    }
  }

  public getAudioContext(): AudioContext {
    return this.init() || new (window.AudioContext || (window as any).webkitAudioContext)();
  }

  public getAnalyser(): AnalyserNode | null {
    if (!this.analyser) {
      this.init();
    }
    return this.analyser;
  }

  public getApiKey(): string {
    return this.apiKey;
  }

  public setApiKey(key: string) {
    this.apiKey = key.trim();
    if (typeof window !== 'undefined') {
      localStorage.setItem('holo_gemini_api_key', this.apiKey);
    }
    this.audioCache.clear();
  }

  public getVoice(): GeminiVoiceName {
    return this.selectedVoice;
  }

  public setVoice(voice: GeminiVoiceName) {
    this.selectedVoice = voice;
    if (typeof window !== 'undefined') {
      localStorage.setItem('holo_gemini_voice', voice);
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime);
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : this.volume, this.ctx.currentTime);
    }
    if (muted) {
      this.stopSpeech();
    }
  }

  public getIsSpeaking(): boolean {
    return this.isSpeaking;
  }

  public getIsLoading(): boolean {
    return this.isGeminiLoading;
  }

  public subscribeSpeaking(listener: (isSpeaking: boolean) => void): () => void {
    this.speechListeners.push(listener);
    return () => {
      this.speechListeners = this.speechListeners.filter(l => l !== listener);
    };
  }

  private notifySpeaking(val: boolean) {
    this.isSpeaking = val;
    this.speechListeners.forEach(l => l(val));
  }

  /**
   * Decode Base64 24000Hz 16-bit PCM little-endian audio into a Web Audio AudioBuffer
   */
  private decodePcmToAudioBuffer(base64Data: string, sampleRate = 24000): AudioBuffer {
    const binaryString = window.atob(base64Data);
    const len = binaryString.length;
    const numSamples = Math.floor(len / 2);
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const ctx = this.getAudioContext();
    const audioBuffer = ctx.createBuffer(1, numSamples, sampleRate);
    const channelData = audioBuffer.getChannelData(0);
    const dataView = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    for (let i = 0; i < numSamples; i++) {
      // 16-bit signed integer little-endian (-32768 to 32767) normalized to [-1.0, 1.0]
      channelData[i] = dataView.getInt16(i * 2, true) / 32768.0;
    }

    return audioBuffer;
  }

  /**
   * Helper to convert Web Audio AudioBuffer to a standard 24kHz 16-bit PCM WAV Blob
   */
  private audioBufferToWavBlob(buffer: AudioBuffer): Blob {
    const numChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const format = 1; // PCM
    const bitDepth = 16;
    const channelData = buffer.getChannelData(0);
    const dataLength = channelData.length * (bitDepth / 8);
    const headerLength = 44;
    const totalLength = headerLength + dataLength;

    const arrayBuffer = new ArrayBuffer(totalLength);
    const view = new DataView(arrayBuffer);

    const writeStr = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, totalLength - 8, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, format, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numChannels * (bitDepth / 8), true);
    view.setUint16(32, numChannels * (bitDepth / 8), true);
    view.setUint16(34, bitDepth, true);
    writeStr(36, 'data');
    view.setUint32(40, dataLength, true);

    let offset = 44;
    for (let i = 0; i < channelData.length; i++) {
      const s = Math.max(-1, Math.min(1, channelData[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
      offset += 2;
    }

    return new Blob([view], { type: 'audio/wav' });
  }

  /**
   * Request Gemini TTS speech generation from Google Generative Language API
   */
  private async fetchGeminiSpeech(text: string): Promise<AudioBuffer | null> {
    if (!this.apiKey) return null;

    const cacheKey = `${this.selectedVoice}::${text.trim()}`;
    if (this.audioCache.has(cacheKey)) {
      return this.audioCache.get(cacheKey)!;
    }

    const models = [
      'gemini-2.5-flash-preview-tts'
    ];

    const promptText = `Bacakan teks penjelasan materi edukasi berikut dengan gaya narasi bahasa Indonesia yang jelas, fasih, berintonasi alami dan edukatif:\n\n${text.trim()}`;

    for (const model of models) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${this.apiKey}`;
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptText }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: this.selectedVoice
                  }
                }
              }
            }
          })
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          console.warn(`Gemini TTS model ${model} response not ok:`, errData);
          continue;
        }

        const data = await response.json();
        const candidate = data.candidates?.[0];
        const part = candidate?.content?.parts?.[0];
        const base64Audio = part?.inlineData?.data;

        if (base64Audio) {
          const sampleRate = part.inlineData.mimeType?.includes('rate=')
            ? parseInt(part.inlineData.mimeType.split('rate=')[1], 10) || 24000
            : 24000;

          const buffer = this.decodePcmToAudioBuffer(base64Audio, sampleRate);
          this.audioCache.set(cacheKey, buffer);
          
          // Persist in IndexedDB for permanent 0-latency future loads
          try {
            const wavBlob = this.audioBufferToWavBlob(buffer);
            await storageService.saveAudioBlob(cacheKey, wavBlob);
          } catch (_) {}

          return buffer;
        }
      } catch (err) {
        console.warn(`Failed to fetch from model ${model}:`, err);
      }
    }

    return null;
  }

  /**
   * Pre-load speech audio into memory and IndexedDB cache in the background
   * Returns immediately if audio is already cached
   */
  public async preloadSpeech(text: string, materialId?: string): Promise<AudioBuffer | null> {
    if (!text || this.isMuted) return null;
    const cacheKey = `${this.selectedVoice}::${text.trim()}`;
    if (this.audioCache.has(cacheKey)) {
      return this.audioCache.get(cacheKey)!;
    }

    // 1. Try local pre-generated WAV asset (3ms latency)
    if (materialId) {
      try {
        const res = await fetch(`assets/audio/${materialId}.wav`);
        if (res.ok) {
          const ab = await res.arrayBuffer();
          const ctx = this.getAudioContext();
          const buf = await ctx.decodeAudioData(ab);
          this.audioCache.set(cacheKey, buf);
          return buf;
        }
      } catch (_) {}
    }

    // 2. Try persistent IndexedDB cache
    try {
      const blob = await storageService.getAudioBlob(cacheKey);
      if (blob) {
        const ab = await blob.arrayBuffer();
        const ctx = this.getAudioContext();
        const buf = await ctx.decodeAudioData(ab);
        this.audioCache.set(cacheKey, buf);
        return buf;
      }
    } catch (_) {}

    // 3. Background fetch from Gemini API
    const buf = await this.fetchGeminiSpeech(text);
    return buf;
  }

  /**
   * Primary Speak method: Plays voice narration INSTANTLY without delay.
   * If Gemini audio is pre-cached or local asset exists -> plays in 0ms!
   * If Gemini audio is not cached yet -> immediately speaks via Web Speech API
   * without any 15-25s silence, while generating Gemini audio in background.
   */
  public async speak(
    text: string,
    onEnd?: () => void,
    onStart?: (duration: number) => void,
    materialId?: string
  ): Promise<void> {
    if (!text || this.isMuted) {
      if (onEnd) onEnd();
      return;
    }

    // Stop any existing speech
    this.stopSpeech();
    this.init();

    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }

    const cacheKey = `${this.selectedVoice}::${text.trim()}`;
    let audioBuffer: AudioBuffer | null = this.audioCache.get(cacheKey) || null;

    // Fast check local asset if not yet in memory
    if (!audioBuffer && materialId) {
      try {
        const res = await fetch(`assets/audio/${materialId}.wav`);
        if (res.ok) {
          const ab = await res.arrayBuffer();
          const ctx = this.getAudioContext();
          audioBuffer = await ctx.decodeAudioData(ab);
          this.audioCache.set(cacheKey, audioBuffer);
        }
      } catch (_) {}
    }

    // Fast check IndexedDB
    if (!audioBuffer) {
      try {
        const blob = await storageService.getAudioBlob(cacheKey);
        if (blob) {
          const ab = await blob.arrayBuffer();
          const ctx = this.getAudioContext();
          audioBuffer = await ctx.decodeAudioData(ab);
          this.audioCache.set(cacheKey, audioBuffer);
        }
      } catch (_) {}
    }

    // If Gemini audio buffer is ready, play immediately (0ms delay)
    if (audioBuffer && this.ctx && this.masterGain) {
      try {
        const source = this.ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(this.masterGain);

        this.currentSpeechDuration = audioBuffer.duration;
        if (onStart) {
          onStart(audioBuffer.duration);
        }

        source.onended = () => {
          this.currentSource = null;
          this.notifySpeaking(false);
          if (onEnd) onEnd();
        };

        this.currentSource = source;
        source.start(0);
        this.notifySpeaking(true);
        return;
      } catch (playErr) {
        console.error('Error playing Gemini AudioBuffer', playErr);
      }
    }

    // ZERO DELAY FALLBACK:
    // If Gemini audio is not cached yet, do NOT let the video play in 15-25 seconds of silence!
    // Start Web Speech API immediately (starts in 10-50ms)!
    this.speakWebSpeechFallback(text, onEnd, onStart);

    // Concurrently pre-load Gemini speech in background for future replays
    this.preloadSpeech(text, materialId).catch(() => {});
  }

  /**
   * Fallback Web Speech Synthesis
   */
  private speakWebSpeechFallback(
    text: string,
    onEnd?: () => void,
    onStart?: (duration: number) => void
  ) {
    if (!('speechSynthesis' in window)) {
      if (onEnd) onEnd();
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.pitch = 1.0;
    utterance.volume = this.volume;

    const voices = window.speechSynthesis.getVoices();
    const idVoice = voices.find(v => v.lang.startsWith('id') || v.lang.includes('ID'));
    if (idVoice) {
      utterance.voice = idVoice;
    } else {
      utterance.lang = 'id-ID';
    }

    // Estimate duration for progress sync (~2.2 words per second in Indonesian)
    const words = text.trim().split(/\s+/).length;
    const estDuration = Math.max(4, Math.round(words / 2.2));
    this.currentSpeechDuration = estDuration;

    utterance.onstart = () => {
      this.notifySpeaking(true);
      if (onStart) onStart(estDuration);
    };

    utterance.onend = () => {
      this.notifySpeaking(false);
      if (onEnd) onEnd();
    };

    utterance.onerror = () => {
      this.notifySpeaking(false);
      if (onEnd) onEnd();
    };

    window.speechSynthesis.speak(utterance);
  }

  /**
   * Stop all speech (Gemini audio buffer and Web Speech)
   */
  public stopSpeech() {
    if (this.currentSource) {
      try {
        // Detach onended before stopping to prevent triggering onEnd callback on manual stop
        this.currentSource.onended = null;
        this.currentSource.stop();
        this.currentSource.disconnect();
      } catch (_) {}
      this.currentSource = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    this.notifySpeaking(false);
  }

  public getCurrentSpeechDuration(): number {
    return this.currentSpeechDuration;
  }

  public startAmbient() {
    // Ambient sound disabled to prioritize crisp Gemini TTS voice narration
  }

  public stopAmbient() {
    // Ambient sound disabled
  }

  /**
   * Retrieve cached WAV Blob or generate one via Gemini TTS for cloud upload to ESP32-S3
   */
  public async getOrCreateWavBlob(text: string, materialId?: string): Promise<Blob | null> {
    if (!text || !text.trim()) return null;
    const cacheKey = `${this.selectedVoice}::${text.trim()}`;

    try {
      const existing = await storageService.getAudioBlob(cacheKey);
      if (existing) return existing;
    } catch (_) {}

    const buf = await this.preloadSpeech(text, materialId);
    if (!buf) return null;

    try {
      const wavBlob = this.audioBufferToWavBlob(buf);
      await storageService.saveAudioBlob(cacheKey, wavBlob);
      return wavBlob;
    } catch (_) {
      return null;
    }
  }

  public stopAll() {
    this.stopSpeech();
    this.stopAmbient();
  }
}

export const audioService = new AudioService();
