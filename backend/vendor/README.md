# Vendored native libraries

## `linux_x86_64/libgomp.so.1`

The GNU OpenMP runtime. LightGBM's native library (loaded when the API
unpickles the saved models) links against `libgomp.so.1`. Some hosts don't
ship it; Vercel's production functions are one, and there the ring detail
and feature-ablation endpoints failed with
`OSError: libgomp.so.1: cannot open shared object file`.

`backend/core/native_libs.py` loads this copy at API startup on Linux x86_64.
The dynamic linker then reuses it for LightGBM's dependency, because it
matches by SONAME (`libgomp.so.1`). On other platforms it is not used.

| | |
|---|---|
| Source | conda-forge `libgomp` 11.3.0, build `ha0b1601_19` (linux-64) |
| Package URL | https://conda.anaconda.org/conda-forge/linux-64/libgomp-11.3.0-ha0b1601_19.tar.bz2 |
| Package md5 | `51d0b4c49f3dee79e95ab6d6f5a7bdad` |
| File | `lib/libgomp.so.1.0.0` from the package, renamed to its SONAME |
| File sha256 | `a3cd7120b47d2acda7930b1737484ac02a50d6be6aaae78524581dbeea208f4f` |
| Requires | glibc 2.6 or newer |
| Licence | GPL-3.0-only WITH GCC-exception-3.1 (see `GCC_RUNTIME_LIBRARY_EXCEPTION.txt`) |

The GCC Runtime Library Exception allows redistributing this runtime library
with other software. The library is unmodified.
