import os
from collections import Counter

import pytest
from fastapi.testclient import TestClient

import qrng
from app import app


def test_zero_qubits_has_no_randomness():
    r = qrng.generate(0)
    assert (r.value, r.bits, r.outcomes, r.entropy_bits) == (0, "", 1, 0)


def test_twelve_qubits_in_range():
    r = qrng.generate(12)
    assert len(r.bits) == 12 and 0 <= r.value < 4096 and r.entropy_bits == 12


def test_out_of_bounds_rejected():
    with pytest.raises(ValueError):
        qrng.generate(13)
    with pytest.raises(ValueError):
        qrng.check_device(-1)


def test_single_qubit_is_fair():
    c = Counter(qrng.generate(1).value for _ in range(2000))
    assert 900 < c[0] < 1100   # 50/50 within ~4.5 sigma


def test_range_is_uniform_and_in_bounds():
    vals = [qrng.generate(low=1, high=6).value for _ in range(3000)]   # a die: 3 qubits, 6 of 8 kept
    c = Counter(vals)
    assert set(c) == {1, 2, 3, 4, 5, 6}
    chi2 = sum((c[k] - 500) ** 2 / 500 for k in c)
    assert chi2 < 20.5   # 5 degrees of freedom, p ~ 0.001


def test_range_records_rejections():
    rs = [qrng.generate(low=1, high=5) for _ in range(200)]   # 3 qubits, values 5..7 are thrown away
    assert any(r.rejected for r in rs)
    assert all(all(v >= 5 for v in r.rejected) for r in rs)


def test_device_check_ok_and_warning(monkeypatch):
    assert qrng.check_device(12).ok
    monkeypatch.setenv("QRNG_MAX_MEMORY_BYTES", str(4 * 64 * 2 ** 8))   # a "device" that only fits 8 qubits
    c = qrng.check_device(12)
    assert not c.ok and c.recommended_qubits == 8 and "Recommended: 8" in c.message


def test_api():
    cl = TestClient(app)
    assert cl.get("/api/check", params={"qubits": 7}).json()["ok"]
    r = cl.post("/api/generate", json={"qubits": 7}).json()
    assert r["source"] == "Simulation" and len(r["bits"]) == 7
    assert "def generate" in cl.get("/api/code").text
    assert cl.post("/api/generate", json={"qubits": 7, "source": "ibm"}).status_code in (503, 200)
