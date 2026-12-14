import { useEffect, useMemo, useRef, useState } from 'react';
import { fmt, heat, type WindowStats } from './sources';

const PAIRS = ['00', '01', '10', '11'] as const;

/** Two-bar histogram with the expected ±2σ band for a fair source, so small-sample wobble reads as normal. */
export function Histogram({ s, compact = false }: { s: WindowStats; compact?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 260, H = compact ? 120 : 150, base = H - 26, top = 14, scale = (base - top) / 0.75; // 75% at the top
  const sd = s.n ? 0.5 / Math.sqrt(s.n) : 0; // std of a fair proportion; the band is ±3σ, the same rule as the verdicts
  const y = (p: number) => base - p * scale;
  const vals = [s.zeros, s.ones];
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Histogram: ${fmt(s.zeros)} zeros, ${fmt(s.ones)} ones`}>
        <rect x={20} y={y(0.5 + 3 * sd)} width={W - 40} height={Math.max(1, y(0.5 - 3 * sd) - y(0.5 + 3 * sd))} fill="#7ee2a8" opacity={0.08} />
        <line x1={20} x2={W - 20} y1={y(0.5)} y2={y(0.5)} stroke="#e6e9ef" strokeOpacity={0.45} strokeDasharray="5 4" />
        <text x={22} y={y(0.5 + 3 * sd) - 3} className="fill-[#7c8698] font-mono text-[8px]">green band = normal wobble for a fair source</text>
        <line x1={20} x2={W - 20} y1={base} y2={base} stroke="#3a4356" />
        {vals.map((v, i) => {
          const p = s.n ? v / s.n : 0, x = i ? 150 : 50, h = Math.max(1, base - y(p));
          return (
            <g key={i} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} className="cursor-default">
              <rect x={x} y={base - h} width={60} height={h} rx={5} fill={i ? '#f0883e' : '#5f7aa3'} opacity={hover === null || hover === i ? 1 : 0.45} style={{ transition: 'all .25s' }} />
              <text x={x + 30} y={base - h - 5} textAnchor="middle" className="fill-[#e6e9ef] font-mono text-[11px] font-semibold">{(100 * p).toFixed(1)}%</text>
              <text x={x + 30} y={base + 16} textAnchor="middle" className={`font-mono text-[13px] font-bold ${i ? 'fill-[#f0883e]' : 'fill-[#9fb3d1]'}`}>{i}</text>
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute left-1/2 top-1 -translate-x-1/2 rounded-md border border-[#3a4356] bg-[#0b0d12]/95 px-2 py-1 font-mono text-[10px] text-[#cfd6e2] shadow-lg">
          {hover ? 'ones' : 'zeros'}: {fmt(vals[hover])} of {fmt(s.n)} · a fair source usually gives {fmt(Math.round(s.n / 2))} ± {fmt(Math.round(1.5 * Math.sqrt(s.n)))}
        </div>
      )}
    </div>
  );
}

/** 2×2 adjacent-pair heatmap. Same colour scale everywhere. Click a cell to highlight it in the bit strip. */
export function PairHeatmap({ s, selected, onSelect, compact = false }: { s: WindowStats; selected: number | null; onSelect: (i: number | null) => void; compact?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const C = compact ? 54 : 64, G = 6, off = 22;
  const info = (i: number) => `after a ${PAIRS[i][0]}, a ${PAIRS[i][1]} came next ${fmt(s.pairs[i])} times (${(100 * s.pairShare[i]).toFixed(1)}%) · fair ≈ 25%`;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${off + 2 * C + G + 4} ${off + 2 * C + G + 4}`} className="w-full max-w-[170px]" role="img" aria-label="Pair heatmap">
        <text x={off + C + G / 2} y={11} textAnchor="middle" className="fill-[#7c8698] font-mono text-[8px]">next bit →</text>
        <text x={10} y={off + C + G / 2} textAnchor="middle" transform={`rotate(-90 10 ${off + C + G / 2})`} className="fill-[#7c8698] font-mono text-[8px]">first bit →</text>
        {PAIRS.map((lab, i) => {
          const x = off + (i % 2) * (C + G), y = off - 6 + Math.floor(i / 2) * (C + G), sh = s.pairShare[i], sel = selected === i;
          return (
            <g key={lab} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} onClick={() => onSelect(sel ? null : i)} className="cursor-pointer">
              <rect x={x} y={y} width={C} height={C} rx={8} fill={heat(sh)} stroke={sel ? '#ffffff' : hover === i ? '#f0883e' : 'transparent'} strokeWidth={2} style={{ transition: 'fill .3s' }} />
              <text x={x + C / 2} y={y + C * 0.42} textAnchor="middle" className={`font-mono text-[12px] font-bold ${sh > 0.3 ? 'fill-[#1a0f06]' : 'fill-[#e6e9ef]'}`}>{lab}</text>
              <text x={x + C / 2} y={y + C * 0.7} textAnchor="middle" className={`font-mono text-[10px] ${sh > 0.3 ? 'fill-[#1a0f06]' : 'fill-[#cfd6e2]'}`}>{(100 * sh).toFixed(1)}%</text>
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute left-0 right-0 -bottom-1 translate-y-full rounded-md border border-[#3a4356] bg-[#0b0d12]/95 px-2 py-1 font-mono text-[10px] text-[#cfd6e2] shadow-lg z-10">{info(hover)}</div>
      )}
    </div>
  );
}

/** The bits themselves, in order, as a raster (64 per row). Patterns that the histogram hides show up here. */
export function BitStrip({ slice, selected, rows: maxRows = 8 }: { slice: number[]; selected: number | null; rows?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const COLS = slice.length <= 64 ? 16 : slice.length <= 256 ? 32 : 64, CELL = 5;
  const view = useMemo(() => slice.slice(-COLS * maxRows), [slice, maxRows, COLS]);
  const rows = Math.max(1, Math.ceil(view.length / COLS));
  useEffect(() => {
    const cv = ref.current; if (!cv) return; const c = cv.getContext('2d')!; const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = COLS * CELL * dpr; cv.height = rows * CELL * dpr; c.scale(dpr, dpr); c.clearRect(0, 0, COLS * CELL, rows * CELL);
    for (let i = 0; i < view.length; i++) {
      const x = (i % COLS) * CELL, y = Math.floor(i / COLS) * CELL, b = view[i];
      const hit = selected !== null && i > 0 && view[i - 1] * 2 + b === selected;
      c.fillStyle = b ? '#f0883e' : '#2b3a55'; c.globalAlpha = selected === null || hit ? 1 : 0.28; c.fillRect(x, y, CELL - 1, CELL - 1);
    }
    c.globalAlpha = 1;
  }, [view, selected, rows, COLS]);
  return (
    <div>
      <canvas ref={ref} className="w-full rounded-sm" style={{ aspectRatio: `${COLS} / ${rows}`, imageRendering: 'pixelated' }} aria-label="Bit strip" />
      <div className="mt-1 flex justify-between font-mono text-[9px] text-[#7c8698]"><span>last {fmt(view.length)} bits, in order →</span><span>■ 0 <span className="text-[#f0883e]">■ 1</span></span></div>
    </div>
  );
}
