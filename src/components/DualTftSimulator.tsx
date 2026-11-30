import React from 'react';
import { useHolo } from '../context/HoloContext';
import { Volume2, VolumeX, Eye, Sparkles } from 'lucide-react';

export const DualTftSimulator: React.FC = () => {
  const { selectedMaterial, isPlaying, isMuted, simMode, setSimMode } = useHolo();

  const toggleSimMode = () => {
    setSimMode(simMode === 'sync' ? 'local' : 'sync');
  };

  const hasActualVideo = Boolean(
    selectedMaterial &&
    !selectedMaterial.mediaUrl?.toLowerCase().endsWith('.svg') &&
    (selectedMaterial.mediaType?.startsWith('video') ||
      selectedMaterial.mediaUrl?.match(/\.(mp4|webm|ogg|mov)(\?.*)?$/i) ||
      selectedMaterial.mediaUrl?.startsWith('blob:') ||
      selectedMaterial.mediaUrl?.startsWith('data:video/'))
  );

  return (
    <div className="card-widget" id="dualTftWidget">
      <div className="card-header-row">
        <h3 className="card-widget-title flex items-center gap-2">
          <span className="live-dot" />
          <span>Pratinjau Live Layar Hologram & Teks</span>
        </h3>

        <button
          type="button"
          className="filter-pill-select"
          id="simModeToggleBtn"
          onClick={toggleSimMode}
          title="Ganti mode tampilan simulator"
        >
          <Eye className="w-3.5 h-3.5 mr-1 inline text-teal-300" />
          <span id="simModeLabel">
            {simMode === 'sync' ? 'Sinkron Alat Live' : 'Pratinjau Studio'}
          </span>
        </button>
      </div>

      {/* Dual TFT Screen Boxes */}
      <div className="dual-tft-wrap">
        {/* TFT-1 (Hologram Screen 320x240) */}
        <div className="tft-box">
          <div className="tft-header-bar flex justify-between items-center">
            <span className="tft-screen-label font-bold text-teal-300 flex items-center gap-1.5">
              <Sparkles className="w-3 h-3" />
              <span>TFT-1 • Layar Hologram Visual</span>
            </span>
            <span className="tft-screen-res">320 × 240</span>
          </div>

          <div className="tft-hologram-screen" id="tftHoloScreen">
            <div className="holo-prism-grid pointer-events-none" />
            <div className="holo-beam-cone pointer-events-none" />

            {/* Dynamic visual target */}
            {selectedMaterial ? (
              hasActualVideo ? (
                <div className="holo-video-surface">
                  <video
                    src={selectedMaterial.mediaUrl}
                    className="holo-video-element fit-contain fx-active"
                    autoPlay={isPlaying}
                    loop
                    muted={isMuted}
                    playsInline
                  />
                </div>
              ) : (
                <img
                  src={selectedMaterial.thumbnailUrl || selectedMaterial.mediaUrl}
                  alt={selectedMaterial.title}
                  className="holo-visual-target"
                  id="tftHoloVisual"
                />
              )
            ) : (
              <div className="text-xs text-slate-400 text-center p-4">
                Layar Hologram Standby
              </div>
            )}

            <div className="holo-scanline pointer-events-none" />
            <span className="tft-fps-overlay" id="tftFpsCounter">
              {selectedMaterial
                ? `${selectedMaterial.fps > 0 ? `${selectedMaterial.fps} FPS` : 'Image'} • ${
                    hasActualVideo ? 'Full Video' : selectedMaterial.codec
                  }`
                : 'Standby'}
            </span>
          </div>
        </div>

        {/* TFT-2 (Text Explanation Screen 320x240) */}
        <div className="tft-box">
          <div className="tft-header-bar flex justify-between items-center">
            <span className="tft-screen-label font-bold text-teal-200">
              TFT-2 • Layar Teks Penjelasan
            </span>
            <span className="tft-screen-res">LCD Panel</span>
          </div>

          <div className="tft-text-screen" id="tftTextScreen">
            <h4 className="tft-content-title" id="tftTitle">
              {selectedMaterial ? selectedMaterial.title : 'Layar Standby (Siap Menerima Materi)'}
            </h4>

            <p className="tft-content-body" id="tftExplanation">
              {selectedMaterial
                ? selectedMaterial.explanation
                : 'Belum ada materi aktif. Pilih materi dari katalog atau unggah materi baru untuk memulai presentasi edukasi.'}
            </p>

            {/* Speaker narration active indicator */}
            <div
              className={`tft-audio-playing-indicator transition-all duration-300 ${
                isPlaying && !isMuted ? 'bg-teal-500/20 border-teal-500/40 text-teal-200' : ''
              }`}
              id="tftAudioIndicator"
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
              ) : (
                <Volume2
                  className={`w-3.5 h-3.5 ${
                    isPlaying ? 'text-teal-300 animate-pulse' : 'text-slate-400'
                  }`}
                />
              )}
              <span id="tftAudioText" className="font-medium text-xs">
                {isPlaying
                  ? isMuted
                    ? 'Speaker dimatikan (narasi dijeda)'
                    : 'Speaker sedang membacakan teks ini otomatis...'
                  : 'Speaker otomatis membacakan teks saat ditayangkan'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
