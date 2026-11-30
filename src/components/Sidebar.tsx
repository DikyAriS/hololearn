import React from 'react';
import { useHolo } from '../context/HoloContext';
import {
  LayoutDashboard,
  Layers,
  Tv,
  Sparkles,
  History,
  CheckCircle2
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const {
    materials,
    toggleNotifPopover,
    toggleUserMenuPopover,
    pingDevice
  } = useHolo();

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <aside className="sidebar-dock" aria-label="Sidebar Navigation">
      <div className="sidebar">
        {/* User Profile Top */}
        <div className="sidebar-profile">
          <div
            className="avatar-frame"
            id="sidebarAvatarBtn"
            title="Profil Pengajar"
            onClick={toggleUserMenuPopover}
          >
            <img src="assets/avatar_perfect.png" alt="Avatar Pengajar" />
            <span
              className="online-status-dot"
              title="Perangkat Hologram Siap Digunakan"
            />
          </div>
          <h2 className="user-greeting">Prof. Dr. Hendra</h2>
          <span className="user-subrole">Dosen & Pengajar Edukasi</span>
        </div>

        {/* Navigation Menu */}
        <nav className="sidebar-nav">
          <a
            className="nav-item active"
            href="#dashboard"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <LayoutDashboard className="w-5 h-5 text-current" />
            <span>Studio Utama</span>
            <span className="nav-badge-pill">Live</span>
          </a>

          <a
            className="nav-item"
            href="#materials"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('catalogSection');
            }}
          >
            <Layers className="w-5 h-5 text-current" />
            <span>Bank Materi</span>
            <span className="nav-badge-pill" id="badgeTotalMaterials">
              {materials.length}
            </span>
          </a>

          <a
            className="nav-item"
            href="#simulator"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('dualTftWidget');
            }}
          >
            <Tv className="w-5 h-5 text-current" />
            <span>Dual-TFT Layar</span>
          </a>

          <a
            className="nav-item"
            href="#sync"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('outputSyncWidget');
            }}
          >
            <Sparkles className="w-5 h-5 text-current" />
            <span>Integrasi 3 Output</span>
          </a>

          <a
            className="nav-item"
            href="#logs"
            onClick={(e) => {
              e.preventDefault();
              toggleNotifPopover();
            }}
          >
            <History className="w-5 h-5 text-current" />
            <span>Riwayat Tayangan</span>
          </a>
        </nav>

        {/* User-friendly Hologram Device Ready Card */}
        <div className="sidebar-premium-card">
          <div className="crown-icon-wrapper">
            <CheckCircle2 className="w-5 h-5 text-teal-300" />
          </div>
          <div className="premium-title">Alat Hologram Edukasi</div>
          <p className="premium-desc">
            Visual Hologram, Teks Penjelasan, & Narasi Suara Siap Digunakan
          </p>
          <button
            type="button"
            className="btn-upgrade flex items-center justify-center gap-1.5"
            onClick={pingDevice}
            title="Uji kesiapan koneksi alat hologram"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Status: Perangkat Siap</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
