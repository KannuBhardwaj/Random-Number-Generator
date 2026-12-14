import { motion } from 'framer-motion';

/** First screen: one click = fullscreen + audio unlock. Continuing in a window is always offered. */
export default function Gate({ onEnter }: { onEnter: () => void }) {
  const full = async () => { try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch { /* iOS etc. */ } onEnter(); };
  return (
    <div className="fixed inset-0 z-50 grid place-items-center" style={{ background: 'radial-gradient(1200px 700px at 50% 40%, #151a24 0%, #07090d 70%)' }}>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .8 }} className="hud-panel w-[min(560px,92vw)] px-9 py-8">
        <Corners />
        <div className="hud-label" style={{ fontSize: 13 }}>Track 06 · Quantum random number generators</div>
        <div className="hud-title mt-2" style={{ fontSize: 44 }}>Before the Bit</div>
        <div className="mt-2"><span className="hud-tag">[ Interactive 3D tutorial · 6 checkpoints ]</span></div>
        <div className="hud-sep" />
        <p style={{ font: '500 18px/1.4 var(--hud)', color: 'var(--ink-dim)', margin: 0 }}>
          Two streams of bits look the same. One was decided before it began. The other wasn't decided until the moment it was measured.
          <b style={{ color: '#fff' }}> Find out which is which.</b>
        </p>
        <div className="hud-sep" />
        <div className="flex flex-wrap items-center gap-3">
          <button className="hud-btn primary" onClick={full} autoFocus>⛶ Enter fullscreen</button>
          <button className="hud-btn" onClick={onEnter}>Continue in window</button>
        </div>
        <div className="hud-log mt-5"><b>BEST WITH:</b> sound on, a mouse or trackpad, and a laptop or desktop GPU. Phones work too.</div>
      </motion.div>
    </div>
  );
}

export function Corners() {
  return <>
    <span className="hud-corner" style={{ left: 8, top: 8, borderWidth: '2px 0 0 2px' }} />
    <span className="hud-corner" style={{ right: 8, top: 8, borderWidth: '2px 2px 0 0' }} />
    <span className="hud-corner" style={{ left: 8, bottom: 8, borderWidth: '0 0 2px 2px' }} />
    <span className="hud-corner" style={{ right: 8, bottom: 8, borderWidth: '0 2px 2px 0' }} />
  </>;
}
