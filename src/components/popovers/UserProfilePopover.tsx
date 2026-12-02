import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useHolo } from '../../context/HoloContext';
import { Mic, ChevronRight } from 'lucide-react';
import { audioService } from '../../services/audioService';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const UserProfilePopover: React.FC = () => {
  const { isUserMenuOpen, openGeminiModal } = useHolo();

  const reduceMotion = useReducedMotion();
  const activeVoice = audioService.getVoice();

  return (
    <AnimatePresence>
      {isUserMenuOpen && (
        <motion.div
          key="user-settings-popover"
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: -6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4 }}
          transition={{ duration: 0.17, ease: EASE_OUT }}
          style={{ transformOrigin: 'top right' }}
          className="dropdown-menu-popover active"
          id="userProfilePopover"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="dropdown-header">
            <span>Pengaturan</span>
          </div>

          <div className="popover-menu-list">
            <button
              type="button"
              className="popover-action-item"
              onClick={openGeminiModal}
            >
              <div className="popover-action-icon">
                <Mic className="w-4 h-4 text-teal-800" />
              </div>
              <div className="popover-action-text">
                <div className="popover-action-title">Suara Narasi</div>
                <div className="popover-action-sub">Karakter aktif: {activeVoice}</div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-600 flex-shrink-0" />
            </button>

          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
