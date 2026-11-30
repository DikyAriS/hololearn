import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useHolo } from '../../context/HoloContext';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const NotificationsPopover: React.FC = () => {
  const { isNotifOpen, hardwareLogs, clearLogs } = useHolo();
  const reduceMotion = useReducedMotion();

  const formatLogTime = (ts: number) => {
    const diff = Math.floor((Date.now() - ts) / 1000);
    if (diff < 60) return 'Baru saja';
    if (diff < 3600) return `${Math.floor(diff / 60)} menit lalu`;
    return `${Math.floor(diff / 3600)} jam lalu`;
  };

  return (
    <AnimatePresence>
      {isNotifOpen && (
        <motion.div
          key="notif-popover"
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: -6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4 }}
          transition={{ duration: 0.17, ease: EASE_OUT }}
          style={{ transformOrigin: 'top right' }}
          className="dropdown-menu-popover active"
          id="notificationsPopover"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="dropdown-header">
            <span>Riwayat Aktivitas</span>
            {hardwareLogs.length > 0 && (
              <button
                type="button"
                className="popover-clear-btn"
                id="markAllReadBtn"
                onClick={clearLogs}
              >
                Bersihkan
              </button>
            )}
          </div>

          <div className="notification-items-list" id="notifListContainer">
            {hardwareLogs.length === 0 ? (
              <div className="popover-empty-state">
                Belum ada riwayat aktivitas terbaru
              </div>
            ) : (
              hardwareLogs.map((log) => (
                <div key={log.id} className="notif-item">
                  <span className="notif-text">{log.message}</span>
                  <span className="notif-time">{formatLogTime(log.timestamp)}</span>
                </div>
              ))
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
