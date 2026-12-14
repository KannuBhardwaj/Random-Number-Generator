"""Before the Bit, checkpoint 06: the quantum random number generator.

This is the exact code the sandbox shows under "View the code".

The idea in one paragraph: every qubit starts as a definite 0. A Hadamard gate
turns it into an even superposition of 0 and 1. Measuring it gives 0 or 1 with
50% odds each, and nothing (no seed, no hidden value) decides which one.
n qubits measured together give n random bits, so 2**n equally likely numbers.

Sources:
  "simulator" - Qiskit Aer on this machine. It reproduces the quantum odds, but the
                randomness itself comes from the simulator's classical RNG, so the
                app must label it "Simulation".
  "ibm"       - a real IBM Quantum computer (needs IBM_QUANTUM_TOKEN on the server).
                Label it "Live quantum hardware".
"""
from __future__ import annotations

import math
import os
import time
from dataclasses import dataclass, asdict, field
from datetime import datetime, timezone

from qiskit import QuantumCircuit, transpile
from qiskit_aer import AerSimulator

MAX_QUBITS = 12          # the sandbox allows 0..12 qubits
TIME_BUDGET_MS = 2000    # a run must finish within this on the device, or we suggest fewer qubits
MEMORY_FRACTION = 0.25   # use at most a quarter of the free memory for the simulation


# ---------------------------------------------------------------- the circuit
def build_circuit(n: int) -> QuantumCircuit:
    """n qubits, each: start at 0 -> Hadamard -> measure."""
    qc = QuantumCircuit(n, n, name=f"qrng_{n}")
    if n == 0:
        return qc
    qc.h(range(n))                      # every qubit into an even superposition
    qc.measure(range(n), range(n))      # measuring makes each one pick 0 or 1
    return qc


# ---------------------------------------------------------------- device check
@dataclass
class DeviceCheck:
    qubits: int
    ok: bool
    amplitudes: int            # numbers the simulator must track: 2**n
    memory_needed_bytes: int
    memory_available_bytes: int
    benchmark_ms: float
    recommended_qubits: int
    message: str


def _available_memory() -> int:
    forced = os.environ.get("QRNG_MAX_MEMORY_BYTES")   # lets you rehearse the warning on a strong laptop
    if forced:
        return int(forced)
    try:
        import psutil
        return int(psutil.virtual_memory().available)
    except Exception:  # pragma: no cover
        return 1 << 30


def _memory_needed(n: int) -> int:
    # statevector: 2**n complex numbers x 16 bytes, x4 for the simulator's working copies
    return 4 * 16 * (2 ** n)


def _benchmark_ms(n: int) -> float:
    sim = AerSimulator(method="statevector")
    qc = transpile(build_circuit(max(n, 1)), sim)
    t0 = time.perf_counter()
    sim.run(qc, shots=1).result()
    return (time.perf_counter() - t0) * 1000


def check_device(n: int) -> DeviceCheck:
    """Can this machine simulate n qubits? If not, say so and suggest a qubit count it can handle."""
    if not 0 <= n <= MAX_QUBITS:
        raise ValueError(f"qubits must be between 0 and {MAX_QUBITS}")
    avail = _available_memory()
    budget = avail * MEMORY_FRACTION
    bench = _benchmark_ms(n) if _memory_needed(n) <= budget else float("inf")
    forced_slow = float(os.environ.get("QRNG_SLOWDOWN", "1"))   # rehearsal knob: pretend the device is k times slower
    bench *= forced_slow

    def fits(k: int) -> bool:
        est = bench / (2 ** (n - k)) if math.isfinite(bench) else _benchmark_ms(k) * forced_slow
        return _memory_needed(k) <= budget and est <= TIME_BUDGET_MS

    ok = fits(n)
    rec = n
    while rec > 0 and not fits(rec):
        rec -= 1
    if n == 0:
        msg = "0 qubits: there is only one possible answer (0), so there is no randomness at all."
    elif ok:
        msg = f"This device can simulate {n} qubit{'s' if n != 1 else ''}: {2 ** n:,} possible answers."
    else:
        msg = (f"This device can't simulate {n} qubits. Please lower the number. "
               f"Recommended: {rec} qubit{'s' if rec != 1 else ''}.")
    return DeviceCheck(n, ok, 2 ** n, _memory_needed(n), avail,
                       round(bench, 2) if math.isfinite(bench) else -1.0, rec, msg)


