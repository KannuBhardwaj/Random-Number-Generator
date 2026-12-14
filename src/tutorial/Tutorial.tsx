// Game-style guided tutorial.
// A step waits (invisibly) until its target exists on screen. Then everything else is blocked,
// the target gets a spotlight, and an animated arrow keeps moving toward it until the player does the action.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { store } from '../shell/store';

export type StepKind = 'click' | 'drag' | 'zoom' | 'pan' | 'info';
export type Step = {
  kind: StepKind;
  /** returns the element to press (click), the area to drag in (drag/zoom/pan), or something to point at (info) */
  target: () => Element | null;
  title: string;
  text?: string;
  /** skip this step entirely if true when it becomes current */
  skipIf?: () => boolean;
  /** once the target exists, wait this long before blocking (lets fade-ins finish) */
  delay?: number;
  /** id of a flag that, once set, skips this step in every tutorial (e.g. camera lessons once learned) */
  once?: string;
  /** give up on this step if its target hasn't appeared after this many ms */
  timeout?: number;
};

// ---------- helpers for finding chapter buttons without touching chapter code ----------
const visible = (el: Element) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el as HTMLElement);
  return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && +cs.opacity > 0.05 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; };
export const $ = (css: string, scope: ParentNode = document) => [...scope.querySelectorAll(css)].find(visible) ?? null;
export const byText = (re: RegExp, css = 'button, [role=button], label', scope: ParentNode = document) =>
  [...scope.querySelectorAll(css)].find(el => re.test((el.textContent || '').trim()) && visible(el) && !(el as HTMLButtonElement).disabled) ?? null;
export const biggestCanvas = (scope: ParentNode = document) =>
  [...scope.querySelectorAll('canvas')].filter(visible).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0] ?? null;

type Rect = { x: number; y: number; w: number; h: number };
const BLOCKED = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'touchstart', 'touchend', 'wheel', 'keydown', 'keyup'] as const;

