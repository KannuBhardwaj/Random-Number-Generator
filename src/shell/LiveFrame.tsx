import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import './liveframe.css';

/**
 * Shared shell for every checkpoint's live-demo controls.
 * A tapered, chamfered sci-fi frame (after the user's "cutscene director panel" reference):
 * the top edge is wider than the bottom, the corners are cut, a double rim with bracket
 * notches is drawn in SVG, and tick rulers sit on the outer edges. Colours stay the site's own
 * (dark glass, silver lines, orange accent).
 *
 * Position it from the chapter via `style` / `className`; put the controls inside as children,
 * using the lf-* building blocks below (LfSection, LfRow, LfLog and the lf-btn / lf-primary classes).
 */
export default function LiveFrame({ title, tag, side = 'right', className = '', style, children, onPointerDown, onWheel, label }: {
  title: ReactNode; tag?: ReactNode; side?: 'left' | 'right'; className?: string; style?: CSSProperties; children: ReactNode;
  onPointerDown?: (e: React.PointerEvent) => void; onWheel?: (e: React.WheelEvent) => void; label?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [sz, setSz] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setSz({ w: el.offsetWidth, h: el.offsetHeight }));
    ro.observe(el); setSz({ w: el.offsetWidth, h: el.offsetHeight });
    return () => ro.disconnect();
  }, []);
  return (
    <aside ref={ref} className={`lf lf-${side} ${className}`} style={style} aria-label={label} onPointerDown={onPointerDown} onWheel={onWheel}>
      <div className="lf-bg" />
      {sz.w > 0 && <FrameArt w={sz.w} h={sz.h} side={side} />}
      <div className="lf-body">
        <header className="lf-head">
          <div className="lf-title">{title}</div>
          {tag && <div className="lf-tag">[ {tag} ]</div>}
        </header>
        {children}
      </div>
    </aside>
  );
}

// geometry shared with the CSS clip-path in liveframe.css (C = top chamfer, T = taper, B = bottom chamfer)
const C = 26, T = 16, B = 30;
const pts = (w: number, h: number, d = 0) => {
  const k = d * 0.42;
  return [[C + k, d], [w - C - k, d], [w - d, C + k], [w - T - d, h - B - k], [w - T - B - k, h - d], [T + B + k, h - d], [T + d, h - B - k], [d, C + k]];
};
const poly = (p: number[][]) => 'M' + p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L') + 'Z';

function FrameArt({ w, h, side }: { w: number; h: number; side: 'left' | 'right' }) {
  const outer = poly(pts(w, h)), inner = poly(pts(w, h, 6));
  const mid = h * 0.52, ticks = Array.from({ length: 13 }, (_, i) => i - 6);
  // the ruler sits on the outer edge, away from the screen edge the panel is docked to
  const rx = side === 'right' ? -10 : w + 10, dir = side === 'right' ? -1 : 1;
  return (
    <svg className="lf-art" width={w + 40} height={h + 24} viewBox={`-20 -12 ${w + 40} ${h + 24}`} aria-hidden>
      <defs>
        <linearGradient id="lf-rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".85" /><stop offset=".3" stopColor="#dce4f0" stopOpacity=".35" />
          <stop offset=".75" stopColor="#dce4f0" stopOpacity=".18" /><stop offset="1" stopColor="#fff" stopOpacity=".6" />
        </linearGradient>
      </defs>
      <path d={outer} fill="none" stroke="url(#lf-rim)" strokeWidth="1.6" />
      <path d={inner} fill="none" stroke="rgba(220,228,240,.16)" strokeWidth="1" />
      {/* top bracket notches */}
      <path d={`M${C - 4},-6 L${C + 40},-6 M${w - C + 4},-6 L${w - C - 40},-6`} stroke="rgba(220,228,240,.6)" strokeWidth="1.4" />
      <path d={`M${w / 2 - 30},-6 L${w / 2 + 30},-6`} stroke="var(--accent)" strokeWidth="2" style={{ filter: 'drop-shadow(0 0 4px var(--accent))' }} />
      <circle cx={C + 48} cy={-6} r="1.6" fill="rgba(220,228,240,.7)" /><circle cx={w - C - 48} cy={-6} r="1.6" fill="rgba(220,228,240,.7)" />
      {/* bottom corner brackets */}
      <path d={`M${T + B - 6},${h + 6} L${T + 4},${h - B + 10} M${w - T - B + 6},${h + 6} L${w - T - 4},${h - B + 10}`} stroke="rgba(220,228,240,.55)" strokeWidth="1.4" fill="none" />
      <path d={`M${w / 2 - 44},${h + 5} L${w / 2 + 44},${h + 5}`} stroke="rgba(220,228,240,.4)" strokeWidth="1" />
      {/* side tick ruler */}
      {h > 260 && <g stroke="rgba(220,228,240,.42)" strokeWidth="1">
        <path d={`M${rx},${mid - 92} L${rx},${mid + 92}`} strokeOpacity=".5" />
        {ticks.map(i => <path key={i} d={`M${rx},${mid + i * 14} L${rx + dir * (i === 0 ? 9 : i % 3 === 0 ? 6 : 3.5)},${mid + i * 14}`} />)}
        <path d={`M${rx - 4},${mid - 104} L${rx + 4},${mid - 112} M${rx - 4},${mid + 104} L${rx + 4},${mid + 112}`} />
      </g>}
    </svg>
  );
}

export function LfSection({ title, children, className = '' }: { title: ReactNode; children?: ReactNode; className?: string }) {
  return <section className={`lf-sec ${className}`}><h3 className="lf-sec-h">{title}</h3>{children}</section>;
}

/** A director-panel row: label, big value, slider (or any control) */
export function LfRow({ label, value, children, htmlFor }: { label: ReactNode; value?: ReactNode; children?: ReactNode; htmlFor?: string }) {
  return (
    <div className="lf-row">
      <label className="lf-row-l" htmlFor={htmlFor}>{label}</label>
      {value !== undefined && <b className="lf-row-v">{value}</b>}
      <div className="lf-row-c">{children}</div>
    </div>
  );
}

/** Range input styled like the reference: thin track, orange fill, glossy thumb */
export function LfRange(props: React.InputHTMLAttributes<HTMLInputElement> & { min: number; max: number; value: number }) {
  const p = ((props.value - props.min) / Math.max(1, props.max - props.min)) * 100;
  return <input type="range" {...props} className={`lf-range ${props.className ?? ''}`} style={{ ...props.style, ['--p' as string]: `${p}%` }} />;
}

/** The small log box at the bottom, with a sparkle on its corner */
export function LfLog({ title = 'LOG', children, live = true }: { title?: ReactNode; children: ReactNode; live?: boolean }) {
  return (
    <div className="lf-log" aria-live={live ? 'polite' : undefined}>
      <div className="lf-log-h">{title}</div>
      <div className="lf-log-b">{children}</div>
      <svg className="lf-star" viewBox="0 0 40 40" aria-hidden><path d="M20 0 C22 14 26 18 40 20 C26 22 22 26 20 40 C18 26 14 22 0 20 C14 18 18 14 20 0Z" /></svg>
    </div>
  );
}

/** A toggle row for a checkbox (the label stays the clickable element, so tutorial targets still work) */
export function LfToggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: ReactNode }) {
  return (
    <>
      <label className={`lf-toggle${checked ? ' on' : ''}`}>
        <span>{label}</span>
        <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
        <i aria-hidden />
      </label>
      {hint && <div className="lf-hint">{hint}</div>}
    </>
  );
}
