import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useHolo } from '../../context/HoloContext';
import { audioService, GEMINI_VOICES, GeminiVoiceName } from '../../services/audioService';
import { Volume2, X, Check, Key, Mic, Square } from 'lucide-react';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const GeminiTtsModal: React.FC = () => {
  const { isGeminiModalOpen, closeGeminiModal, isSpeaking, stopVoice, showToast } = useHolo();
  const reduceMotion = useReducedMotion();

  const [currentVoice, setCurrentVoice] = useState<GeminiVoiceName>(() => audioService.getVoice());
  const [apiKey, setApiKey] = useState<string>(() => audioService.getApiKey());
  const [testText, setTestText] = useState<string>(
    'Halo, ini adalah contoh suara narasi pembelajaran untuk membantu menjelaskan materi di perangkat Hololearn.'
  );

  const handleVoiceSelect = (voiceId: GeminiVoiceName) => {
    setCurrentVoice(voiceId);
    audioService.setVoice(voiceId);
    showToast(`Karakter suara diubah ke ${voiceId}`);
  };

  const handleSaveApiKey = () => {
    if (!apiKey.trim()) {
      showToast('Kunci API tidak boleh kosong', '⚠️');
      return;
    }
    audioService.setApiKey(apiKey.trim());
    showToast('Kunci API berhasil disimpan');
  };

  const handleToggleTestVoice = async () => {
    if (isSpeaking) {
      stopVoice();
      return;
    }
    if (!testText.trim()) return;
    showToast('Memutar contoh suara narasi...');
    await audioService.speak(testText.trim());
  };

  return (
    <AnimatePresence>
      {isGeminiModalOpen && (
        <motion.div
          key="gemini-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className="modal-backdrop active"
          onClick={closeGeminiModal}
        >
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
            transition={{ type: 'spring', bounce: 0.12, duration: 0.34 }}
            className="modal-clay-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close-btn"
              title="Tutup"
              onClick={closeGeminiModal}
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5 mb-1">
              <div className="modal-option-icon">
                <Mic className="w-5 h-5 text-teal-800" />
              </div>
              <div>
                <h3 className="modal-title mb-0">Pengaturan Suara Narasi</h3>
                <p className="text-xs text-slate-600">
                  Pilih karakter suara narator bahasa Indonesia untuk membacakan naskah materi.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="clay-label">
                  <span>Karakter Suara Narator</span>
                </label>
                <div className="voice-selector-grid">
                  {GEMINI_VOICES.map((v) => {
                    const isSelected = currentVoice === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        className={`voice-card-btn ${isSelected ? 'active' : ''}`}
                        onClick={() => handleVoiceSelect(v.id)}
                      >
                        <div className="flex items-center justify-between w-full mb-1">
                          <span className="text-xs font-bold text-slate-900">{v.name}</span>
                          {isSelected && (
                            <span className="voice-check-badge">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-700 leading-snug">
                          {v.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="clay-form-group">
                <label className="clay-label">
                  <span>Uji Coba Pembacaan Teks</span>
                  <span className="hint">Bahasa Indonesia</span>
                </label>
                <textarea
                  className="clay-textarea"
                  rows={2}
                  value={testText}
                  onChange={(e) => setTestText(e.target.value)}
                  placeholder="Ketik kalimat untuk diuji..."
                />
                <div className="flex justify-end mt-2">
                  <button
                    type="button"
                    className="btn-clay-secondary flex items-center gap-1.5 text-xs"
                    onClick={handleToggleTestVoice}
                  >
                    {isSpeaking ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>Hentikan Suara</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Dengarkan Contoh Suara</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="clay-form-group">
                <label className="clay-label">
                  <span className="flex items-center gap-1.5">
                    <Key className="w-3.5 h-3.5 text-slate-700" />
                    <span>Kunci API Gemini TTS (Opsional)</span>
                  </span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="password"
                    className="clay-input flex-1 font-mono"
                    placeholder="Masukkan API Key..."
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-clay-secondary text-xs"
                    onClick={handleSaveApiKey}
                  >
                    Simpan
                  </button>
                </div>
              </div>

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="btn-clay-primary"
                  onClick={closeGeminiModal}
                >
                  Selesai
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
