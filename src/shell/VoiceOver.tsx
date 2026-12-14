// Plays the recorded voice-over (audio of the voiced 1080p film) while a checkpoint's 3D cutscene runs.
// Not line-synced: it starts with the cutscene, follows pause/scrub roughly via the cutscene timeline,
// and stops at Skip or at the live-demo hand-off. The cutscene's own music/SFX are turned down meanwhile.
import { useEffect, useRef, useState } from 'react';
import { useSkipHandler } from './skip';
import { installAudioDuck, setChapterVolume } from './audioDuck';

installAudioDuck();
const B = import.meta.env.BASE_URL;
const timeline = () => document.querySelector<HTMLInputElement>('#chapter-host input[type=range][aria-label*="imeline" i], #chapter-host input[type=range][aria-label*="crub" i]');

export default function VoiceOver({ n }: { n: number }) {
  const skip = useSkipHandler();
  const a = useRef<HTMLAudioElement | null>(null);
  const [needTap, setNeedTap] = useState(false);
  const live = !!skip; // a cutscene is on screen

  useEffect(() => {
    const el = new Audio(`${B}audio/vo/cp${n}.m4a`); el.dataset.vo = '1'; (window as any).__vo = el; el.preload = 'auto'; a.current = el;
    return () => { el.pause(); el.src = ''; a.current = null; setChapterVolume(1); };
  }, [n]);

  useEffect(() => {
    const el = a.current; if (!el) return;
    if (!live) { el.pause(); setNeedTap(false); setChapterVolume(1); return; }
    setChapterVolume(0.18);
    el.play().then(() => setNeedTap(false)).catch(() => setNeedTap(true));
    // follow the cutscene clock loosely: pause when it pauses, jump when it is scrubbed
    let last = -1, still = 0;
    const id = setInterval(() => {
      const tl = timeline(); if (!tl || !a.current) return;
      const t = +tl.value;
      if (last >= 0 && Math.abs(t - last) < 0.01) { if (++still >= 4 && !el.paused) el.pause(); }
      else {
        still = 0;
        if (last >= 0 && Math.abs(t - last) > 2.5) el.currentTime = Math.min(t, (el.duration || t) - 0.1);
        if (el.paused && !needTapRef.current) el.play().catch(() => setNeedTap(true));
      }
      last = t;
    }, 400);
    return () => clearInterval(id);
  }, [live]); // eslint-disable-line react-hooks/exhaustive-deps

  const needTapRef = useRef(needTap); needTapRef.current = needTap;
  if (!live || !needTap) return null;
  return (
    <button onClick={() => { a.current?.play().then(() => setNeedTap(false)).catch(() => {}); }}
      className="hud-btn fixed bottom-[92px] left-1/2 z-[57] -translate-x-1/2 !px-3 !py-2 !text-[13px]" style={{ background: 'rgba(14,16,21,.8)' }}>
      🔊 Tap for voice-over
    </button>
  );
}
