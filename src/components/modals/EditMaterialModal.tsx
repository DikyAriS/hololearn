import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useHolo } from '../../context/HoloContext';
import {
  X,
  Volume2,
  VolumeX,
  ListChecks,
  Tv,
  Upload,
  Wand2,
  Square,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { audioService } from '../../services/audioService';
import { summarizeToTftPoints } from '../../data/initialMaterials';
import {
  analyzeVideoFile,
  generateMediaThumbnail,
  optimizeImageForHologram,
} from '../../services/videoValidator';
import { VideoAnalysisResult } from '../../types';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const EditMaterialModal: React.FC = () => {
  const {
    isEditModalOpen,
    closeEditModal,
    materialToEdit,
    updateMaterial,
    isSpeaking,
    stopVoice,
    showToast,
  } = useHolo();

  const reduceMotion = useReducedMotion();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [tftPoints, setTftPoints] = useState<string[]>(['']);
  const [explanation, setExplanation] = useState('');
  const [isVideoAudioEnabled, setIsVideoAudioEnabled] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<VideoAnalysisResult | null>(null);
  const [isOptimizing, setIsOptimizing] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (materialToEdit) {
      setTitle(materialToEdit.title);
      setCategory(materialToEdit.category);
      const existingPts =
        Array.isArray(materialToEdit.tftSummaryPoints) &&
        materialToEdit.tftSummaryPoints.length > 0
          ? materialToEdit.tftSummaryPoints
          : summarizeToTftPoints(materialToEdit.explanation);
      setTftPoints(existingPts.length > 0 ? existingPts : ['']);
      setExplanation(materialToEdit.explanation);
      setIsVideoAudioEnabled(materialToEdit.isVideoAudioEnabled ?? false);
      setSelectedFile(null);
      setPreviewUrl(null);
      setThumbnailUrl(null);
      setAnalysis(null);
    }
  }, [materialToEdit]);

  const wordCount = explanation.trim().split(/\s+/).filter(Boolean).length;
  const estimatedSeconds = Math.max(12, Math.round(wordCount * 0.45));
  const nonEmptyPoints = tftPoints.map((p) => p.trim()).filter(Boolean);
  const totalTftChars = nonEmptyPoints.reduce((acc, p) => acc + p.length, 0);

  const isVideo = selectedFile
    ? selectedFile.type.startsWith('video/') ||
      selectedFile.name.toLowerCase().endsWith('.mp4')
    : Boolean(materialToEdit?.mediaType.startsWith('video'));

  const handleFileChange = async (file: File) => {
    setSelectedFile(file);
    const localUrl = URL.createObjectURL(file);
    setPreviewUrl(localUrl);

    try {
      const [result, thumb] = await Promise.all([
        analyzeVideoFile(file),
        generateMediaThumbnail(file),
      ]);
      setAnalysis(result);
      if (thumb) {
        setThumbnailUrl(thumb);
      }
    } catch (e) {
      console.warn('Error analyzing file in edit modal', e);
    }
  };

  const handleOptimizeImage = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!selectedFile || !selectedFile.type.startsWith('image/')) return;
    setIsOptimizing(true);
    try {
      const optimized = await optimizeImageForHologram(selectedFile, 320, 240);
      await handleFileChange(optimized);
      showToast('Gambar disesuaikan ke resolusi 320×240 px');
    } catch {
      showToast('Gagal mengoptimalkan gambar', '⚠️');
    } finally {
      setIsOptimizing(false);
    }
  };

  const handlePointChange = (index: number, val: string) => {
    setTftPoints((prev) => prev.map((item, idx) => (idx === index ? val : item)));
  };

  const handleAddPoint = () => {
    if (tftPoints.length >= 5) return;
    setTftPoints((prev) => [...prev, '']);
  };

  const handleRemovePoint = (index: number) => {
    if (tftPoints.length <= 1) return;
    setTftPoints((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleAutoGeneratePoints = () => {
    if (!explanation.trim()) {
      showToast('Tulis naskah narasi terlebih dahulu', '⚠️');
      return;
    }
    const generated = summarizeToTftPoints(explanation, 4);
    if (generated.length > 0) {
      setTftPoints(generated);
      showToast('Poin ringkasan TFT-2 diperbarui dari naskah narasi');
    }
  };

  const handleToggleTestVoice = () => {
    if (isSpeaking) {
      stopVoice();
      return;
    }
    showToast('Memutar pratinjau suara narasi...');
    audioService.speak(explanation.trim());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!materialToEdit) return;
    if (!title.trim() || !explanation.trim()) {
      showToast('Harap lengkapi judul dan naskah suara narasi', '⚠️');
      return;
    }

    const finalPoints =
      nonEmptyPoints.length > 0
        ? nonEmptyPoints
        : summarizeToTftPoints(explanation.trim(), 4);

    setIsSubmitting(true);
    try {
      const updates: any = {
        title: title.trim(),
        category,
        tftSummaryPoints: finalPoints,
        explanation: explanation.trim(),
        duration:
          analysis?.duration && isVideo
            ? Math.max(estimatedSeconds, analysis.duration)
            : estimatedSeconds,
        isVideoAudioEnabled,
      };

      if (analysis) {
        updates.resolution = `${analysis.width}×${analysis.height}`;
        updates.width = analysis.width;
        updates.height = analysis.height;
        updates.codec = analysis.codec;
        updates.fps = isVideo ? analysis.fps : 0;
      }
      if (thumbnailUrl) {
        updates.thumbnailUrl = thumbnailUrl;
      }

      await updateMaterial(materialToEdit.id, updates, selectedFile || undefined);
      closeEditModal();
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentDisplayThumb = materialToEdit
    ? previewUrl || materialToEdit.thumbnailUrl || materialToEdit.mediaUrl
    : '';

  return (
    <AnimatePresence>
      {isEditModalOpen && materialToEdit && (
        <motion.div
          key="edit-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className="modal-backdrop active"
          onClick={closeEditModal}
        >
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
            transition={{ type: 'spring', bounce: 0.12, duration: 0.34 }}
            className="modal-clay-dialog modal-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close-btn"
              title="Tutup"
              onClick={closeEditModal}
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="modal-title">Edit Materi Pembelajaran</h3>
            <p className="modal-desc">
              Perbarui visual hologram, poin ringkasan layar TFT-2, atau naskah suara narasi.
            </p>

            <form onSubmit={handleSubmit}>
              <div className="modal-form-grid-2">
                <div className="clay-form-group">
                  <label className="clay-label" htmlFor="editTitle">
                    <span>Judul Materi</span>
                  </label>
                  <input
                    type="text"
                    id="editTitle"
                    className="clay-input"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>

                <div className="clay-form-group">
                  <label className="clay-label" htmlFor="editCategory">
                    <span>Kategori</span>
                  </label>
                  <select
                    id="editCategory"
                    className="clay-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="Astronomi">Astronomi</option>
                    <option value="Biologi">Biologi</option>
                    <option value="Fisika">Fisika</option>
                    <option value="Kimia">Kimia</option>
                    <option value="Genetika">Genetika</option>
                    <option value="Kedokteran">Kedokteran</option>
                    <option value="Sejarah">Sejarah</option>
                    <option value="Umum">Umum</option>
                  </select>
                </div>
              </div>

              {/* KOTAK 1: VISUAL HOLOGRAM */}
              <div className="modal-section-card">
                <div className="modal-section-header">
                  <div className="modal-section-title">
                    <span className="modal-box-badge">1</span>
                    <Tv className="w-3.5 h-3.5 text-teal-800" />
                    <span>Visual Hologram (Layar TFT-1)</span>
                  </div>
                  <span className="modal-section-hint">
                    {materialToEdit.resolution || '320×240'}
                  </span>
                </div>

                <div
                  className="clay-dropzone has-file"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <div className="dropzone-preview-row">
                    {selectedFile && isVideo ? (
                      <video
                        src={currentDisplayThumb}
                        className="dropzone-preview-thumb"
                        muted
                        playsInline
                      />
                    ) : (
                      <img
                        src={currentDisplayThumb}
                        alt={title}
                        className="dropzone-preview-thumb"
                      />
                    )}
                    <div className="dropzone-preview-info">
                      <div className="dropzone-filename">
                        {selectedFile
                          ? selectedFile.name
                          : `Media saat ini (${isVideo ? 'Video MP4' : 'Gambar'})`}
                      </div>
                      <div className="dropzone-filemeta">
                        {analysis
                          ? `${analysis.width}×${analysis.height} px • ${analysis.codec}`
                          : `${materialToEdit.resolution || '320×240'} • ${materialToEdit.codec}`}
                      </div>
                      <span className="dropzone-change-link flex items-center gap-1">
                        <Upload className="w-3 h-3" />
                        <span>Klik untuk mengganti file video atau gambar</span>
                      </span>
                    </div>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/mp4,image/jpeg,image/png,image/webp"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleFileChange(e.target.files[0]);
                      }
                    }}
                  />
                </div>

                {analysis &&
                  selectedFile &&
                  selectedFile.type.startsWith('image/') &&
                  (analysis.width !== 320 || analysis.height !== 240) && (
                    <div className="mt-2 flex justify-end">
                      <button
                        type="button"
                        className="btn-optimize-inline"
                        onClick={handleOptimizeImage}
                        disabled={isOptimizing}
                      >
                        <Wand2 className="w-3 h-3" />
                        <span>
                          {isOptimizing ? 'Menyesuaikan...' : 'Sesuaikan Gambar ke 320×240 px'}
                        </span>
                      </button>
                    </div>
                  )}

                {isVideo && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 pt-2 border-t border-slate-900/10">
                    <span className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
                      {isVideoAudioEnabled ? (
                        <Volume2 className="w-3.5 h-3.5 text-amber-700" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5 text-teal-800" />
                      )}
                      <span>
                        Suara Asli Video: {isVideoAudioEnabled ? 'Aktif' : 'Dibisukan'}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="btn-inline-link"
                      onClick={() => setIsVideoAudioEnabled((prev) => !prev)}
                    >
                      {isVideoAudioEnabled ? 'Bisukan' : 'Aktifkan'}
                    </button>
                  </div>
                )}
              </div>

              {/* KOTAK 2: TEKS RINGKASAN POIN TFT-2 */}
              <div className="modal-section-card">
                <div className="modal-section-header">
                  <div className="modal-section-title">
                    <span className="modal-box-badge">2</span>
                    <ListChecks className="w-3.5 h-3.5 text-teal-800" />
                    <span>Teks Ringkasan Poin (Layar TFT-2)</span>
                  </div>

                  <button
                    type="button"
                    className="btn-auto-summarize"
                    onClick={handleAutoGeneratePoints}
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Ringkas dari Narasi</span>
                  </button>
                </div>

                <p className="modal-section-subdesc">
                  Poin-poin ringkas yang ditampilkan langsung pada layar kedua perangkat (TFT-2).
                </p>

                <div className="tft-editor-points-stack">
                  {tftPoints.map((pt, idx) => (
                    <div key={idx} className="tft-editor-point-row">
                      <span className="tft-editor-point-num">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <input
                        type="text"
                        className="clay-input tft-point-input"
                        placeholder={`Poin inti ${idx + 1}`}
                        value={pt}
                        maxLength={90}
                        onChange={(e) => handlePointChange(idx, e.target.value)}
                      />
                      {tftPoints.length > 1 && (
                        <button
                          type="button"
                          className="tft-point-remove-btn"
                          onClick={() => handleRemovePoint(idx)}
                          title="Hapus poin"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="tft-editor-footer-row">
                  {tftPoints.length < 5 ? (
                    <button
                      type="button"
                      className="btn-add-point"
                      onClick={handleAddPoint}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Poin ({tftPoints.length}/5)</span>
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-slate-600">
                      Maksimal 5 poin inti
                    </span>
                  )}

                  <span
                    className={`text-[11px] font-bold tabular-nums ${
                      totalTftChars <= 280 ? 'text-teal-900' : 'text-amber-800'
                    }`}
                  >
                    {totalTftChars} / 280 karakter TFT
                  </span>
                </div>
              </div>

              {/* KOTAK 3: TEKS NARASI SUARA SPEAKER */}
              <div className="modal-section-card">
                <div className="modal-section-header">
                  <div className="modal-section-title">
                    <span className="modal-box-badge">3</span>
                    <Volume2 className="w-3.5 h-3.5 text-teal-800" />
                    <span>Teks Narasi Suara (Dibacakan Speaker)</span>
                  </div>
                  <span className="modal-section-hint tabular-nums">
                    {wordCount} kata (~{estimatedSeconds} dtk)
                  </span>
                </div>

                <textarea
                  id="editExplanation"
                  className="clay-textarea"
                  rows={3}
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  required
                />

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-600 font-medium">
                    Dengarkan pembacaan naskah suara
                  </span>
                  <button
                    type="button"
                    className="btn-clay-secondary text-xs h-8 px-3"
                    onClick={handleToggleTestVoice}
                  >
                    {isSpeaking ? (
                      <>
                        <Square className="w-3 h-3 fill-current" />
                        <span>Berhenti</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Dengarkan</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="btn-clay-secondary"
                  onClick={closeEditModal}
                  disabled={isSubmitting}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn-clay-primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