# ---------------------------------------------------------------- bit sources
class SimulatorSource:
    label = "Simulation"
    device = "qiskit-aer (statevector)"

    def __init__(self):
        self.sim = AerSimulator(method="statevector")

    def bits(self, n: int) -> tuple[str, str | None]:
        qc = transpile(build_circuit(n), self.sim)
        mem = self.sim.run(qc, shots=1, memory=True).result().get_memory()[0]
        return mem.replace(" ", ""), None


class IBMSource:
    """Real hardware. Asks for a batch of shots per job, because each job can wait in a queue."""
    label = "Live quantum hardware"

    def __init__(self, backend_name: str | None = None, batch: int = 32):
        from qiskit_ibm_runtime import QiskitRuntimeService, SamplerV2
        token = os.environ["IBM_QUANTUM_TOKEN"]          # keep this on the server, never in the browser
        instance = os.environ.get("IBM_QUANTUM_INSTANCE")
        self.service = QiskitRuntimeService(channel="ibm_quantum_platform", token=token, instance=instance)
        self.backend = (self.service.backend(backend_name) if backend_name
                        else self.service.least_busy(operational=True, simulator=False))
        self.device = self.backend.name
        self.Sampler = SamplerV2
        self.batch = batch
        self._queue: list[str] = []
        self._n = None
        self.job_ids: list[str] = []

    def bits(self, n: int) -> tuple[str, str | None]:
        if n != self._n or not self._queue:
            isa = transpile(build_circuit(n), self.backend, optimization_level=1)
            job = self.Sampler(mode=self.backend).run([isa], shots=self.batch)
            self.job_ids.append(job.job_id())
            self._queue = list(job.result()[0].data.c.get_bitstrings())   # shots in the order they were measured
            self._n = n
        return self._queue.pop(0), self.job_ids[-1]


# ---------------------------------------------------------------- the number
@dataclass
class Result:
    value: int
    bits: str                   # as measured; qubit 0 is the rightmost bit (Qiskit's convention)
    qubits: int
    outcomes: int               # 2**qubits
    entropy_bits: int           # = qubits, for ideal fair qubits
    mode: str                   # "bits" or "range"
    low: int | None
    high: int | None
    attempts: int               # range mode: how many measurements until one landed in range
    rejected: list[int] = field(default_factory=list)
    source: str = ""
    device: str = ""
    job_ids: list[str] = field(default_factory=list)
    timestamp: str = ""
    circuit: str = ""

    def to_dict(self):
        return asdict(self)


def generate(qubits: int | None = None, low: int | None = None, high: int | None = None,
             source: SimulatorSource | IBMSource | None = None, max_attempts: int = 64) -> Result:
    """Either pick n qubits (0..12) -> a number from 0 to 2**n - 1,
    or pick a range low..high -> rejection sampling, so every number in the range is equally likely."""
    src = source or SimulatorSource()
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")

    if low is not None or high is not None:
        if low is None or high is None or high < low:
            raise ValueError("range needs low <= high")
        size = high - low + 1
        n = math.ceil(math.log2(size)) if size > 1 else 0
        if n > MAX_QUBITS:
            raise ValueError(f"range too big: it needs {n} qubits, the limit is {MAX_QUBITS}")
        rejected, jobs = [], []
        for attempt in range(1, max_attempts + 1):
            b, job = src.bits(n) if n else ("", None)
            if job and job not in jobs:
                jobs.append(job)
            v = int(b, 2) if b else 0
            if v < size:     # in range: keep it.  Out of range: throw it away and measure again.
                return Result(low + v, b, n, 2 ** n, n, "range", low, high, attempt, rejected,
                              src.label, src.device, jobs, now, str(build_circuit(n).draw("text")))
            rejected.append(v)
        raise RuntimeError("no in-range result after many attempts (this should almost never happen)")

    n = 0 if qubits is None else int(qubits)
    if not 0 <= n <= MAX_QUBITS:
        raise ValueError(f"qubits must be between 0 and {MAX_QUBITS}")
    b, job = src.bits(n) if n else ("", None)
    return Result(int(b, 2) if b else 0, b, n, 2 ** n, n, "bits", None, None, 1, [],
                  src.label, src.device, [job] if job else [], now, str(build_circuit(n).draw("text")))


if __name__ == "__main__":
    import json, sys
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 7
    print(json.dumps(asdict(check_device(n)), indent=1))
    r = generate(n)
    print(r.circuit)
    print(f"bits {r.bits} -> your quantum random number: {r.value}  ({r.source})")
