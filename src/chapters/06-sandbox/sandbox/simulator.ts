// In-browser quantum simulator for checkpoint 6 (used when the Qiskit server isn't reachable).
// It really simulates the circuit: it tracks all 2^n amplitudes, applies a Hadamard to every qubit,
// then measures by sampling from |amplitude|^2. The dice roll for that sample comes from the browser's
// cryptographic RNG, so the app labels this "Simulation (your browser)", never quantum hardware.

export interface Run { bits: string; value: number }

/** Simulate H on each of n qubits starting from |0...0>, then measure all of them. */
export function simulate(n: number): Run {
  if (n === 0) return { bits: '', value: 0 };
  const N = 1 << n;
  let re = new Float64Array(N), im = new Float64Array(N);
  re[0] = 1;                                     // |00...0>
  const h = Math.SQRT1_2;
  for (let q = 0; q < n; q++) {                  // Hadamard on qubit q
    const bit = 1 << q;
    for (let i = 0; i < N; i++) if (!(i & bit)) {
      const j = i | bit;
      const ar = re[i], ai = im[i], br = re[j], bi = im[j];
      re[i] = h * (ar + br); im[i] = h * (ai + bi);
      re[j] = h * (ar - br); im[j] = h * (ai - bi);
    }
  }
  // measure: pick basis state k with probability |amp_k|^2
  const r = uniform();
  let acc = 0, k = N - 1;
  for (let i = 0; i < N; i++) { acc += re[i] * re[i] + im[i] * im[i]; if (r < acc) { k = i; break; } }
  re = im = new Float64Array(0);
  return { bits: k.toString(2).padStart(n, '0'), value: k };   // qubit 0 = rightmost bit, like Qiskit
}

function uniform(): number {                     // [0,1) with 53 random bits
  const u = new Uint32Array(2); crypto.getRandomValues(u);
  return (u[0] * 2 ** 21 + (u[1] >>> 11)) / 2 ** 53;
}

export interface DeviceCheck { qubits: number; ok: boolean; memoryNeeded: number; memoryBudget: number; benchmarkMs: number; recommended: number; message: string }

const TIME_BUDGET_MS = 1500;
/** Can this device simulate n qubits? Same rule as the server: memory and a timed run. */
export function checkDevice(n: number, opts: { weak?: boolean } = {}): DeviceCheck {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const gb = opts.weak ? 0.0000005 : (nav.deviceMemory ?? 4);          // deviceMemory is capped at 8 by browsers
  const budget = gb * 1e9 * 0.25;
  const need = (k: number) => 2 * 8 * 2 ** k * 2;                        // re + im float64, plus a working copy
  const t0 = performance.now(); simulate(Math.min(n, 12)); const bench = (performance.now() - t0) * (opts.weak ? 5000 : 1);
  const fits = (k: number) => need(k) <= budget && bench / 2 ** (n - k) <= TIME_BUDGET_MS;
  let rec = n; while (rec > 0 && !fits(rec)) rec--;
  const ok = fits(n);
  const message = n === 0 ? '0 qubits: only one possible answer (0), so no randomness at all.'
    : ok ? `This device can simulate ${n} qubit${n === 1 ? '' : 's'}: ${(2 ** n).toLocaleString()} possible answers.`
    : `This device can't simulate ${n} qubits. Please lower the number. Recommended: ${rec} qubit${rec === 1 ? '' : 's'}.`;
  return { qubits: n, ok, memoryNeeded: need(n), memoryBudget: budget, benchmarkMs: +bench.toFixed(2), recommended: rec, message };
}
