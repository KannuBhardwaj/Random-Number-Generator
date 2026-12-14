import { $, byText, type Step } from './Tutorial';

const host = () => document.getElementById('chapter-host');
const inHost = (f: (h: HTMLElement) => Element | null) => () => { const h = host(); return h ? f(h) : null; };

// ---------- the hub ----------
export const HUB_STEPS: Step[] = [
  { kind: 'info', target: () => $('[data-hs="story"]'), delay: 1800, title: 'The Story door', text: 'Plays all six checkpoints in order, from a falling ball to a real quantum number.' },
  { kind: 'click', target: () => $('[data-hs="custom"]'), title: 'Click the Custom door', text: 'This door lets you pick any checkpoint. Click it to fly through.' },
  { kind: 'click', target: () => $('[data-hs="cp1"]'), delay: 400, title: 'Open checkpoint 01', text: 'Every ring is one checkpoint. Click the first one to jump in.' },
];

// ---------- camera lessons (shown once, in the first checkpoint you open) ----------
const cutsceneRunning = (startSel: () => Element | null) => inHost(h => ((window as any).__btbMode === 'video' || startSel() ? null : h));
function cameraSteps(startSel: () => Element | null, director: () => Element | null): Step[] {
  return [
    { kind: 'drag', once: 'cam-drag', target: cutsceneRunning(startSel), delay: 2500, title: 'Drag to look around', text: 'The camera is yours: hold and drag anywhere on the 3D scene.' },
    { kind: 'zoom', once: 'cam-zoom', target: cutsceneRunning(startSel), title: 'Scroll to zoom', text: 'Mouse wheel or trackpad scroll. On a phone, pinch with two fingers.' },
    { kind: 'pan', once: 'cam-pan', target: cutsceneRunning(startSel), title: 'Right-drag to pan', text: 'Right mouse button (or Shift + drag). On a phone, drag with two fingers.' },
    { kind: 'click', once: 'cam-director', target: director, delay: 300, timeout: 5000, title: 'Back to the director', text: 'Lost? This puts the scripted camera back in charge. Feel free to wander again any time.' },
  ];
}

// ---------- per checkpoint ----------
const cp1Start = inHost(h => $('.cs-start', h));
const cp2Start = inHost(h => $('.cp2-start', h));
const cp3Start = inHost(h => byText(/Play cutscene/, 'button', h));
const cp4Start = inHost(h => $('button[aria-label="Play cutscene"]', h));
const cp5Start = inHost(h => byText(/CHECKPOINT 05/, 'button', h));
const cp6Start = inHost(h => $('.cp6-play', h));
const dir = inHost(h => byText(/back to director view/i, 'button', h));

// point at the round play icon inside a full-screen start button, not the whole screen
const icon = (t: () => Element | null) => () => { const el = t(); if (!el) return null;
  const small = [...el.querySelectorAll('span, svg, div')].find(c => { const r = c.getBoundingClientRect(); return r.width > 30 && r.width < 220 && r.height > 30 && r.height < 220; });
  return small ?? el; };
const play = (t: () => Element | null, n: string): Step => ({ kind: 'click', skipIf: () => (window as any).__btbMode !== '3d', timeout: 6000, target: icon(t), delay: 500, title: `Press play`, text: `Checkpoint ${n} starts as a short 3D cutscene. Press play to start it.` });
const liveIntro = (t: () => Element | null): Step => ({ kind: 'info', target: t, delay: 1200, title: "You're in the live demo", text: 'Same scene, no loading. These controls are yours now.' });

export const CHAPTER_STEPS: Record<number, Step[]> = {
  1: [
    play(cp1Start, '01'), ...cameraSteps(cp1Start, dir),
    liveIntro(inHost(h => $('.lf', h))),
    { kind: 'click', target: inHost(h => byText(/^Show path/, 'button', h)), title: 'Ask the seed first', text: 'Show path asks the generator where the ball will go before it falls. It stays on for every next ball until you turn it off.' },
    { kind: 'click', target: inHost(h => byText(/^Drop$/, 'button', h)), delay: 600, title: 'Now drop the ball', text: 'Watch it follow the prediction, bounce for bounce.' },
    { kind: 'info', target: inHost(h => $('#gd-seed', h)), delay: 2500, title: 'Try any seed', text: 'Type a new seed and repeat. The path changes, but you can still predict it every time.' },
  ],
  2: [
    play(cp2Start, '02'), ...cameraSteps(cp2Start, dir),
  ],
  3: [
    play(cp3Start, '03'), ...cameraSteps(cp3Start, dir),
    liveIntro(inHost(h => $('.lf', h))),
    { kind: 'click', target: inHost(h => byText(/^FIRE$/, 'button', h)), title: 'Fire the photons', text: 'Each photon ends up in exactly one detector. Watch the counters.' },
    { kind: 'info', target: inHost(h => $('#cp3-count', h)), delay: 2500, title: 'Change the count', text: 'Try 1, then 10,000. The split wobbles around 50:50 but never locks to it.' },
  ],
  4: [
    play(cp4Start, '04'), ...cameraSteps(cp4Start, dir),
    { kind: 'click', target: inHost(h => byText(/^FIRE 100$/, 'button', h)), delay: 1500, title: 'Fire 100 photons', text: 'Nobody is peeking, so the dots build up into stripes.' },
    { kind: 'click', target: inHost(h => byText(/PEEK AT THE SLITS/, 'label', h)), delay: 800, title: 'Now peek', text: 'Record which slit each photon used, then fire again.' },
    { kind: 'click', target: inHost(h => byText(/^QUBIT$/, 'button', h)), delay: 2500, title: 'Same idea, one qubit', text: 'Switch to the qubit view.' },
    { kind: 'click', target: inHost(h => byText(/^RUN 100$/, 'button', h)), delay: 600, title: 'Run it 100 times', text: 'H then H, nothing in between. How often do you get a 1?' },
    { kind: 'click', target: inHost(h => byText(/MEASURE HALFWAY/, 'label', h)), delay: 1500, title: 'Measure halfway', text: 'Peek in the middle, then run 100 again and compare.' },
  ],
  5: [
    play(cp5Start, '05'), ...cameraSteps(cp5Start, dir),
    { kind: 'click', target: inHost(h => byText(/Stream bits/, 'button', h)), delay: 1500, title: 'Stream some bits', text: 'Watch the histogram and the pair grid fill up.' },
    { kind: 'click', target: inHost(h => byText(/^1$/, 'button', h)), delay: 800, title: 'Call the next bit', text: 'Guess 0 or 1 before it appears. Try it on each source.' },
    { kind: 'click', target: inHost(h => byText(/Interactive charts/, 'button', h)), delay: 800, title: 'Compare side by side', text: 'PRNG against quantum, on the same charts.' },
  ],
  6: [
    play(cp6Start, '06'), ...cameraSteps(cp6Start, dir),
    { kind: 'click', target: inHost(h => $('.sbx-measure', h)), delay: 1500, title: 'Measure', text: 'Each qubit goes through a Hadamard gate and is measured. The bits become your number.' },
    { kind: 'info', target: inHost(h => byText(/View the code/, 'button', h)), delay: 2500, title: 'No black box', text: 'Open the exact code that made your number.' },
  ],
};
