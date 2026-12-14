// @ts-nocheck -- numeric hot loop kept as plain JS-style code for speed and clarity
// Deterministic "idealised classical" gas: perfume molecules fly in straight lines and bounce
// elastically off walls and off fixed air molecules (spheres on a lattice). No randomness after t=0:
// every path follows from the starting positions and velocities (the "seed").
export const ROOM = { X: 8, Y: 4, Z: 8 };
export const A = 0.5;                     // spacing of the fixed air molecules
export const R = 0.2;                     // air-molecule (scatterer) radius
export const NOZZLE = [0.3, 1.5, 0.3];

export function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function initialConditions(n, seed = 2026) {
  const rnd = mulberry32(seed), P = new Float64Array(n * 3), V = new Float64Array(n * 3);
  const d = norm([1, 0.12, 1]);
  for (let i = 0; i < n; i++) {
    // position: tiny blob at the nozzle
    let x, y, z; do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; } while (x * x + y * y + z * z > 1);
    P[i * 3] = NOZZLE[0] + 0.07 * x; P[i * 3 + 1] = NOZZLE[1] + 0.07 * y; P[i * 3 + 2] = NOZZLE[2] + 0.07 * z;
    // direction: cone of ~28 degrees around the spray axis; unit speed
    const cosMax = Math.cos(28 * Math.PI / 180), c = 1 - rnd() * (1 - cosMax), s = Math.sqrt(1 - c * c), ph = rnd() * 2 * Math.PI;
    const [u, w] = basis(d);
    for (let k = 0; k < 3; k++) V[i * 3 + k] = c * d[k] + s * (Math.cos(ph) * u[k] + Math.sin(ph) * w[k]);
  }
  return { P, V };
}
function norm(v) { const l = Math.hypot(...v); return v.map(x => x / l); }
function basis(d) { const a = Math.abs(d[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = norm([d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]]);
  const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]; return [u, w]; }

// advance one particle by dt; returns true if it bounced
function step(p, v, i, dt) {
  let x = p[i] + v[i] * dt, y = p[i + 1] + v[i + 1] * dt, z = p[i + 2] + v[i + 2] * dt, b = false;
  if (x < 0) { x = -x; v[i] = -v[i]; b = true; } else if (x > ROOM.X) { x = 2 * ROOM.X - x; v[i] = -v[i]; b = true; }
  if (y < 0) { y = -y; v[i + 1] = -v[i + 1]; b = true; } else if (y > ROOM.Y) { y = 2 * ROOM.Y - y; v[i + 1] = -v[i + 1]; b = true; }
  if (z < 0) { z = -z; v[i + 2] = -v[i + 2]; b = true; } else if (z > ROOM.Z) { z = 2 * ROOM.Z - z; v[i + 2] = -v[i + 2]; b = true; }
  const cx = Math.round(x / A) * A, cy = Math.round(y / A) * A, cz = Math.round(z / A) * A;
  if (cx >= A && cx <= ROOM.X - A && cy >= A && cy <= ROOM.Y - A && cz >= A && cz <= ROOM.Z - A) {
    const nx = x - cx, ny = y - cy, nz = z - cz, d2 = nx * nx + ny * ny + nz * nz;
    if (d2 < R * R) { const d = Math.sqrt(d2), ux = nx / d, uy = ny / d, uz = nz / d, vn = v[i] * ux + v[i + 1] * uy + v[i + 2] * uz;
      if (vn < 0) { v[i] -= 2 * vn * ux; v[i + 1] -= 2 * vn * uy; v[i + 2] -= 2 * vn * uz; b = true; }
      // push back onto the sphere surface
      x = cx + ux * R; y = cy + uy * R; z = cz + uz * R; }
  }
  p[i] = x; p[i + 1] = y; p[i + 2] = z; return b;
}

// Run the ensemble. Returns snapshots every `every` sim-time units and, for chosen tracked
// particles, their exact polylines (every bounce point).
export function run({ n, tEnd, dt = 0.01, every = 0.1, track = [], P0, V0 }: { n: number; tEnd: number; dt?: number; every?: number; track?: number[]; P0?: Float64Array; V0?: Float64Array }) {
  const ic = P0 ? { P: P0, V: V0 } : initialConditions(n);
  const P = Float64Array.from(ic.P), V = Float64Array.from(ic.V);
  const nSnap = Math.floor(tEnd / every) + 1, snaps = new Float32Array(nSnap * n * 3);
  const paths = track.map(j => [[0, P[j * 3], P[j * 3 + 1], P[j * 3 + 2]]]);
  const per = Math.round(every / dt); let s = 0;
  snaps.set(P, 0);
  for (let k = 1; k <= (nSnap - 1) * per; k++) {
    for (let i = 0; i < n; i++) { const b = step(P, V, i * 3, dt); const ti = track.indexOf(i); if (ti >= 0 && b) paths[ti].push([k * dt, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]); }
    if (k % per === 0) { s++; snaps.set(P, s * n * 3); }
  }
  track.forEach((j, ti) => paths[ti].push([(nSnap - 1) * per * dt, P[j * 3], P[j * 3 + 1], P[j * 3 + 2]]));
  return { n, nSnap, every, snaps, paths };
}

// Shannon entropy (bits) of "which floor square (8x8) is the molecule over?" from the ensemble
export function floorProbs(snaps, n, s) {
  const h = new Float64Array(64), o = s * n * 3;
  for (let i = 0; i < n; i++) { const cx = Math.min(7, Math.floor(snaps[o + i * 3])), cz = Math.min(7, Math.floor(snaps[o + i * 3 + 2])); h[cz * 8 + cx]++; }
  for (let k = 0; k < 64; k++) h[k] /= n; return h;
}
export function entropyBits(p) { let H = 0; for (const q of p) if (q > 0) H -= q * Math.log2(q); return H; }
