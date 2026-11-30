import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useHolo } from '../../context/HoloContext';
import { Trash2, X } from 'lucide-react';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const DeleteConfirmModal: React.FC = () => {
  const {
    isDeleteModalOpen,
    closeDeleteModal,
    materialToDelete,
    deleteMaterial,
  } = useHolo();

  const reduceMotion = useReducedMotion();

  const handleConfirm = async () => {
    if (!materialToDelete) return;
    await deleteMaterial(materialToDelete.id);
    closeDeleteModal();
  };

  return (
    <AnimatePresence>
      {isDeleteModalOpen && materialToDelete && (
        <motion.div
          key="delete-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className="modal-backdrop active"
          onClick={closeDeleteModal}
        >
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
            transition={{ type: 'spring', bounce: 0.12, duration: 0.3 }}
            className="modal-clay-dialog max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close-btn"
              title="Tutup"
              onClick={closeDeleteModal}
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="modal-title">Hapus Materi</h3>
            <p className="modal-desc">
              Apakah Anda yakin ingin menghapus materi <strong>"{materialToDelete.title}"</strong>? Materi yang dihapus tidak dapat dikembalikan.
            </p>

            <div className="clay-modal-actions">
              <button
                type="button"
                className="btn-clay-secondary"
                onClick={closeDeleteModal}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn-clay-danger"
                onClick={handleConfirm}
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus Materi</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
