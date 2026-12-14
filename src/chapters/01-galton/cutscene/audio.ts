// Web Audio engine for the cutscene: backing track (gain-automated calm / tension / release),
// sound effects synthesised live at their timeline times, and optional voice-over blocks.
import type { SoundEvent } from './scene';
import { BLOCKS } from './timeline';

type Env = [number, number][];
const interp = (env: Env, t: number) => {
  if (t <= env[0][0]) return env[0][1];
  for (let i = 1; i < env.length; i++) if (t <= env[i][0]) {
    const [a, va] = env[i - 1], [b, vb] = env[i]; return va + ((vb - va) * (t - a)) / Math.max(1e-6, b - a);
  }
  return env[env.length - 1][1];
};

export class CutsceneAudio {
  ctx: AudioContext;
  private master: GainNode; private musicGain: GainNode; private sfx: GainNode; private voice: GainNode;
  private filter: BiquadFilterNode;
  private noise: AudioBuffer;
  private music?: AudioBuffer;
  private voices = new Map<number, AudioBuffer>();
  private live: AudioScheduledSourceNode[] = [];
  private timer = 0;
  private t0 = 0; private c0 = 0; private scheduledTo = 0;
  playing = false;

  constructor(private events: SoundEvent[], private env: Env, private tension: Env, private musicLevel = 0.3) {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
    this.filter = this.ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 20000;
    this.musicGain = this.ctx.createGain(); this.musicGain.connect(this.filter); this.filter.connect(this.master);
    this.sfx = this.ctx.createGain(); this.sfx.gain.value = 1; this.sfx.connect(this.master);
    this.voice = this.ctx.createGain(); this.voice.gain.value = 1; this.voice.connect(this.master);
    const n = this.ctx.sampleRate; this.noise = this.ctx.createBuffer(1, n, n);
    const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }

