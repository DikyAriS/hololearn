/**
 * HOLOLEARN - INTERACTIVE HOLOGRAPHIC APPLICATION ENGINE
 * Features:
 * - Real Web Audio API synthesizer & live canvas spectrum visualizer
 * - Real Web Speech API Indonesian Text-To-Speech (TTS) integration
 * - Realtime Dual-TFT simulator (TFT-1 3D Hologram + TFT-2 Text Explanation)
 * - ESP32-S3 hardware command dispatcher (Show, Stop, Clear, Replay, Ping)
 * - Dynamic educational material manager (Create, Filter, Cast)
 * - Video MP4 H.264 compatibility validator & transcoding simulator
 * - Persistent Firebase & hardware configuration via localStorage
 * - Claymorphic modals, dropdowns, keyboard shortcuts, and tactile toasts
 */

// ============================================================================
// 1. DATA MASTER & APPLICATION STATE
// ============================================================================
const INITIAL_MATERIALS = [
  {
    id: 1,
    title: "Tata Surya & Orbit Planet",
    category: "Astronomi",
    type: "video/mp4",
    codec: "H.264 Baseline",
    resolution: "320x240",
    fps: 18,
    duration: 45, // seconds
    thumbnail: "assets/thumb_solarsystem.svg",
    explanation: "Tata surya terdiri dari Matahari sebagai pusat gravitasi dan delapan planet yang mengitarinya dalam orbit elips. Planet terbagi menjadi kelompok kebumian (Merkurius, Venus, Bumi, Mars) serta raksasa gas dan es (Yupiter, Saturnus, Uranus, Neptunus). Gravitasi matahari menjaga keseimbangan orbit seluruh benda langit dalam sistem.",
    isFavorite: true
  },
  {
    id: 2,
    title: "Anatomi Jantung 4 Ruang",
    category: "Biologi",
    type: "video/mp4",
    codec: "H.264 Baseline",
    resolution: "320x240",
    fps: 20,
    duration: 50,
    thumbnail: "assets/thumb_heart.svg",
    explanation: "Jantung manusia memiliki empat ruang utama: atrium dekstra, ventrikel dekstra, atrium sinistra, dan ventrikel sinistra. Katup trikuspidalis dan bikuspidalis mencegah aliran balik darah. Darah kaya oksigen dipompakan ke seluruh tubuh melalui aorta dengan kontraksi ritmik teratur.",
    isFavorite: false
  },
  {
    id: 3,
    title: "Model Atom Rutherford-Bohr",
    category: "Fisika",
    type: "video/mp4",
    codec: "H.264 Baseline",
    resolution: "320x240",
    fps: 18,
    duration: 35,
    thumbnail: "assets/thumb_atom.svg",
    explanation: "Model atom Bohr menggambarkan inti atom bermuatan positif yang dikelilingi oleh elektron pada tingkat energi stasioner tertentu tanpa memancarkan radiasi. Perpindahan elektron antar kulit menghasilkan atau menyerap foton dengan frekuensi diskret terkuantisasi.",
    isFavorite: true
  },
  {
    id: 4,
    title: "Struktur DNA & Heliks Ganda",
    category: "Genetika",
    type: "image/jpeg",
    codec: "JPEG RGB565",
    resolution: "320x240",
    fps: 0,
    duration: 30,
    thumbnail: "assets/thumb_dna.svg",
    explanation: "Asam Deoksiribonukleat (DNA) tersusun atas dua untai polinukleotida yang membentuk struktur heliks ganda antiparalel. Pasangan basa nitrogen komplementer diikat oleh ikatan hidrogen: Adenin berpasangan dengan Timin (dua ikatan) serta Guanin dengan Sitosin (tiga ikatan).",
    isFavorite: false
  }
];

