"""Behaviour needed on read-only, library-less hosts such as Vercel functions."""

import pandas as pd

from backend.core import native_libs
from backend.repositories import explainability_repository as repo_module
from backend.repositories.explainability_repository import ExplainabilityRepository


def _seed_audit_log(folder):
    folder.mkdir()
    path = folder / "investigation_audit_log.csv"
    pd.DataFrame([{"timestamp": "2026-01-01T00:00:00", "account_id": "A000001"}]).to_csv(
        path, index=False
    )
    return path


def test_audit_log_stays_in_place_when_folder_is_writable(tmp_path):
    original = _seed_audit_log(tmp_path / "explainability")

    repo = ExplainabilityRepository(original.parent)

    assert repo.audit_path == original


def test_audit_log_moves_to_temp_copy_when_folder_is_read_only(tmp_path, monkeypatch):
    original = _seed_audit_log(tmp_path / "explainability")
    before = original.read_bytes()
    monkeypatch.setattr(repo_module.os, "access", lambda *args, **kwargs: False)
    monkeypatch.setattr(repo_module.tempfile, "gettempdir", lambda: str(tmp_path / "tmp"))

    repo = ExplainabilityRepository(original.parent)

    assert repo.audit_path == tmp_path / "tmp" / "ringwatch" / "investigation_audit_log.csv"
    assert len(repo.get_audit()) == 1  # started from the saved log

    repo.append_audit_record({"timestamp": "2026-01-02T00:00:00", "account_id": "A000002"})

    assert len(repo.get_audit()) == 2
    assert original.read_bytes() == before  # the read-only original is untouched


def test_bundled_openmp_runtime_is_a_linux_elf_library():
    data = native_libs.VENDORED_LIBGOMP.read_bytes()

    assert data[:4] == b"\x7fELF"
    assert b"libgomp.so.1" in data


def test_preload_openmp_does_nothing_off_linux(monkeypatch):
    monkeypatch.setattr(native_libs.sys, "platform", "win32")

    assert native_libs.preload_openmp() is False


def test_preload_openmp_never_raises(tmp_path, monkeypatch):
    monkeypatch.setattr(native_libs.sys, "platform", "linux")
    monkeypatch.setattr(native_libs.platform, "machine", lambda: "x86_64")

    assert native_libs.preload_openmp(tmp_path / "missing.so") is False

    broken = tmp_path / "broken.so"
    broken.write_bytes(b"not a shared library")

    assert native_libs.preload_openmp(broken) is False
