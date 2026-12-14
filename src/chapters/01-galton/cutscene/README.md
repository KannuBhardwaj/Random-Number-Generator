# Checkpoint 1 cutscene (playable 3D)

`<Cutscene />` (default export of `index.ts`) plays the 1:28 Galton-board cutscene in real time with three.js.
The viewer can rotate (drag), zoom (wheel / pinch) and pan (right-drag / two fingers) at any time; objects are not
interactive. Grabbing the camera switches to free view and shows "Back to director view".

- `timeline.ts`: the ONE place for timings: subtitles (= narration), voice blocks, key times, music envelope, camera keys.
- `board.ts`: the realistic models shared by cutscene AND live demo: wooden cabinet with glass front, felt back, brushed-steel
  pegs, steel balls, frosted-acrylic bin walls, the PCG32 machine, procedural PBR textures, `makeGeo(rows)` + ball path/timing.
  Note: keep anything that must be seen through the glass front OPAQUE (transmissive/transparent meshes vanish behind it).
- `scene.ts`: `createScene(canvas, overlay)` builds the 3D scene; `render(t)` is a pure function of timeline time `t`.
  `directorPose(t)` is the scripted camera. `parts` exposes the board/ball/path helpers the live demo reuses.
- `audio.ts`: Web Audio engine (backing track with calm/tension/release automation, live-synthesised SFX, optional voice files).
- `Cutscene.tsx`: player (play/pause, scrubber with block ticks, CC, mute, director button, keyboard: Space, ←/→, C, M, D).
- Props: `musicUrl` (default `/audio/firefly-in-a-fairytale.mp3`), `voiceBaseUrl` (default `/voice/cp1`, files `cp1-01.wav…cp1-10.wav`,
  missing ones are skipped), `onHandoff(api)`, `onComplete()` (the demo's "Next" button), `quality`.

QTE-style handoff: the last frame (t = END) is the live demo's first frame: same scene, same camera (`DEMO_CAM`), a fresh ball
waiting at the top, seed 2026 strip shown. `onHandoff({ scene, controls, audio, demo })` fires once; the live demo (`../demo/GaltonDemo.ts` + `DemoPanel.tsx`) takes over
the same scene, its panel fades in with `scene.handoff(t)`, the camera is freed and a bottom-right toast says
"You're in the live demo now" for 6 s. No cut, no reload. "↺ Replay cutscene" goes back.

Live demo (`../demo/`): seed box + 🎲, rows 1–12, Show path (dashed prediction + glowing bin) then Drop (the steel ball really
falls), Drop 500 (histogram bars + expected binomial dots), Replay seed, optional bin guess, scores. Logic in `galton.ts`
(tests: `galton.test.ts`, run from the repo root `npx vitest run --config src/chapters/01-galton/cutscene/dev/vitest.config.ts`).

Dev: see `dev/` (`vite.config.ts`, `tsconfig.json`, `deps.json`). `?capture=1&w=1920&h=1080` = deterministic frame renderer
for the MP4 trailer (`dev/capture.mjs`, `dev/trailer-audio.py`). Full notes: `devlogs/cp1.md`.