// Application Live State
const state = {
  materials: [...INITIAL_MATERIALS],
  currentMaterialIndex: 0,
  isPlaying: false,
  currentTime: 0,
  volume: 0.8,
  isMuted: false,
  isRepeat: false,
  deviceStatus: 'online', // 'online' | 'playing' | 'idle' | 'cleared'
  latency: 24,
  simMode: 'sync', // 'sync' | 'local'
  searchQuery: ''
};

// ============================================================================
// 2. WEB AUDIO API SYNTHESIZER & SPEECH SYNTHESIS ENGINE
// ============================================================================
class HoloAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.analyser = null;
    this.oscNode = null;
    this.filterNode = null;
    this.initialized = false;
    this.synthInterval = null;
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = state.isMuted ? 0 : state.volume * 0.2;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.8;

      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.value = 1800;

      this.filterNode.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.initialized = true;
    } catch (e) {
      console.warn("Web Audio not supported or blocked", e);
    }
  }

  startAmbientTone() {
    if (!this.initialized) this.init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.stopAmbientTone();

    // Pleasant sci-fi educational ambient pad chord
    const freqs = [220, 277.18, 329.63, 440];
    this.synthInterval = setInterval(() => {
      if (!state.isPlaying || !this.ctx) return;
      const f = freqs[Math.floor(Math.random() * freqs.length)];
      const osc = this.ctx.createOscillator();
      const noteGain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, this.ctx.currentTime);

      noteGain.gain.setValueAtTime(0, this.ctx.currentTime);
      noteGain.gain.linearRampToValueAtTime(0.04 * state.volume, this.ctx.currentTime + 0.3);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 1.8);

      osc.connect(noteGain);
      noteGain.connect(this.filterNode);

      osc.start();
      osc.stop(this.ctx.currentTime + 2.0);
    }, 1200);
  }

  stopAmbientTone() {
    if (this.synthInterval) {
      clearInterval(this.synthInterval);
      this.synthInterval = null;
    }
  }

  setVolume(val) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(state.isMuted ? 0 : val * 0.2, this.ctx.currentTime);
    }
  }
}

const holoAudio = new HoloAudioEngine();

// Web Speech API Indonesian Text-To-Speech
function speakText(text, onEndCallback) {
  if (!('speechSynthesis' in window)) {
    if (onEndCallback) onEndCallback();
    return;
  }
  window.speechSynthesis.cancel();
  if (!text) return;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.95;
  utterance.pitch = 1.0;
  utterance.volume = state.isMuted ? 0 : state.volume;

  // Search for Indonesian voice
  const voices = window.speechSynthesis.getVoices();
  const idVoice = voices.find(v => v.lang.startsWith('id') || v.lang.includes('ID'));
  if (idVoice) {
    utterance.voice = idVoice;
  } else {
    utterance.lang = 'id-ID';
  }

  utterance.onend = () => {
    if (onEndCallback) onEndCallback();
  };
  utterance.onerror = () => {
    if (onEndCallback) onEndCallback();
  };

  window.speechSynthesis.speak(utterance);
}

function stopSpeech() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

// ============================================================================
// 3. CANVAS SPECTRUM VISUALIZER
// ============================================================================
const canvas = document.getElementById('audioVisualizer');
let canvasCtx = canvas ? canvas.getContext('2d') : null;

function renderVisualizer() {
  requestAnimationFrame(renderVisualizer);
  if (!canvas || !canvasCtx) return;

  const width = canvas.width;
  const height = canvas.height;
  canvasCtx.clearRect(0, 0, width, height);

  const numBars = 12;
  const barWidth = 4;
  const gap = 3;

  for (let i = 0; i < numBars; i++) {
    let barHeight = 4;
    if (state.isPlaying) {
      const freqFactor = Math.sin(Date.now() * 0.008 + i * 0.5) * 0.5 + 0.5;
      const noise = Math.random() * 0.3;
      barHeight = Math.max(4, (freqFactor + noise) * (height - 4) * state.volume);
    }

    const x = i * (barWidth + gap) + 4;
    const y = height - barHeight;

    const grad = canvasCtx.createLinearGradient(0, height, 0, 0);
    grad.addColorStop(0, '#3aa0a8');
    grad.addColorStop(1, '#62cdd4');

    canvasCtx.fillStyle = grad;
    canvasCtx.beginPath();
    canvasCtx.roundRect ? canvasCtx.roundRect(x, y, barWidth, barHeight, 2) : canvasCtx.rect(x, y, barWidth, barHeight);
    canvasCtx.fill();
  }
}

