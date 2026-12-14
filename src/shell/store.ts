// Tiny persisted store: visited checkpoints, tutorial progress, settings.
const K = 'btb.v1';
type State = { visited: number[]; tut: Record<string, boolean>; gate: boolean };
const read = (): State => { try { return { visited: [], tut: {}, gate: false, ...JSON.parse(localStorage.getItem(K) || '{}') }; } catch { return { visited: [], tut: {}, gate: false }; } };
export const store = {
  get: read,
  set(p: Partial<State>) { localStorage.setItem(K, JSON.stringify({ ...read(), ...p })); },
  visit(n: number) { const s = read(); if (!s.visited.includes(n)) store.set({ visited: [...s.visited, n] }); },
  tutDone(id: string) { return !!read().tut[id]; },
  setTut(id: string) { store.set({ tut: { ...read().tut, [id]: true } }); },
  resetTutorials() { store.set({ tut: {} }); },
};
export const CHAPTERS = [
  { n: 1, title: 'The Galton board', sub: 'What a seed is', blurb: 'A seeded generator decides every bounce, so the path is known before the drop.' },
  { n: 2, title: 'A puff of perfume', sub: 'Entropy', blurb: 'Spreading out raises uncertainty, but a classical spray still has a seed: its starting conditions.' },
  { n: 3, title: 'One photon, two doors', sub: 'Beam splitter = Hadamard', blurb: 'A single photon meets a 50:50 mirror and only one detector clicks.' },
  { n: 4, title: "Peek, or don't peek", sub: 'Measurement', blurb: 'Which-path information wipes out the stripes. Measuring halfway changes the answer.' },
  { n: 5, title: 'The perfect fake', sub: 'Testing randomness', blurb: 'A perfectly balanced stream can be perfectly predictable. The pair grid catches it.' },
  { n: 6, title: 'Make your own number', sub: 'Quantum sandbox', blurb: 'Put qubits through Hadamards, measure, and take home a quantum random number.' },
] as const;
