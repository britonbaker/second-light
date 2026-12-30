#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
root="$PWD"
mkdir -p out site review
cc="${BLOOD:-blood}"
libs="${SL_LLVM_ROOT:-/usr/lib}"
if [[ -x "$libs/llvm-19/bin/clang" ]]; then
 export PATH="$libs/llvm-19/bin:$PATH"
 export LD_LIBRARY_PATH="$libs/x86_64-linux-gnu:$libs/llvm-19/lib:${LD_LIBRARY_PATH:-}"
 export BLOOD_CC="$libs/llvm-19/bin/clang"
fi
export BLOOD="$cc"
export SL_WASM_CC="${SL_WASM_CC:-$(command -v clang)}"
export SL_DEVROOT="${SL_DEVROOT:-$HOME/.cache/second-light/sysroot}"
if [[ ! -f /usr/lib/x86_64-linux-gnu/Scrt1.o && -f "$SL_DEVROOT/usr/lib/x86_64-linux-gnu/Scrt1.o" ]]; then
  export BLOOD_CC="$root/clang.sh"
fi
# From here Blood builds the products, compiles the tests and records the films.
(cd maker && "$cc" --frozen build maker.main --opt 2 -o "$root/out/make-light")
exec "$root/out/make-light" "$@"
