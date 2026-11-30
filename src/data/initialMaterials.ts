import { EducationalMaterial } from '../types';

/**
 * Helper to derive concise TFT-2 summary points automatically from a full narration text
 * when migrating legacy materials or using the 1-click auto-summary helper.
 */
export function summarizeToTftPoints(narration: string, maxPoints = 4): string[] {
  if (!narration || !narration.trim()) return [];
  const rawSentences = narration
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/^[•\-*\d.)\s]+/, '').trim())
    .filter((s) => s.length > 4);

  if (rawSentences.length === 0) return [];

  return rawSentences.slice(0, maxPoints).map((sentence) => {
    const cleaned = sentence.replace(/[.!?]+$/, '').trim();
    if (cleaned.length <= 68) return cleaned;
    // Trim cleanly at word boundary around 64 chars for compact TFT readability
    const words = cleaned.split(/\s+/);
    let acc = '';
    for (const w of words) {
      if ((acc + ' ' + w).trim().length > 64) break;
      acc = (acc + ' ' + w).trim();
    }
    return acc;
  });
}

export const INITIAL_MATERIALS: EducationalMaterial[] = [
  {
    id: 'mat_solarsystem_01',
    title: 'Tata Surya & Orbit Planet',
    category: 'Astronomi',
    tftSummaryPoints: [
      'Pusat Tata Surya: Matahari mengikat 8 planet melalui gaya gravitasi',
      'Planet Kebumian: Merkurius, Venus, Bumi, dan Mars (permukaan batuan)',
      'Raksasa Gas & Es: Yupiter, Saturnus, Uranus, dan Neptunus',
      'Lintasan Orbit: Seluruh planet bergerak stabil dalam jalur elips',
    ],
    explanation:
      'Tata surya terdiri dari Matahari sebagai pusat gravitasi dan delapan planet yang mengitarinya dalam orbit elips. Planet-planet terbagi menjadi kelompok kebumian (Merkurius, Venus, Bumi, Mars) serta raksasa gas dan es (Yupiter, Saturnus, Uranus, Neptunus). Gaya gravitasi matahari menjaga kesetimbangan lintasan seluruh benda langit dalam tata surya.',
    mediaType: 'video/mp4',
    mediaUrl: 'assets/video_solarsystem.mp4',
    thumbnailUrl: 'assets/thumb_solarsystem.svg',
    codec: 'H.264 Baseline',
    resolution: '320×240',
    width: 320,
    height: 240,
    fps: 20,
    duration: 27,
    fileSize: 1450000,
    isCompatible: true,
    status: 'ready',
    isFavorite: true,
    isVideoAudioEnabled: false,
    createdAt: Date.now() - 86400000 * 3,
    updatedAt: Date.now() - 86400000 * 3,
  },
  {
    id: 'mat_heart_02',
    title: 'Anatomi Jantung 4 Ruang',
    category: 'Biologi',
    tftSummaryPoints: [
      '4 Ruang Utama: Atrium & Ventrikel kanan (dekstra) serta kiri (sinistra)',
      'Fungsi Katup: Trikuspidalis & bikuspidalis mencegah aliran balik darah',
      'Sisi Kanan: Menerima darah miskin O₂ dan memompa menuju paru-paru',
      'Sisi Kiri & Aorta: Memompa darah kaya O₂ ke seluruh jaringan tubuh',
    ],
    explanation:
      'Jantung manusia memiliki empat ruang utama: atrium dekstra, ventrikel dekstra, atrium sinistra, dan ventrikel sinistra. Katup trikuspidalis dan bikuspidalis mencegah aliran balik darah. Darah beroksigen dipompakan ke seluruh tubuh melalui aorta dengan kontraksi ritmik yang teratur untuk memasok nutrisi jaringan sel.',
    mediaType: 'video/mp4',
    mediaUrl: 'assets/video_heart.mp4',
    thumbnailUrl: 'assets/thumb_heart.svg',
    codec: 'H.264 Baseline',
    resolution: '320×240',
    width: 320,
    height: 240,
    fps: 20,
    duration: 23,
    fileSize: 1680000,
    isCompatible: true,
    status: 'ready',
    isFavorite: false,
    isVideoAudioEnabled: false,
    createdAt: Date.now() - 86400000 * 2,
    updatedAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'mat_atom_03',
    title: 'Model Atom Rutherford-Bohr',
    category: 'Fisika',
    tftSummaryPoints: [
      'Inti Atom: Bermuatan positif (proton & neutron) di pusat atom',
      'Kulit Stasioner: Elektron mengorbit pada tingkat energi diskret (n=1,2,3)',
      'Tanpa Radiasi Kontinu: Elektron stabil selama berada di kulit tetap',
      'Transisi Kuantum: Pindah kulit memancarkan/menyerap foton (ΔE = h·f)',
    ],
    explanation:
      'Model atom Bohr menggambarkan inti atom bermuatan positif yang dikelilingi oleh elektron pada tingkat energi stasioner tertentu tanpa memancarkan radiasi secara kontinu. Perpindahan elektron antar kulit stasioner menghasilkan atau menyerap foton dengan frekuensi diskret yang terkuantisasi (h·f).',
    mediaType: 'video/mp4',
    mediaUrl: 'assets/video_atom.mp4',
    thumbnailUrl: 'assets/thumb_atom.svg',
    codec: 'H.264 Baseline',
    resolution: '320×240',
    width: 320,
    height: 240,
    fps: 20,
    duration: 20,
    fileSize: 1120000,
    isCompatible: true,
    status: 'ready',
    isFavorite: true,
    isVideoAudioEnabled: false,
    createdAt: Date.now() - 86400000,
    updatedAt: Date.now() - 86400000,
  },
  {
    id: 'mat_dna_04',
    title: 'Struktur DNA & Heliks Ganda',
    category: 'Genetika',
    tftSummaryPoints: [
      'Heliks Ganda: Dua untai polinukleotida tersusun antiparalel (5′→3′ & 3′→5′)',
      'Rangka Luar: Tersusun atas gugus gula deoksiribosa dan fosfat',
      'Pasangan A = T: Adenin berikatan dengan Timin (2 ikatan hidrogen)',
      'Pasangan G ≡ C: Guanin berikatan dengan Sitosin (3 ikatan hidrogen)',
    ],
    explanation:
      'Asam Deoksiribonukleat (DNA) tersusun atas dua untai polinukleotida yang membentuk struktur heliks ganda antiparalel. Pasangan basa nitrogen komplementer diikat oleh ikatan hidrogen: Adenin berpasangan dengan Timin melalui dua ikatan, serta Guanin dengan Sitosin melalui tiga ikatan hidrogen yang stabil.',
    mediaType: 'image/png',
    mediaUrl: 'assets/diagram_dna.png',
    thumbnailUrl: 'assets/thumb_dna.svg',
    codec: 'PNG RGB565',
    resolution: '320×240',
    width: 320,
    height: 240,
    fps: 0,
    duration: 23,
    fileSize: 92000,
    isCompatible: true,
    status: 'ready',
    isFavorite: false,
    isVideoAudioEnabled: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
];
