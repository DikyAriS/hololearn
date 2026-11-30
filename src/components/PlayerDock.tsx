import React, { useRef, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useHolo } from '../context/HoloContext';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  Eraser,
  Heart,
  Volume2,
  VolumeX,
  Volume1,
  Tv,
  Wifi,
} from 'lucide-react';

export const PlayerDock: React.FC = () => {
  const {
    selectedMaterial,
    isPlaying,
    isSpeaking,
    currentTime,
    volume,
    isMuted,
    isRepeat,
    firebaseConfig,
    deviceTelemetry,
    togglePlayPause,
    seek,
    setVolume,
    toggleMute,
    toggleRepeat,
    clearDisplay,
    nextMaterial,
    prevMaterial,
    toggleFavorite,
    openFirebaseModal,
    setMobileTab,
  } = useHolo();

  const reduceMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);

  // Audio spectrum visualizer animation loop
  useEffect(() => {
    let animId: number;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const numBars = 12;
    const barWidth = 4;
    const gap = 3;

    const render = () => {
      animId = requestAnimationFrame(render);
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      const isActiveAudio = (isPlaying || isSpeaking) && !isMuted;

      for (let i = 0; i < numBars; i++) {
        let barHeight = 4;
        if (isActiveAudio) {
          const freq = Math.sin(Date.now() * 0.009 + i * 0.55) * 0.5 + 0.5;
          const noise = Math.random() * 0.3;
          barHeight = Math.max(4, (freq + noise) * (height - 4) * volume);
        }

        const x = i * (barWidth + gap) + 4;
        const y = height - barHeight;

        const grad = ctx.createLinearGradient(0, height, 0, 0);
        grad.addColorStop(0, '#3aa0a8');
        grad.addColorStop(1, '#62cdd4');

        ctx.fillStyle = grad;
        ctx.beginPath();
        if ((ctx as any).roundRect) {
          (ctx as any).roundRect(x, y, barWidth, barHeight, 2);
        } else {
          ctx.rect(x, y, barWidth, barHeight);
        }
        ctx.fill();
      }
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [isPlaying, isSpeaking, isMuted, volume]);

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = Math.floor(secs % 60);
    return `${mins}:${remainder < 10 ? '0' : ''}${remainder}`;
  };

  const duration = selectedMaterial?.duration || 25;
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  // 1:1 Pointer Capture Drag Scrubber
  const updateSeekFromClientX = (clientX: number, el: HTMLDivElement) => {
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    seek(Math.round(ratio * duration));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    setIsScrubbing(true);
    updateSeekFromClientX(e.clientX, el);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    updateSeekFromClientX(e.clientX, e.currentTarget);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isScrubbing) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setIsScrubbing(false);
    }
  };

  const handleMobileInfoClick = () => {
    if (window.innerWidth < 768) {
      setMobileTab('stage');
    }
  };

  return (
    <footer className="player-dock" id="playerDock" aria-label="Kontrol Penayangan Materi">
      {/* Precision Edge Scrubber Running Across Top of Dock (Mobile) */}
      <div
        className="player-mobile-edge-bar md:hidden"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        title="Sentuh atau geser posisi durasi"
      >
        <div
          className="player-mobile-edge-fill"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Left: Current Material Info with Smooth Swap */}
      <div
        className="player-track-info cursor-pointer md:cursor-default"
        onClick={handleMobileInfoClick}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.img
            key={selectedMaterial?.id || 'standby-thumb'}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={{ duration: 0.18 }}
            src={
              selectedMaterial?.thumbnailUrl ||
              selectedMaterial?.mediaUrl ||
              'assets/thumb_solarsystem.svg'
            }
            alt={selectedMaterial?.title || 'Thumbnail'}
            className="player-thumb"
            id="playerCurrentThumb"
          />
        </AnimatePresence>

        <div className="player-names">
          <span className="player-title" id="playerCurrentTitle">
            {selectedMaterial ? selectedMaterial.title : 'Siaga'}
          </span>
          <span className="player-artist" id="playerCurrentCategory">
            {selectedMaterial
              ? `${selectedMaterial.category} • ${formatTime(currentTime)} / ${formatTime(duration)}`
              : 'Pilih materi pembelajaran'}
          </span>
        </div>

        {selectedMaterial && (
          <button
            type="button"
            className={`btn-heart-player hidden sm:flex ${
              selectedMaterial.isFavorite ? 'active' : ''
            }`}
            id="playerHeartBtn"
            title={selectedMaterial.isFavorite ? 'Hapus dari favorit' : 'Simpan ke favorit'}
            onClick={(e) => {
              e.stopPropagation();
              toggleFavorite(selectedMaterial.id);
            }}
          >
            <Heart
              className={`w-4 h-4 transition-transform duration-150 ${
                selectedMaterial.isFavorite
                  ? 'fill-rose-500 text-rose-500 scale-110'
                  : 'text-slate-400 hover:text-white'
              }`}
            />
          </button>
        )}
      </div>

      {/* Center: Transport Controls & 1:1 Drag Scrubber (Desktop & Tablet) */}
      <div className="player-center hidden md:flex">
        <div className="player-buttons">
          <button
            type="button"
            className="btn-player-action"
            id="btnClearDisplay"
            title="Bersihkan Layar"
            onClick={clearDisplay}
          >
            <Eraser className="w-4 h-4" />
          </button>

          <button
            type="button"
            className="btn-player-action"
            id="prevMaterialBtn"
            title="Materi Sebelumnya"
            onClick={prevMaterial}
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            type="button"
            className="btn-play-pause-main"
            id="mainPlayPauseBtn"
            title={isPlaying ? 'Jeda Tayangan' : 'Tampilkan Materi'}
            onClick={togglePlayPause}
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-current text-slate-950 stroke-[0]" />
            ) : (
              <Play className="w-5 h-5 fill-current text-slate-950 ml-0.5 stroke-[0]" />
            )}
          </button>

          <button
            type="button"
            className="btn-player-action"
            id="nextMaterialBtn"
            title="Materi Selanjutnya"
            onClick={nextMaterial}
          >
            <SkipForward className="w-4 h-4" />
          </button>

          <button
            type="button"
            className={`btn-player-action ${isRepeat ? 'active' : ''}`}
            id="repeatBtn"
            title={isRepeat ? 'Mode Ulangi Aktif' : 'Ulangi Otomatis'}
            onClick={toggleRepeat}
          >
            <Repeat className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Drag Scrubber Progress Bar */}
        <div className="player-progress-wrap">
          <span className="time-stamp text-right" id="currentTimeStamp">
            {formatTime(currentTime)}
          </span>

          <div
            ref={trackRef}
            className={`progress-track ${isScrubbing ? 'is-scrubbing' : ''}`}
            id="progressTrack"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          >
            <div
              className="progress-fill"
              id="progressFill"
              style={{ width: `${progressPct}%` }}
            >
              <span className="progress-handle" />
            </div>
          </div>

          <span className="time-stamp text-left" id="totalDurationStamp">
            {formatTime(duration)}
          </span>
        </div>
      </div>

      {/* Mobile-only compact player controls */}
      <div className="player-mobile-controls flex md:hidden items-center gap-1.5">
        <button
          type="button"
          className="btn-player-action"
          onClick={prevMaterial}
          title="Materi Sebelumnya"
        >
          <SkipBack className="w-4 h-4" />
        </button>

        <button
          type="button"
          className="btn-play-pause-main"
          onClick={togglePlayPause}
          title={isPlaying ? 'Jeda' : 'Tampilkan'}
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 fill-current text-slate-950 stroke-[0]" />
          ) : (
            <Play className="w-4 h-4 fill-current text-slate-950 ml-0.5 stroke-[0]" />
          )}
        </button>

        <button
          type="button"
          className="btn-player-action"
          onClick={nextMaterial}
          title="Materi Selanjutnya"
        >
          <SkipForward className="w-4 h-4" />
        </button>

        <button
          type="button"
          className="player-mobile-stage-btn"
          onClick={() => setMobileTab('stage')}
          title="Buka Layar Tayangan"
        >
          <Tv className="w-4 h-4" />
        </button>
      </div>

      {/* Right: Audio Spectrum, Volume & Device Connection Pill */}
      <div className="player-right hidden md:flex">
        <canvas
          ref={canvasRef}
          className="audio-visualizer-canvas hidden xl:block"
          id="audioVisualizer"
          width="88"
          height="24"
          title="Spektrum Suara Narasi"
        />

        <div className="volume-control-pill">
          <button
            type="button"
            className="btn-volume-icon"
            id="volumeMuteBtn"
            title={isMuted ? 'Aktifkan Suara' : 'Bisukan Suara'}
            onClick={toggleMute}
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-4 h-4 text-slate-400" />
            ) : volume < 0.5 ? (
              <Volume1 className="w-4 h-4 text-slate-200" />
            ) : (
              <Volume2 className="w-4 h-4 text-slate-200" />
            )}
          </button>

          <input
            type="range"
            className="volume-slider"
            id="volumeRange"
            min="0"
            max="100"
            value={isMuted ? 0 : Math.round(volume * 100)}
            onChange={(e) => setVolume(parseFloat(e.target.value) / 100)}
            title={`Volume: ${isMuted ? 0 : Math.round(volume * 100)}%`}
          />
        </div>

        <button
          type="button"
          className="device-connect-pill hidden lg:flex"
          onClick={openFirebaseModal}
          title={
            firebaseConfig.isConfigured
              ? `${firebaseConfig.deviceId} • ${
                  deviceTelemetry.status === 'offline' ? 'Offline' : 'Online'
                }${
                  deviceTelemetry.freePsramBytes > 0
                    ? ` • Free PSRAM ${(deviceTelemetry.freePsramBytes / 1024 / 1024).toFixed(1)} MB`
                    : ''
                }`
              : 'Pengaturan Koneksi Perangkat & Firebase'
          }
        >
          <span
            className={`w-2 h-2 rounded-full ${
              !firebaseConfig.isConfigured
                ? 'bg-teal-400'
                : deviceTelemetry.status === 'offline'
                ? 'bg-amber-400'
                : 'bg-emerald-400 animate-pulse'
            }`}
          />
          <Wifi className="w-3.5 h-3.5 text-teal-300" />
          <span>
            {firebaseConfig.isConfigured
              ? `${firebaseConfig.deviceId} • ${
                  deviceTelemetry.status === 'offline' ? 'Offline' : 'Online'
                }`
              : 'Simulasi Lokal'}
          </span>
        </button>
      </div>
    </footer>
  );
};
