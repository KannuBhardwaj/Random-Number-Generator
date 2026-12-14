import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createScene, type CutsceneScene } from './scene';
import { CutsceneAudio } from './audio';
import { BLOCKS, END } from './timeline';
import { GaltonDemo } from '../demo/GaltonDemo';
import DemoPanel from '../demo/DemoPanel';
import './cutscene.css';
import { useSkipToLive, wantsAutoplay } from '../../../shell/skip';

export type HandoffApi = {
  /** The live scene: the demo keeps drawing it (same board, ball, camera). */
  scene: CutsceneScene;
  controls: OrbitControls;
  audio: CutsceneAudio;
  demo: GaltonDemo;
};

export type CutsceneProps = {
  /** URL of the shared backing track (shared/audio/firefly-in-a-fairytale.mp3, served by the app). */
  musicUrl?: string;
  /** Folder URL holding cp1-01.wav … cp1-10.wav once the team records them. Missing files are skipped. */
  voiceBaseUrl?: string;
  /** Fires once when the cutscene reaches its last frame: the demo takes over the same scene from here. */
  onHandoff?: (api: HandoffApi) => void;
  /** Called by the demo's Next button (go to checkpoint 2). */
  onComplete?: () => void;
  quality?: 'high' | 'low';
};

const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export default function Cutscene({ musicUrl = import.meta.env.BASE_URL + 'audio/firefly-in-a-fairytale.mp3', voiceBaseUrl = import.meta.env.BASE_URL + 'voice/cp1', onHandoff, onComplete, quality }: CutsceneProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const S = useRef<{ demo: GaltonDemo; mode: 'cutscene' | 'demo'; scene: CutsceneScene; audio: CutsceneAudio; controls: OrbitControls; t: number; free: boolean; blend: number; blendFrom?: { pos: THREE.Vector3; target: THREE.Vector3 }; handedOff: boolean; perfT0: number; perfC0: number } | null>(null);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [free, setFree] = useState(false);
  const [subs, setSubs] = useState(true);
  const [muted, setMuted] = useState(false);
  const [idle, setIdle] = useState(false);
  const [handoff, setHandoff] = useState(0);
  const [mode, setMode] = useState<'cutscene' | 'demo'>('cutscene');
  const [toast, setToast] = useState(false);
  const [demoObj, setDemoObj] = useState<GaltonDemo | null>(null);

  // ---- build once
  useEffect(() => {
    const canvas = canvasRef.current!, overlay = overlayRef.current!, stage = stageRef.current!;
    const scene = createScene(canvas, overlay, { quality });
    const audio = new CutsceneAudio(scene.events, scene.music, scene.tension);
    audio.load(musicUrl, voiceBaseUrl);
    const controls = new OrbitControls(scene.camera, canvas);
    controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 1.5; controls.maxDistance = 40;
    controls.screenSpacePanning = true; controls.zoomToCursor = true;
    const demo = new GaltonDemo(scene); demo.sfx = (ty, g, i) => audio.playSfx(ty, g, i); setDemoObj(demo);
    const st: NonNullable<typeof S.current> = { demo, mode: 'cutscene', scene, audio, controls, t: 0, free: false, blend: 1, handedOff: false, perfT0: 0, perfC0: performance.now() };
    S.current = st;
    controls.addEventListener('start', () => { st.free = true; setFree(true); });
    const ro = new ResizeObserver(() => { const r = stage.getBoundingClientRect(); scene.resize(Math.max(1, r.width), Math.max(1, r.height)); });
    ro.observe(stage);
    const p0 = scene.directorPose(0); scene.camera.position.copy(p0.pos); scene.camera.lookAt(p0.target); controls.target.copy(p0.target);

    let raf = 0, lastUi = 0, lastFrame = performance.now();
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const nowF = performance.now(), dt = Math.min(0.1, (nowF - lastFrame) / 1000); lastFrame = nowF;
      if (st.mode === 'demo') {
        // live demo: same scene, free camera, demo drives the objects
        demo.update(dt); controls.update(); scene.draw(controls.target);
        return;
      }
      let t = audio.playing ? audio.time() : st.t;
      if (t >= END) {
        t = END;
        if (audio.playing) { audio.pause(); setPlaying(false); }
        if (!st.handedOff) {
          st.handedOff = true; scene.render(END, controls.target);
          // QTE-style handoff: no cut, no reload. The camera simply becomes free and the demo takes the same objects.
          st.mode = 'demo'; st.free = true; demo.activate(); setMode('demo'); setFree(true); setToast(true);
          window.setTimeout(() => setToast(false), 6000);
          onHandoff?.({ scene, controls, audio, demo });
          return;
        }
      }
      st.t = t;
      // camera: director pose, a blend back to it, or free orbit
      const pose = scene.directorPose(t);
      if (st.free) controls.update();
      else {
        if (st.blend < 1 && st.blendFrom) {
          st.blend = Math.min(1, st.blend + dt / 0.9);
          const s = st.blend * st.blend * (3 - 2 * st.blend);
          scene.camera.position.lerpVectors(st.blendFrom.pos, pose.pos, s);
          controls.target.lerpVectors(st.blendFrom.target, pose.target, s);
        } else { scene.camera.position.copy(pose.pos); controls.target.copy(pose.target); }
        scene.camera.lookAt(controls.target);
      }
      scene.render(t, controls.target);
      const now = performance.now();
      if (now - lastUi > 100) { lastUi = now; setTime(t); setHandoff(scene.handoff(t)); }
    };
    loop();
    (window as unknown as { __cp1: unknown }).__cp1 = { scene, audio, controls, demo, seek: (t: number) => { st.t = t; } };
    return () => { cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); audio.dispose(); scene.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { S.current?.scene.setSubtitles(subs); }, [subs]);
  useEffect(() => { S.current?.audio.setMuted(muted); }, [muted]);

  const play = useCallback(async (from?: number) => {
    const st = S.current; if (!st) return;
    let t = from ?? st.t; if (t >= END - 0.05) { t = 0; st.handedOff = false; }
    st.t = t; await st.audio.play(t); setPlaying(true); setStarted(true);
  }, []);
  // no start screen: the cutscene begins as soon as the checkpoint opens
  useEffect(() => { if (wantsAutoplay()) play(0); }, [play]);
  const pause = useCallback(() => { const st = S.current; if (!st) return; st.t = st.audio.time(); st.audio.pause(); setPlaying(false); }, []);
  const seek = useCallback((t: number) => {
    const st = S.current; if (!st) return;
    st.t = Math.max(0, Math.min(END, t)); if (st.t < END) st.handedOff = false;
    if (st.audio.playing) st.audio.play(st.t); setTime(st.t);
  }, []);
  const replayCutscene = useCallback(() => {
    const st = S.current; if (!st) return;
    st.demo.deactivate(); st.mode = 'cutscene'; st.handedOff = false; setMode('cutscene'); setToast(false);
    st.blendFrom = { pos: st.scene.camera.position.clone(), target: st.controls.target.clone() }; st.blend = 0; st.free = false; setFree(false);
    st.t = 0; st.audio.play(0); setPlaying(true);
  }, []);
  const toDirector = useCallback(() => {
    const st = S.current; if (!st) return;
    st.blendFrom = { pos: st.scene.camera.position.clone(), target: st.controls.target.clone() };
    st.blend = 0; st.free = false; setFree(false);
  }, []);

  // shell "Skip to live demo": stop the narration and jump to the last frame; the loop then runs the normal handoff
  useSkipToLive(mode === 'cutscene', () => {
    const st = S.current; if (!st) return;
    if (st.audio.playing) st.audio.pause();
    setPlaying(false); setStarted(true);
    st.blendFrom = undefined; st.blend = 1; st.free = false;
    const pose = st.scene.directorPose(END);
    st.scene.camera.position.copy(pose.pos); st.controls.target.copy(pose.target); st.scene.camera.lookAt(pose.target);
    st.t = END; st.handedOff = false; setTime(END); setHandoff(st.scene.handoff(END));
  });

  // keyboard + idle chrome
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!started || S.current?.mode === 'demo') return;
      if (e.code === 'Space') { e.preventDefault(); (S.current?.audio.playing ? pause() : play()); }
      else if (e.key === 'ArrowRight') seek((S.current?.t ?? 0) + 5);
      else if (e.key === 'ArrowLeft') seek((S.current?.t ?? 0) - 5);
      else if (e.key.toLowerCase() === 'c') setSubs(s => !s);
      else if (e.key.toLowerCase() === 'm') setMuted(m => !m);
      else if (e.key.toLowerCase() === 'd') toDirector();
    };
    let to = 0; const wake = () => { setIdle(false); clearTimeout(to); to = window.setTimeout(() => setIdle(true), 2500); };
    window.addEventListener('keydown', onKey); stageRef.current?.addEventListener('pointermove', wake); wake();
    return () => { window.removeEventListener('keydown', onKey); stageRef.current?.removeEventListener('pointermove', wake); clearTimeout(to); };
  }, [started, play, pause, seek, toDirector]);

  return (
    <div className="cs-stage" ref={stageRef}>
      <canvas ref={canvasRef} aria-label="Galton board cutscene. Drag to rotate, scroll or pinch to zoom, right-drag or two fingers to pan." />
      <div className="cs-overlay" ref={overlayRef} />
      {started && !free && time < 12 && <div className="cs-hint" style={{ opacity: time > 2 && time < 10 ? 1 : 0 }}>Drag to look around · scroll or pinch to zoom</div>}
      {free && mode === 'cutscene' && handoff < 1 && <button className="cs-director" onClick={toDirector}>⟲ Back to director view</button>}
      {demoObj && handoff > 0 && <DemoPanel demo={demoObj} active={mode === 'demo'} fade={mode === 'demo' ? 1 : handoff * 0.85} onContinue={onComplete} />}
      <div className="gd-toast" role="status" style={{ opacity: toast ? 1 : 0, transform: toast ? 'none' : 'translateY(8px)' }}>
        <span className="dot" /><div>You’re in the live demo now<small>Same board, running live. You’re in control.</small></div>
      </div>
      {!started && (
        <div className="cs-start" onClick={() => play(0)} role="button" aria-label="Play">
          <div className="play">▶</div><div className="lab">CHECKPOINT 01 · THE SEED</div>
        </div>
      )}
      {started && mode === 'demo' && (
        <div className="cs-ui demo" onPointerDown={e => e.stopPropagation()}>
          <button className="cs-btn" onClick={replayCutscene}>↺ Replay cutscene</button>
          <span style={{ flex: 1 }} />
          <button className={'cs-btn' + (muted ? '' : ' on')} onClick={() => setMuted(m => !m)} aria-pressed={!muted} title="Sound (M)">{muted ? '🔇' : '🔊'}</button>
        </div>
      )}
      {started && mode === 'cutscene' && (
        <div className={'cs-ui' + (idle && playing ? ' idle' : '')} onPointerDown={e => e.stopPropagation()}>
          <button className="cs-btn" onClick={() => (playing ? pause() : play())} aria-label={playing ? 'Pause' : 'Play'}>{playing ? '❚❚' : '▶'}</button>
          <div className="cs-scrub">
            {BLOCKS.map(b => <i key={b.n} style={{ left: `${(b.start / END) * 100}%` }} />)}
            <input type="range" min={0} max={END} step={0.01} value={time} onChange={e => seek(parseFloat(e.target.value))} aria-label="Timeline" />
          </div>
          <span className="cs-time">{fmt(time)} / {fmt(END)}</span>
          <button className={'cs-btn' + (subs ? ' on' : '')} onClick={() => setSubs(s => !s)} aria-pressed={subs} title="Subtitles (C)">CC</button>
          <button className={'cs-btn' + (muted ? '' : ' on')} onClick={() => setMuted(m => !m)} aria-pressed={!muted} title="Sound (M)">{muted ? '🔇' : '🔊'}</button>
          <button className={'cs-btn' + (free ? '' : ' on')} onClick={toDirector} title="Director camera (D)">🎬</button>
        </div>
      )}
    </div>
  );
}
