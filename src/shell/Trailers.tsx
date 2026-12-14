import { useState } from 'react';
import { CHAPTERS } from './store';
import { navigate } from './router';
import Menu from './Menu';
import { Corners } from './Gate';

const B = import.meta.env.BASE_URL;
export default function Trailers() {
  const [cur, setCur] = useState(1);
  const c = CHAPTERS[cur - 1];
  return (
    <div className="fixed inset-0 overflow-auto" style={{ background: 'radial-gradient(1200px 700px at 30% 30%, #141a24, #07090d)' }}>
      <div className="mx-auto flex max-w-[1400px] flex-col gap-5 p-5 lg:flex-row">
        <div className="min-w-0 flex-1">
          <div className="mb-3 flex items-center justify-between">
            <div><div className="hud-title">Trailers</div><div className="hud-label mt-1">Rendered video versions of each cutscene</div></div>
            <div className="flex gap-2"><button className="hud-btn" onClick={() => navigate('/')}>◂ Doors</button><Menu /></div>
          </div>
          <div className="hud-panel p-2">
            <video key={cur} className="block aspect-video w-full bg-black" controls autoPlay playsInline preload="metadata" poster={`${B}video/cp${cur}.jpg`} src={`${B}video/cp${cur}.mp4`}>
              {cur === 1 && <track kind="subtitles" srcLang="en" label="English" src={`${B}video/cp${cur}.vtt`} />}
            </video>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="flex-1"><div className="hud-label">Checkpoint {String(cur).padStart(2, '0')} // {c.sub}</div><div className="hud-title mt-1" style={{ fontSize: 24 }}>{c.title}</div></div>
            <button className="hud-btn primary" onClick={() => navigate(`/cp/${cur}`)}>▶ Play it in 3D</button>
          </div>
        </div>
        <div className="hud-panel w-full shrink-0 px-5 py-5 lg:w-[360px]">
          <Corners />
          <div className="hud-section">Episodes</div>
          <div className="mt-3 flex flex-col gap-2">
            {CHAPTERS.map(x => (
              <button key={x.n} onClick={() => setCur(x.n)} className="flex items-center gap-3 p-2 text-left transition hover:bg-white/5"
                style={{ border: `1px solid ${x.n === cur ? 'rgba(255,255,255,.7)' : 'var(--line-dim)'}`, background: x.n === cur ? 'rgba(255,255,255,.08)' : undefined }}>
                <img src={`${B}video/cp${x.n}.jpg`} alt="" className="h-[54px] w-[96px] object-cover" />
                <span><span className="hud-label block">{String(x.n).padStart(2, '0')} // {x.sub}</span><span className="block" style={{ font: '700 17px/1.1 var(--hud)', textTransform: 'uppercase' }}>{x.title}</span></span>
              </button>
            ))}
          </div>
          <div className="hud-log mt-4"><b>NOTE:</b> the 3D versions are the real experience. These videos are fallbacks for slow GPUs.</div>
        </div>
      </div>
    </div>
  );
}
