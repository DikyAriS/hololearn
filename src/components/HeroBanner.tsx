import React, { useMemo } from 'react';
import { useHolo } from '../context/HoloContext';
import { Plus, Play } from 'lucide-react';

export const HeroBanner: React.FC = () => {
  const {
    openCreateModal,
    playMaterial,
    selectedMaterial
  } = useHolo();

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 4 && hour < 11) return 'Selamat Pagi, Prof. Hendra!';
    if (hour >= 11 && hour < 15) return 'Selamat Siang, Prof. Hendra!';
    if (hour >= 15 && hour < 18) return 'Selamat Sore, Prof. Hendra!';
    return 'Selamat Malam, Prof. Hendra!';
  }, []);

  return (
    <section className="hero-shelf-card">
      {/* Floating animated holographic ambient glyphs */}
      <span className="musical-note note-1">✦</span>
      <span className="musical-note note-2">◈</span>
      <span className="musical-note note-3">⚛</span>

      {/* Hologram Projector Apparatus on Shelf */}
      <div className="hero-holo-container">
        <img
          src="assets/holo_projector_shelf.svg"
          alt="Hologram Projector Apparatus"
          className="hero-holo-img"
        />
      </div>

      {/* Hero Content / Greeting */}
      <div className="hero-content">
        <div className="hero-status-pill mb-2">
          <span className="pulse-dot" />
          <span>
            Studio Pembelajaran Interaktif • Proyeksi Hologram & Suara Narasi
          </span>
        </div>

        <h2 className="hero-greeting" id="timeGreeting">
          {greeting}
        </h2>

        <p className="hero-subtext">
          Unggah gambar atau video materi untuk <strong>Layar Hologram</strong>, tulis penjelasan untuk <strong>Layar Teks</strong>, dan suara narasi akan membacakan materi secara otomatis saat ditayangkan.
        </p>

        <div className="hero-actions-row">
          <button
            type="button"
            className="btn-play-hero flex items-center gap-2"
            id="openCreateModalBtn"
            onClick={openCreateModal}
          >
            <Plus className="w-4 h-4" />
            <span>Unggah Materi Baru</span>
          </button>

          <button
            type="button"
            className="btn-secondary-hero flex items-center gap-2"
            id="heroCastBtn"
            onClick={() => playMaterial(selectedMaterial || undefined)}
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Tampilkan Sekarang</span>
          </button>
        </div>
      </div>

      {/* Succulent Plant on right shelf */}
      <div className="hero-plant-container">
        <img
          src="assets/clean_plant_shelf.png"
          alt="Succulent Plant"
          className="hero-plant-img"
        />
      </div>
    </section>
  );
};
