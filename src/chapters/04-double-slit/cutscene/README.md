# Checkpoint 4 playable cutscene

A real-time three.js cutscene, about 1:37 long. It plays on its own "director" camera. The viewer can drag to rotate, scroll or pinch to zoom, and right-drag or two-finger drag to pan at any time, but cannot touch the objects. Grabbing the camera switches it to free mode, and **Back to director view** returns to the scripted shot. Play/pause, a scrubber with part ticks, subtitles (on by default, CC toggle), sound toggle and the space bar all work.

## Files
- `Cutscene.tsx`: React wrapper (controls UI). Default export. Props: `onHandoff(parts)`, `onContinue` (NEXT button in the live panel), `voice`, `autoPlay`.
- `LivePanel.tsx`: live demo controls (fade in at the handoff).
- `engine.js` + `engine.d.ts`: the scene and playback engine. **Generated**: edit `build/scene.js`, `build/index.html` or `build/engine_tail.js`, then run `python3 build/build_engine.py` from `build/` and copy `engine.js` here.
- `timeline.js`: the narration chunks, pauses and named markers that drive every animation, subtitle and sound. Keep a copy in `build/`.
- `assets/cp4-sfx.mp3`: generated SFX stem (`build/audio.py`). Music is the shared `shared/audio/firefly-in-a-fairytale.mp3`, loaded by URL; the calm, tension, release and silence states are automated live with Web Audio.
- `assets/cp4.vtt`: subtitles (the same text is rendered in-scene).
- `dev/`: standalone harness (`npm i && npx vite` in `dev/`, then open http://localhost:5174).
- `build/`: sources plus `capture.html` and `capture.mjs`, which render the fallback MP4 frames from the same engine (`createCutscene(el, {capture:true})` exposes `window.renderAt`).

## Handoff to the live demo (QTE-style)
When the timeline ends, `Cutscene.tsx` calls `handle.handoff()`, then shows a bottom-right toast ("You're in the live demo", 6.5 s) and fades in `LivePanel.tsx`. The handoff stops the timeline and fades the video overlays (title, key line, subtitles, tables), but **keeps the same scene, models, camera and music running**. The live demo starts with the 7,000 dots from the last cutscene frame, so nothing cuts. Scrubbing back into the video calls `handle.unhandoff()`.

The live demo lives inside the engine (`build/live_demo.js`, inlined into `build/engine_tail.js`) and is driven through `handle.live`:
- `setMode('slit'|'qubit')` flies the camera between the double slit and the qubit line. `resetView()` returns to the framing the video ended on.
- Double slit: `setPeek(bool)` lowers or raises the which-slit detector. `fire(1)` sends one animated photon, `fire(100)` adds 100 at once, `setStreaming(bool)` streams about 90 per second, `clear()`, `setCurve(bool)` shows the predicted pattern. Each peek setting keeps its own dots.
- Qubit: `setHalfway(bool)`, `runQubit(1)` (slow, animated), `runQubit(100)` (12 animated plus the rest counted), `resetQubit()`. Ideal statevector: H·H gives 0 every time, H·measure·H gives 50/50.
- `state()` and `handle.onLive(cb)` report mode, peek, streaming, curve, halfway, photon count and the tally.
- Random draws in the live demo use `crypto.getRandomValues`. The video uses a fixed seed so the MP4 is reproducible.
- `handle.parts` still exposes the raw scene objects.
- Debug: add `?cp4debug` to the URL to get `window.__cp4 = { api, LV }`.

## Realistic models
`build/lab.js` builds every model procedurally, with canvas textures, so there are no external model files to license: an optical table with a tapped breadboard, posts, a HeNe-style laser, an ND attenuator, a kinematic mount with the double-slit plate, a SPAD-array screen in a T-slot frame, a which-slit detector, beam-splitter cubes, SPAD heads, cables and a ripple tank. `build_engine.py` inlines it into `engine.js`. Lighting uses a CC0 lab HDRI (`assets/lab.exr`, Poly Haven via @pmndrs/assets), soft shadows, bloom and a light depth of field. Pass `hdriUrl` (Cutscene.tsx does this). Without it, the engine falls back to a RoomEnvironment.

## Voice-over
Pass `voice={[{block:1,url:...}, ...]}`. Each block starts at its timeline block time (`handle.blocks`).
