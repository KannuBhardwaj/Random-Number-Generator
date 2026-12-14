import { useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { navigate } from './router';
import { store } from './store';
import { Corners } from './Gate';

export default function Menu({ extra }: { extra?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const fs = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()).catch?.(() => {});
  return (
    <>
      <button className="hud-btn" aria-label="Menu" onClick={() => setOpen(o => !o)} data-menu>☰</button>
      {createPortal(<AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
            className="hud-panel fixed right-5 top-20 z-[60] w-[340px] px-6 py-5" onPointerDown={e => e.stopPropagation()}>
            <Corners />
            <div className="hud-title" style={{ fontSize: 20 }}>System // Menu</div>
            <div className="mt-2"><span className="hud-tag">[ Before the Bit ]</span></div>
            <div className="hud-sep" />
            <div className="flex flex-col gap-2">
              {extra}
              <button className="hud-btn" onClick={() => { setOpen(false); navigate('/'); }}>⌂ Doors</button>
              <button className="hud-btn" onClick={() => { setOpen(false); navigate('/custom'); }}>◎ All checkpoints</button>
              <button className="hud-btn" onClick={() => { setOpen(false); navigate('/trailers'); }}>▶ Watch the trailers</button>
              <button className="hud-btn" onClick={fs}>⛶ Toggle fullscreen</button>
              <button className="hud-btn" onClick={() => { store.resetTutorials(); setMsg('Tutorials will play again.'); }}>↺ Replay tutorials</button>
            </div>
            {msg && <div className="hud-log mt-3">{msg}</div>}
            <div className="hud-sep" />
            <div className="hud-log"><b>HONESTY NOTE:</b> quantum results in this app come from a simulator unless a panel says <b>Live quantum hardware</b>.</div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
    </>
  );
}
