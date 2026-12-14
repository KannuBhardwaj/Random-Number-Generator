// Rune-stone portal door (after the user's reference): stacked stone blocks, glowing rune strips,
// a carved keystone and brackets, a swirling vortex, and flames licking up the frame.
import * as THREE from 'three';

let stoneTex: { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } | null = null;
function stone() {
  if (stoneTex) return stoneTex;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!;
  const r = document.createElement('canvas'); r.width = r.height = S; const rx = r.getContext('2d')!;
  const img = x.createImageData(S, S), rim = rx.createImageData(S, S);
  const h = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const n = (u: number, v: number) => { const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j; const a = h(i, j), b = h(i + 1, j), cc = h(i, j + 1), d = h(i + 1, j + 1);
    const sf = f * f * (3 - 2 * f), sg = g * g * (3 - 2 * g); return a + (b - a) * sf + (cc - a) * sg + (a - b - cc + d) * sf * sg; };
  for (let y = 0; y < S; y++) for (let q = 0; q < S; q++) {
    let v = 0, amp = 0.5, fr = 4 / S * 8; for (let o = 0; o < 5; o++) { v += n(q * fr, y * fr) * amp; amp *= 0.5; fr *= 2; }
    const crack = Math.abs(n(q / 22, y / 22) - 0.5) < 0.015 ? 0.45 : 1;
    const k = (y * S + q) * 4, base = (78 + v * 95) * crack;
    img.data[k] = base * 0.95; img.data[k + 1] = base * 0.97; img.data[k + 2] = base * 1.05; img.data[k + 3] = 255;
    const rr = 170 + v * 80; rim.data[k] = rim.data[k + 1] = rim.data[k + 2] = rr; rim.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0); rx.putImageData(rim, 0, 0);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const rough = new THREE.CanvasTexture(r); rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
  return (stoneTex = { map, rough });
}

