import React, { useState } from 'react';
import { useHolo } from '../context/HoloContext';
import { RefreshCw } from 'lucide-react';

interface SegmentInfo {
  name: string;
  size: string;
  pct: string;
  color: string;
}

const SEGMENTS: SegmentInfo[] = [
  { name: 'Video Buffer (TFT-1)', size: '2.8 MB', pct: '35%', color: '#46a5ae' },
  { name: 'Network / Stream', size: '2.4 MB', pct: '30%', color: '#337e8c' },
  { name: 'Audio I2S Buffer', size: '1.6 MB', pct: '20%', color: '#796fa0' },
  { name: 'Free PSRAM Heap', size: '1.2 MB', pct: '15%', color: '#5f9687' },
];

export const MemoryMonitor: React.FC = () => {
  const { showToast } = useHolo();
  const [centerText, setCenterText] = useState<string>('8 MB');
  const [centerSub, setCenterSub] = useState<string>('PSRAM');

  const handleRefetch = () => {
    showToast('⚡ Mengambil status memori heap ESP32-S3...', '⚡');
    setTimeout(() => {
      showToast('✓ Alokasi PSRAM: 1.2 MB bebas dari 8 MB total');
    }, 500);
  };

  return (
    <div className="card-widget" id="memoryMonitorWidget">
      <div className="card-header-row">
        <h3 className="card-widget-title">Alokasi Memori ESP32-S3</h3>
        <button
          type="button"
          className="btn-see-all flex items-center gap-1"
          id="btnRefreshMemory"
          onClick={handleRefetch}
        >
          <RefreshCw className="w-3 h-3" />
          <span>Refetch</span>
        </button>
      </div>

      <div className="donut-layout">
        {/* Interactive SVG Donut Chart */}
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

            {/* Video Buffer 35% */}
            <circle
              className="donut-slice cursor-pointer transition-all duration-200 hover:opacity-80"
              cx="50"
              cy="50"
              r="38"
              fill="none"
              stroke="#46a5ae"
              strokeWidth="20"
              strokeDasharray="83.5 238.8"
              strokeDashoffset="0"
              onMouseEnter={() => {
                setCenterText('2.8 MB');
                setCenterSub('Video Buffer');
              }}
              onMouseLeave={() => {
                setCenterText('8 MB');
                setCenterSub('PSRAM');
              }}
            />

            {/* Stream & Network Buffer 30% */}
            <circle
              className="donut-slice cursor-pointer transition-all duration-200 hover:opacity-80"
              cx="50"
              cy="50"
              r="38"
              fill="none"
              stroke="#337e8c"
              strokeWidth="20"
              strokeDasharray="71.6 238.8"
              strokeDashoffset="-83.5"
              onMouseEnter={() => {
                setCenterText('2.4 MB');
                setCenterSub('Stream Cache');
              }}
              onMouseLeave={() => {
                setCenterText('8 MB');
                setCenterSub('PSRAM');
              }}
            />

            {/* Audio TTS Buffer 20% */}
            <circle
              className="donut-slice cursor-pointer transition-all duration-200 hover:opacity-80"
              cx="50"
              cy="50"
              r="38"
              fill="none"
              stroke="#796fa0"
              strokeWidth="20"
              strokeDasharray="47.7 238.8"
              strokeDashoffset="-155.1"
              onMouseEnter={() => {
                setCenterText('1.6 MB');
                setCenterSub('Audio I2S');
              }}
              onMouseLeave={() => {
                setCenterText('8 MB');
                setCenterSub('PSRAM');
              }}
            />

            {/* Free PSRAM 15% */}
            <circle
              className="donut-slice cursor-pointer transition-all duration-200 hover:opacity-80"
              cx="50"
              cy="50"
              r="38"
              fill="none"
              stroke="#5f9687"
              strokeWidth="20"
              strokeDasharray="35.8 238.8"
              strokeDashoffset="-202.8"
              onMouseEnter={() => {
                setCenterText('1.2 MB');
                setCenterSub('Free Heap');
              }}
              onMouseLeave={() => {
                setCenterText('8 MB');
                setCenterSub('PSRAM');
              }}
            />
          </svg>

          <div className="donut-center-badge">
            <span className="donut-center-text" id="donutCenterPct">
              {centerText}
            </span>
            <span className="donut-center-sub" id="donutCenterLabel">
              {centerSub}
            </span>
          </div>
        </div>

        {/* Legend with percentages */}
        <div className="genres-legend">
          {SEGMENTS.map((seg) => (
            <div
              key={seg.name}
              className="legend-item cursor-pointer"
              onMouseEnter={() => {
                setCenterText(seg.size);
                setCenterSub(seg.name.split(' ')[0]);
              }}
              onMouseLeave={() => {
                setCenterText('8 MB');
                setCenterSub('PSRAM');
              }}
            >
              <span className="legend-name">
                <span
                  className="legend-color-dot"
                  style={{ background: seg.color }}
                />
                <span>{seg.name}</span>
              </span>
              <span className="legend-pct">{seg.pct}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
