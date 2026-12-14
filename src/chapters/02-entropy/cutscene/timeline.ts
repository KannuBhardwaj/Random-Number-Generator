// Checkpoint 2 timeline: blocks, subtitle cues and timing. The scene, subtitles, audio and the
// voice-over slots all read from this file, so re-timing for the recorded voice happens here.
export type Mood = 'calm' | 'tension' | 'release';
type CueDef = { l: [string, string?]; key?: string; friend?: boolean };
type BlockDef = { id: number; name: string; lead: number; tail?: number; beat?: boolean; music: Mood; cues: CueDef[] };
export type Cue = { start: number; end: number; lines: string[]; friend: boolean; block: number; key?: string };
export type Block = { id: number; name: string; start: number; voiceStart: number; end: number; music: Mood; beat: boolean; cues: Cue[] };

export const BLOCKS: BlockDef[] = [
  { id: 1, name: 'Spray', lead: 4.6, music: 'calm', cues: [
    { l: ['One spray of perfume.', 'Billions of molecules.'] },
    { l: ['Let’s follow just one of them.'], key: 'thisone' },
    { l: ['Right now, I know exactly where it is.', 'In a few seconds, I won’t.'] } ] },
  { id: 2, name: 'One square', lead: 0.5, music: 'calm', cues: [
    { l: ['Picture the room as a chessboard:', 'sixty-four squares.'], key: 'board' },
    { l: ['Right after the spray, it’s all', 'over one square. No guessing.'], key: 'chance' } ] },
  { id: 3, name: 'It spreads', lead: 0.3, music: 'tension', cues: [
    { l: ['But molecules don’t sit still.'], key: 'bubble' },
    { l: ['They bounce off air molecules', 'billions of times a second.'], key: 'bubbleEnd' },
    { l: ['Soon it could be over two squares.', 'Then four. Then sixteen.'], key: 'two' },
    { l: ['The chance on any one square goes down.', 'What goes up is how much we don’t know.'], key: 'chanceEnd' } ] },
  { id: 4, name: 'Bits', lead: 0.3, music: 'tension', cues: [
    { l: ['How many yes-or-no questions', 'would you need to find it?'], key: 'q' },
    { l: ['One square? Zero questions.'], key: 'q6' },
    { l: ['Two squares? One. Four? Two.'], key: 'q5' },
    { l: ['All sixty-four? Six.'], key: 'q0' },
    { l: ['Physicists call this entropy:', 'one bit per question you can’t answer.'], key: 'entropy' } ] },
  { id: 5, name: 'Laplace', lead: 0.4, music: 'tension', cues: [
    { l: ['In 1814, Pierre-Simon Laplace imagined', 'a mind that knew where everything started,'], key: 'lap' },
    { l: ['how fast it moved, every law of motion.', 'For it, nothing would be uncertain.'], key: 'lapEnd' },
    { l: ['Laplace’s demon.', 'Could it find our molecule?'], key: 'demonName' } ] },
  { id: 6, name: 'The demon', lead: 1.2, beat: true, music: 'release', cues: [
    { l: ['Yes. Given the exact starting conditions,', 'it works out every bounce. Zero bits.'] },
    { l: ['The room still looks mixed.', 'For the demon, there’s no mystery.'] },
    { l: ['The starting conditions are the seed.'], key: 'seed' } ] },
  { id: 7, name: 'Honest flag', lead: 0.3, music: 'calm', cues: [
    { l: ['I’m simplifying: real gases are chaotic,', 'and the tiniest error changes everything.'], key: 'nudge' } ] },
  { id: 8, name: 'Next', lead: 0.4, music: 'calm', tail: 2.0, cues: [
    { l: ['So is there randomness', 'even a demon couldn’t predict?'] },
    { l: ['A cloud over just two squares.', 'One bit. And no seed, anywhere.'], key: 'twoSq' },
    { l: ['To find it: one particle of light…', 'and a piece of glass.'], key: 'last' } ] },
];

const words = (s?: string) => (s || '').split(/\s+/).filter(Boolean).length;
export function layout() {
  let t = 0; const blocks: Block[] = [], cues: Cue[] = [];
  for (const b of BLOCKS) {
    const start = t; t += b.lead; const bc: Cue[] = [];
    for (const c of b.cues) {
      const d = Math.max(1.3, (words(c.l[0]) + words(c.l[1])) * 0.3 + 0.25);
      const cue: Cue = { start: t, end: t + d, lines: c.l.filter(Boolean) as string[], friend: !!c.friend, block: b.id, key: c.key };
      cues.push(cue); bc.push(cue); t += d + 0.1;
    }
    t += b.tail ?? 0.4;
    blocks.push({ id: b.id, name: b.name, start, voiceStart: start + b.lead, end: t, music: b.music, beat: !!b.beat, cues: bc });
  }
  return { blocks, cues, end: t };
}
export type Layout = ReturnType<typeof layout>;
export const cueByKey = (L: Layout, k: string) => { const c = L.cues.find(c => c.key === k); if (!c) throw new Error('cue ' + k); return c; };
