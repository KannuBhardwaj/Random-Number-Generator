# Before the Bit

An interactive 3D tutorial for complete beginners on **pseudo-random vs quantum random numbers** (Hackathon Track 06, QRNG).

Six checkpoints, each a real-time 3D "game cutscene" that hands over, with no cut, to a live demo in the same scene:

| # | Checkpoint | What it teaches |
|---|---|---|
| 1 | The Galton board | What a seed is: a seeded PCG32 decides every bounce, so the path is known before the drop |
| 2 | A puff of perfume | Entropy, and why a classical spray still has a "seed" (its starting conditions) |
| 3 | One photon, two doors | A beam splitter is a Hadamard gate: one photon, one click |
| 4 | Peek, or don't peek | Which-path information destroys interference; measuring halfway changes the result |
| 5 | The perfect fake | A perfectly balanced stream can be perfectly predictable; the pair heatmap catches it |
| 6 | Make your own number | Hadamard + measure on up to 12 qubits, and take home one quantum random number |

Quantum results are produced by a simulator and labelled **Simulation** unless they come from real hardware.

## Run locally
```bash
npm install
npm run dev
```
Deep links: `#/cp/1` … `#/cp/6`, `#/custom`, `#/trailers`.

## Deploy
Pushing to `main` runs `.github/workflows/pages.yml`, which builds with Vite and publishes to GitHub Pages
(Settings → Pages → Source: **GitHub Actions**). `vercel.json` is included for a Vercel deploy later.

The optional Qiskit backend for checkpoint 6 lives in `backend/qrng/` (FastAPI). Set `VITE_QRNG_API` to its URL at build time to use it.
