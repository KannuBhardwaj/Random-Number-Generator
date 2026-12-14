// Tiny Web Audio sound effects for the live sandbox (same family as the cutscene's).
let ctx: AudioContext | null = null;
const ac = () => (ctx ??= new AudioContext());
function tone(f: number, dur: number, gain = 0.12, type: OscillatorType = 'sine', delay = 0) {
  const c = ac(), t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
}
export const sfx = {
  muted: false,
  ping(bit: number) { if (!this.muted) { tone(bit ? 1320 : 990, 0.9, 0.12); tone((bit ? 1320 : 990) * 2.76, 0.15, 0.03); } },
  shimmer() { if (!this.muted) [1568, 1976, 2349, 2637].forEach((f, i) => tone(f, 0.35, 0.03, 'sine', i * 0.06)); },
  thud() { if (!this.muted) tone(80, 0.35, 0.25, 'sine'); },
  chime() { if (!this.muted) [784, 1046.5, 1318.5].forEach((f, i) => tone(f, 1.2, 0.07, 'sine', i * 0.07)); },
  reject() { if (!this.muted) tone(138, 0.4, 0.1, 'square'); },
  click() { if (!this.muted) tone(1800, 0.05, 0.08, 'square'); },
};
