import React from 'react';
import { useHolo } from '../context/HoloContext';
import { Search, Bell, Plus, X, SlidersHorizontal, Wifi } from 'lucide-react';

export const Header: React.FC = () => {
  const {
    searchQuery,
    setSearchQuery,
    openCreateModal,
    openFirebaseModal,
    toggleNotifPopover,
    toggleUserMenuPopover,
    isNotifOpen,
    isUserMenuOpen,
    hardwareLogs,
    firebaseConfig,
    deviceTelemetry,
  } = useHolo();

  const isCloudReady = firebaseConfig.isConfigured;
  const isEspOnline = isCloudReady && deviceTelemetry.status !== 'offline';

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
          {searchQuery ? (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setSearchQuery('')}
              title="Bersihkan pencarian"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <span className="search-shortcut-badge hidden sm:inline-block">⌘K</span>
          )}
        </div>
      </div>

      {/* Header Actions */}
      <div className="header-actions" onClick={(e) => e.stopPropagation()}>
        {/* Live ESP32-S3 Connection Pill */}
        <button
          type="button"
          className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-full bg-slate-900/20 hover:bg-slate-900/30 border border-white/30 flex items-center gap-1.5 text-xs font-bold text-slate-900 transition-all cursor-pointer"
          onClick={openFirebaseModal}
          title={
            !isCloudReady
              ? 'Klik untuk menghubungkan ESP32-S3 via Firebase RTDB'
              : isEspOnline
              ? `ESP32-S3 Online (${deviceTelemetry.ipAddress || 'Wi-Fi'} • ${deviceTelemetry.latencyMs} ms)`
              : `Cloud aktif — menunggu ${firebaseConfig.deviceId} menyala`
          }
          id="headerDeviceStatusBtn"
        >
          <span
            className={`w-2 h-2 rounded-full flex-shrink-0 ${
              !isCloudReady
                ? 'bg-teal-600'
                : isEspOnline
                ? 'bg-emerald-500 animate-pulse'
                : 'bg-amber-500'
            }`}
          />
          <Wifi className="w-3.5 h-3.5 text-teal-900 hidden sm:block" />
          <span className="hidden md:inline">
            {!isCloudReady
              ? 'Hubungkan ESP32'
              : isEspOnline
              ? 'ESP32 Online'
              : 'ESP32 Offline'}
          </span>
        </button>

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
