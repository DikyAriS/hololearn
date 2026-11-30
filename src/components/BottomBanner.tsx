import React from 'react';
import { useHolo } from '../context/HoloContext';
import { Sparkles, Video } from 'lucide-react';

export const BottomBanner: React.FC = () => {
  const { openTranscoderModal } = useHolo();

  return (
    <section className="discover-banner">
      <div className="discover-left">
        <div className="discover-star-icon">
          <img src="assets/star_final.png" alt="3D Star" />
        </div>
        <div className="discover-text-wrap">
          <span className="discover-title flex items-center gap-1.5">
            <span>Pratinjau & Kesiapan Konten Pembelajaran</span>
            <Sparkles className="w-3.5 h-3.5 text-teal-300 inline" />
          </span>
          <span className="discover-subtitle">
            Pastikan video atau gambar dan teks penjelasan Anda siap tampil sempurna di layar hologram serta terdengar jelas melalui speaker sebelum mengajar.
          </span>
        </div>
      </div>

      <button
        type="button"
        className="btn-explore flex items-center gap-2"
        id="openTranscoderBtn"
        onClick={openTranscoderModal}
      >
        <Video className="w-4 h-4" />
        <span>Uji Pratinjau Materi</span>
      </button>
    </section>
  );
};