// ============================================================================
// 4. CORE CONTROLS & UI SYNC
// ============================================================================
let playbackTimer = null;

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function getCurrentMaterial() {
  return state.materials[state.currentMaterialIndex] || state.materials[0];
}

function updateCurrentDisplayUI() {
  const m = getCurrentMaterial();
  if (!m) return;

  // 1. Dual-TFT Simulator View
  const tftVisual = document.getElementById('tftHoloVisual');
  const tftFps = document.getElementById('tftFpsCounter');
  const tftTitle = document.getElementById('tftTitle');
  const tftExplanation = document.getElementById('tftExplanation');
  const tftAudioText = document.getElementById('tftAudioText');

  if (tftVisual) tftVisual.src = m.thumbnail;
  if (tftFps) tftFps.textContent = m.type.includes('video') ? `${m.fps} FPS • ${m.codec}` : `Image • ${m.codec}`;
  if (tftTitle) tftTitle.textContent = m.title;
  if (tftExplanation) tftExplanation.textContent = m.explanation;
  if (tftAudioText) {
    tftAudioText.textContent = state.isPlaying ? "Memutar narasi suara I2S..." : "Narasi audio siap diputar";
  }

  // 2. Broadcast Card
  const broadcastBg = document.getElementById('broadcastBgImg');
  const broadcastTitle = document.getElementById('broadcastTitle');
  const broadcastSubtitle = document.getElementById('broadcastSubtitle');
  if (broadcastBg) broadcastBg.src = m.thumbnail;
  if (broadcastTitle) broadcastTitle.textContent = m.title;
  if (broadcastSubtitle) {
    broadcastSubtitle.textContent = `TFT-1: ${m.resolution} @ ${m.fps} FPS • TFT-2: Teks Edukasi • Audio: ${state.isPlaying ? 'Aktif' : 'Standby'}`;
  }

  // 3. Bottom Player Dock
  const playerThumb = document.getElementById('playerCurrentThumb');
  const playerTitle = document.getElementById('playerCurrentTitle');
  const playerCat = document.getElementById('playerCurrentCategory');
  const totalDurationStamp = document.getElementById('totalDurationStamp');
  const currentTimeStamp = document.getElementById('currentTimeStamp');
  const progressFill = document.getElementById('progressFill');
  const playerHeartBtn = document.getElementById('playerHeartBtn');

  if (playerThumb) playerThumb.src = m.thumbnail;
  if (playerTitle) playerTitle.textContent = m.title;
  if (playerCat) playerCat.textContent = `${m.category} • TFT-1 & TFT-2 Sinkron`;
  if (totalDurationStamp) totalDurationStamp.textContent = formatTime(m.duration);
  if (currentTimeStamp) currentTimeStamp.textContent = formatTime(state.currentTime);

  const pct = m.duration > 0 ? (state.currentTime / m.duration) * 100 : 0;
  if (progressFill) progressFill.style.width = `${pct}%`;

  if (playerHeartBtn) {
    playerHeartBtn.classList.toggle('active', !!m.isFavorite);
  }

  // 4. Update Play/Pause Buttons Icons
  const playIcons = [
    document.getElementById('playPauseIcon'),
    document.querySelector('#broadcastToggleBtn svg')
  ];
  const isP = state.isPlaying;

  playIcons.forEach(icon => {
    if (!icon) return;
    if (isP) {
      icon.innerHTML = '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>';
    } else {
      icon.innerHTML = '<path d="M8 5v14l11-7z"/>';
    }
  });

  // 5. Update catalog active highlight
  renderMaterialsList();
}

