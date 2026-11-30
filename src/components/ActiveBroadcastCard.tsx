import React from 'react';
import { useHolo } from '../context/HoloContext';
import { Play, Pause, Eraser } from 'lucide-react';

export const ActiveBroadcastCard: React.FC = () => {
  const {
    selectedMaterial,
    isPlaying,
    togglePlayPause,
    clearDisplay
  } = useHolo();

  return (
    <div className="card-widget">
      <div className="card-header-row">
        <h3 className="card-widget-title">Materi Sedang Ditampilkan</h3>
        <button
          type="button"
          className="btn-see-all flex items-center gap-1"
          id="btnDeviceActionClear"
          onClick={clearDisplay}
          title="Kosongkan kedua layar dan hentikan speaker"
        >
          <Eraser className="w-3 h-3" />
          <span>Bersihkan Layar</span>
        </button>
      </div>

      <div className="daily-mix-card-body" id="currentBroadcastCard">
        <img
          src={
            selectedMaterial?.thumbnailUrl ||
            selectedMaterial?.mediaUrl ||
            'assets/thumb_solarsystem.svg'
          }
          alt="Sedang Tayang"
          className="daily-mix-bg-img"
          id="broadcastBgImg"
        />

        <div className="daily-mix-overlay">
          <div className="daily-mix-meta">
            <div className="live-badge-pulse">
              <span className="dot" />
              <span>
                {isPlaying ? 'SEDANG TAYANG DI ALAT HOLOGRAM' : 'STANDBY (SIAP TAYANG)'}
              </span>
            </div>

            <span className="daily-mix-name" id="broadcastTitle">
              {selectedMaterial
                ? selectedMaterial.title
                : 'Belum Ada Materi Terpilih'}
            </span>

            <span className="daily-mix-sub" id="broadcastSubtitle">
              {selectedMaterial
                ? `Visual Hologram • Teks Penjelasan • Speaker: ${
                    isPlaying ? 'Membacakan Narasi' : 'Standby'
                  }`
                : 'Pilih materi pembelajaran dari daftar untuk memulai tayangan'}
            </span>
          </div>

          <button
            type="button"
            className="daily-mix-floating-play flex items-center justify-center"
            id="broadcastToggleBtn"
            title={isPlaying ? 'Jeda Penayangan' : 'Mulai Tampilkan'}
            onClick={togglePlayPause}
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-current text-white" />
            ) : (
              <Play className="w-5 h-5 fill-current text-white ml-0.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
