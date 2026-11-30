import React, { useEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useHolo } from './context/HoloContext';
import { Header } from './components/Header';
import { MaterialCatalog } from './components/MaterialCatalog';
import { DualTftStage } from './components/DualTftStage';
import { PlayerDock } from './components/PlayerDock';
import { BookOpen, Tv } from 'lucide-react';

// Modals
import { CreateMaterialModal } from './components/modals/CreateMaterialModal';
import { EditMaterialModal } from './components/modals/EditMaterialModal';
import { DeleteConfirmModal } from './components/modals/DeleteConfirmModal';
import { GeminiTtsModal } from './components/modals/GeminiTtsModal';
import { FirebaseConfigModal } from './components/modals/FirebaseConfigModal';

// Popovers & Toast
import { NotificationsPopover } from './components/popovers/NotificationsPopover';
import { UserProfilePopover } from './components/popovers/UserProfilePopover';
import { Toast } from './components/Toast';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const App: React.FC = () => {
  const {
    materials,
    isPlaying,
    mobileTab,
    setMobileTab,
    closeAllPopovers,
    closeCreateModal,
    closeEditModal,
    closeDeleteModal,
    closeGeminiModal,
    closeFirebaseModal,
  } = useHolo();

  const reduceMotion = useReducedMotion();

  // Keyboard shortcut handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const searchInput = document.getElementById('materialSearchInput') as HTMLInputElement | null;
        searchInput?.focus();
      }
      if (e.key === 'Escape') {
        closeAllPopovers();
        closeCreateModal();
        closeEditModal();
        closeDeleteModal();
        closeGeminiModal();
        closeFirebaseModal();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="app-container" onClick={closeAllPopovers}>
      {/* MAIN STUDIO WORKSPACE */}
      <main className="main-dock w-full" id="mainContent">
        {/* TOP HEADER */}
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: EASE_OUT }}
          className="flex-shrink-0"
        >
          <Header />
        </motion.div>

        {/* MOBILE SEGMENTED VIEW SWITCHER (Visible on screens < 768px) */}
        <div className="mobile-view-tabs" role="tablist" aria-label="Navigasi Tampilan Mobile">
          <div className="mobile-tab-pill-group">
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'catalog'}
              className={`mobile-tab-btn ${mobileTab === 'catalog' ? 'active' : ''}`}
              onClick={() => setMobileTab('catalog')}
            >
              {mobileTab === 'catalog' && (
                <motion.span
                  layoutId="mobileMainTabPill"
                  className="mobile-tab-pill-bg"
                  transition={{ type: 'spring', bounce: 0.15, duration: 0.36 }}
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 stroke-[2.2]" />
                <span>Daftar Materi</span>
                <span className="mobile-tab-count">{materials.length}</span>
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'stage'}
              className={`mobile-tab-btn ${mobileTab === 'stage' ? 'active' : ''}`}
              onClick={() => setMobileTab('stage')}
            >
              {mobileTab === 'stage' && (
                <motion.span
                  layoutId="mobileMainTabPill"
                  className="mobile-tab-pill-bg"
                  transition={{ type: 'spring', bounce: 0.15, duration: 0.36 }}
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                <Tv className="w-4 h-4 stroke-[2.2]" />
                <span>Layar Tayangan</span>
                {isPlaying ? (
                  <span
                    className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse ml-0.5"
                    title="Sedang Tayang"
                  />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-500 ml-0.5" />
                )}
              </span>
            </button>
          </div>
        </div>

        {/* 2-COLUMN BALANCED STUDIO WORKSPACE */}
        <section className="studio-workspace-grid">
          {/* Left: Daftar Materi Pembelajaran */}
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.04, ease: EASE_OUT }}
            className={`catalog-column-wrap ${mobileTab !== 'catalog' ? 'mobile-hidden' : ''}`}
          >
            <MaterialCatalog />
          </motion.div>

          {/* Right: Pratinjau 3 Output Perangkat */}
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.09, ease: EASE_OUT }}
            className={`stage-column-wrap ${mobileTab !== 'stage' ? 'mobile-hidden' : ''}`}
          >
            <DualTftStage />
          </motion.div>
        </section>
      </main>

      {/* BOTTOM CONTROLLER DOCK */}
      <PlayerDock />

      {/* MODALS */}
      <CreateMaterialModal />
      <EditMaterialModal />
      <DeleteConfirmModal />
      <GeminiTtsModal />
      <FirebaseConfigModal />

      {/* POPOVERS */}
      <NotificationsPopover />
      <UserProfilePopover />

      {/* TOAST NOTICE */}
      <Toast />
    </div>
  );
};