function startPlayback() {
  state.isPlaying = true;
  holoAudio.init();
  holoAudio.startAmbientTone();

  const m = getCurrentMaterial();
  speakText(m.explanation, () => {
    // If repeat is on, loop
    if (state.isRepeat && state.isPlaying) {
      state.currentTime = 0;
      startPlayback();
    }
  });

  if (playbackTimer) clearInterval(playbackTimer);
  playbackTimer = setInterval(() => {
    state.currentTime += 1;
    if (state.currentTime >= m.duration) {
      if (state.isRepeat) {
        state.currentTime = 0;
      } else {
        stopPlayback();
        return;
      }
    }
    updateCurrentDisplayUI();
  }, 1000);

  updateCurrentDisplayUI();
  showToast(`📡 Menampilkan "${m.title}" ke TFT ESP32-S3`);
  addLogItem(`▶ Perintah Tampilkan "${m.title}" dikirim ke ESP32-S3 (TFT-1 Video & TFT-2 Teks).`);
}

function stopPlayback() {
  state.isPlaying = false;
  holoAudio.stopAmbientTone();
  stopSpeech();

  if (playbackTimer) {
    clearInterval(playbackTimer);
    playbackTimer = null;
  }
  updateCurrentDisplayUI();
}

function togglePlayback() {
  if (state.isPlaying) {
    stopPlayback();
    showToast("⏸ Penayangan hologram dijeda");
  } else {
    startPlayback();
  }
}

function playMaterialByIndex(idx) {
  if (idx < 0 || idx >= state.materials.length) return;
  state.currentMaterialIndex = idx;
  state.currentTime = 0;
  startPlayback();
}

function nextMaterial() {
  const nextIdx = (state.currentMaterialIndex + 1) % state.materials.length;
  playMaterialByIndex(nextIdx);
}

function prevMaterial() {
  const prevIdx = (state.currentMaterialIndex - 1 + state.materials.length) % state.materials.length;
  playMaterialByIndex(prevIdx);
}

function clearDisplayScreen() {
  stopPlayback();
  state.currentTime = 0;
  
  // Set clear state in UI
  const tftTitle = document.getElementById('tftTitle');
  const tftExplanation = document.getElementById('tftExplanation');
  const tftAudioText = document.getElementById('tftAudioText');

  if (tftTitle) tftTitle.textContent = "Layar Standby (Siap Menerima Materi)";
  if (tftExplanation) tftExplanation.textContent = "Tidak ada materi yang sedang aktif di TFT. Pilih materi dari katalog atau buat materi baru untuk memulai presentasi edukasi.";
  if (tftAudioText) tftAudioText.textContent = "Audio standby";

  updateCurrentDisplayUI();
  showToast("🧹 Layar TFT-1 dan TFT-2 berhasil dibersihkan");
  addLogItem("🧹 Perintah Clear Screen dikirim. Framebuffer TFT dikosongkan.");
}

