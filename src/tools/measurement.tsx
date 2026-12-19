import React, { useEffect, useRef, useState } from 'react';
import { Flag, Pause, Play, RotateCcw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ActionButton, InputRow, ToolCard } from '../components/ui';

/* 50. Chronometer */
function formatChrono(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const millis = Math.floor(ms % 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

export function ChronometerTool() {
  const { locale } = useApp();
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const startRef = useRef<number>(0);

  useEffect(() => {
    if (!running) return;
    startRef.current = performance.now() - elapsed;
    let raf = 0;
    const tick = () => {
      setElapsed(performance.now() - startRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  const reset = () => {
    setRunning(false);
    setElapsed(0);
    setLaps([]);
  };

  return (
    <ToolCard className="space-y-6 text-center py-8">
      <div className="text-4xl sm:text-5xl font-bold font-mono tracking-wider text-[var(--text-primary)]">
        {formatChrono(elapsed)}
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <ActionButton onClick={() => setRunning((r) => !r)}>
          {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          {running ? (locale === 'zh' ? '暂停' : 'Pause') : (locale === 'zh' ? '开始' : 'Start')}
        </ActionButton>
        <ActionButton variant="secondary" disabled={!running} onClick={() => setLaps((l) => [elapsed, ...l])}>
          <Flag className="w-4 h-4" />
          {locale === 'zh' ? '计次' : 'Lap'}
        </ActionButton>
        <ActionButton variant="secondary" onClick={reset}>
          <RotateCcw className="w-4 h-4" />
          {locale === 'zh' ? '重置' : 'Reset'}
        </ActionButton>
      </div>

      {laps.length > 0 && (
        <div className="max-w-md mx-auto text-left border border-[var(--border-color)] rounded-lg divide-y divide-[var(--border-color)]">
          {laps.map((lap, idx) => (
            <div key={idx} className="flex justify-between px-4 py-2 text-xs font-mono">
              <span className="text-[var(--text-secondary)]">Lap #{laps.length - idx}</span>
              <span className="font-semibold">{formatChrono(lap)}</span>
            </div>
          ))}
        </div>
      )}
    </ToolCard>
  );
}

/* 51. Temperature Converter */
type TempUnit = 'kelvin' | 'celsius' | 'fahrenheit' | 'rankine' | 'delisle' | 'newton' | 'reaumur' | 'romer';

const UNITS: {
  id: TempUnit;
  label: string;
  symbol: string;
  toKelvin: (v: number) => number;
  fromKelvin: (k: number) => number;
}[] = [
  { id: 'kelvin', label: 'Kelvin', symbol: 'K', toKelvin: (v) => v, fromKelvin: (k) => k },
  { id: 'celsius', label: 'Celsius', symbol: '°C', toKelvin: (v) => v + 273.15, fromKelvin: (k) => k - 273.15 },
  { id: 'fahrenheit', label: 'Fahrenheit', symbol: '°F', toKelvin: (v) => ((v - 32) * 5) / 9 + 273.15, fromKelvin: (k) => ((k - 273.15) * 9) / 5 + 32 },
  { id: 'rankine', label: 'Rankine', symbol: '°R', toKelvin: (v) => (v * 5) / 9, fromKelvin: (k) => (k * 9) / 5 },
  { id: 'delisle', label: 'Delisle', symbol: '°De', toKelvin: (v) => 373.15 - (v * 2) / 3, fromKelvin: (k) => ((373.15 - k) * 3) / 2 },
  { id: 'newton', label: 'Newton', symbol: '°N', toKelvin: (v) => (v * 100) / 33 + 273.15, fromKelvin: (k) => ((k - 273.15) * 33) / 100 },
  { id: 'reaumur', label: 'Réaumur', symbol: '°Ré', toKelvin: (v) => v * 1.25 + 273.15, fromKelvin: (k) => (k - 273.15) * 0.8 },
  { id: 'romer', label: 'Rømer', symbol: '°Rø', toKelvin: (v) => ((v - 7.5) * 40) / 21 + 273.15, fromKelvin: (k) => ((k - 273.15) * 21) / 40 + 7.5 },
];

export function TemperatureConverterTool() {
  const [kelvin, setKelvin] = useState(298.15);

  return (
    <ToolCard className="space-y-3">
      {UNITS.map((u) => {
        const val = Number(u.fromKelvin(kelvin).toFixed(2));
        return (
          <InputRow
            key={u.id}
            label={`${u.label} (${u.symbol})`}
            type="number"
            value={val}
            mono
            copyable
            onChange={(raw) => {
              const n = Number(raw);
              if (Number.isFinite(n)) setKelvin(u.toKelvin(n));
            }}
          />
        );
      })}
    </ToolCard>
  );
}
