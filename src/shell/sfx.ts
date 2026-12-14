// Hub sound: soft glass chimes on hover, a filtered-noise whoosh on fly-through (all synthesised).
let ctx: AudioContext | null = null;
const ac = () => (ctx ??= new AudioContext());
export function chime(pitch = 1) {
  try { const c = ac(), t = c.currentTime;
    [1, 2.01, 3.98].forEach((m, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = 880 * pitch * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05 / (i + 1), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 1.3); });
  } catch { /* no audio */ }
}
export function whoosh() {
  try { const c = ac(), t = c.currentTime, len = 1.2;
    const buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = buf; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.8); const g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(c.destination); s.start(t); chime(1.9);
  } catch { /* no audio */ }
}