export default function Tutorial({ id, steps, onDone }: { id: string; steps: Step[]; onDone?: () => void }) {
  const [i, setI] = useState(() => (store.tutDone(id) ? steps.length : 0));
  const [el, setEl] = useState<Element | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [progress, setProgress] = useState(0);
  const [nonce, setNonce] = useState(0);
  const uiRef = useRef<HTMLDivElement>(null);
  const step = steps[i];
  (window as any).__tut = { id, i, title: step?.title, kind: step?.kind, active: !!el, n: steps.length };

  const next = () => advance(i);
  // advance from step `from` (ignored if we already moved on); safe to call after unmount of the target
  const advance = (from: number) => { const s = steps[from]; if (s?.once) store.setTut(s.once); setEl(null); setRect(null); setProgress(0); setI(k => (k === from ? k + 1 : k)); };
  const finish = () => { store.setTut(id); setI(steps.length); setEl(null); onDone?.(); };
  useEffect(() => { if (i >= steps.length && !store.tutDone(id)) { store.setTut(id); onDone?.(); } }, [i]); // eslint-disable-line

  // 1) wait for the target
  useEffect(() => {
    if (!step) return; let alive = true; let seenAt = 0;
    if ((step.once && store.tutDone(step.once)) || step.skipIf?.()) { next(); return; }
    const began = performance.now();
    const poll = setInterval(() => {
      if (!alive) return; const t = step.target();
      if (!t) { seenAt = 0; if (step.timeout && performance.now() - began > step.timeout) { clearInterval(poll); next(); } return; }
      if (!seenAt) seenAt = performance.now();
      if (performance.now() - seenAt >= (step.delay ?? 250)) { setEl(t); clearInterval(poll); }
    }, 150);
    return () => { alive = false; clearInterval(poll); };
  }, [i, nonce]); // eslint-disable-line

  // 2) track the target's rect every frame; if it disappears, go back to waiting
  useLayoutEffect(() => {
    if (!el) return; let raf = 0;
    const tick = () => {
      if (!el.isConnected || !visible(el)) {
        const again = step?.target(); if (again && again !== el) { setEl(again); return; }
        if (!again) { setEl(null); setRect(null); setNonce(n => n + 1); return; }
      }
      const r = el.getBoundingClientRect(); setRect(p => (p && p.x === r.x && p.y === r.y && p.w === r.width && p.h === r.height ? p : { x: r.x, y: r.y, w: r.width, h: r.height }));
      raf = requestAnimationFrame(tick);
    };
    tick(); return () => cancelAnimationFrame(raf);
  }, [el]); // eslint-disable-line


  // 3) block everything except the target / tutorial UI, and detect completion
  useEffect(() => {
    if (!el || !step) return;
    const areaStep = step.kind === 'drag' || step.kind === 'zoom' || step.kind === 'pan';
    const INTERACTIVE = 'button, input, select, textarea, a, label, [role=button], [role=tab], [role=slider]';
    const hits = (t: EventTarget | null) => t instanceof Element && el.contains(t) && (!areaStep || !t.closest(INTERACTIVE));
    const allowed = (t: EventTarget | null) => hits(t) || (t instanceof Node && !!uiRef.current?.contains(t));
    const block = (e: Event) => {
      if (e.type === 'keydown' || e.type === 'keyup') {
        const k = (e as KeyboardEvent).key; if (k === 'Escape' || k === 'Tab' || k === 'F11') return;
        if ((k === 'Enter' || k === ' ') && document.activeElement && el.contains(document.activeElement) && step.kind === 'click') return;
        e.stopImmediatePropagation(); e.preventDefault(); return;
      }
      if (!allowed(e.target)) { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); }
    };
    BLOCKED.forEach(t => addEventListener(t, block, { capture: true, passive: false }));

    let acc = 0, last: { x: number; y: number } | null = null; let doneTimer = 0;
    const cur = i; const complete = () => { if (doneTimer) return; doneTimer = window.setTimeout(() => advance(cur), step.kind === 'click' ? 60 : 500); };
    const onClick = (e: Event) => { if (step.kind === 'click' && hits(e.target)) complete(); };
    const onDown = (e: PointerEvent) => { if (hits(e.target)) last = { x: e.clientX, y: e.clientY }; };
    const onUp = () => { last = null; };
    const touches = new Map<number, { x: number; y: number }>();
    const onMove = (e: PointerEvent) => {
      if (!last) return;
      const d = Math.hypot(e.clientX - last.x, e.clientY - last.y); last = { x: e.clientX, y: e.clientY };
      const isPan = (e.buttons & 2) || (e.buttons & 4) || e.shiftKey || e.ctrlKey || e.metaKey || touches.size >= 2;
      if (step.kind === 'drag' && (e.buttons & 1) && !isPan) acc += d;
      if (step.kind === 'pan' && isPan) acc += d;
      if (step.kind === 'zoom' && touches.size >= 2) acc += d;
      const need = step.kind === 'zoom' ? 160 : 220; setProgress(Math.min(1, acc / need)); if (acc >= need) complete();
    };
    const onWheel = (e: WheelEvent) => { if (step.kind === 'zoom' && hits(e.target)) { acc += Math.min(60, Math.abs(e.deltaY)); setProgress(Math.min(1, acc / 240)); if (acc >= 240) complete(); } };
    const tDown = (e: PointerEvent) => { if (e.pointerType === 'touch') touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
    const tUp = (e: PointerEvent) => touches.delete(e.pointerId);
    addEventListener('click', onClick, true); addEventListener('pointerdown', onDown, true); addEventListener('pointerdown', tDown, true);
    addEventListener('pointerup', onUp, true); addEventListener('pointerup', tUp, true); addEventListener('pointercancel', tUp, true);
    addEventListener('pointermove', onMove, true); addEventListener('wheel', onWheel, true);
    return () => {
      BLOCKED.forEach(t => removeEventListener(t, block, { capture: true } as EventListenerOptions));
      removeEventListener('click', onClick, true); removeEventListener('pointerdown', onDown, true); removeEventListener('pointerdown', tDown, true);
      removeEventListener('pointerup', onUp, true); removeEventListener('pointerup', tUp, true); removeEventListener('pointercancel', tUp, true);
      removeEventListener('pointermove', onMove, true); removeEventListener('wheel', onWheel, true); /* let a pending advance fire */
    };
  }, [el, i]); // eslint-disable-line

  if (!step || !el || !rect) return null;
  const area = step.kind === 'drag' || step.kind === 'zoom' || step.kind === 'pan';
  return <Overlay uiRef={uiRef} step={step} rect={rect} area={area} idx={i} total={steps.length} progress={progress}
    onNext={step.kind === 'info' ? next : undefined} onSkipStep={area ? next : undefined} onSkipAll={finish} />;
}

