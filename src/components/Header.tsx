import React from 'react';
import { useHolo } from '../context/HoloContext';
import { Search, Bell, Plus, X, SlidersHorizontal } from 'lucide-react';

export const Header: React.FC = () => {
  const {
    searchQuery,
    setSearchQuery,
    openCreateModal,
    toggleNotifPopover,
    toggleUserMenuPopover,
    isNotifOpen,
    isUserMenuOpen,
    hardwareLogs,
  } = useHolo();

  return (
    <header className="header-bar">
      {/* Brand Identity */}
      <div className="header-title-wrap">
        <div className="flex items-center gap-2.5">
          <h1 className="header-title" id="pageTitle">
            HOLO<span className="header-title-accent">LEARN</span>
          </h1>
        </div>
        <span className="header-subtitle hidden lg:block">
          Pengelolaan Materi Pembelajaran &amp; Kontrol Proyeksi Hologram
        </span>
      </div>

      {/* Inset Tactile Search Input */}
      <div className="search-container">
        <div className="search-input-wrap">
          <Search className="search-icon" />
          <input
            type="text"
            className="search-input"
            id="materialSearchInput"
            placeholder="Cari materi..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoComplete="off"
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setSearchQuery('')}
              title="Bersihkan pencarian"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Header Actions */}
      <div className="header-actions" onClick={(e) => e.stopPropagation()}>
        {/* Primary Action Button: Tambah Materi */}
        <button
          type="button"
          className="btn-header-create"
          onClick={openCreateModal}
          title="Tambah Materi Pembelajaran Baru"
          id="btnHeaderCreate"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Tambah Materi</span>
        </button>

        {/* Activity Log / Notification Bell */}
        <button
          type="button"
          className={`btn-convex-icon ${isNotifOpen ? 'active-icon-btn' : ''}`}
          id="notifBellBtn"
          title="Riwayat Aktivitas"
          onClick={(e) => {
            e.stopPropagation();
            toggleNotifPopover();
          }}
        >
          <Bell className="w-4 h-4 stroke-[2]" />
          {hardwareLogs.length > 0 && <span className="notification-badge" />}
        </button>

        {/* Settings & Voice / Device Configuration */}
        <button
          type="button"
          className={`btn-convex-icon ${isUserMenuOpen ? 'active-icon-btn' : ''}`}
          id="userMenuBtn"
          title="Pengaturan Suara & Perangkat"
          onClick={(e) => {
            e.stopPropagation();
            toggleUserMenuPopover();
          }}
        >
          <SlidersHorizontal className="w-4 h-4 stroke-[2]" />
        </button>
      </div>
    </header>
  );
};