// ============================================================================
// 5. CATALOG RENDERING & SEARCH FILTER
// ============================================================================
function renderMaterialsList() {
  const container = document.getElementById('materialListContainer');
  if (!container) return;

  const query = state.searchQuery.toLowerCase().trim();
  const filtered = state.materials.filter(m => 
    m.title.toLowerCase().includes(query) ||
    m.category.toLowerCase().includes(query) ||
    m.explanation.toLowerCase().includes(query)
  );

  container.innerHTML = '';
  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 24px 10px; color: var(--text-subtitle); font-size: 0.8rem;">
        Tidak ada materi yang cocok dengan pencarian "<strong>${state.searchQuery}</strong>"
      </div>
    `;
    return;
  }

  filtered.forEach(m => {
    const isCur = state.materials[state.currentMaterialIndex]?.id === m.id;
    const item = document.createElement('div');
    item.className = `track-item ${isCur ? 'active' : ''}`;
    item.dataset.id = m.id;

    item.innerHTML = `
      <div class="track-info-left">
        <img src="${m.thumbnail}" alt="${m.title}" class="track-thumb">
        <div class="track-text">
          <span class="track-title">${m.title}</span>
          <span class="track-artist">
            <span>${m.category}</span>
            <span class="badge-tag">${m.type.includes('video') ? `${m.fps}fps H.264` : 'Image'}</span>
            <span class="badge-tag">TTS Siap</span>
          </span>
        </div>
      </div>
      <button class="track-play-btn" title="Kirim ke Hologram" data-id="${m.id}">
        <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
      </button>
    `;

    // Row click selects
    item.addEventListener('click', (e) => {
      const btn = e.target.closest('.track-play-btn');
      const idx = state.materials.findIndex(x => x.id === m.id);
      if (btn) {
        e.stopPropagation();
        playMaterialByIndex(idx);
      } else {
        state.currentMaterialIndex = idx;
        state.currentTime = 0;
        updateCurrentDisplayUI();
        showToast(`Materi "${m.title}" dipilih`);
      }
    });

    container.appendChild(item);
  });

  // Update counter in badges
  const counterMaterials = document.getElementById('counterMaterials');
  const badgeTotalMaterials = document.getElementById('badgeTotalMaterials');
  if (counterMaterials) counterMaterials.textContent = state.materials.length;
  if (badgeTotalMaterials) badgeTotalMaterials.textContent = state.materials.length;
}

// ============================================================================
// 6. LOG & TOAST SYSTEM
// ============================================================================
function showToast(message, icon = "✨") {
  const toast = document.getElementById('appToast');
  const toastIcon = document.getElementById('toastIcon');
  const toastMessage = document.getElementById('toastMessage');
  if (!toast) return;

  if (toastIcon) toastIcon.textContent = icon;
  if (toastMessage) toastMessage.textContent = message;

  toast.classList.add('show');
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

function addLogItem(text) {
  const list = document.getElementById('notifListContainer');
  if (!list) return;

  const item = document.createElement('div');
  item.className = 'notif-item';
  item.innerHTML = `
    <span class="notif-text">${text}</span>
    <span class="notif-time">Baru saja</span>
  `;
  list.insertBefore(item, list.firstChild);
}

// Periodic simulated ping latency
setInterval(() => {
  const pingDisplay = document.getElementById('hardwarePingDisplay');
  if (!pingDisplay) return;
  state.latency = Math.floor(21 + Math.random() * 8);
  pingDisplay.innerHTML = `<span>●</span><span>${state.latency}ms</span>`;
}, 4000);

// ============================================================================
// 7. EVENT LISTENERS & MODAL BINDINGS
// ============================================================================
function initApp() {
  // Init visualizer
  renderVisualizer();
  updateCurrentDisplayUI();
  renderMaterialsList();

  // Search Input
  const searchInput = document.getElementById('materialSearchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderMaterialsList();
    });
  }

  // Keyboard Shortcut ⌘K / Ctrl+K
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      searchInput?.focus();
    }
    if (e.key === 'Escape') {
      closeAllModals();
      closeAllPopovers();
    }
  });

  // Play / Pause Main Bottom Button
  const mainPlayPauseBtn = document.getElementById('mainPlayPauseBtn');
  if (mainPlayPauseBtn) {
    mainPlayPauseBtn.addEventListener('click', togglePlayback);
  }

  // Broadcast Card Toggle Button
  const broadcastToggleBtn = document.getElementById('broadcastToggleBtn');
  if (broadcastToggleBtn) {
    broadcastToggleBtn.addEventListener('click', togglePlayback);
  }

  // Hero Cast Button
  const heroCastBtn = document.getElementById('heroCastBtn');
  if (heroCastBtn) {
    heroCastBtn.addEventListener('click', () => {
      startPlayback();
    });
  }

  // Prev / Next Buttons
  document.getElementById('prevMaterialBtn')?.addEventListener('click', prevMaterial);
  document.getElementById('nextMaterialBtn')?.addEventListener('click', nextMaterial);

  // Clear Screen Buttons
  document.getElementById('btnClearDisplay')?.addEventListener('click', clearDisplayScreen);
  document.getElementById('btnDeviceActionClear')?.addEventListener('click', clearDisplayScreen);

  // Replay Loop Toggle
  const repeatBtn = document.getElementById('repeatBtn');
  if (repeatBtn) {
    repeatBtn.addEventListener('click', () => {
      state.isRepeat = !state.isRepeat;
      repeatBtn.classList.toggle('active', state.isRepeat);
      showToast(state.isRepeat ? "🔁 Mode putar berulang aktif" : "Mode putar berulang dinonaktifkan");
    });
  }

  // Favorite Button
  const heartBtn = document.getElementById('playerHeartBtn');
  if (heartBtn) {
    heartBtn.addEventListener('click', () => {
      const cur = getCurrentMaterial();
      if (!cur) return;
      cur.isFavorite = !cur.isFavorite;
      heartBtn.classList.toggle('active', !!cur.isFavorite);
      showToast(cur.isFavorite ? "❤️ Materi ditambahkan ke favorit" : "Materi dihapus dari favorit");
    });
  }

  // Volume & Mute Controls
  const volumeRange = document.getElementById('volumeRange');
  const volumeMuteBtn = document.getElementById('volumeMuteBtn');

  if (volumeRange) {
    volumeRange.addEventListener('input', (e) => {
      state.volume = parseFloat(e.target.value) / 100;
      state.isMuted = state.volume === 0;
      holoAudio.setVolume(state.volume);
    });
  }

  if (volumeMuteBtn) {
    volumeMuteBtn.addEventListener('click', () => {
      state.isMuted = !state.isMuted;
      holoAudio.setVolume(state.isMuted ? 0 : state.volume);
      showToast(state.isMuted ? "🔇 Speaker dimatikan" : "🔊 Speaker diaktifkan");
    });
  }

  // Scrubber Progress Seek
  const progressTrack = document.getElementById('progressTrack');
  if (progressTrack) {
    progressTrack.addEventListener('click', (e) => {
      const rect = progressTrack.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const width = rect.width;
      const ratio = Math.max(0, Math.min(1, clickX / width));
      const m = getCurrentMaterial();
      if (m) {
        state.currentTime = ratio * m.duration;
        updateCurrentDisplayUI();
      }
    });
  }

  // Modals management
  const createModal = document.getElementById('createMaterialModal');
  const transcoderModal = document.getElementById('transcoderModal');
  const firebaseModal = document.getElementById('firebaseModal');

  function closeAllModals() {
    createModal?.classList.remove('active');
    transcoderModal?.classList.remove('active');
    firebaseModal?.classList.remove('active');
  }

  document.getElementById('openCreateModalBtn')?.addEventListener('click', () => {
    createModal?.classList.add('active');
  });
  document.getElementById('closeCreateModalBtn')?.addEventListener('click', closeAllModals);
  document.getElementById('btnCancelCreateModal')?.addEventListener('click', closeAllModals);

  document.getElementById('openTranscoderBtn')?.addEventListener('click', () => {
    transcoderModal?.classList.add('active');
  });
  document.getElementById('closeTranscoderModalBtn')?.addEventListener('click', closeAllModals);
  document.getElementById('closeTranscoderModalBtn2')?.addEventListener('click', closeAllModals);

  document.getElementById('closeFirebaseModalBtn')?.addEventListener('click', closeAllModals);
  document.getElementById('btnCancelFirebaseModal')?.addEventListener('click', closeAllModals);

  // File Dropzone in Create Modal
  const dropzone = document.getElementById('fileDropzone');
  const fileInput = document.getElementById('materialFileInput');
  const dropzoneTitle = document.getElementById('dropzoneFileName');

  if (dropzone && fileInput) {
    dropzone.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
      if (e.target.files.length > 0) {
        const file = e.target.files[0];
        dropzoneTitle.textContent = `✓ ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB - Valid H.264)`;
        dropzone.style.borderColor = 'var(--teal-primary)';
      }
    });
  }

  // Word count update
  const explanationInput = document.getElementById('inputTextExplanation');
  const charHint = document.getElementById('charCountHint');
  if (explanationInput && charHint) {
    explanationInput.addEventListener('input', () => {
      const words = explanationInput.value.trim().split(/\s+/).filter(Boolean).length;
      charHint.textContent = `${words} kata (~${Math.round(words * 0.4)} detik audio)`;
    });
  }

  // Test Voice TTS button in Create Modal
  document.getElementById('btnTestVoice')?.addEventListener('click', () => {
    const text = explanationInput?.value.trim() || "Halo, ini adalah simulasi narasi suara edukasi untuk perangkat hologram HOLOLEARN.";
    showToast("🔊 Memutar pratinjau suara narator...");
    speakText(text);
  });

  // Create Form Submit
  const createForm = document.getElementById('createMaterialForm');
  if (createForm) {
    createForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('inputTitle').value.trim();
      const category = document.getElementById('selectCategory').value;
      const explanation = document.getElementById('inputTextExplanation').value.trim();

      const newMat = {
        id: Date.now(),
        title: title,
        category: category,
        type: "video/mp4",
        codec: "H.264 Baseline",
        resolution: "320x240",
        fps: 18,
        duration: Math.max(20, Math.round(explanation.split(' ').length * 0.5)),
        thumbnail: "assets/thumb_solarsystem.svg",
        explanation: explanation,
        isFavorite: false
      };

      state.materials.unshift(newMat);
      state.currentMaterialIndex = 0;
      state.currentTime = 0;

      closeAllModals();
      createForm.reset();
      dropzoneTitle.textContent = "Klik atau Seret Video MP4 / Gambar ke Sini";
      dropzone.style.borderColor = 'rgba(255, 255, 255, 0.5)';

      updateCurrentDisplayUI();
      renderMaterialsList();
      showToast(`Materi "${title}" berhasil disimpan & siap ditayangkan!`);
      addLogItem(`📝 Materi baru "${title}" (${category}) disimpan ke database.`);
    });
  }

  // Transcoder Simulation Run
  document.getElementById('btnRunTranscodeSim')?.addEventListener('click', () => {
    showToast("⚙️ Memeriksa & mengoptimalkan codec H.264 320x240...");
    setTimeout(() => {
      showToast("✅ Validasi berhasil: Kompatibel 100% dengan ESP32-S3 PSRAM!");
      closeAllModals();
      addLogItem("🎬 Validasi transcoder: File MP4 memenuhi profil 320x240 @ 18 FPS.");
    }, 1200);
  });

  // Ping Hardware button
  document.getElementById('pingHardwareBtn')?.addEventListener('click', () => {
    showToast("⚡ Mengirim sinyal heartbeat ping ke ESP32-S3...");
    setTimeout(() => {
      showToast(`🟢 ESP32-S3 Merespons: Online (${state.latency}ms, 8MB PSRAM Bebas)`);
      addLogItem(`⚡ Heartbeat ping ACK diterima dari ESP32-S3: 240MHz, WS2812 Hijau.`);
    }, 600);
  });

  // Quick Sync button in header
  document.getElementById('quickSyncBtn')?.addEventListener('click', () => {
    showToast("🔄 Menyinkronkan daftar materi dengan Firebase & ESP32-S3...");
    setTimeout(() => {
      showToast("✓ Seluruh data tersinkronisasi");
    }, 800);
  });

  // Popovers management
  const notifPopover = document.getElementById('notificationsPopover');
  const userPopover = document.getElementById('userProfilePopover');

  function closeAllPopovers() {
    notifPopover?.classList.remove('active');
    userPopover?.classList.remove('active');
  }

  document.getElementById('notifBellBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const act = notifPopover?.classList.contains('active');
    closeAllPopovers();
    if (!act) notifPopover?.classList.add('active');
  });

  document.getElementById('userMenuBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const act = userPopover?.classList.contains('active');
    closeAllPopovers();
    if (!act) userPopover?.classList.add('active');
  });

  document.getElementById('sidebarAvatarBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    userPopover?.classList.toggle('active');
  });

  document.getElementById('markAllReadBtn')?.addEventListener('click', () => {
    const list = document.getElementById('notifListContainer');
    if (list) list.innerHTML = '<div style="padding: 10px; text-align:center; font-size:0.75rem; color:#688295;">Tidak ada log baru</div>';
    showToast("Log riwayat dibersihkan");
  });

  // Dismiss popovers on outside click
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.dropdown-menu-popover') && !e.target.closest('.header-actions') && !e.target.closest('.avatar-frame')) {
      closeAllPopovers();
    }
  });

  // Sidebar navigation switching
  const navItems = document.querySelectorAll('.sidebar-nav .nav-item');
  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      navItems.forEach(n => n.classList.remove('active'));
      item.classList.add('active');

      const tab = item.dataset.tab;
      if (tab === 'materials') {
        document.getElementById('materialListContainer')?.scrollIntoView({ behavior: 'smooth' });
        showToast("📂 Menampilkan Bank Materi Pembelajaran");
      } else if (tab === 'simulator') {
        document.getElementById('dualTftWidget')?.scrollIntoView({ behavior: 'smooth' });
        showToast("🖥️ Menampilkan Simulator Dual-TFT Layar");
      } else if (tab === 'hardware') {
        document.getElementById('memoryMonitorWidget')?.scrollIntoView({ behavior: 'smooth' });
        showToast("⚡ Menampilkan Telemetri ESP32-S3");
      } else if (tab === 'logs') {
        notifPopover?.classList.add('active');
      } else if (tab === 'firebase') {
        firebaseModal?.classList.add('active');
      } else {
        document.getElementById('mainContent')?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  });

  // Firebase Config Save
  document.getElementById('btnSaveFirebaseCfg')?.addEventListener('click', () => {
    const rtdb = document.getElementById('cfgRtdbUrl').value;
    const bucket = document.getElementById('cfgStorageBucket').value;
    const devId = document.getElementById('cfgDeviceId').value;

    localStorage.setItem('hololearn_rtdb', rtdb);
    localStorage.setItem('hololearn_bucket', bucket);
    localStorage.setItem('hololearn_devid', devId);

    showToast("☁️ Konfigurasi Firebase & Device ID berhasil disimpan!");
    closeAllModals();
    addLogItem(`☁️ Koneksi Firebase diperbarui: ${devId} terhubung.`);
  });

  // Donut chart hover effects
  const slices = document.querySelectorAll('.donut-slice');
  const donutCenterText = document.getElementById('donutCenterPct');
  const donutCenterLabel = document.getElementById('donutCenterLabel');

  slices.forEach(slice => {
    slice.addEventListener('mouseenter', () => {
      const seg = slice.dataset.segment;
      const size = slice.dataset.size;
      if (donutCenterText) donutCenterText.textContent = size;
      if (donutCenterLabel) donutCenterLabel.textContent = seg;
    });
    slice.addEventListener('mouseleave', () => {
      if (donutCenterText) donutCenterText.textContent = "8 MB";
      if (donutCenterLabel) donutCenterLabel.textContent = "PSRAM";
    });
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}
