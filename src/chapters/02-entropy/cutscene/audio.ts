// Audio for the cutscene, synced to the player's clock.
// - Backing track: the shared mp3 (not copied), through a low-pass filter + gain whose targets
//   follow the story's moods: calm (full), tension (muffled), the beat before the reveal (near
//   silence) and release (full, a little louder).
// - SFX: one pre-rendered stem generated in code (tools/sfx_mix.py), timed to the same storyboard.
// - Voice: optional cp2-0N files; each starts at its block's voiceStart and ducks the music.
import type { Story } from './story.ts';

export class CutsceneAudio {
  private ctx?: AudioContext; private music = new Audio(); private filter?: BiquadFilterNode; private mGain?: GainNode; private master?: GainNode;
  private sfxBuf?: AudioBuffer; private voiceBufs: Record<number, AudioBuffer> = {}; private live: AudioBufferSourceNode[] = [];
  private playing = false; muted = false;
  constructor(private S: Story, musicUrl: string, private sfxUrl: string, private voiceUrls: Record<number, string> = {}) {
    this.music.src = musicUrl; this.music.preload = 'auto'; this.music.crossOrigin = 'anonymous';
  }
  /** Must be called from a user gesture (browsers block audio before one). */
  async init() {
    if (this.ctx) return;
    const ctx = this.ctx = new AudioContext();
    this.master = ctx.createGain(); this.master.connect(ctx.destination);
    this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 20000;
    this.mGain = ctx.createGain(); this.mGain.gain.value = 0;
    ctx.createMediaElementSource(this.music).connect(this.filter).connect(this.mGain).connect(this.master);
    const dec = async (u: string) => ctx.decodeAudioData(await (await fetch(u)).arrayBuffer());
    try { this.sfxBuf = await dec(this.sfxUrl); } catch { /* no sfx: carry on silently */ }
    await Promise.all(Object.entries(this.voiceUrls).map(async ([b, u]) => { try { this.voiceBufs[+b] = await dec(u); } catch { /* missing recording */ } }));
  }
  private stopSources() { for (const s of this.live) { try { s.stop(); } catch { /* already stopped */ } } this.live = []; }
  private startAt(buf: AudioBuffer, when: number, offset: number, gain = 1) {
    const ctx = this.ctx!, src = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = gain;
    src.buffer = buf; src.connect(g).connect(this.master!); src.start(when, Math.max(0, offset)); this.live.push(src);
  }
  play(t: number) {
    if (!this.ctx) return; this.ctx.resume(); this.stopSources(); this.playing = true;
    const now = this.ctx.currentTime + 0.03;
    if (this.sfxBuf && t < this.sfxBuf.duration) this.startAt(this.sfxBuf, now, t);
    for (const b of this.S.B) { const v = this.voiceBufs[b.id]; if (!v) continue; const off = t - b.voiceStart;
      if (off < v.duration) this.startAt(v, now + Math.max(0, -off), Math.max(0, off)); }
    this.music.currentTime = t; this.music.play().catch(() => {});
  }
  pause() { this.playing = false; this.stopSources(); this.music.pause(); }
  seek(t: number) { if (this.playing) this.play(t); else this.music.currentTime = t; }
  setMuted(m: boolean) { this.muted = m; if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.05); }
  /** Call every frame with the clock time. */
  update(t: number) {
    if (!this.ctx || !this.mGain || !this.filter) return;
    const B = this.S.B, b = B.find(x => t >= x.start && t < x.end) ?? B[B.length - 1];
    let g = 0.5, f = 20000;
    if (b.music === 'tension') { g = 0.62; f = 650; } else if (b.music === 'release') g = 0.62;
    if (b.beat && t < b.voiceStart) g = 0.07;                       // near-silence right before the reveal
    const vb = B.find(x => this.voiceBufs[x.id] && t >= x.voiceStart && t < x.voiceStart + this.voiceBufs[x.id].duration);
    if (vb) g *= 0.4;                                                // duck under the voice
    g *= Math.min(1, t / 2.5) * Math.min(1, Math.max(0, (this.S.L.end + 2 - t) / 4));
    const now = this.ctx.currentTime;
    this.mGain.gain.setTargetAtTime(g * 0.55, now, b.beat && t < b.voiceStart ? 0.08 : 0.35);
    this.filter.frequency.setTargetAtTime(f, now, 0.4);
    if (this.playing && Math.abs(this.music.currentTime - t) > 0.25 && t < this.music.duration) this.music.currentTime = t;
  }
  dispose() { this.pause(); this.ctx?.close(); }
}
