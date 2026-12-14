import { useCallback, useEffect, useRef, useState } from 'react';
import { useSkipToLive, wantsAutoplay } from '../../../shell/skip';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
// @ts-ignore  plain JS module shared with the MP4 renderer
import { createStage } from './stage.js';
import { END, cueAt, toStageTime } from './timeline';
import { overlayMarkup } from './overlays';
import mixUrl from './assets/cp6-cutscene.mp3';
import './cutscene.css';

/** What the live sandbox receives when the cutscene hands over: the SAME stage, camera and controls. */
export interface Handoff {
  stage: any;                 // createStage() API: qubits, gate, machine, camera, renderer, renderAt...
  controls: OrbitControls;
  stageTime: number;          // stage.js time at the handoff (hold renderAt at this time, pass a running clock)
}

export interface CutsceneProps {
  /** Called once, when the glide into the sandbox's home view ends. The canvas stays mounted. */
  onHandoff?: (h: Handoff) => void;
  /** Recorded voice blocks (added when the team's recordings arrive): play at `start` seconds. */
  voice?: { start: number; src: string }[];
  /** True once the sandbox has taken over: hides the player controls (the camera stays free). */
  live?: boolean;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function Cutscene({ onHandoff, voice = [], live = false }: CutsceneProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ovRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const voiceRefs = useRef<HTMLAudioElement[]>([]);
  const st = useRef({ t: 0, playing: false, free: false, blend: -1, last: 0, dragging: false, lastTouch: 0, freeShot: -1, handed: false, stage: null as any, controls: null as OrbitControls | null, from: { p: new THREE.Vector3(), q: new THREE.Vector3() } });

  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [free, setFree] = useState(false);
  const [subsOn, setSubsOn] = useState(true);
  const [muted, setMuted] = useState(false);
  const [handed, setHanded] = useState(false);

  function startBlend() {
    const s = st.current, cam = s.stage.camera;
    s.from.p.copy(cam.position); s.from.q.copy(s.controls!.target); s.free = false; s.blend = 0; s.dragging = false; setFree(false);
  }

  // ---- stage + controls + render loop
  useEffect(() => {
    const canvas = canvasRef.current!, root = rootRef.current!, ovEl = ovRef.current!;
    ovEl.innerHTML = overlayMarkup;
    const stage = createStage({ canvas, overlayRoot: ovEl });
    const controls = new OrbitControls(stage.camera, canvas);
    controls.enableDamping = true; controls.dampingFactor = 0.08;
    controls.minDistance = 2; controls.maxDistance = 40; controls.maxPolarAngle = Math.PI * 0.495;  // never below the floor
    controls.enabled = true;
    controls.addEventListener('end', () => { const s = st.current; s.dragging = false; s.lastTouch = performance.now(); });
    controls.addEventListener('start', () => {
      const s = st.current;
      s.dragging = true; s.lastTouch = performance.now(); s.freeShot = stage.shotIndex(toStageTime(s.t));
      if (!s.free) { const pose = stage.directorPose(toStageTime(s.t)); controls.target.copy(pose.target); s.free = true; s.blend = -1; stage.setCameraMode('manual'); setFree(true); }
    });
    st.current.stage = stage; st.current.controls = controls;

    const fit = () => {
      const w = root.clientWidth, h = root.clientHeight;
      stage.resize(w, h);
      const k = Math.min(w / 1280, h / 720);
      ovEl.style.transform = `translate(${(w - 1280 * k) / 2}px, ${(h - 720 * k) / 2}px) scale(${k})`;
    };
    const ro = new ResizeObserver(fit); ro.observe(root); fit();

    let raf = 0, uiTick = 0;
    const loop = (now: number) => {
      const s = st.current, dt = s.last ? Math.min(0.1, (now - s.last) / 1000) : 0; s.last = now;
      const a = audioRef.current;
      if (s.playing) {
        if (a && !a.paused && !a.ended && a.readyState >= 2) s.t = a.currentTime;   // audio is the master clock
        else s.t += dt;
        if (s.t >= END) { s.t = END; s.playing = false; setPlaying(false); }
      }
      const stageT = toStageTime(s.t);
      // camera: director, free (orbit), or blending back to director
      if (s.blend >= 0) {
        s.blend = Math.min(1, s.blend + dt / 0.9);
        const e = s.blend < 0.5 ? 2 * s.blend * s.blend : 1 - Math.pow(-2 * s.blend + 2, 2) / 2;
        const pose = stage.directorPose(stageT);
        stage.camera.position.lerpVectors(s.from.p, pose.pos, e);
        stage.camera.lookAt(new THREE.Vector3().lerpVectors(s.from.q, pose.target, e));
        if (s.blend >= 1) { s.blend = -1; stage.setCameraMode('director'); }
      } else if (s.free) {
        controls.update();
        // Free look lasts for the current shot. When the story cuts to the next shot and the viewer
        // has let go for a moment, glide back to the director's camera so the story stays in view.
        if (s.playing && !s.handed && !s.dragging && now - s.lastTouch > 2500 && stage.shotIndex(stageT) !== s.freeShot) startBlend();
      }
      stage.renderAt(stageT, now / 1000);
      if (!s.handed && s.t >= END) {
        s.handed = true; setHanded(true);
        if (!s.free) { controls.target.copy(stage.meta.home.target); stage.setCameraMode('manual'); s.free = true; s.blend = -1; }
        onHandoff?.({ stage, controls, stageTime: stageT });
      }
      if (++uiTick % 6 === 0) setT(s.t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); stage.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- voice blocks follow the master clock
  const syncVoice = useCallback(() => {
    const s = st.current;
    voice.forEach((v, i) => {
      const el = voiceRefs.current[i]; if (!el) return;
      const local = s.t - v.start, dur = isFinite(el.duration) ? el.duration : 0;
      if (s.playing && local >= 0 && (dur === 0 || local < dur)) { if (Math.abs(el.currentTime - local) > 0.15) el.currentTime = local; if (el.paused) el.play().catch(() => {}); }
      else if (!el.paused) el.pause();
    });
  }, [voice]);
  useEffect(() => { const id = setInterval(syncVoice, 100); return () => clearInterval(id); }, [syncVoice]);

  const play = () => {
    const s = st.current, a = audioRef.current;
    if (s.t >= END) seek(0);
    s.playing = true; setPlaying(true); setStarted(true);
    if (a) { a.currentTime = Math.min(s.t, a.duration || s.t); a.play().catch(() => {}); }
  };
  const pause = () => { st.current.playing = false; setPlaying(false); audioRef.current?.pause(); voiceRefs.current.forEach(v => v?.pause()); };
  const seek = (v: number) => {
    const s = st.current; s.t = v; setT(v);
    if (s.t < END) { s.handed = false; setHanded(false); }
    const a = audioRef.current; if (a && isFinite(a.duration)) { if (v < a.duration) { a.currentTime = v; if (s.playing && a.paused) a.play().catch(() => {}); } else a.pause(); }
  };
  const backToDirector = () => startBlend();
  // no start screen: the cutscene begins as soon as the checkpoint opens
  useEffect(() => { if (wantsAutoplay()) play(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // shell "Skip to live demo": stop the narration and jump to the end; the loop then hands over to the sandbox
  useSkipToLive(!live && !handed, () => {
    pause(); setStarted(true);
    const s = st.current; s.free = false; s.blend = -1; s.stage?.setCameraMode('director'); setFree(false);
    seek(END);
  });

  const cue = cueAt(t);
  return (
    <div ref={rootRef} className="cp6-root" onKeyDown={e => { if (e.key === ' ') { e.preventDefault(); playing ? pause() : play(); } }} tabIndex={0}>
      <canvas ref={canvasRef} aria-label="Checkpoint 6 cutscene. Drag to rotate, scroll or pinch to zoom, right-drag or two fingers to pan." />
      <div ref={ovRef} className="cp6-ov" />
      {subsOn && !live && cue && <div className={`cp6-sub${cue.text.startsWith('FRIEND: ') ? ' friend' : ''}`}>{cue.text.startsWith('FRIEND: ') ? 'Friend: ' + cue.text.slice(8) : cue.text}</div>}
      {free && !handed && <button className="cp6-director" onClick={backToDirector}>Back to director view</button>}
      {!free && !live && started && t < 6 && <div className="cp6-hint">Drag to look around · scroll or pinch to zoom · the camera rejoins the story at the next shot</div>}
      {!started && <button className="cp6-play" onClick={play} aria-label="Play"><span>▶</span>Play checkpoint 6</button>}
      {!live && <div className={`cp6-bar${!playing ? ' show' : ''}`}>
        <button onClick={playing ? pause : play} aria-label={playing ? 'Pause' : 'Play'}>{playing ? '❚❚' : '▶'}</button>
        <input type="range" min={0} max={END} step={0.01} value={t} onChange={e => seek(+e.target.value)} aria-label="Timeline" />
        <span>{fmt(t)} / {fmt(END)}</span>
        <button aria-pressed={subsOn} onClick={() => setSubsOn(v => !v)} title="Subtitles">CC</button>
        <button aria-pressed={muted} onClick={() => { setMuted(m => { const n = !m; if (audioRef.current) audioRef.current.muted = n; voiceRefs.current.forEach(v => v && (v.muted = n)); return n; }); }} title="Mute">{muted ? 'Sound off' : 'Sound on'}</button>
      </div>}
      <audio ref={audioRef} src={mixUrl} preload="auto" />
      {voice.map((v, i) => <audio key={v.src} ref={el => { if (el) voiceRefs.current[i] = el; }} src={v.src} preload="auto" />)}
    </div>
  );
}
