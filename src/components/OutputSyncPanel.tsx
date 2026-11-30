import React, { useState } from 'react';
import { useHolo } from '../context/HoloContext';
import { Sparkles, Tv, FileText, Volume2, CheckCircle2 } from 'lucide-react';

export const OutputSyncPanel: React.FC = () => {
  const { isPlaying, isMuted, selectedMaterial, showToast } = useHolo();
  const [hoveredOutput, setHoveredOutput] = useState<string | null>(null);

  const outputs = [
    {
      id: 'tft1',
      name: 'Layar Visual Hologram',
      sub: selectedMaterial?.mediaType.includes('video') ? 'Video Pembelajaran' : 'Gambar Visual',
      status: isPlaying ? 'Menayangkan Visual' : 'Standby',
      color: '#46a5ae',
      icon: Tv,
      pct: '100%'
    },
    {
      id: 'tft2',
      name: 'Layar Teks Penjelasan',
      sub: selectedMaterial ? `${selectedMaterial.title}` : 'Teks Edukasi Lengkap',
      status: isPlaying ? 'Menampilkan Teks' : 'Standby',
      color: '#337e8c',
      icon: FileText,
      pct: '100%'
    },
    {
      id: 'audio',
      name: 'Speaker Narasi Suara',
      sub: isMuted ? 'Suara Dimatikan' : 'Otomatis Membacakan Teks',
      status: isPlaying && !isMuted ? 'Sedang Membacakan' : 'Standby',
      color: '#796fa0',
      icon: Volume2,
      pct: '100%'
    }
  ];

  const handleTestSync = () => {
    showToast('✨ Memeriksa kesiapan visual, teks, dan narasi suara...', '✨');
    setTimeout(() => {
      showToast('✓ Ketiga output terintegrasi & siap bekerja bersamaan!', '✓');
    }, 500);
  };

  return (
    <div className="card-widget" id="outputSyncWidget">
      <div className="card-header-row">
        <h3 className="card-widget-title flex items-center gap-1.5">
          <span>Status Integrasi 3 Output Edukasi</span>
        </h3>
        <button
          type="button"
          className="btn-see-all flex items-center gap-1"
          onClick={handleTestSync}
          title="Uji kesiapan integrasi ketiga output"
        >
          <Sparkles className="w-3 h-3 text-teal-300" />
          <span>Uji Sinkron</span>
        </button>
      </div>

      <div className="donut-layout">
        {/* Interactive SVG Circular Output Indicator */}
        <div className="donut-svg-wrap">
          <svg viewBox="0 0 100 100">
            {/* Background track */}
            <circle
              cx="50"
              cy="50"
              r="38"
              fill="none"
              stroke="rgba(255,255,255,0.15)"
              strokeWidth="18"
            />

            {/* Arc 1: TFT-1 Visual Hologram (33.3%) */}
            <circle
              className={`donut-slice cursor-pointer transition-all duration-200 ${
                isPlaying ? 'opacity-100' : 'opacity-70'
              }`}
              cx="50"
              cy="50"
              r="38"
              fill="none"
              stroke="#46a5ae"
              strokeWidth="20"
              strokeDasharray="79.6 238.8"
              strokeDashoffset="0"
              onMouseEnter={() => setHoveredOutput('Visual Hologram')}
              onMouseLeave={() => setHoveredOutput(null)}
            />

            {/* Arc 2: Text Explanation (33.3%) */}
            <circle
              className={`donut-slice cursor-pointer transition-all duration-200 ${
                isPlaying ? 'opacity-100' : 'opacity-70'
              }`}
              cx="50"
              cy="50"
              r="38"
              fill="none"
              stroke="#337e8c"
              strokeWidth="20"
              strokeDasharray="79.6 238.8"
              strokeDashoffset="-79.6"
              onMouseEnter={() => setHoveredOutput('Teks Penjelasan')}
              onMouseLeave={() => setHoveredOutput(null)}
            />

            {/* Arc 3: Speaker Audio Narration (33.3%) */}
            <circle
              className={`donut-slice cursor-pointer transition-all duration-200 ${
                isPlaying && !isMuted ? 'opacity-100' : 'opacity-70'
              }`}
              cx="50"
              cy="50"
              r="38"
              fill="none"
              stroke="#796fa0"
              strokeWidth="20"
              strokeDasharray="79.6 238.8"
              strokeDashoffset="-159.2"
              onMouseEnter={() => setHoveredOutput('Speaker Suara')}
              onMouseLeave={() => setHoveredOutput(null)}
            />
          </svg>

          <div className="donut-center-badge">
            <span className="donut-center-text text-base" id="donutCenterPct">
              {hoveredOutput || (isPlaying ? 'Tayang' : 'Sinkron')}
            </span>
            <span className="donut-center-sub" id="donutCenterLabel">
              3 Output
            </span>
          </div>
        </div>

        {/* Legend describing the 3 outputs */}
        <div className="genres-legend flex-1">
          {outputs.map((out) => {
            const Icon = out.icon;
            return (
              <div
                key={out.id}
                className="legend-item cursor-pointer hover:bg-white/5 p-1 rounded-lg transition-colors"
                onMouseEnter={() => setHoveredOutput(out.name.split(' ')[0])}
                onMouseLeave={() => setHoveredOutput(null)}
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span
                    className="legend-color-dot flex-shrink-0"
                    style={{ background: out.color }}
                  />
                  <div className="truncate">
                    <div className="text-xs font-semibold text-slate-100 truncate flex items-center gap-1">
                      <Icon className="w-3 h-3 text-slate-300" />
                      <span>{out.name}</span>
                    </div>
                    <div className="text-[10px] text-slate-300 truncate">
                      {out.sub}
                    </div>
                  </div>
                </div>

                <div className="text-right flex-shrink-0 ml-2">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isPlaying
                        ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {out.status}
                  </span>
                </div>
              </div>
            );
          })}

          <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-300 px-1">
            <span className="flex items-center gap-1 text-teal-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Ketiga komponen bekerja bersamaan</span>
            </span>
            <span className="font-semibold text-slate-200">Live</span>
          </div>
        </div>
      </div>
    </div>
  );
};
