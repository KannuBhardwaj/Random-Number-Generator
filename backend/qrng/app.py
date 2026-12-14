"""HTTP API for the checkpoint 06 sandbox. Run: uvicorn app:app --port 8000"""
import os
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field

import qrng

app = FastAPI(title="Before the Bit · QRNG")
app.add_middleware(CORSMiddleware, allow_origins=os.environ.get("ALLOW_ORIGINS", "*").split(","),
                   allow_methods=["GET", "POST"], allow_headers=["*"])
_sim = qrng.SimulatorSource()
_ibm = None


class GenerateRequest(BaseModel):
    qubits: int | None = Field(None, ge=0, le=qrng.MAX_QUBITS)
    low: int | None = None
    high: int | None = None
    source: str = "simulator"        # "simulator" or "ibm"


@app.get("/api/health")
def health():
    return {"ok": True, "ibm_available": bool(os.environ.get("IBM_QUANTUM_TOKEN")), "max_qubits": qrng.MAX_QUBITS}


@app.get("/api/check")
def check(qubits: int):
    try:
        return qrng.check_device(qubits).__dict__
    except ValueError as e:
        raise HTTPException(400, str(e))


@app.post("/api/generate")
def generate(req: GenerateRequest):
    global _ibm
    if req.source == "ibm":
        if not os.environ.get("IBM_QUANTUM_TOKEN"):
            raise HTTPException(503, "Live hardware is not configured on this server. Use the simulator.")
        _ibm = _ibm or qrng.IBMSource()
        src = _ibm
    else:
        n = req.qubits if req.low is None else 0
        chk = qrng.check_device(n or 0)
        if not chk.ok:
            raise HTTPException(422, chk.message)
        src = _sim
    try:
        return qrng.generate(req.qubits, req.low, req.high, src).to_dict()
    except ValueError as e:
        raise HTTPException(400, str(e))


@app.get("/api/code", response_class=PlainTextResponse)
def code():
    """The exact generator source, for the sandbox's 'View the code' panel."""
    return Path(qrng.__file__).read_text()
