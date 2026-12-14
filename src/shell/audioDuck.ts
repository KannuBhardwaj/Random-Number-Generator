// Lets the shell turn the checkpoints' own music/SFX down while the recorded voice-over plays,
// without touching chapter code: every <audio>/<video> volume and every Web Audio path to the
// speakers goes through one "chapter volume". Elements marked data-vo (the voice-over) are exempt.
let chapterVol = 1;
const media = new Set<WeakRef<HTMLMediaElement>>();
const gains = new Set<GainNode>();
let installed = false;

export function installAudioDuck() {
  if (installed) return; installed = true;
  const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'volume')!;
  const exempt = (el: HTMLMediaElement) => el.dataset.vo === '1';
  Object.defineProperty(HTMLMediaElement.prototype, 'volume', {
    configurable: true,
    get(this: HTMLMediaElement & { __v?: number }) { return this.__v ?? d.get!.call(this); },
    set(this: HTMLMediaElement & { __v?: number }, v: number) { this.__v = v; d.set!.call(this, Math.max(0, Math.min(1, v * (exempt(this) ? 1 : chapterVol)))); },
  });
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
    if (!exempt(this)) { media.add(new WeakRef(this)); this.volume = this.volume; }
    return play.call(this);
  };
  const connect = AudioNode.prototype.connect as (...a: unknown[]) => unknown;
  (AudioNode.prototype as unknown as { connect: unknown }).connect = function (this: AudioNode, dest: unknown, ...rest: unknown[]) {
    if (dest instanceof AudioDestinationNode && !(this as AudioNode & { __duck?: boolean }).__duck) {
      const ctx = this.context as BaseAudioContext & { __duckGain?: GainNode };
      if (!ctx.__duckGain) {
        const g = ctx.createGain(); (g as GainNode & { __duck?: boolean }).__duck = true; g.gain.value = chapterVol;
        connect.call(g, ctx.destination); ctx.__duckGain = g; gains.add(g);
      }
      return connect.call(this, ctx.__duckGain, ...rest);
    }
    return connect.call(this, dest, ...rest);
  };
}

export function setChapterVolume(v: number) {
  chapterVol = v;
  for (const r of media) { const el = r.deref(); if (!el) { media.delete(r); continue; } el.volume = el.volume; }
  for (const g of gains) { try { g.gain.setTargetAtTime(v, g.context.currentTime, 0.15); } catch { g.gain.value = v; } }
}
