import React, { useState, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useHolo } from '../../context/HoloContext';
import {
  analyzeVideoFile,
  generateMediaThumbnail,
  optimizeImageForHologram,
} from '../../services/videoValidator';
import { audioService } from '../../services/audioService';
import { summarizeToTftPoints } from '../../data/initialMaterials';
import { VideoAnalysisResult } from '../../types';
import {
  Upload,
  Volume2,
  VolumeX,
  X,
  Tv,
  ListChecks,
  CheckCircle2,
  AlertCircle,
  Wand2,
  Square,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const CreateMaterialModal: React.FC = () => {
  const {
    isCreateModalOpen,
    closeCreateModal,
    createMaterial,
    isSpeaking,
    stopVoice,
    showToast,
  } = useHolo();

  const reduceMotion = useReducedMotion();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Astronomi');
  const [tftPoints, setTftPoints] = useState<string[]>(['', '', '']);
  const [explanation, setExplanation] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<VideoAnalysisResult | null>(null);
  const [isVideoAudioEnabled, setIsVideoAudioEnabled] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isOptimizing, setIsOptimizing] = useState<boolean>(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const wordCount = explanation.trim().split(/\s+/).filter(Boolean).length;
  const estimatedSeconds = Math.max(12, Math.round(wordCount * 0.45));
  const nonEmptyPoints = tftPoints.map((p) => p.trim()).filter(Boolean);
  const totalTftChars = nonEmptyPoints.reduce((acc, p) => acc + p.length, 0);

  const isVideoFile = Boolean(
    selectedFile &&
      (selectedFile.type.startsWith('video/') ||
        selectedFile.name.toLowerCase().endsWith('.mp4'))
  );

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
      console.warn('Error analyzing file', e);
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
      showToast('Tulis naskah narasi di Kotak 3 terlebih dahulu untuk diringkas otomatis', '⚠️');
      return;
    }
    const generated = summarizeToTftPoints(explanation, 4);
    if (generated.length > 0) {
      setTftPoints(generated);
      showToast('Poin ringkasan TFT-2 berhasil dibuat dari naskah narasi');
    }
  };

  const handleToggleTestVoice = () => {
    if (isSpeaking) {
      stopVoice();
      return;
    }
    const textToSpeak =
      explanation.trim() ||
      'Silakan tulis naskah narasi suara terlebih dahulu untuk mendengarkan pembacaan materi.';
    showToast('Memutar pratinjau suara narasi...');
    audioService.speak(textToSpeak);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !explanation.trim()) {
      showToast('Harap lengkapi judul dan naskah suara narasi', '⚠️');
      return;
    }

    const finalPoints =
      nonEmptyPoints.length > 0
        ? nonEmptyPoints
        : summarizeToTftPoints(explanation.trim(), 4);

    setIsSubmitting(true);
    setUploadPct(10);
    try {
      await createMaterial(
        {
          title: title.trim(),
          category,
          tftSummaryPoints: finalPoints,
          explanation: explanation.trim(),
          mediaUrl: previewUrl || 'assets/video_solarsystem.mp4',
          thumbnailUrl: thumbnailUrl || previewUrl || 'assets/thumb_solarsystem.svg',
          mediaType: selectedFile
            ? isVideoFile
              ? 'video/mp4'
              : ((selectedFile.type as any) || 'image/jpeg')
            : 'video/mp4',
          resolution: analysis ? `${analysis.width}×${analysis.height}` : '320×240',
          width: analysis?.width || 320,
          height: analysis?.height || 240,
          fps: isVideoFile ? analysis?.fps ?? 18 : 0,
          duration:
            isVideoFile && analysis?.duration && analysis.duration > 0
              ? Math.max(estimatedSeconds, analysis.duration)
              : estimatedSeconds,
          codec: analysis?.codec || (isVideoFile ? 'MP4 H.264' : 'JPEG'),
          isCompatible: analysis?.valid ?? true,
          isVideoAudioEnabled,
        },
        selectedFile || undefined,
        (pct) => setUploadPct(pct)
      );

      setTitle('');
      setCategory('Astronomi');
      setTftPoints(['', '', '']);
      setExplanation('');
      setSelectedFile(null);
      setPreviewUrl(null);
      setThumbnailUrl(null);
      setAnalysis(null);
      setIsVideoAudioEnabled(false);
      setUploadPct(null);
      closeCreateModal();
    } catch (err) {
      console.error(err);
      showToast('Gagal menyimpan materi', '⚠️');
    } finally {
      setIsSubmitting(false);
      setUploadPct(null);
    }
  };

  return (
    <AnimatePresence>
      {isCreateModalOpen && (
        <motion.div
          key="create-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className="modal-backdrop active"
          onClick={closeCreateModal}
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
              id="closeCreateModalBtn"
              title="Tutup"
              onClick={closeCreateModal}
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="modal-title">Tambah Materi Pembelajaran</h3>
            <p className="modal-desc">
              Siapkan ketiga komponen output perangkat: visual hologram, ringkasan poin layar TFT-2, dan naskah suara speaker.
            </p>

            <form id="createMaterialForm" onSubmit={handleSubmit}>
              {/* Row: Judul & Kategori */}
              <div className="modal-form-grid-2">
                <div className="clay-form-group">
                  <label className="clay-label" htmlFor="inputTitle">
                    <span>Judul Materi</span>
                  </label>
                  <input
                    type="text"
                    id="inputTitle"
                    className="clay-input"
                    placeholder="Contoh: Struktur Sel Tumbuhan"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>

                <div className="clay-form-group">
                  <label className="clay-label" htmlFor="selectCategory">
                    <span>Kategori</span>
                  </label>
                  <select
                    id="selectCategory"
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

              {/* ============================================================
                  KOTAK 1: MEDIA VISUAL HOLOGRAM (TFT-1)
                  ============================================================ */}
              <div className="modal-section-card">
                <div className="modal-section-header">
                  <div className="modal-section-title">
                    <span className="modal-box-badge">1</span>
                    <Tv className="w-3.5 h-3.5 text-teal-800" />
                    <span>Visual Hologram (Layar TFT-1)</span>
                  </div>
                  <span className="modal-section-hint">MP4 / Gambar (Target 320×240)</span>
                </div>

                <div
                  className={`clay-dropzone ${previewUrl ? 'has-file' : ''} ${
                    isDragging ? 'is-dragging' : ''
                  }`}
                  id="fileDropzone"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                      handleFileChange(e.dataTransfer.files[0]);
                    }
                  }}
                >
                  {previewUrl && selectedFile ? (
                    <div className="dropzone-preview-row">
                      {isVideoFile ? (
                        <video
                          src={previewUrl}
                          className="dropzone-preview-thumb"
                          muted
                          playsInline
                        />
                      ) : (
                        <img
                          src={previewUrl}
                          alt="Pratinjau"
                          className="dropzone-preview-thumb"
                        />
                      )}
                      <div className="dropzone-preview-info">
                        <div className="dropzone-filename">{selectedFile.name}</div>
                        <div className="dropzone-filemeta">
                          {(selectedFile.size / 1024 / 1024).toFixed(2)} MB •{' '}
                          {analysis ? `${analysis.width}×${analysis.height} px` : 'Memeriksa...'} •{' '}
                          {analysis?.codec || (isVideoFile ? 'MP4' : 'Gambar')}
                        </div>
                        <span className="dropzone-change-link">
                          Klik atau seret file lain untuk mengganti
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="dropzone-empty-content">
                      <Upload className="w-5 h-5 text-teal-800 mx-auto mb-1" />
                      <div className="dropzone-title">
                        Klik atau seret file video MP4 / gambar ke sini
                      </div>
                      <div className="dropzone-sub">
                        Mendukung MP4 (H.264), JPG, PNG, dan WebP
                      </div>
                    </div>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    id="materialFileInput"
                    accept="video/mp4,image/jpeg,image/png,image/webp"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleFileChange(e.target.files[0]);
                      }
                    }}
                  />
                </div>

                {analysis && selectedFile && (
                  <div className="media-validation-box">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        {analysis.valid ? (
                          <CheckCircle2 className="w-4 h-4 text-teal-700 flex-shrink-0" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-amber-700 flex-shrink-0" />
                        )}
                        <span>
                          {analysis.valid
                            ? 'Media Siap Ditampilkan'
                            : 'Format Media Perlu Diperiksa'}
                        </span>
                      </div>

                      {selectedFile.type.startsWith('image/') &&
                        (analysis.width !== 320 || analysis.height !== 240) && (
                          <button
                            type="button"
                            className="btn-optimize-inline"
                            onClick={handleOptimizeImage}
                            disabled={isOptimizing}
                          >
                            <Wand2 className="w-3 h-3" />
                            <span>
                              {isOptimizing ? 'Menyesuaikan...' : 'Sesuaikan ke 320×240 px'}
                            </span>
                          </button>
                        )}
                    </div>
                  </div>
                )}

                {isVideoFile && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 pt-2 border-t border-slate-900/10">
                    <span className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
                      {isVideoAudioEnabled ? (
                        <Volume2 className="w-3.5 h-3.5 text-amber-700" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5 text-teal-800" />
                      )}
                      <span>
                        Suara Asli Video: {isVideoAudioEnabled ? 'Aktif' : 'Dibisukan (Fokus Narasi)'}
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

              {/* ============================================================
                  KOTAK 2: TEKS RINGKASAN POIN LAYAR TFT-2
                  ============================================================ */}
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
                    title="Ambil dan ringkas poin otomatis dari naskah narasi di Kotak 3"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Ringkas dari Narasi</span>
                  </button>
                </div>

                <p className="modal-section-subdesc">
                  Tulis poin-poin inti singkat agar terbaca rapi pada ukuran layar fisik TFT kedua yang terbatas.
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
                        placeholder={`Poin inti ${idx + 1} (misal: Konsep: penjelasan singkat)`}
                        value={pt}
                        maxLength={90}
                        onChange={(e) => handlePointChange(idx, e.target.value)}
                      />
                      {tftPoints.length > 1 && (
                        <button
                          type="button"
                          className="tft-point-remove-btn"
                          onClick={() => handleRemovePoint(idx)}
                          title="Hapus poin ini"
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
                      Maksimal 5 poin inti untuk keterbacaan layar TFT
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

              {/* ============================================================
                  KOTAK 3: NASKAH SUARA NARASI (SPEAKER)
                  ============================================================ */}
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

                <p className="modal-section-subdesc">
                  Tulis naskah penjelasan lengkap dan mengalir yang akan disuarakan melalui speaker perangkat.
                </p>

                <textarea
                  id="inputTextExplanation"
                  className="clay-textarea"
                  rows={3}
                  placeholder="Tuliskan kalimat penjelasan lengkap yang akan dibacakan..."
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  required
                />

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-600 font-medium">
                    Uji pembacaan naskah sebelum menyimpan materi
                  </span>
                  <button
                    type="button"
                    className="btn-clay-secondary text-xs h-8 px-3"
                    id="btnTestVoice"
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
                        <span>Uji Suara</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Upload Progress Bar */}
              {isSubmitting && uploadPct !== null && (
                <div className="modal-upload-progress">
                  <div className="flex justify-between text-xs font-bold text-slate-800 mb-1">
                    <span>Menyimpan materi & menyinkronkan 3 output...</span>
                    <span>{uploadPct}%</span>
                  </div>
                  <div className="modal-progress-track">
                    <div
                      className="modal-progress-fill"
                      style={{ width: `${uploadPct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Modal Actions */}
              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="btn-clay-secondary"
                  id="btnCancelCreateModal"
                  onClick={closeCreateModal}
                  disabled={isSubmitting}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn-clay-primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Materi'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