  async load(musicUrl?: string, voiceBaseUrl?: string) {
    const get = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(url); return this.ctx.decodeAudioData(await r.arrayBuffer()); };
    const jobs: Promise<unknown>[] = [];
    if (musicUrl) jobs.push(get(musicUrl).then(b => (this.music = b)).catch(() => console.warn('[cp1 cutscene] music not found:', musicUrl)));
    if (voiceBaseUrl) for (const b of BLOCKS) {
      const url = `${voiceBaseUrl.replace(/\/$/, '')}/cp1-${String(b.n).padStart(2, '0')}.wav`;
      jobs.push(get(url).then(buf => this.voices.set(b.n, buf)).catch(() => { /* not recorded yet */ }));
    }
    await Promise.all(jobs);
  }

  get hasVoice() { return this.voices.size > 0; }
  setMuted(m: boolean) { this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.03); }
  /** Timeline time from the audio clock. */
  time() { return this.playing ? this.t0 + (this.ctx.currentTime - this.c0) : this.t0; }

  async play(t: number) {
    this.stop();
    if (this.ctx.state !== 'running') await this.ctx.resume();
    const now = this.ctx.currentTime + 0.05;
    this.t0 = t; this.c0 = now; this.scheduledTo = t; this.playing = true;
    // music bed
    if (this.music) {
      const src = this.ctx.createBufferSource(); src.buffer = this.music; src.loop = true;
      src.connect(this.musicGain); src.start(now, t % this.music.duration); this.live.push(src);
    }
    const voiceDuck = (tt: number) => (this.voiceAt(tt) ? 0.55 : 1);
    const g = this.musicGain.gain; g.cancelScheduledValues(0); g.setValueAtTime(this.musicLevel * interp(this.env, t) * voiceDuck(t), now);
    for (const [et, v] of this.env) if (et > t) g.linearRampToValueAtTime(this.musicLevel * v * voiceDuck(et), now + et - t);
    const f = this.filter.frequency; f.cancelScheduledValues(0);
    const inT = (tt: number) => this.tension.some(([a, b]) => tt >= a && tt < b);
    f.setValueAtTime(inT(t) ? 700 : 20000, now);
    for (const [a, b] of this.tension) {
      if (a > t) { f.setValueAtTime(20000, now + a - t); f.exponentialRampToValueAtTime(700, now + a - t + 0.6); }
      if (b > t) { f.setValueAtTime(700, now + Math.max(0, b - t)); f.exponentialRampToValueAtTime(20000, now + Math.max(0, b - t) + 0.8); }
    }
    // voice blocks
    for (const b of BLOCKS) {
      const buf = this.voices.get(b.n); if (!buf || b.start + buf.duration <= t) continue;
      const src = this.ctx.createBufferSource(); src.buffer = buf; src.connect(this.voice);
      src.start(now + Math.max(0, b.start - t), Math.max(0, t - b.start)); this.live.push(src);
    }
    // sfx scheduler (look-ahead)
    const tick = () => {
      const horizon = this.time() + 0.25;
      for (const e of this.events) if (e.t >= this.scheduledTo && e.t < horizon) this.fire(e, this.c0 + (e.t - this.t0));
      this.scheduledTo = horizon;
    };
    tick(); this.timer = window.setInterval(tick, 50);
  }

  /** Play one sound effect now (used by the live demo). */
  playSfx(type: string, g = 1, i = 0) { if (this.ctx.state !== 'running') this.ctx.resume(); this.fire({ t: 0, type, g, i }, this.ctx.currentTime + 0.01); }
  pause() { const t = this.time(); this.stop(); this.t0 = t; }
  stop() {
    window.clearInterval(this.timer);
    for (const s of this.live) { try { s.stop(); } catch { /* already stopped */ } }
    this.live = []; this.playing = false;
  }
  dispose() { this.stop(); this.ctx.close(); }

  private voiceAt(t: number) { return BLOCKS.some(b => { const v = this.voices.get(b.n); return v && t >= b.start && t < b.start + v.duration; }); }

  // ------------------------------------------------------------------ synth
  private keep(n: AudioScheduledSourceNode, end: number) { this.live.push(n); n.onended = () => { this.live = this.live.filter(x => x !== n); }; n.stop(end); }
  private tone(at: number, f: number, gain: number, attack: number, decay: number, harm: [number, number][] = [], type: OscillatorType = 'sine') {
    const out = this.ctx.createGain(); out.connect(this.sfx);
    out.gain.setValueAtTime(0, at); out.gain.linearRampToValueAtTime(gain, at + attack); out.gain.setTargetAtTime(0, at + attack, decay);
    for (const [m, g] of [[1, 1], ...harm] as [number, number][]) {
      const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f * m;
      const og = this.ctx.createGain(); og.gain.value = g; o.connect(og).connect(out); o.start(at); this.keep(o, at + attack + decay * 6);
    }
    return out;
  }
  private burst(at: number, gain: number, attack: number, decay: number, filter?: { type: BiquadFilterType; f: number; q?: number }, dur?: number) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + attack); g.gain.setTargetAtTime(0, at + attack, decay);
    let node: AudioNode = s;
    if (filter) { const bq = this.ctx.createBiquadFilter(); bq.type = filter.type; bq.frequency.value = filter.f; bq.Q.value = filter.q ?? 1; node.connect(bq); node = bq; }
    node.connect(g).connect(this.sfx); s.start(at, Math.random() * 0.5); this.keep(s, at + (dur ?? attack + decay * 6));
    return { s, g };
  }
  private fire(e: SoundEvent, at: number) {
    const g = e.g ?? 1;
    switch (e.type) {
      case 'tock': this.tone(at, 1100 + 40 * (((e.i ?? 0) * 7) % 5), 0.32 * g, 0.0008, 0.018, [[1.52, 0.5]]); this.burst(at, 0.12 * g, 0.0005, 0.002); break;
      case 'tick': this.tone(at, 2200 + Math.random() * 600, 0.05 * g, 0.0005, 0.006); break;
      case 'clack': this.tone(at, 420, 0.45 * g, 0.001, 0.04, [[1.64, 0.6]]); this.burst(at, 0.2 * g, 0.0005, 0.006); break;
      case 'ding': this.tone(at, 1318.5, 0.22 * g, 0.003, 0.7, [[2.01, 0.3], [1.5, 0.3]]); break;
      case 'ding2': this.tone(at, 987.8, 0.1 * g, 0.003, 0.6, [[2, 0.3]]); break;
      case 'blip0': this.tone(at, 660, 0.1 * g, 0.002, 0.025); break;
      case 'blip1': this.tone(at, 880, 0.1 * g, 0.002, 0.025); break;
      case 'pop': this.tone(at, 500 + 60 * (e.i ?? 0), 0.12 * g, 0.002, 0.04); break;
      case 'chime': this.tone(at, e.f ?? 1046.5, 0.07 * g, 0.004, 0.35, [[2, 0.25]]); break;
      case 'scratch': this.burst(at, 0.3 * g, 0.002, 0.09, { type: 'bandpass', f: 1800, q: 0.8 }); break;
      case 'thunk': this.tone(at, 110, 0.4 * g, 0.002, 0.09, [[2.1, 0.4]]); this.burst(at, 0.15 * g, 0.001, 0.02, { type: 'lowpass', f: 600 }); break;
      case 'beat': this.tone(at, 52, 0.35, 0.005, 0.12); this.tone(at + 0.28, 48, 0.22, 0.005, 0.1); break;
      case 'whoosh': { const { g: gg } = this.burst(at, 0.0001, 0.001, 10, { type: 'bandpass', f: 900, q: 0.6 }, 0.9);
        gg.gain.cancelScheduledValues(at); gg.gain.setValueAtTime(0, at); gg.gain.linearRampToValueAtTime(0.14, at + 0.45); gg.gain.linearRampToValueAtTime(0, at + 0.9); break; }
      case 'riser': { const d = e.d ?? 2; const o = this.ctx.createOscillator(); o.frequency.setValueAtTime(220, at); o.frequency.exponentialRampToValueAtTime(440, at + d);
        const gg = this.ctx.createGain(); gg.gain.setValueAtTime(0, at); gg.gain.linearRampToValueAtTime(0.05, at + d - 0.3); gg.gain.linearRampToValueAtTime(0, at + d);
        o.connect(gg).connect(this.sfx); o.start(at); this.keep(o, at + d); break; }
      case 'whirr': { const d = e.d ?? 5; const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 55;
        const lfo = this.ctx.createOscillator(); lfo.frequency.value = 6; const lg = this.ctx.createGain(); lg.gain.value = 4; lfo.connect(lg).connect(o.frequency);
        const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
        const gg = this.ctx.createGain(); gg.gain.setValueAtTime(0, at); gg.gain.linearRampToValueAtTime(0.05, at + 0.5); gg.gain.setValueAtTime(0.05, at + d - 0.6); gg.gain.linearRampToValueAtTime(0, at + d);
        o.connect(lp).connect(gg).connect(this.sfx); o.start(at); lfo.start(at); this.keep(o, at + d); this.keep(lfo, at + d); break; }
      case 'rewind': { const d = e.d ?? 1; const o = this.ctx.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(1800, at); o.frequency.linearRampToValueAtTime(400, at + d);
        const gg = this.ctx.createGain(); gg.gain.setValueAtTime(0, at); gg.gain.linearRampToValueAtTime(0.04, at + 0.1); gg.gain.setValueAtTime(0.04, at + d - 0.15); gg.gain.linearRampToValueAtTime(0, at + d);
        o.connect(gg).connect(this.sfx); o.start(at); this.keep(o, at + d);
        const { g: ng } = this.burst(at, 0.0001, 0.001, 10, { type: 'highpass', f: 2500 }, d);
        ng.gain.cancelScheduledValues(at); ng.gain.setValueAtTime(0, at); ng.gain.linearRampToValueAtTime(0.1, at + 0.1); ng.gain.linearRampToValueAtTime(0, at + d); break; }
    }
  }
}
