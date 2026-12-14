// Bottom-right "Skip to live demo": works with every checkpoint without touching chapter code.
// It starts the cutscene if needed, then drags the chapter's own timeline to just before the end,
// so each chapter runs its own seamless hand-off into the live demo.
import { useEffect, useState } from 'react';

const host = () => document.getElementById('chapter-host');
const timeline = () => host()?.querySelector<HTMLInputElement>('input[type=range][aria-label*="imeline"], input[type=range][aria-label*="crub"]') ?? null;
const startButton = () => {
  const h = host(); if (!h) return null;
  return h.querySelector<HTMLElement>('.cs-start, .cp2-start, .cp6-play, button[aria-label="Play cutscene"]')
    ?? [...h.querySelectorAll<HTMLElement>('button')].find(b => /Play cutscene|^▶\s*CHECKPOINT 05/i.test((b.textContent || '').trim())) ?? null;
};
function setRange(el: HTMLInputElement, v: number) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  setter.call(el, String(v));
  el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
}

export default function SkipToLive({ n }: { n: number }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const id = setInterval(() => {
      const tl = timeline();
      if (startButton()) { setShow(true); return; }
      if (!tl || tl.offsetParent === null) { setShow(false); return; }
      setShow(+tl.value < +tl.max - 1.2);
    }, 400);
    return () => clearInterval(id);
  }, []);
  const skip = async () => {
    const sb = startButton(); if (sb) { sb.click(); await new Promise(r => setTimeout(r, 450)); }
    // checkpoint 5 has its own skip that hands off directly
    const own = [...(host()?.querySelectorAll('button') ?? [])].find(b => /^SKIP\s*▸▸$/.test((b.textContent || '').trim()));
    if (own) { (own as HTMLButtonElement).click(); return; }
    const tl = timeline(); if (!tl) return;
    setRange(tl, Math.max(0, +tl.max - 0.6));
  };
  if (!show) return null;
  return (
    <button onClick={skip} className="hud-btn fixed bottom-[86px] right-5 z-[56]" title="Jump past the cutscene" data-skip>
      {n === 2 ? 'Skip to the end' : 'Skip to live demo'} <span style={{ letterSpacing: '-.1em' }}>▸▸</span>
    </button>
  );
}
