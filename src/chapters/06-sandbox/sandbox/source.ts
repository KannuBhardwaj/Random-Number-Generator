// Where the bits come from. The UI always shows the label of the source that produced them.
import { simulate, checkDevice, type DeviceCheck } from './simulator';

export type SourceId = 'browser' | 'server' | 'ibm';
export const SOURCE_LABEL: Record<SourceId, string> = {
  browser: 'Simulation (your browser)',
  server: 'Simulation (Qiskit Aer)',
  ibm: 'Live quantum hardware (IBM)',
};

export interface QResult {
  value: number; bits: string; qubits: number; attempts: { bits: string; value: number; kept: boolean }[];
  low: number | null; high: number | null; source: SourceId; device: string; jobIds: string[]; timestamp: string;
}

/** API base: VITE_QRNG_API at build time, or ?api=https://... in the page URL. Empty = browser only. */
export function apiBase(): string {
  const q = new URLSearchParams(location.search).get('api');
  return (q || (import.meta as any).env?.VITE_QRNG_API || '').replace(/\/$/, '');
}

export async function probeServer(): Promise<{ server: boolean; ibm: boolean }> {
  const base = apiBase(); if (!base) return { server: false, ibm: false };
  try {
    const c = new AbortController(); const id = setTimeout(() => c.abort(), 2000);
    const r = await fetch(`${base}/api/health`, { signal: c.signal }); clearTimeout(id);
    const j = await r.json(); return { server: !!j.ok, ibm: !!j.ibm_available };
  } catch { return { server: false, ibm: false }; }
}

export async function deviceCheck(n: number, src: SourceId): Promise<DeviceCheck> {
  if (src === 'browser') return checkDevice(n, { weak: new URLSearchParams(location.search).has('weakdevice') });
  const r = await fetch(`${apiBase()}/api/check?qubits=${n}`); const j = await r.json();
  return { qubits: n, ok: j.ok, memoryNeeded: j.memory_needed_bytes, memoryBudget: j.memory_available_bytes, benchmarkMs: j.benchmark_ms, recommended: j.recommended_qubits, message: j.message };
}

export async function generate(req: { qubits?: number; low?: number; high?: number }, src: SourceId): Promise<QResult> {
  const ts = new Date().toISOString();
  if (src === 'browser') {
    if (req.low != null && req.high != null) {
      const size = req.high - req.low + 1, n = size > 1 ? Math.ceil(Math.log2(size)) : 0;
      const attempts: QResult['attempts'] = [];
      for (let a = 0; a < 64; a++) {
        const r = simulate(n); const kept = r.value < size; attempts.push({ ...r, kept });
        if (kept) return { value: req.low + r.value, bits: r.bits, qubits: n, attempts, low: req.low, high: req.high, source: src, device: 'your browser (statevector)', jobIds: [], timestamp: ts };
      }
      throw new Error('no in-range result');
    }
    const n = req.qubits ?? 0, r = simulate(n);
    return { value: r.value, bits: r.bits, qubits: n, attempts: [{ ...r, kept: true }], low: null, high: null, source: src, device: 'your browser (statevector)', jobIds: [], timestamp: ts };
  }
  const res = await fetch(`${apiBase()}/api/generate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...req, source: src === 'ibm' ? 'ibm' : 'simulator' }) });
  const j = await res.json(); if (!res.ok) throw new Error(j.detail || 'server error');
  const n = j.qubits; const pad = (v: number) => n ? v.toString(2).padStart(n, '0') : '';
  const attempts = [...(j.rejected as number[]).map(v => ({ bits: pad(v), value: v, kept: false })), { bits: j.bits, value: parseInt(j.bits || '0', 2), kept: true }];
  return { value: j.value, bits: j.bits, qubits: n, attempts, low: j.low, high: j.high, source: src, device: j.device, jobIds: j.job_ids, timestamp: j.timestamp };
}
