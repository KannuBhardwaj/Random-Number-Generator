# Checkpoint 5 cutscene

`<Cutscene onComplete children={api => <LiveDemo api={api} />} />`

- `engine/engine.js` is the three.js scene shared with the MP4 renderer (`video/cp5/src`). It is deterministic: `renderAt(t)`.
- The audio file (`assets/cp5-audio.m4a`: music bed + SFX, voice later) is the clock.
- When the timeline ends, `api.enterDemo()` freezes the scene on its last frame (mystery stream, n = 4,096, revealed). The live demo then drives the same models through `api.setDemo({ bits, n, head, revealed, tag })`, using `api.data` (mystery / prng / quantum-sim bits) and `api.stats`. Nothing reloads, so the hand-off is invisible.
- Camera: a scripted director camera plays by default. OrbitControls take over on drag, wheel or pinch, and `api.director()` blends back to the director shot.
