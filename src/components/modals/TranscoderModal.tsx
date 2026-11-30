import React, { useState, useRef } from 'react';
import { useHolo } from '../../context/HoloContext';
import { analyzeVideoFile } from '../../services/videoValidator';
import { VideoAnalysisResult } from '../../types';
import { X, Upload, CheckCircle2, AlertCircle, Sparkles, Tv } from 'lucide-react';

export const TranscoderModal: React.FC = () => {
  const { isTranscoderModalOpen, closeTranscoderModal, showToast } = useHolo();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analysis, setAnalysis] = useState<VideoAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isTranscoderModalOpen) return null;

  const handleFileDrop = async (file: File) => {
    setSelectedFile(file);
    setIsAnalyzing(true);
    showToast(`⚙️ Memeriksa "${file.name}"...`, '⚙️');
    try {
      const res = await analyzeVideoFile(file);
      setAnalysis(res);
      if (res.isDirectPlayable) {
        showToast('✅ File siap ditayangkan di Layar Hologram!', '✅');
      } else {
        showToast('⚠️ Resolusi atau format perlu penyesuaian', '⚠️');
      }
    } catch {
      showToast('Gagal memvalidasi file video', '❌');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="modal-backdrop active" onClick={closeTranscoderModal}>
      <div className="modal-clay-dialog max-w-lg" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="modal-close-btn"
          id="closeTranscoderModalBtn"
          title="Tutup"
          onClick={closeTranscoderModal}
        >
          <X className="w-4 h-4" />
        </button>

        <div className="modal-header-badge">
          <Tv className="w-3.5 h-3.5 text-teal-300" />
          <span>PRATINJAU LAYAR HOLOGRAM</span>
        </div>

        <h3 className="modal-title">Uji Kesiapan Media Visual</h3>
        <p className="modal-desc">
          Pastikan format video atau gambar yang akan diunggah siap diproyeksikan secara optimal pada piramida hologram interaktif.
        </p>

        {/* Target Profile Box */}
        <div className="bg-slate-900/50 rounded-2xl p-3.5 border border-white/10 mb-4">
          <div className="text-xs font-semibold text-slate-200 mb-2 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-teal-400" />
            <span>Spesifikasi Optimal Layar Hologram:</span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex justify-between border-b border-white/5 pb-1">
              <span className="text-slate-400">Format Rekomendasi:</span>
              <span className="font-semibold text-emerald-400">MP4 (Video) / JPG</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-1">
              <span className="text-slate-400">Target Resolusi:</span>
              <span className="font-semibold text-teal-300">320 × 240 piksel</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-1">
              <span className="text-slate-400">Frame Rate Ideal:</span>
              <span className="font-semibold text-teal-300">15 – 25 FPS</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-1">
              <span className="text-slate-400">Ukuran File:</span>
              <span className="font-semibold text-teal-300">&lt; 10 MB</span>
            </div>
          </div>
        </div>

        {/* Dropzone */}
        <div
          className="clay-dropzone cursor-pointer"
          id="transcodeDropzone"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="w-6 h-6 text-teal-300 mb-2" />
          <div className="dropzone-title">
            {selectedFile ? `File: ${selectedFile.name}` : 'Tarik File Video atau Gambar ke Sini'}
          </div>
          <div className="dropzone-sub">
            {isAnalyzing
              ? 'Sedang memeriksa dimensi & kualitas visual...'
              : 'Klik untuk memilih file dari komputer Anda'}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,image/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileDrop(e.target.files[0]);
              }
            }}
          />
        </div>

        {/* Analysis Results */}
        {analysis && (
          <div className="mt-4 p-3.5 bg-slate-900/60 rounded-xl border border-white/10 space-y-2 text-xs">
            <div className="flex items-center justify-between pb-1 border-b border-white/10 font-medium">
              <span className="text-slate-300">Kesiapan Tampil:</span>
              <span
                className={`font-bold flex items-center gap-1 ${
                  analysis.isDirectPlayable ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {analysis.isDirectPlayable ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Siap Ditayangkan di Layar Hologram</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>Perlu Penyesuaian Ukuran</span>
                  </>
                )}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-slate-300">
              <div>Dimensi: <strong>{analysis.width} × {analysis.height} px</strong></div>
              <div>Durasi: <strong>{analysis.duration} detik</strong></div>
              <div>Ukuran: <strong>{(analysis.fileSize / 1024 / 1024).toFixed(2)} MB</strong></div>
              <div>Format: <strong>{analysis.codec}</strong></div>
            </div>

            <div className="pt-2 border-t border-white/10 space-y-1">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                Catatan Tampilan:
              </span>
              {analysis.recommendations.map((rec, idx) => (
                <div key={idx} className="flex items-start gap-1.5 text-slate-300">
                  <span className="text-teal-400">•</span>
                  <span>{rec}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="clay-modal-actions mt-4">
          <button
            type="button"
            className="btn-clay-secondary"
            onClick={closeTranscoderModal}
          >
            Tutup
          </button>
          <button
            type="button"
            className="btn-clay-primary"
            onClick={() => {
              if (!selectedFile) {
                fileInputRef.current?.click();
              } else {
                showToast('✓ Media visual siap digunakan', '✓');
                closeTranscoderModal();
              }
            }}
          >
            {selectedFile ? 'Gunakan Media Ini' : 'Pilih File'}
          </button>
        </div>
      </div>
    </div>
  );
};