function Overlay({ uiRef, step, rect, area, idx, total, progress, onNext, onSkipStep, onSkipAll }: {
  uiRef: React.RefObject<HTMLDivElement>; step: Step; rect: Rect; area: boolean; idx: number; total: number; progress: number;
  onNext?: () => void; onSkipStep?: () => void; onSkipAll: () => void;
}) {
  const W = innerWidth, H = innerHeight, pad = 10;
  const hole = area ? null : { x: rect.x - pad, y: rect.y - pad, w: rect.w + pad * 2, h: rect.h + pad * 2 };
  // arrow direction: come from the side with the most room
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
  const room = { left: rect.x, right: W - (rect.x + rect.w), top: rect.y, bottom: H - (rect.y + rect.h) };
  const side = (Object.entries(room).sort((a, b) => b[1] - a[1])[0][0]) as keyof typeof room;
  const ang = { left: 0, right: 180, top: 90, bottom: -90 }[side]; // arrow points along +x rotated by ang
  const tip = { left: { x: rect.x - pad - 6, y: cy }, right: { x: rect.x + rect.w + pad + 6, y: cy }, top: { x: cx, y: rect.y - pad - 6 }, bottom: { x: cx, y: rect.y + rect.h + pad + 6 } }[side];
  // text sits beyond the arrow's tail; measured and clamped so it never leaves the screen
  const gap = 118;
  const anchor = area ? { x: W / 2, y: H * 0.16 } : { left: { x: tip.x - gap, y: cy }, right: { x: tip.x + gap, y: cy }, top: { x: cx, y: tip.y - gap }, bottom: { x: cx, y: tip.y + gap } }[side];
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => { const r = uiRef.current?.getBoundingClientRect(); if (r && (Math.abs(r.width - box.w) > 1 || Math.abs(r.height - box.h) > 1)) setBox({ w: r.width, h: r.height }); });
  let left = area || side === 'top' || side === 'bottom' ? anchor.x - box.w / 2 : side === 'left' ? anchor.x - box.w : anchor.x;
  let top = area ? anchor.y : side === 'top' ? anchor.y - box.h : side === 'bottom' ? anchor.y : anchor.y - box.h / 2;
  left = Math.max(12, Math.min(W - box.w - 12, left)); top = Math.max(12, Math.min(H - box.h - 12, top));
  const align = area || side === 'top' || side === 'bottom' ? 'center' : side === 'left' ? 'right' : 'left';

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 10000, pointerEvents: 'none' }}>
      {/* dimmer with a spotlight hole */}
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <defs><mask id="tut-hole"><rect width={W} height={H} fill="white" />{hole && <rect x={hole.x} y={hole.y} width={hole.w} height={hole.h} rx={10} fill="black" />}</mask></defs>
        <rect width={W} height={H} fill={area ? 'rgba(3,5,9,.18)' : 'rgba(3,5,9,.62)'} mask="url(#tut-hole)" />
        {hole && <rect x={hole.x} y={hole.y} width={hole.w} height={hole.h} rx={10} fill="none" stroke="#fff" strokeWidth={2}
          style={{ filter: 'drop-shadow(0 0 6px #fff) drop-shadow(0 0 16px rgba(160,200,255,.8))', animation: 'tut-pulse 1.4s ease-in-out infinite', transformOrigin: `${cx}px ${cy}px` }} />}
      </svg>

      {/* moving arrow */}
      {!area && (
        <div style={{ position: 'absolute', left: tip.x, top: tip.y, transform: `rotate(${ang}deg)`, transformOrigin: '0 0' }}>
          <div style={{ animation: 'tut-arrow .9s cubic-bezier(.45,0,.55,1) infinite alternate' }}>
            <svg width="96" height="44" viewBox="0 0 96 44" style={{ position: 'absolute', left: -96, top: -22, overflow: 'visible', filter: 'drop-shadow(0 0 4px #fff) drop-shadow(0 0 12px rgba(170,205,255,.9))' }}>
              <path d="M4 22 H70" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
              <path d="M58 6 L90 22 L58 38" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      )}

      {/* drag / zoom / pan gesture hint */}
      {area && <Gesture kind={step.kind} progress={progress} />}

      {/* neon instruction text, transparent background */}
      <div ref={uiRef} style={{ position: 'absolute', left, top, width: 'max-content', maxWidth: Math.min(400, W - 24), textAlign: align, pointerEvents: 'auto', visibility: box.w ? 'visible' : 'hidden' }}>
        <div className="neon-dim" style={{ fontSize: 12, marginBottom: 6, opacity: 0.8 }}>Tutorial · {idx + 1}/{total}</div>
        <div className="neon neon-flicker" style={{ fontSize: area ? 34 : 28, lineHeight: 1.05, textTransform: 'uppercase' }}>{step.title}</div>
        {step.text && <div className="neon-dim" style={{ fontSize: 15, marginTop: 8, textTransform: 'none', letterSpacing: '.03em', lineHeight: 1.35 }}>{step.text}</div>}
        <div style={{ marginTop: 12, display: 'flex', gap: 16, justifyContent: align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start' }}>
          {onNext && <button className="neon" onClick={onNext} style={{ background: 'transparent', border: '1.5px solid #fff', padding: '6px 14px', fontSize: 15, cursor: 'pointer', boxShadow: '0 0 10px rgba(255,255,255,.6), inset 0 0 8px rgba(255,255,255,.3)' }}>GOT IT ▸</button>}
          {onSkipStep && <button className="neon-dim" onClick={onSkipStep} style={{ background: 'transparent', border: 0, fontSize: 12, cursor: 'pointer', opacity: 0.7 }}>skip this step</button>}
          <button className="neon-dim" onClick={onSkipAll} style={{ background: 'transparent', border: 0, fontSize: 12, cursor: 'pointer', opacity: 0.55 }}>skip tutorial</button>
        </div>
      </div>
      <style>{`@keyframes tut-arrow { from { transform: translateX(-26px) } to { transform: translateX(0) } }
        @keyframes tut-hand { 0% { transform: translate(-70px,0) } 50% { transform: translate(70px,0) } 100% { transform: translate(-70px,0) } }
        @keyframes tut-zoom { 0%,100% { transform: scale(.8) } 50% { transform: scale(1.25) } }
        @keyframes tut-pan { 0% { transform: translate(-50px,-20px) } 50% { transform: translate(50px,20px) } 100% { transform: translate(-50px,-20px) } }`}</style>
    </div>
  );
}

