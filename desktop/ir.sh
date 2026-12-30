#!/usr/bin/env bash
set -eu
# The official Blood compiler emits the Windows IR. Only the LLVM back end
# runs here. Use a dedicated directory for concurrent native projects.
lib="${SL_LLVM_ROOT:-/usr/lib}"
if [ -x "$lib/llvm-19/bin/clang" ]; then
  export PATH="$lib/llvm-19/bin:$PATH"
  export LD_LIBRARY_PATH="$lib/x86_64-linux-gnu:$lib/llvm-19/lib:${LD_LIBRARY_PATH:-}"
fi
root="$PWD"
dir="$(mktemp -d)"
trap 'rm -f -- "$dir"/*.ll "$dir"/*.o "$dir"/engine.lib; rmdir "$dir"' EXIT
cp out/win/ir/*.ll "$dir/"
cd "$dir"
clang --target=x86_64-pc-windows-msvc -Wno-override-module -O3 -ffunction-sections -c ./*.ll
llvm-ar rcs engine.lib ./*.o
cp engine.lib "$root/out/win/engine.lib"
