// @ts-nocheck
// Checkpoint 3 cutscene timeline. Narration text = subtitles = voice-over script v2.
// Each block: pre (s of picture before the first line), lines, post (s after the last line),
// min (minimum block length so the animation has room).
export const WPS = 2.6; // speaking rate used to time cues (~147 wpm)

export const BLOCKS = [
  { id: 1, name: 'Hook', pre: 0.4, post: 0.6, min: 9.5, lines: [
    'Fire one single particle of light at a mirror that splits light in half.',
    "It can't be cut in half. So which way does it go?",
    "Soon you'll see why nobody, not even nature, knows.",
  ]},
  { id: 2, name: 'The everyday version', pre: 0.3, post: 0.4, min: 0, lines: [
    'A shop window does this.',
    'You see yourself, and the person inside sees you.',
    'A beam splitter does it perfectly: one laser in, two beams out.',
  ]},
  { id: 3, name: 'Down to one photon', pre: 0.3, post: 0.6, min: 0, lines: [
    'Light comes in tiny packets: photons.',
    'Send just one.',
    "It can't split. Put a detector on each path, and only one clicks.",
    'Does it just pick a side? I used to think so.',
  ]},
  { id: 4, name: 'A human story', pre: 0.3, post: 0.4, min: 0, lines: [
    "In 1986, Alain Aspect's team tested this with real photons.",
    'One detector or the other. Both at once? Almost never.',
  ]},
  { id: 5, name: 'What happens at the mirror', pre: 0.6, post: 0.4, min: 0, lines: [
    "Here's what physics says.",
    "After the mirror, the photon isn't on this path or that path,",
    "and it isn't secretly on one of them.",
    'Both stay open, with equal odds: a superposition.',
    'The mirror acts as a quantum gate: the Hadamard gate.',
    'So when does it decide?',
  ]},
  { id: 6, name: 'The click', pre: 2.2, post: 0.4, min: 0, lines: [
    'Right here, at the detector. One click, one bit.',
    'Before that click, there was no answer.',
  ]},
  { id: 7, name: 'Handoff to you', pre: 0.4, post: 1.2, min: 0, lines: [
    'Your turn. Fire as many as you like.',
    'Will exactly half land in each detector?',
  ]},
];

const words = s => s.replace(/\.\.\./g, ' ').split(/\s+/).filter(Boolean).length;

// Split one spoken line into subtitle cues of at most 2 lines x ~42 chars.
function chunk(text) {
  if (text.includes(' | ')) return text.split(' | ');
  if (text.length <= 84) return [text];
  const ws = text.split(' '); const out = []; let cur = '';
  for (const w of ws) { if ((cur + ' ' + w).trim().length > 80) { out.push(cur.trim()); cur = w; } else cur += ' ' + w; }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export function buildTimeline() {
  let t = 0; const blocks = []; const cues = [];
  for (const b of BLOCKS) {
    const start = t; let c = start + b.pre;
    const bl = [];
    for (const raw of b.lines) {
      const who = typeof raw === 'string' ? null : raw.who; const text = typeof raw === 'string' ? raw : raw.text;
      for (const part of chunk(text)) {
        const d = Math.max(1.2, words(part) / WPS + (/\.\.\./.test(part) ? 0.4 : 0));
        const cue = { start: +c.toFixed(2), end: +(c + d).toFixed(2), text: (who ? who + ': ' : '') + part, block: b.id };
        cues.push(cue); bl.push(cue); c += d + 0.15;
      }
    }
    const speechEnd = c;
    const end = Math.max(start + b.min, speechEnd + b.post);
    blocks.push({ id: b.id, name: b.name, start: +start.toFixed(2), end: +end.toFixed(2), speechEnd: +speechEnd.toFixed(2), cues: bl });
    t = end;
  }
  return { blocks, cues, end: +t.toFixed(2) };
}

// Balanced 2-line wrap (same rule as subs.py), max ~42 chars per line.
export function wrap2(s) {
  if (s.length <= 42) return s; const ws = s.split(' '); let best = null;
  for (let i = 1; i < ws.length; i++) { const a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' '); const sc = Math.max(a.length, b.length); if (!best || sc < best[0]) best = [sc, a + '\n' + b]; }
  return best[1];
}