/** a vertical strip of rune glyphs (white on black) used as an emissive map */
function runeStrip(seed: number, count: number, horizontal = false) {
  const cell = 64, c = document.createElement('canvas');
  c.width = horizontal ? cell * count : cell; c.height = horizontal ? cell : cell * count;
  const x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = '#fff'; x.lineWidth = 5; x.lineCap = 'round'; x.lineJoin = 'round';
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const glyphs: ((cx: number, cy: number) => void)[] = [
    (a, b) => { x.beginPath(); x.moveTo(a - 16, b - 8); x.lineTo(a, b + 8); x.lineTo(a + 16, b - 8); x.moveTo(a - 16, b - 20); x.lineTo(a, b - 4); x.lineTo(a + 16, b - 20); x.stroke(); },
    (a, b) => { x.beginPath(); x.moveTo(a, b - 20); x.lineTo(a + 16, b); x.lineTo(a, b + 20); x.lineTo(a - 16, b); x.closePath(); x.stroke(); x.beginPath(); x.arc(a, b, 4, 0, 7); x.stroke(); },
    (a, b) => { x.beginPath(); x.moveTo(a - 16, b - 18); x.lineTo(a + 16, b + 18); x.moveTo(a + 16, b - 18); x.lineTo(a - 16, b + 18); x.stroke(); },
    (a, b) => { x.beginPath(); x.moveTo(a - 14, b - 20); x.lineTo(a - 14, b + 20); x.moveTo(a - 14, b - 6); x.lineTo(a + 14, b - 20); x.moveTo(a - 14, b + 4); x.lineTo(a + 14, b + 18); x.stroke(); },
    (a, b) => { x.beginPath(); x.moveTo(a - 18, b + 14); x.lineTo(a, b - 16); x.lineTo(a + 18, b + 14); x.moveTo(a - 8, b + 2); x.lineTo(a + 8, b + 2); x.stroke(); },
    (a, b) => { x.beginPath(); x.moveTo(a - 18, b); x.lineTo(a - 4, b - 14); x.lineTo(a - 4, b + 14); x.closePath(); x.moveTo(a + 18, b); x.lineTo(a + 4, b - 14); x.lineTo(a + 4, b + 14); x.closePath(); x.stroke(); },
  ];
  for (let i = 0; i < count; i++) { const cx = horizontal ? cell * i + cell / 2 : cell / 2, cy = horizontal ? cell / 2 : cell * i + cell / 2; glyphs[Math.floor(rnd() * glyphs.length)](cx, cy); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function knot() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!;
  x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#fff'; x.lineWidth = 6;
  for (let i = 0; i < 4; i++) { x.save(); x.translate(64, 64); x.rotate(i * Math.PI / 2); x.beginPath(); x.ellipse(0, -22, 14, 26, 0, 0, Math.PI * 2); x.stroke(); x.restore(); }
  x.beginPath(); x.arc(64, 64, 10, 0, 7); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const vortexVert = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
const vortexFrag = /* glsl */`
uniform float uTime; uniform vec3 uColor; uniform float uHover; varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<6;i++){ v+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
void main(){
  // galaxy-like log spiral: dark navy body, thin bright cloud arms, darker eye, hot rim at the frame
  vec2 p = (vUv - .5) * vec2(1., 1.6); float r = length(p) + 1e-4; float a = atan(p.y, p.x);
  float t = uTime * (.55 + uHover * .5);
  float sp = a - log(r) * 2.6 + t + (fbm(p * 2. + t * .1) - .5) * .9;                                  // spiral phase
  vec2 q = vec2(cos(sp), sin(sp)) * (1.2 + r * 2.);
  float cloud = fbm(q * 1.7 + vec2(0., -t * .3));
  float streak = fbm(vec2(sp * 3.2, r * 9. - t * 1.3));             // fine streaks along the arms
  float arm = pow(.5 + .5 * sin(sp * 2. + cloud * 3.4), 3.);
  float wisps = smoothstep(.45, .95, arm * (.55 + cloud * .9)) * (.55 + streak * .7);
  vec3 navy = uColor * vec3(.05, .06, .09) + vec3(.004, .006, .02);
  vec3 body = mix(navy, uColor * .2, smoothstep(.35, .85, cloud) * (.25 + arm * .75));
  vec3 hi = mix(uColor, vec3(1.), .3);
  vec3 col = body + hi * wisps * .42;
  col *= .35 + .65 * smoothstep(.02, .32, r);                       // dark eye
  vec2 e = min(vUv, 1. - vUv); float d = min(e.x * 1.6, e.y);
  float rim = exp(-d * 26.) ; float flick = .8 + .2 * sin(uTime * 4. + vUv.y * 30. + vUv.x * 11.);
  col += hi * rim * .95 * flick + uColor * exp(-d * 8.) * .18;      // only the rim gets hot enough to bloom
  float star = step(.9965, hash(floor(vUv * vec2(150., 230.)))) * (.5 + .5 * sin(uTime * 3. + hash(floor(vUv * 50.)) * 30.));
  col += hi * star * .7 * smoothstep(.1, .3, r);
  col *= .9 + uHover * .35;
  gl_FragColor = vec4(min(col, vec3(1.6)), 1.);
}`;

/** a vertical sheet of fire (fbm flame) hugging the outside of the frame */
const fireVert = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
const fireFrag = /* glsl */`
uniform float uTime; uniform vec3 uColor; uniform float uSeed; uniform float uSide; varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.1; a*=.5; } return v; }
void main(){
  // uSide: 0 = flames rise from the left edge (x=0), 1 = from the right edge; vUv.y up
  // uSide 0/1: grows out of the left/right edge; .5: a crown that is strongest in the middle
  float x = uSide > .75 ? 1. - vUv.x : uSide > .25 ? abs(vUv.x - .5) * 2. : vUv.x;
  vec2 uv = vec2(vUv.x * 3., vUv.y * 4.);
  float n = fbm(uv * vec2(2.2, 1.) + vec2(uSeed, -uTime * 1.6));
  float n2 = fbm(uv * vec2(4., 2.) + vec2(uSeed * 2., -uTime * 2.6));
  float body = (1. - x * 1.3) * (1. - vUv.y * .55) + (n - .5) * 1.4 + (n2 - .5) * .6;
  float tongues = smoothstep(.15, .65, body);
  float hot = smoothstep(.75, 1.25, body);
  float fade = smoothstep(0., .06, vUv.y) * (1. - smoothstep(.75, 1., vUv.y + (n - .5) * .3));
  float xf = 1. - smoothstep(.8, 1., x);
  vec3 col = uColor * tongues * .75 + mix(uColor, vec3(1.), .5) * hot * .5;
  gl_FragColor = vec4(col, tongues * fade * xf * .85);
}`;

const flameVert = /* glsl */`
attribute float aSeed; uniform float uTime; varying float vLife; varying float vSeed;
void main(){
  float life = fract(uTime * (.35 + aSeed * .35) + aSeed * 7.);
  vec3 p = position; p.y += life * (1.6 + aSeed * 1.4); p.x += sin(life * 6. + aSeed * 30.) * .07 * life;
  vLife = life; vSeed = aSeed;
  vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
  gl_PointSize = (14. + aSeed * 22.) * (1. - life * .7) / -mv.z;
}`;
const flameFrag = /* glsl */`
uniform vec3 uColor; varying float vLife; varying float vSeed;
void main(){ vec2 c = gl_PointCoord - .5; float d = length(c * vec2(1., .7));
  float a = smoothstep(.5, 0., d) * (1. - vLife) * smoothstep(0., .12, vLife);
  vec3 col = mix(vec3(1.), uColor, smoothstep(.0, .5, vLife + d));
  gl_FragColor = vec4(col * 1.6, a * .55); }`;

export function makeRuneDoor(color: THREE.Color, x: number) {
  const g = new THREE.Group(); g.position.set(x, 0, 0);
  const W = 2.3, H = 3.7, P = 0.55, D = 0.6, base = 0.45;            // opening width/height, pillar width, depth, plinth height
  const { map, rough } = stone();
  const stoneMat = new THREE.MeshStandardMaterial({ map, roughnessMap: rough, roughness: .95, metalness: 0, color: '#a9adb2', emissive: color.clone().multiplyScalar(.012) });
  const glow = color.clone().multiplyScalar(2.4);
  let seed = Math.floor(x * 100) + 900; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const block = (w: number, h: number, d: number, px: number, py: number, pz = 0) => {
    const geo = new THREE.BoxGeometry(w, h, d); const m = new THREE.Mesh(geo, stoneMat);
    m.position.set(px, py, pz); m.rotation.z = (rnd() - .5) * .015; m.castShadow = m.receiveShadow = true; g.add(m); return m;
  };
  // plinths + steps
  for (const s of [-1, 1]) block(P + .35, base, D + .3, s * (W / 2 + P / 2), base / 2);
  block(W + P * 2 + .7, .14, 1.2, 0, .07, .35); block(W + .2, .12, .6, 0, .2, .55);
  // pillars as stacked blocks of uneven height
  for (const s of [-1, 1]) {
    let y = base; while (y < base + H - .05) { const bh = Math.min(base + H - y, .45 + rnd() * .35); block(P, bh - .02, D, s * (W / 2 + P / 2), y + bh / 2); y += bh; }
    // inner moulding (thin stone frame around the opening)
    block(.12, H, D + .08, s * (W / 2 + .06), base + H / 2, 0);
    // brackets at mid height and top
    for (const by of [base + H * .48, base + H - .25]) block(P + .28, .32, D + .2, s * (W / 2 + P / 2 + .05), by);
    // rune strip inset on the pillar face
    const tex = runeStrip(Math.floor(rnd() * 1e6) + 1, 12);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(.26, H * .86), new THREE.MeshBasicMaterial({ map: tex, color: glow, transparent: true, blending: THREE.AdditiveBlending, toneMapped: false }));
    strip.position.set(s * (W / 2 + P / 2), base + H * .5, D / 2 + .012); g.add(strip);
  }
  // lintel (two courses) + keystone
  const top = base + H; block(W + P * 2 + .2, .38, D + .1, 0, top + .19); block(W + P * 2 + .45, .3, D + .2, 0, top + .38 + .15);
  const lt = runeStrip(Math.floor(rnd() * 1e6) + 7, 14, true);
  const lstrip = new THREE.Mesh(new THREE.PlaneGeometry(W + P * 1.6, .22), new THREE.MeshBasicMaterial({ map: lt, color: glow, transparent: true, blending: THREE.AdditiveBlending, toneMapped: false }));
  lstrip.position.set(0, top + .19, (D + .1) / 2 + .012); g.add(lstrip);
  const key = block(.62, .8, D + .3, 0, top + .45);
  const k = new THREE.Mesh(new THREE.PlaneGeometry(.46, .46), new THREE.MeshBasicMaterial({ map: knot(), color: glow, transparent: true, blending: THREE.AdditiveBlending, toneMapped: false }));
  k.position.set(0, key.position.y, (D + .3) / 2 + .012); g.add(k);
  // vortex
  const portalMat = new THREE.ShaderMaterial({ vertexShader: vortexVert, fragmentShader: vortexFrag, uniforms: { uTime: { value: 0 }, uColor: { value: color.clone() }, uHover: { value: 0 } } });
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(W, H), portalMat); portal.position.set(0, base + H / 2, 0); g.add(portal);
  // fire sheets licking up the outside of each pillar and over the lintel
  const fireMats: THREE.ShaderMaterial[] = [];
  const sheet = (w: number, h: number, px: number, py: number, side: number, rotZ = 0, seed = 0) => {
    const m = new THREE.ShaderMaterial({ vertexShader: fireVert, fragmentShader: fireFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uColor: { value: color.clone() }, uSeed: { value: seed }, uSide: { value: side } } });
    fireMats.push(m); const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); me.position.set(px, py, D * .15); me.rotation.z = rotZ; me.renderOrder = 2; g.add(me); return me;
  };
  for (const s of [-1, 1]) {
    const ox = s * (W / 2 + P);                                        // outer face of the pillar
    sheet(.75, H + base + .9, ox + s * .36, (H + base + .9) / 2 - .05, s < 0 ? 1 : 0, 0, s * 3.1 + x);
    sheet(.5, H * .6, ox + s * .2, H * .3 + .1, s < 0 ? 1 : 0, 0, s * 7.7 + x);   // denser, lower layer
  }
  for (const s of [-1, 1]) sheet(1.25, 1.35, s * (W / 2 + P * .4), top + .72 + .55, 0.5, 0, s * 5.3 + x); // crowns over the corners
  // embers
  const N = 90, pos = new Float32Array(N * 3), sd = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const s = i % 2 ? 1 : -1; pos[i * 3] = s * (W / 2 + P + rnd() * .5); pos[i * 3 + 1] = base + rnd() * (H + .6); pos[i * 3 + 2] = (rnd() - .5) * D; sd[i] = rnd();
  }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); fg.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  const flameMat = new THREE.ShaderMaterial({ vertexShader: flameVert, fragmentShader: flameFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: color.clone() } } });
  const flames = new THREE.Points(fg, flameMat); g.add(flames);
  // light from the portal onto the floor and stones
  const light = new THREE.PointLight(color, 9, 10, 1.6); light.position.set(0, base + 1.4, 1.1); g.add(light);
  const tick = (t: number, hover: number) => { portalMat.uniforms.uTime.value = t; portalMat.uniforms.uHover.value = hover; flameMat.uniforms.uTime.value = t; for (const m of fireMats) m.uniforms.uTime.value = t; light.intensity = 9 + hover * 10 + Math.sin(t * 9 + x) * .8; };
  return { group: g, portalMat, light, tick, center: new THREE.Vector3(x, base + H / 2, 0), halfW: W / 2, halfH: H / 2 };
}
