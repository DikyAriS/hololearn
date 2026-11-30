import React from 'react';
import { useHolo } from '../context/HoloContext';
import { Layers, Tv, FileText, Volume2 } from 'lucide-react';

export const StatsGrid: React.FC = () => {
  const { materials, selectedMaterial, isPlaying, isMuted } = useHolo();

  return (
    <section className="stats-grid">
      {/* Card 1: Total Materi */}
      <div className="stat-card" data-stat="materials" id="statCardMaterials">
        <div className="stat-icon-wrapper">
          <Layers className="w-5 h-5 text-teal-300" />
        </div>
        <span className="stat-label">Total Materi Edukasi</span>
        <span className="stat-value" id="counterMaterials">
          {materials.length}
        </span>
        <span className="stat-trend positive">
          {materials.length} topik pembelajaran siap tayang
        </span>
      </div>

      {/* Card 2: Layar Hologram */}
      <div className="stat-card" data-stat="hologram" id="statCardHolo">
        <div className="stat-icon-wrapper">
          <Tv className="w-5 h-5 text-teal-400" />
        </div>
        <span className="stat-label">Layar Hologram</span>
        <span className="stat-value" id="counterHolo">
          {isPlaying ? 'Menayangkan' : 'Standby'}
        </span>
        <span className="stat-trend online">
          {selectedMaterial?.mediaType.includes('video')
            ? 'Video Visual Aktif'
            : 'Gambar Visual Hologram'}
        </span>
      </div>

      {/* Card 3: Layar Teks Penjelasan */}
      <div className="stat-card card-frost" data-stat="displays" id="statCardDisplays">
        <div className="stat-icon-wrapper">
          <FileText className="w-5 h-5 text-teal-200" />
        </div>
        <span className="stat-label">Layar Teks Penjelasan</span>
        <span className="stat-value" id="counterDisplays">
          {isPlaying ? 'Teks Aktif' : 'Siap Tampil'}
        </span>
        <span className="stat-trend positive">
          Sinkron dengan visual hologram
        </span>
      </div>

      {/* Card 4: Audio Narasi Speaker */}
      <div className="stat-card" data-stat="audio" id="statCardAudio">
        <div className="stat-icon-wrapper">
          <Volume2 className="w-5 h-5 text-purple-300" />
        </div>
        <span className="stat-label">Speaker Narasi Otomatis</span>
        <span className="stat-value" id="counterAudio">
          {isPlaying && !isMuted ? 'Membacakan' : 'Standby'}
        </span>
        <span className="stat-trend">
          {isMuted ? 'Speaker Dimatikan' : 'Otomatis membacakan teks materi'}
        </span>
      </div>
    </section>
  );
};
