#!/usr/bin/env bash
# Used only on a portable WSL toolchain with the host development files
# installed outside /usr. Do not affect cross compilation or regular systems.
set -eu
d="${SL_DEVROOT:?}/usr/lib"
exec clang -B"$d/x86_64-linux-gnu" -B"$d/gcc/x86_64-linux-gnu/13" -L"$d/x86_64-linux-gnu" -L"$d/gcc/x86_64-linux-gnu/13" -L/usr/lib/x86_64-linux-gnu -Qunused-arguments "$@"
