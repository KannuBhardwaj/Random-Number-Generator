// Shared timeline for the checkpoint 5 video. Used by the browser scene and by the Node/Python tools.
// Narration timing assumes ~150 words a minute (2.5 words/s), per the style guide.
export const WPS = 2.6, GAP = 0.22, LEAD = 0.35, TAIL = 0.35;

// segment: {say, who?, cue?} | {ask, secs, cue?} | {beat, secs} | {wait, secs, cue?}
export const BLOCKS = [
  { id: 1, name: 'Hook', music: 'calm', segs: [
    { wait: 1.6, cue: 'flash' },
    { wait: 0.4, cue: 'rewind' },
    { say: 'This stream is perfectly fair: half zeros, half ones.', cue: 'streamIn' },
    { say: 'Would you trust it for your password?', cue: 'halfCount' },
    { ask: 'Would you trust this stream for your password?', opts: ['Yes', 'No'], secs: 1.8 },
  ]},
  { id: 2, name: 'Counting bits', music: 'calm', segs: [
    { say: 'A fair coin lands about half heads, half tails.', cue: 'coin' },
    { say: 'A histogram counts bits the same way.', cue: 'histIn' },
    { say: 'Sixteen bits. Two hundred and fifty-six. Four thousand. Perfect.', cue: 'sizes' },
    { say: 'Entropy, the score for surprise, hits its maximum: one bit.', cue: 'entropyIn' },
    { say: 'But bars only count. They never look at the order.', cue: 'orderNote' },
  ]},
  { id: 3, name: 'A true story', music: 'tension', segs: [
    { say: 'In 2006, two lines of code were removed.', cue: 'story' },
    { say: 'Keys still looked perfectly random.', cue: 'keysLook' },
    { say: 'But only thirty-two thousand were possible. Attackers tried them all.', cue: 'keysTry' },
    { wait: 0.9, cue: 'storyEnd' },
  ]},
  { id: 4, name: 'The reveal', music: 'tension', segs: [
    { say: 'So look at the order: which bit comes after which?', cue: 'gridIn' },
    { say: 'Fair bits fill each square to about a quarter.', cue: 'gridFair' },
    { ask: 'Which squares will light up?', opts: ['00', '01', '10', '11'], secs: 2.0 },
    { beat: 0.9 },
    { wait: 1.2, cue: 'reveal' },
    { say: 'Only two squares. Zero is always followed by one, and one by zero.', cue: 'revealExplain' },
  ]},
  { id: 5, name: 'Call the next bit', music: 'release', segs: [
    { say: 'Our stream: zero, one, zero, one.', cue: 'flipAll' },
    { ask: 'What comes next?', opts: ['0', '1'], secs: 1.6, cue: 'callAsk' },
    { say: 'Call the next bit… right, every time.', cue: 'calls' },
    { say: 'Still want it for your password?' },
  ]},
  { id: 6, name: 'The other two pass too', music: 'calm', segs: [
    { say: 'A real generator and a qubit pass both tests too.', cue: 'three' },
    { say: 'But type in the generator’s seed, and its stream is predicted exactly.', cue: 'seed' },
    { say: 'The qubit has no seed.', cue: 'noSeed' },
  ]},
  { id: 7, name: 'Takeaway and handover', music: 'release', segs: [
    { say: 'The histogram tells you how often each bit appeared. Not whether you could guess the next one.', cue: 'closing' },
    { say: 'So where does a bit with no seed come from?', cue: 'handover' },
    { wait: 2.0, cue: 'title' },
  ]},
];

const words = s => s.split(/\s+/).filter(Boolean).length;
const pausesIn = s => (s.match(/…/g) || []).length * 0.4;
export const sayDur = s => words(s) / WPS + pausesIn(s);

export function build() {
  let t = 0; const blocks = [], cues = {}, says = [], asks = [], beats = [];
  for (const b of BLOCKS) {
    const start = t; t += LEAD; let voiceStart = null;
    for (const s of b.segs) {
      const t0 = t;
      if (s.say) { const d = sayDur(s.say); if (voiceStart === null) voiceStart = t0; says.push({ block: b.id, t0, t1: t0 + d, text: s.say, who: s.who || null }); t += d + GAP; }
      else if (s.ask) { asks.push({ block: b.id, t0, t1: t0 + s.secs, text: s.ask, opts: s.opts }); t += s.secs; }
      else if (s.beat) { beats.push({ t0, t1: t0 + s.beat }); t += s.beat; }
      else if (s.wait) { t += s.wait; }
      if (s.cue) cues[s.cue] = t0;
    }
    t += TAIL - GAP;
    blocks.push({ id: b.id, name: b.name, music: b.music, start, end: t, voiceStart });
  }
  return { blocks, cues, says, asks, beats, end: t };
}

// Split a narration line into subtitle cues: max 2 lines of ~42 chars.
export function subtitleCues(says, maxLine = 42) {
  const out = [];
  for (const s of says) {
    const text = (s.who ? s.who + ': ' : '') + s.text;
    const sentences = text.match(/[^.?!…]+[.?!…]+["”’]?|[^.?!…]+$/g).map(x => x.trim());
    // pack sentences into chunks <= 2*maxLine
    const chunks = []; let cur = '';
    for (const sen of sentences) {
      if (!cur) cur = sen; else if (fits(cur + ' ' + sen, maxLine)) cur += ' ' + sen; else { chunks.push(cur); cur = sen; }
    }
    if (cur) chunks.push(cur);
    // split overlong chunks by words
    const fin = [];
    for (const c of chunks) {
      if (fits(c, maxLine)) { fin.push(c); continue; }
      const w = c.split(' '); let a = '';
      for (const x of w) { if (a.trim() && !fits((a + ' ' + x).trim(), maxLine)) { fin.push(a.trim()); a = x; } else a += ' ' + x; }
      if (a.trim()) fin.push(a.trim());
    }
    const total = fin.reduce((n, c) => n + c.length, 0); let t = s.t0;
    for (const c of fin) { const d = (s.t1 - s.t0) * c.length / total; out.push({ t0: t, t1: t + d, text: wrap2(c, maxLine) }); t += d; }
  }
  return out;
}
const fits = (c, m) => wrap2(c, m).split('\n').every(l => l.length <= m);
function wrap2(c, maxLine) {
  if (c.length <= maxLine) return c;
  // best break near the middle
  const w = c.split(' '); let best = null;
  for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' '), b = w.slice(i).join(' ');
    if (a.length <= maxLine && b.length <= maxLine) { const sc = Math.abs(a.length - b.length); if (!best || sc < best.sc) best = { a, b, sc }; } }
  return best ? best.a + '\n' + best.b : c;
}
