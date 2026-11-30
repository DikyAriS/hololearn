import React, { useState, useRef, useEffect, useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useHolo } from '../context/HoloContext';
import {
  Tv,
  ListChecks,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Eraser,
  Maximize2,
  Sparkles,
  Crop,
  Expand,
  X,
  Film,
  Upload,
  AlertTriangle,
  RotateCcw,
  Edit2,
  Square,
  Mic,
} from 'lucide-react';
import { audioService } from '../services/audioService';
import { analyzeVideoFile, generateMediaThumbnail } from '../services/videoValidator';
import { storageService } from '../services/storageService';
import { summarizeToTftPoints } from '../data/initialMaterials';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const DualTftStage: React.FC = () => {
  const {
    selectedMaterial,
    isPlaying,
    isSpeaking,
    isDisplayCleared,
    currentTime,
    volume,
    isMuted,
    togglePlayPause,
    replayMaterial,
    stopVoice,
    toggleMute,
    clearDisplay,
    updateMaterial,
    openEditModal,
    openGeminiModal,
    showToast,
  } = useHolo();

  const prefersReducedMotion = useReducedMotion();

  const [fitMode, setFitMode] = useState<'contain' | 'cover'>('contain');
  const [showHoloFx, setShowHoloFx] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [isVideoLoading, setIsVideoLoading] = useState<boolean>(false);
  const [tftFontSize, setTftFontSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [mobileSubView, setMobileSubView] = useState<'all' | 'video' | 'tft' | 'narration'>('all');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fullscreenVideoRef = useRef<HTMLVideoElement | null>(null);
  const stageFileInputRef = useRef<HTMLInputElement | null>(null);

  // Check if current material contains a playable video
  const hasActualVideo = Boolean(
    selectedMaterial &&
      !selectedMaterial.mediaUrl?.toLowerCase().endsWith('.svg') &&
      !selectedMaterial.mediaUrl?.toLowerCase().endsWith('.png') &&
      !selectedMaterial.mediaUrl?.toLowerCase().endsWith('.jpg') &&
      !selectedMaterial.mediaUrl?.toLowerCase().endsWith('.jpeg') &&
      !selectedMaterial.mediaUrl?.toLowerCase().endsWith('.webp') &&
      (selectedMaterial.mediaType?.startsWith('video') ||
        selectedMaterial.mediaUrl?.match(/\.(mp4|webm|ogg|mov)(\?.*)?$/i) ||
        (selectedMaterial.mediaUrl?.startsWith('blob:') &&
          selectedMaterial.mediaType?.startsWith('video')) ||
        selectedMaterial.mediaUrl?.startsWith('data:video/'))
  );

  // Structured TFT-2 Summary Points (Box 2)
  const tftPoints = useMemo(() => {
    if (!selectedMaterial) return [];
    if (
      Array.isArray(selectedMaterial.tftSummaryPoints) &&
      selectedMaterial.tftSummaryPoints.length > 0
    ) {
      return selectedMaterial.tftSummaryPoints;
    }
    return summarizeToTftPoints(selectedMaterial.explanation);
  }, [selectedMaterial]);

  const tftTotalChars = useMemo(
    () => tftPoints.reduce((acc, p) => acc + p.length, 0),
    [tftPoints]
  );

  // Active point index on TFT-2 synchronized with playback progress
  const activePointIndex = useMemo(() => {
    if (!isPlaying || tftPoints.length === 0 || !selectedMaterial) return -1;
    const dur = Math.max(1, selectedMaterial.duration || 25);
    const ratio = Math.min(0.99, Math.max(0, currentTime / dur));
    return Math.min(tftPoints.length - 1, Math.floor(ratio * tftPoints.length));
  }, [isPlaying, tftPoints, currentTime, selectedMaterial]);

  // Spoken Narration Script Sentences (Box 3)
  const narrationSentences = useMemo(() => {
    if (!selectedMaterial?.explanation) return [];
    return selectedMaterial.explanation
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }, [selectedMaterial?.explanation]);

  const activeSentenceIndex = useMemo(() => {
    if (!isPlaying || narrationSentences.length === 0 || !selectedMaterial) return -1;
    const dur = Math.max(1, selectedMaterial.duration || 25);
    const ratio = Math.min(0.99, Math.max(0, currentTime / dur));
    return Math.min(
      narrationSentences.length - 1,
      Math.floor(ratio * narrationSentences.length)
    );
  }, [isPlaying, narrationSentences, currentTime, selectedMaterial]);

  // Reset states and reload video whenever selected material changes
  useEffect(() => {
    setVideoError(null);
    if (hasActualVideo) {
      setIsVideoLoading(true);
      const video = videoRef.current;
      if (video) {
        video.load();
      }
    } else {
      setIsVideoLoading(false);
    }
  }, [selectedMaterial?.id, selectedMaterial?.mediaUrl, hasActualVideo]);

  // Sync video play/pause with HoloContext isPlaying state
  useEffect(() => {
    const video = videoRef.current;
    const fsVideo = fullscreenVideoRef.current;
    if (!video || !hasActualVideo) return;

    const isVideoTrackMuted = !selectedMaterial?.isVideoAudioEnabled || isMuted;

    if (isPlaying && !isDisplayCleared) {
      video.muted = isVideoTrackMuted;
      video.volume = isVideoTrackMuted ? 0 : volume;
      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          video.muted = true;
          video.play().catch(() => {});
        });
      }
      if (fsVideo) {
        fsVideo.muted = isVideoTrackMuted;
        fsVideo.volume = isVideoTrackMuted ? 0 : volume;
        fsVideo.play().catch(() => {});
      }
    } else {
      video.pause();
      if (video.currentTime > 0) {
        video.currentTime = 0.05;
      }
      if (fsVideo) {
        fsVideo.pause();
        fsVideo.currentTime = 0;
      }
    }
  }, [
    isPlaying,
    isDisplayCleared,
    selectedMaterial?.mediaUrl,
    hasActualVideo,
    isMuted,
    volume,
    selectedMaterial?.isVideoAudioEnabled,
  ]);

  // Sync video mute and volume
  useEffect(() => {
    const video = videoRef.current;
    const fsVideo = fullscreenVideoRef.current;
    const isVideoTrackMuted = !selectedMaterial?.isVideoAudioEnabled || isMuted;
    if (video) {
      video.muted = isVideoTrackMuted;
      video.volume = isVideoTrackMuted ? 0 : volume;
    }
    if (fsVideo) {
      fsVideo.muted = isVideoTrackMuted;
      fsVideo.volume = isVideoTrackMuted ? 0 : volume;
    }
  }, [isMuted, volume, selectedMaterial?.isVideoAudioEnabled]);

  // Sync seeking from player scrubber
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !hasActualVideo) return;
    const dur = video.duration;
    if (dur && dur > 0) {
      const targetTime = currentTime % dur;
      if (Math.abs(video.currentTime - targetTime) > 1.2) {
        video.currentTime = targetTime;
      }
    }
  }, [currentTime, hasActualVideo]);

  const handleLoadedData = () => {
    setIsVideoLoading(false);
    setVideoError(null);
    const video = videoRef.current;
    if (video && video.currentTime === 0 && !isPlaying) {
      video.currentTime = 0.05;
    }
  };

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video || !selectedMaterial) return;
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (w && h && (!selectedMaterial.width || selectedMaterial.width !== w)) {
      updateMaterial(selectedMaterial.id, {
        resolution: `${w}×${h}`,
        width: w,
        height: h,
      });
    }
  };

  const handleVideoError = () => {
    setIsVideoLoading(false);
    setVideoError('Format video tidak dapat ditampilkan atau file media tidak ditemukan.');
  };

  const handleVideoEnded = () => {
    if (isPlaying) {
      if (videoRef.current) {
        videoRef.current.currentTime = 0;
        videoRef.current.play().catch(() => {});
      }
      if (fullscreenVideoRef.current) {
        fullscreenVideoRef.current.currentTime = 0;
        fullscreenVideoRef.current.play().catch(() => {});
      }
    }
  };

  // Upload or replace media directly from Box 1
  const handleStageMediaUpload = async (file: File) => {
    if (!selectedMaterial) return;
    const isVid = file.type.startsWith('video/') || file.name.toLowerCase().endsWith('.mp4');
    showToast(`Memproses ${isVid ? 'video' : 'gambar'} "${file.name}"...`);
    try {
      const localUrl = URL.createObjectURL(file);
      const [analysis, thumb] = await Promise.all([
        analyzeVideoFile(file),
        generateMediaThumbnail(file),
      ]);

      await storageService.saveMediaBlob(selectedMaterial.id, file);

      await updateMaterial(selectedMaterial.id, {
        mediaUrl: localUrl,
        thumbnailUrl: thumb || localUrl,
        mediaType: isVid ? 'video/mp4' : ((file.type as any) || 'image/jpeg'),
        duration:
          isVid && analysis?.duration && analysis.duration > 0
            ? Math.max(selectedMaterial.duration, analysis.duration)
            : selectedMaterial.duration,
        resolution: analysis ? `${analysis.width}×${analysis.height}` : '320×240',
        width: analysis?.width || 320,
        height: analysis?.height || 240,
        codec: analysis?.codec || (isVid ? 'H.264 Baseline' : 'JPEG RGB565'),
        fps: isVid ? analysis?.fps ?? 18 : 0,
      });

      setVideoError(null);
      showToast(`Media "${file.name}" berhasil diperbarui`);
    } catch (err) {
      console.error('Failed to upload media from stage', err);
      showToast('Gagal memproses file media', '⚠️');
    }
  };

  const handleToggleTestVoice = () => {
    if (!selectedMaterial) return;
    if (isSpeaking && !isPlaying) {
      stopVoice();
      showToast('Uji suara dihentikan');
    } else if (isPlaying) {
      toggleMute();
    } else {
      showToast('Memutar suara pembacaan narasi...');
      audioService.speak(selectedMaterial.explanation, undefined, undefined, selectedMaterial.id);
    }
  };

  const toggleVideoAudio = () => {
    if (!selectedMaterial) return;
    const next = !selectedMaterial.isVideoAudioEnabled;
    updateMaterial(selectedMaterial.id, { isVideoAudioEnabled: next });
    showToast(
      next
        ? 'Suara asli video diaktifkan'
        : 'Suara asli video dibisukan (fokus suara narasi)',
      next ? '🔊' : '🔇'
    );
  };

  const toggleFitMode = () => {
    const next = fitMode === 'contain' ? 'cover' : 'contain';
    setFitMode(next);
    showToast(next === 'cover' ? 'Tampilan Penuh (Fill)' : 'Tampilan Proporsional (Fit)');
  };

  const toggleHoloFx = () => {
    setShowHoloFx((prev) => {
      const next = !prev;
      showToast(next ? 'Kisi proyeksi hologram aktif' : 'Mode layar standar');
      return next;
    });
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = Math.floor(secs % 60);
    return `${mins}:${remainder < 10 ? '0' : ''}${remainder}`;
  };

  const renderPointText = (point: string) => {
    const colonIdx = point.indexOf(':');
    if (colonIdx > 0 && colonIdx < 28) {
      const lead = point.slice(0, colonIdx + 1);
      const rest = point.slice(colonIdx + 1).trim();
      return (
        <>
          <strong className="tft-point-lead">{lead}</strong>{' '}
          <span>{rest}</span>
        </>
      );
    }
    return <span>{point}</span>;
  };

  const showActiveMaterial = Boolean(selectedMaterial && !isDisplayCleared);
  const activeVoiceName = audioService.getVoice();
  const duration = selectedMaterial?.duration || 25;
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const swapVariants = prefersReducedMotion
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
      }
    : {
        initial: { opacity: 0, y: 5, filter: 'blur(2px)' },
        animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
        exit: { opacity: 0, y: -4, filter: 'blur(2px)' },
      };

  const mobileTabs: Array<{ id: 'all' | 'video' | 'tft' | 'narration'; label: string }> = [
    { id: 'all', label: 'Semua (3)' },
    { id: 'video', label: '1. Visual' },
    { id: 'tft', label: '2. Teks TFT' },
    { id: 'narration', label: '3. Narasi' },
  ];

  return (
    <>
      <div className="card-widget stage-card" id="dualTftStage">
        {/* Hidden File Input for Direct Media Replacement */}
        <input
          ref={stageFileInputRef}
          type="file"
          accept="video/mp4,video/webm,image/jpeg,image/png,image/webp"
          style={{ display: 'none' }}
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              handleStageMediaUpload(e.target.files[0]);
              e.target.value = '';
            }
          }}
        />

        {/* Stage Header Row */}
        <div className="stage-header-row">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="card-widget-title truncate">Pratinjau 3 Output Perangkat</h2>

            <span
              className={`stage-status-badge ${
                isPlaying
                  ? 'status-live'
                  : isDisplayCleared
                  ? 'status-cleared'
                  : 'status-ready'
              }`}
            >
              <span className="status-dot" />
              <span>
                {isPlaying
                  ? 'Sedang Tayang'
                  : isDisplayCleared
                  ? 'Layar Bersih'
                  : 'Siap Tayang'}
              </span>
            </span>
          </div>

          {/* Right Header Quick Actions */}
          <div className="flex items-center gap-2">
            {selectedMaterial && (
              <button
                type="button"
                className="btn-stage-chip"
                onClick={replayMaterial}
                title="Ulangi tayangan materi dari awal"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Ulangi</span>
              </button>
            )}

            <button
              type="button"
              className="btn-stage-chip"
              onClick={clearDisplay}
              title="Bersihkan layar perangkat dan hentikan suara"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Bersihkan Layar</span>
            </button>
          </div>
        </div>

        {/* Mobile Subview Segmented Bar (< 768px) */}
        <div className="mobile-subview-group md:hidden" role="tablist" aria-label="Filter Kotak Output">
          {mobileTabs.map((tab) => {
            const isActive = mobileSubView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`mobile-subview-btn ${isActive ? 'active' : ''}`}
                onClick={() => setMobileSubView(tab.id)}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobileStageSubPill"
                    className="mobile-subview-pill-bg"
                    transition={{ type: 'spring', bounce: 0.15, duration: 0.35 }}
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* ====================================================================
            3-OUTPUT BENTO GRID:
            Top Row: [1. Visual Hologram TFT-1] + [2. Teks Ringkasan TFT-2]
            Bottom Row: [3. Naskah Suara Narasi (Dibacakan Speaker)]
            ==================================================================== */}
        <div className="stage-three-box-grid">
          <div className="stage-top-tft-row">
            {/* ================================================================
                KOTAK 1: VISUAL HOLOGRAM (TFT UTAMA)
                ================================================================ */}
            <div
              className={`tft-box box-visual ${
                mobileSubView !== 'all' && mobileSubView !== 'video'
                  ? 'hidden md:flex'
                  : 'flex'
              }`}
            >
              <div className="hud-corner hud-tl" />
              <div className="hud-corner hud-tr" />
              <div className="hud-corner hud-bl" />
              <div className="hud-corner hud-br" />

              {/* Box 1 Header */}
              <div className="tft-header-bar">
                <div className="tft-screen-label">
                  <span className="box-num-badge">1</span>
                  <Tv className="w-3.5 h-3.5 text-teal-400 flex-shrink-0" />
                  <span className="truncate">
                    Visual Hologram<span className="hidden xl:inline"> (TFT-1)</span>
                  </span>
                </div>

                {showActiveMaterial && (
                  <div className="tft-header-controls">
                    <button
                      type="button"
                      className="holo-action-pill"
                      onClick={() => stageFileInputRef.current?.click()}
                      title="Ganti file video atau gambar untuk materi ini"
                    >
                      <Upload className="w-3 h-3" />
                      <span className="hidden xl:inline">Media</span>
                    </button>

                    <button
                      type="button"
                      className={`holo-action-pill ${fitMode === 'cover' ? 'active' : ''}`}
                      onClick={toggleFitMode}
                      title={
                        fitMode === 'contain'
                          ? 'Ubah ke tampilan penuh (Fill)'
                          : 'Ubah ke tampilan proporsional (Fit)'
                      }
                    >
                      {fitMode === 'contain' ? (
                        <>
                          <Crop className="w-3 h-3" />
                          <span className="hidden sm:inline">Fit</span>
                        </>
                      ) : (
                        <>
                          <Expand className="w-3 h-3" />
                          <span className="hidden sm:inline">Penuh</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      className={`holo-action-pill ${showHoloFx ? 'active' : ''}`}
                      onClick={toggleHoloFx}
                      title="Tampilkan atau sembunyikan kisi bantu proyeksi hologram"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span className="hidden xl:inline">
                        {showHoloFx ? 'Proyeksi' : 'Standar'}
                      </span>
                    </button>

                    <button
                      type="button"
                      className="holo-action-pill"
                      onClick={() => setIsFullscreen(true)}
                      title="Perbesar ke layar penuh"
                    >
                      <Maximize2 className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              {/* Box 1 Body */}
              <div
                className="tft-hologram-screen"
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
              >
                {showHoloFx && <div className="holo-prism-grid" />}
                {showHoloFx && <div className="holo-beam-cone" />}

                <AnimatePresence mode="popLayout" initial={false}>
                  {showActiveMaterial && selectedMaterial ? (
                    <motion.div
                      key={selectedMaterial.id}
                      variants={swapVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      transition={{ duration: 0.22, ease: EASE_OUT }}
                      className="holo-video-surface"
                    >
                      {hasActualVideo ? (
                        <video
                          ref={videoRef}
                          src={selectedMaterial.mediaUrl}
                          poster={selectedMaterial.thumbnailUrl || undefined}
                          preload="auto"
                          className={`holo-video-element ${
                            fitMode === 'cover' ? 'fit-cover' : 'fit-contain'
                          } ${showHoloFx ? 'fx-active' : ''}`}
                          autoPlay={isPlaying}
                          loop={isPlaying}
                          muted={!selectedMaterial?.isVideoAudioEnabled || isMuted}
                          playsInline
                          onClick={togglePlayPause}
                          onLoadedData={handleLoadedData}
                          onLoadedMetadata={handleLoadedMetadata}
                          onError={handleVideoError}
                          onEnded={handleVideoEnded}
                        />
                      ) : (
                        <img
                          src={selectedMaterial.mediaUrl || selectedMaterial.thumbnailUrl}
                          alt={selectedMaterial.title}
                          onClick={togglePlayPause}
                          className={`holo-image-element ${
                            fitMode === 'cover' ? 'fit-cover' : 'fit-contain'
                          } ${showHoloFx ? 'fx-active' : ''} ${
                            isPlaying ? 'is-broadcasting' : ''
                          }`}
                          id="tftHoloVisual"
                        />
                      )}

                      {hasActualVideo && isVideoLoading && !videoError && (
                        <div className="holo-loading-overlay">
                          <div className="w-7 h-7 rounded-full border-2 border-teal-400 border-t-transparent animate-spin" />
                        </div>
                      )}

                      {showHoloFx && !videoError && <div className="holo-scanline" />}
                      {showHoloFx && <div className="holo-projector-flare" />}

                      {!isPlaying && !videoError && (
                        <div
                          className="holo-play-center-btn"
                          onClick={togglePlayPause}
                          title="Klik untuk menayangkan materi"
                        >
                          <div className="holo-play-center-circle">
                            <Play className="w-5 h-5 fill-current text-slate-950 ml-0.5 stroke-[0]" />
                          </div>
                        </div>
                      )}

                      {!videoError && (
                        <div
                          className={`holo-video-bar ${
                            isHovered || !isPlaying ? 'is-visible' : ''
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              className="holo-bar-icon-btn"
                              onClick={togglePlayPause}
                              title={isPlaying ? 'Jeda' : 'Tampilkan'}
                            >
                              {isPlaying ? (
                                <Pause className="w-3.5 h-3.5 fill-current stroke-[0]" />
                              ) : (
                                <Play className="w-3.5 h-3.5 fill-current stroke-[0]" />
                              )}
                            </button>

                            <span className="text-[11px] tabular-nums font-semibold text-teal-200">
                              {formatTime(currentTime)} / {formatTime(duration)}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="holo-tft-badge">
                              {hasActualVideo ? 'MP4' : 'Visual'} •{' '}
                              {selectedMaterial.resolution || '320×240'}
                            </span>

                            <button
                              type="button"
                              className="holo-bar-icon-btn"
                              onClick={() => setIsFullscreen(true)}
                              title="Layar Penuh"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {videoError && (
                        <div className="holo-error-overlay">
                          <AlertTriangle className="w-7 h-7 text-amber-400 mb-1.5" />
                          <div className="text-xs font-bold text-white mb-1">
                            Media Tidak Dapat Ditampilkan
                          </div>
                          <p className="text-[11px] text-slate-300 max-w-xs mb-2.5">
                            {videoError}
                          </p>
                          <button
                            type="button"
                            className="btn-standby-resume"
                            onClick={() => stageFileInputRef.current?.click()}
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>Pilih Media Baru</span>
                          </button>
                        </div>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div
                      key="standby-visual"
                      variants={swapVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      transition={{ duration: 0.2, ease: EASE_OUT }}
                      className="tft-standby-state"
                    >
                      <div className="tft-standby-icon">
                        <Film className="w-5 h-5 text-teal-400/80" />
                      </div>
                      <div className="tft-standby-title">
                        {isDisplayCleared ? 'Layar Hologram Dibersihkan' : 'Layar Hologram Siaga'}
                      </div>
                      <p className="tft-standby-desc">
                        {selectedMaterial
                          ? `Siap menayangkan "${selectedMaterial.title}".`
                          : 'Pilih materi dari daftar di kiri.'}
                      </p>
                      {selectedMaterial && (
                        <button
                          type="button"
                          className="btn-standby-resume"
                          onClick={togglePlayPause}
                        >
                          <Play className="w-3 h-3 fill-current stroke-[0]" />
                          <span>Tampilkan</span>
                        </button>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* ================================================================
                KOTAK 2: TEKS RINGKASAN LAYAR TFT-2 (POIN INTI TERSTRUKTUR)
                ================================================================ */}
            <div
              className={`tft-box box-tft-summary ${
                mobileSubView !== 'all' && mobileSubView !== 'tft'
                  ? 'hidden md:flex'
                  : 'flex'
              }`}
            >
              <div className="hud-corner hud-tl" />
              <div className="hud-corner hud-tr" />
              <div className="hud-corner hud-bl" />
              <div className="hud-corner hud-br" />

              {/* Box 2 Header */}
              <div className="tft-header-bar">
                <div className="tft-screen-label">
                  <span className="box-num-badge">2</span>
                  <ListChecks className="w-3.5 h-3.5 text-teal-300 flex-shrink-0" />
                  <span className="truncate">
                    Teks Layar TFT-2<span className="hidden xl:inline"> (Ringkasan)</span>
                  </span>
                </div>

                <div className="tft-header-controls">
                  {selectedMaterial && (
                    <button
                      type="button"
                      className="holo-action-pill"
                      onClick={() => openEditModal(selectedMaterial)}
                      title="Edit poin ringkasan TFT-2"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span className="hidden xl:inline">Edit Poin</span>
                    </button>
                  )}

                  <div className="tft-fontsize-group" role="group" aria-label="Ukuran Teks TFT">
                    {(['sm', 'md', 'lg'] as const).map((sz, i) => {
                      const active = tftFontSize === sz;
                      const label = i === 0 ? 'A-' : i === 1 ? 'A' : 'A+';
                      return (
                        <button
                          key={sz}
                          type="button"
                          className={`tft-fontsize-btn ${active ? 'active' : ''}`}
                          onClick={() => setTftFontSize(sz)}
                          title={`Ukuran teks TFT ${sz}`}
                        >
                          {active && (
                            <motion.span
                              layoutId="tftFontActivePill"
                              className="tft-fontsize-pill-bg"
                              transition={{ type: 'spring', bounce: 0.15, duration: 0.3 }}
                            />
                          )}
                          <span className="relative z-10">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Box 2 Body: Hardware LCD Structured Summary Simulation */}
              <div className="tft-summary-screen">
                <AnimatePresence mode="popLayout" initial={false}>
                  {showActiveMaterial && selectedMaterial ? (
                    <motion.div
                      key={selectedMaterial.id}
                      variants={swapVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      transition={{ duration: 0.22, ease: EASE_OUT }}
                      className="tft-summary-inner"
                    >
                      <div className="tft-summary-scroll">
                        {/* Compact Hardware LCD Title Header */}
                        <div className="tft-lcd-top-band">
                          <span className="tft-category-eyebrow">
                            {selectedMaterial.category}
                          </span>
                          <span className="tft-lcd-point-count">
                            {tftPoints.length} Poin Inti
                          </span>
                        </div>

                        <h3 className="tft-lcd-title" id="tftTitle">
                          {selectedMaterial.title}
                        </h3>

                        {/* Structured Point-by-Point Summary List */}
                        <ol className={`tft-points-list size-${tftFontSize}`} id="tftSummaryList">
                          {tftPoints.map((pt, idx) => {
                            const isPointActive = isPlaying && idx === activePointIndex;
                            return (
                              <li
                                key={idx}
                                className={`tft-point-item ${
                                  isPointActive ? 'is-active-point' : ''
                                }`}
                              >
                                {isPointActive && (
                                  <motion.span
                                    layoutId="activeTftPointBar"
                                    className="tft-point-active-bar"
                                    transition={{ type: 'spring', bounce: 0.15, duration: 0.35 }}
                                  />
                                )}
                                <span className="tft-point-index">
                                  {String(idx + 1).padStart(2, '0')}
                                </span>
                                <span className="tft-point-body">{renderPointText(pt)}</span>
                              </li>
                            );
                          })}
                        </ol>
                      </div>

                      {/* Hardware TFT Capacity Footer */}
                      <div className="tft-lcd-status-bar">
                        <span className="flex items-center gap-1.5">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              tftTotalChars <= 300 ? 'bg-emerald-400' : 'bg-amber-400'
                            }`}
                          />
                          <span>
                            Format Ringkas TFT • {tftTotalChars} karakter
                          </span>
                        </span>
                        <span className="text-teal-300/90 font-semibold">
                          {tftTotalChars <= 300 ? 'Muat Optimal' : 'Padat'}
                        </span>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="standby-tft"
                      variants={swapVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      transition={{ duration: 0.2, ease: EASE_OUT }}
                      className="tft-standby-state"
                    >
                      <div className="tft-standby-icon">
                        <ListChecks className="w-5 h-5 text-teal-400/80" />
                      </div>
                      <div className="tft-standby-title">
                        {isDisplayCleared ? 'Layar TFT-2 Dibersihkan' : 'Layar TFT-2 Siaga'}
                      </div>
                      <p className="tft-standby-desc">
                        Menampilkan poin-poin inti ringkas yang pas dengan ukuran layar TFT perangkat.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* ==================================================================
              KOTAK 3: TEKS NASKAH SUARA NARASI (DIBACAKAN SPEAKER)
              ================================================================== */}
          <div
            className={`narration-script-box ${
              (isPlaying || isSpeaking) && !isMuted ? 'is-speaking-live' : ''
            } ${
              mobileSubView !== 'all' && mobileSubView !== 'narration'
                ? 'hidden md:flex'
                : 'flex'
            }`}
            id="narrationScriptBox"
          >
            {/* Box 3 Header */}
            <div className="narration-box-header">
              <div className="tft-screen-label">
                <span className="box-num-badge badge-voice">3</span>
                {isMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                ) : (
                  <Volume2
                    className={`w-3.5 h-3.5 flex-shrink-0 ${
                      isPlaying || isSpeaking
                        ? 'text-teal-300 animate-pulse'
                        : 'text-teal-400'
                    }`}
                  />
                )}
                <span className="truncate">
                  Teks Narasi Suara<span className="hidden xl:inline"> (Dibacakan Speaker)</span>
                </span>

                {(isPlaying || isSpeaking) && !isMuted && (
                  <div className="mini-equalizer ml-1 flex-shrink-0" title="Sedang Dibacakan">
                    <span className="eq-bar eq-bar-1" />
                    <span className="eq-bar eq-bar-2" />
                    <span className="eq-bar eq-bar-3" />
                  </div>
                )}
              </div>

              <div className="narration-header-actions">
                <button
                  type="button"
                  className="holo-action-pill"
                  onClick={openGeminiModal}
                  title="Pilih karakter suara narator"
                >
                  <Mic className="w-3 h-3 text-teal-300" />
                  <span>
                    <span className="hidden sm:inline">Suara: </span>
                    {activeVoiceName}
                  </span>
                </button>

                {selectedMaterial && (
                  <>
                    <button
                      type="button"
                      className="holo-action-pill hidden lg:inline-flex"
                      onClick={() => openEditModal(selectedMaterial)}
                      title="Edit naskah suara narasi"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span>Edit Naskah</span>
                    </button>

                    <button
                      type="button"
                      className="btn-tft-voice-test"
                      onClick={handleToggleTestVoice}
                      title={
                        isSpeaking && !isPlaying
                          ? 'Hentikan pratinjau suara'
                          : 'Dengarkan pembacaan naskah narasi'
                      }
                    >
                      {isSpeaking && !isPlaying
                        ? 'Berhenti'
                        : isPlaying
                        ? isMuted
                          ? 'Suarakan'
                          : 'Bisukan'
                        : 'Dengarkan'}
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Box 3 Body: Full Spoken Narration Script with Live Sentence Highlight */}
            <div className="narration-box-body">
              <AnimatePresence mode="popLayout" initial={false}>
                {showActiveMaterial && selectedMaterial ? (
                  <motion.div
                    key={selectedMaterial.id}
                    variants={swapVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    transition={{ duration: 0.22, ease: EASE_OUT }}
                    className="narration-script-content"
                    id="tftExplanation"
                  >
                    {narrationSentences.map((sentence, idx) => {
                      const isCurrentSentence = isPlaying && idx === activeSentenceIndex;
                      return (
                        <span
                          key={idx}
                          className={`narration-sentence ${
                            isCurrentSentence ? 'active-sentence' : ''
                          }`}
                        >
                          {sentence}{' '}
                        </span>
                      );
                    })}
                  </motion.div>
                ) : (
                  <motion.div
                    key="standby-narration"
                    variants={swapVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    transition={{ duration: 0.2, ease: EASE_OUT }}
                    className="narration-standby-text"
                  >
                    {isDisplayCleared
                      ? 'Penayangan dan pembacaan naskah suara dihentikan sementara.'
                      : 'Naskah lengkap yang akan dibacakan secara otomatis melalui speaker perangkat saat materi ditampilkan.'}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Live Reading Progress Hairline at bottom of Box 3 */}
            <div className="narration-progress-line">
              <div
                className="narration-progress-fill"
                style={{ width: isPlaying ? `${progressPct}%` : '0%' }}
              />
            </div>
          </div>
        </div>

        {/* Stage Footer Control Bar */}
        <div className="stage-footer-bar">
          <div className="stage-footer-info">
            <div className="stage-footer-title">
              {selectedMaterial ? selectedMaterial.title : 'Belum ada materi terpilih'}
            </div>
            <div className="stage-footer-meta">
              <span className="stage-meta-category">
                {selectedMaterial ? selectedMaterial.category : 'Edukasi'}
              </span>
              {selectedMaterial && (
                <>
                  <span>•</span>
                  <span>{hasActualVideo ? 'Video MP4' : 'Gambar Visual'}</span>
                  <span>•</span>
                  <span>{tftPoints.length} Poin TFT</span>
                  <span>•</span>
                  <span className="tabular-nums">~{selectedMaterial.duration} dtk</span>
                  {hasActualVideo && (
                    <>
                      <span className="hidden sm:inline">•</span>
                      <button
                        type="button"
                        className="stage-video-audio-toggle"
                        onClick={toggleVideoAudio}
                        title="Atur apakah suara asli file video ikut diputar atau dibisukan"
                      >
                        {selectedMaterial.isVideoAudioEnabled
                          ? '🔊 Audio Video: Aktif'
                          : '🔇 Audio Video: Mute'}
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="stage-footer-actions">
            {selectedMaterial && (
              <button
                type="button"
                className="btn-stage-secondary"
                onClick={handleToggleTestVoice}
                title={
                  isSpeaking && !isPlaying
                    ? 'Hentikan pembacaan suara'
                    : 'Dengarkan pembacaan naskah narasi'
                }
              >
                {isSpeaking && !isPlaying ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Stop Suara</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Uji Suara</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              className={`btn-stage-primary ${isPlaying ? 'is-playing' : ''}`}
              onClick={togglePlayPause}
              disabled={!selectedMaterial}
              title={
                isPlaying
                  ? 'Jeda penayangan materi di perangkat'
                  : 'Tampilkan visual, poin TFT, & suarakan narasi'
              }
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4 fill-current stroke-[0]" />
                  <span>Jeda Tayangan</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current ml-0.5 stroke-[0]" />
                  <span>Tampilkan</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Fullscreen Presentation Modal with Smooth Enter/Exit */}
      <AnimatePresence>
        {isFullscreen && selectedMaterial && (
          <motion.div
            key="holo-theater-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="holo-theater-modal"
            onClick={() => setIsFullscreen(false)}
          >
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { scale: 0.97, opacity: 0 }}
              transition={{ type: 'spring', bounce: 0.1, duration: 0.32 }}
              className="holo-theater-dialog"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="holo-theater-header">
                <div className="flex items-center gap-2.5">
                  <Tv className="w-4 h-4 text-teal-300" />
                  <span className="text-sm font-bold text-white">
                    {selectedMaterial.title}
                  </span>
                  <span className="holo-tft-badge">
                    {selectedMaterial.category} • {selectedMaterial.resolution || '320×240'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className={`holo-action-pill ${fitMode === 'cover' ? 'active' : ''}`}
                    onClick={toggleFitMode}
                  >
                    {fitMode === 'contain' ? (
                      <>
                        <Crop className="w-3.5 h-3.5" />
                        <span>Fit</span>
                      </>
                    ) : (
                      <>
                        <Expand className="w-3.5 h-3.5" />
                        <span>Penuh</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    className={`holo-action-pill ${showHoloFx ? 'active' : ''}`}
                    onClick={toggleHoloFx}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{showHoloFx ? 'Proyeksi' : 'Standar'}</span>
                  </button>

                  <button
                    type="button"
                    className="holo-theater-close"
                    onClick={() => setIsFullscreen(false)}
                    title="Tutup Layar Penuh (Esc)"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="holo-theater-body">
                {showHoloFx && <div className="holo-prism-grid" />}
                {showHoloFx && <div className="holo-beam-cone" />}
                {showHoloFx && <div className="holo-projector-flare" />}

                {hasActualVideo && !videoError ? (
                  <video
                    ref={fullscreenVideoRef}
                    src={selectedMaterial.mediaUrl}
                    poster={selectedMaterial.thumbnailUrl || undefined}
                    preload="auto"
                    className={`w-full h-full ${
                      fitMode === 'cover' ? 'object-cover' : 'object-contain'
                    }`}
                    autoPlay={isPlaying}
                    loop={isPlaying}
                    muted={!selectedMaterial?.isVideoAudioEnabled || isMuted}
                    playsInline
                    onClick={togglePlayPause}
                    onEnded={handleVideoEnded}
                  />
                ) : (
                  <img
                    src={selectedMaterial.mediaUrl || selectedMaterial.thumbnailUrl}
                    alt={selectedMaterial.title}
                    onClick={togglePlayPause}
                    className={`w-full h-full ${
                      fitMode === 'cover' ? 'object-cover' : 'object-contain'
                    } p-6`}
                  />
                )}

                {showHoloFx && <div className="holo-scanline" />}
              </div>

              <div className="holo-theater-footer">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    className="btn-stage-primary"
                    onClick={togglePlayPause}
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-4 h-4 fill-current stroke-[0]" />
                        <span>Jeda</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-current ml-0.5 stroke-[0]" />
                        <span>Tampilkan</span>
                      </>
                    )}
                  </button>
                  <span className="tabular-nums font-semibold text-teal-300 text-xs">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </span>
                </div>

                <div className="text-xs text-slate-300 hidden sm:block max-w-xl truncate">
                  {tftPoints[activePointIndex >= 0 ? activePointIndex : 0] ||
                    selectedMaterial.explanation}
                </div>

                <button
                  type="button"
                  className="holo-action-pill"
                  onClick={() => setIsFullscreen(false)}
                >
                  Keluar Layar Penuh
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
