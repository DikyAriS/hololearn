import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useHolo } from '../context/HoloContext';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const Toast: React.FC = () => {
  const { toast } = useHolo();
  const reduceMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
          className="toast-notice show"
          id="appToast"
        >
          <span id="toastIcon">{toast.icon}</span>
          <span id="toastMessage">{toast.text}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
