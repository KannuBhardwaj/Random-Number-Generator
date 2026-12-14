// Single source of truth for the checkpoint 1 cutscene timeline (seconds).
// Subtitle text = narration in scripts/checkpoint-1-voiceover.md, verbatim.
// Target length ~1.5 min (user, 2026-12-13). The last frame IS the live demo's first frame (QTE-style handoff).

export const END = 88.0;

export type Sub = [start: number, end: number, text: string];
export const SUBS: Sub[] = [
  [1.2, 3.4, 'I drew where this ball would land…'],
  [3.6, 6.0, '…before I let it go.'],
  [7.8, 9.2, 'How did I know?'],
  [9.4, 11.3, 'By the end of this, you’ll be able to do it too.'],
  [11.8, 15.4, 'This is a Galton board. In the 1870s, Francis Galton built one to show something that amazed him.'],
  [15.6, 17.7, 'At every peg… it bounces left, or right.'],
  [18.5, 20.4, 'One peg. Where will the next ball go?'],
  [20.8, 22.2, 'Honestly? You can’t say.'],
  [22.5, 25.6, 'About half go left, half go right. A coin toss.'],
  [26.3, 28.0, 'So add more rows, and drop hundreds.'],
  [28.2, 30.0, 'They don’t spread out evenly.'],
  [30.2, 32.8, 'They pile up in the middle… into this hill.'],
  [33.0, 36.6, 'Galton called it a “wonderful form of cosmic order”.'],
  [37.2, 40.0, 'Lots of ways to reach the middle: a few lefts, a few rights, any order.'],
  [40.2, 44.0, 'Only one way to reach the edge: every bounce the same way.'],
  [45.2, 46.6, 'But here’s the problem.'],
  [46.8, 49.4, 'A computer has no real ball. Nothing to bounce.'],
  [49.6, 53.0, 'So who decides left or right? A program can’t flip a coin.'],
  [54.6, 57.0, 'It starts from a number: the seed.'],
  [57.2, 59.8, 'A recipe turns it into ones and zeros that look random.'],
  [60.0, 62.2, 'One: bounce right. Zero: bounce left.'],
  [65.6, 67.6, 'Same seed again?'],
  [67.8, 69.8, 'Same bits… same bounces… same bin.'],
  [70.0, 71.4, 'Every. Single. Time.'],
  [71.8, 74.2, 'So if you know the seed… where will it land?'],
  [78.8, 80.4, 'Right where we said.'],
  [80.6, 83.6, 'That’s how I knew. It was decided the moment the seed was chosen.'],
  [83.8, 86.8, 'Your turn. Pick a seed and try to catch it out.'],
];

// Voice-over blocks: the team's recording cp1-0N.wav starts at `start`.
export type Block = { n: number; start: number; end: number; name: string };
export const BLOCKS: Block[] = [
  { n: 1, start: 0, end: 11.5, name: 'Cold open' },
  { n: 2, start: 11.5, end: 18, name: 'Galton board intro' },
  { n: 3, start: 18, end: 26, name: 'One peg, coin toss' },
  { n: 4, start: 26, end: 37, name: 'More rows, the hill' },
  { n: 5, start: 37, end: 44.5, name: 'Routes' },
  { n: 6, start: 44.5, end: 53.4, name: 'Peg freeze: who flips the coin?' },
  { n: 7, start: 53.4, end: 62.4, name: 'Seed + recipe' },
  { n: 8, start: 62.4, end: 71.5, name: 'Rewind, same path' },
  { n: 9, start: 71.5, end: 80.5, name: 'Proof moment' },
  { n: 10, start: 80.5, end: END, name: 'Handoff into the live demo' },
];

// Key times used by the scene (kept here so retiming is one edit).
export const K = {
  boardIn: 1.0, seedIn: 1.0,
  path1: [1.4, 3.2] as const, glow1: 3.2, drop1: 4.0, hop1: 0.3,
  introStart: 12.0, introGap: 0.7, introCount: 4, phIn: [12.2, 17.4] as const,
  dip: [17.5, 18.5] as const, oneSwitch: 18.0,
  oneStart: 19.2, oneGap: 1.1, oneCount: 4, counts: [19.0, 25.8] as const,
  binsOneOut: 26.0, rowsGrow: 26.2, rowsGap: 0.12, binsTenIn: 27.0,
  massStart: 27.6, massGap: 0.025, curve: [34.4, 36.8] as const, term4: [28.2, 36.8] as const,
  routes: 37.3, routeGap: 0.18, l252: 39.0, edge: 40.2, l1: 41.0, routesOut: 44.2, massOut: 44.4,
  freeze: [44.8, 53.4] as const, scratch: 45.0, simplify: [49.6, 53.0] as const,
  machine: [53.6, 62.6] as const, yr: 53.9, whirr: [54.5, 62.0] as const,
  bitsStart: 55.0, bitsGap: 0.6, bitsDur: 0.5,
  drop8a: 62.6, hop8: 0.22, rewind: [65.8, 66.8] as const, drop8b: 67.0, ghostOut: 71.5,
  b9: 71.6, path9: [72.2, 74.0] as const, glow9: 74.0, drop9: 75.2, hop9: 0.28,
  handoff: [84.0, 88.0] as const, // demo controls fade in; scene keeps running
} as const;

// Music: gain multipliers over the shared backing track (1 = calm bed).
export const MUSIC_ENV: [number, number][] = [
  [0, 0], [1.0, 1], [6.2, 1], [6.6, 0.12], [7.1, 0.12], [7.6, 1.25], [11, 1.25], [12, 0.9],
  [44.2, 0.9], [45.0, 0.4], [62.0, 0.4], [62.6, 0.9],
  [74.0, 0.9], [74.4, 0.1], [78.6, 0.1], [79.1, 1.3], [END, 0.8],
];
// Tension (low-passed bed + heartbeat pulse).
export const TENSION: [number, number][] = [[45.0, 62.0]];

// Director camera keyframes: [t, azimuth, radius, targetX, targetY] ('peg' = the frozen peg).
export type CamKey = [number, number, number, number | 'peg', number | 'peg'];
export const CAM: CamKey[] = [
  [0, -0.15, 17.6, -0.6, -0.95], [8, -0.02, 16.0, -0.6, -0.95], [11.5, -0.02, 16.0, -0.6, -0.95],
  [17.9, 0.12, 15.2, -0.6, -0.95], [18.0, -0.12, 8.6, 0, 2.05], [25.8, 0.06, 8.2, 0, 2.05],
  [27.8, -0.08, 16.2, -0.6, -0.95], [36.8, 0.05, 15.6, -0.6, -0.95], [44.4, 0.0, 15.8, -0.6, -0.95],
  [46.4, 0.38, 3.3, 'peg', 'peg'], [53.0, 0.3, 2.9, 'peg', 'peg'],
  [54.8, -0.12, 18.4, -3.0, 0.1], [62.0, -0.04, 17.8, -3.0, 0.1],
  [63.4, -0.1, 16.2, -0.6, -0.95], [71.3, 0.05, 15.6, -0.6, -0.95], [72.2, -0.04, 15.9, -0.6, -0.95], [80.4, 0.06, 15.4, -0.6, -0.95],
  [84.5, 0.0, 16.4, 1.6, -0.95], [END, 0.0, 16.4, 1.6, -0.95],
];
// The live demo starts from exactly this camera pose (= the cutscene's last director pose).
export const DEMO_CAM = CAM[CAM.length - 1];