function Gesture({ kind, progress }: { kind: StepKind; progress: number }) {
  const glow = { filter: 'drop-shadow(0 0 4px #fff) drop-shadow(0 0 14px rgba(170,205,255,.9))' };
  const anim = kind === 'drag' ? 'tut-hand 2.2s ease-in-out infinite' : kind === 'zoom' ? 'tut-zoom 1.6s ease-in-out infinite' : 'tut-pan 2.4s ease-in-out infinite';
  return (
    <div style={{ position: 'absolute', left: '50%', top: '55%', transform: 'translate(-50%,-50%)', textAlign: 'center' }}>
      <div style={{ animation: anim, ...glow }}>
        {kind === 'zoom' ? (
          <svg width="90" height="90" viewBox="0 0 90 90"><circle cx="38" cy="38" r="24" fill="none" stroke="#fff" strokeWidth="5" /><path d="M56 56 L80 80" stroke="#fff" strokeWidth="7" strokeLinecap="round" /><path d="M28 38 H48 M38 28 V48" stroke="#fff" strokeWidth="5" strokeLinecap="round" /></svg>
        ) : (
          <svg width="80" height="96" viewBox="0 0 80 96"><path d="M30 46 V14 a7 7 0 0 1 14 0 V40 l18 4 a8 8 0 0 1 6 9 l-4 26 a10 10 0 0 1 -10 8 H34 a10 10 0 0 1 -8 -4 L10 62 a7 7 0 0 1 10 -9 Z" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinejoin="round" />
            {kind === 'pan' && <path d="M8 8 l10 0 M8 8 l0 10 M72 8 l-10 0 M72 8 l0 10" stroke="#fff" strokeWidth="4" strokeLinecap="round" />}</svg>
        )}
      </div>
      <div style={{ width: 220, height: 3, margin: '22px auto 0', background: 'rgba(255,255,255,.18)' }}>
        <div style={{ width: `${progress * 100}%`, height: '100%', background: '#fff', boxShadow: '0 0 10px #fff', transition: 'width .15s' }} />
      </div>
    </div>
  );
}
