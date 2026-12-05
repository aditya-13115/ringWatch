"""Load the OpenMP runtime that LightGBM's native library needs.

The API unpickles LightGBM models, and LightGBM's shared library links against
``libgomp.so.1``. Hosts without it (Vercel's production functions, for one)
fail with ``OSError: libgomp.so.1: cannot open shared object file``. A copy is
bundled in ``backend/vendor/linux_x86_64`` (see ``backend/vendor/README.md``);
loading it before LightGBM is imported lets the dynamic linker reuse it for
LightGBM's dependency, because it matches by SONAME.
"""

from __future__ import annotations

import ctypes
import platform
import sys
from pathlib import Path

from backend.core.logging import get_logger

VENDORED_LIBGOMP = (
    Path(__file__).resolve().parents[1] / "vendor" / "linux_x86_64" / "libgomp.so.1"
)

logger = get_logger(__name__)


def preload_openmp(path: Path = VENDORED_LIBGOMP) -> bool:
    """Load the bundled libgomp on Linux x86_64. Returns True if it was loaded.

    Anywhere else (Windows, macOS, other CPUs) this does nothing, and the
    platform's own OpenMP runtime is used as before.
    """
    if not sys.platform.startswith("linux") or platform.machine() != "x86_64":
        return False
    if not path.exists():
        logger.warning("Bundled OpenMP runtime not found at %s", path)
        return False
    try:
        ctypes.CDLL(str(path), mode=ctypes.RTLD_GLOBAL)
    except OSError as exc:
        logger.warning("Could not load the bundled OpenMP runtime: %s", exc)
        return False
    logger.info("Loaded bundled OpenMP runtime for LightGBM: %s", path)
    return True
