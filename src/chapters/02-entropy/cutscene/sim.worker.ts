// Runs the molecule simulation off the main thread (about 1 s on a laptop).
import { simulate } from './story.ts';
self.onmessage = () => {
  const d = simulate();
  (self as unknown as Worker).postMessage(d, [d.snaps.buffer, d.Hs.buffer, d.Ps.buffer]);
};
