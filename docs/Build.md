# Building Second Light

Use x86-64 Linux or WSL. The tested setup is Ubuntu 24.04 with [Blood 0.0.24](https://github.com/anomalyco/blood/releases/tag/v0.0.24), its standard library, native C development files and LLVM 19. Put `blood`, `clang`, `wasm-ld` and `lld-link` on PATH. For a separate Wasm toolchain set `SL_WASM_CC` to the absolute path of its Clang.

## Web and offline

Run from the repository root. The first command fetches the locked Blood packages. Once they’re cached you only need the second command.

```sh
blood run -- fetch
blood run
```

Open `out/Second Light.html` directly in Chrome with hardware acceleration. To host the game, serve all six files in `site/` together over HTTPS or localhost. Use `application/wasm` for Wasm and enable byte ranges for MP4.

The [builder](../tools/build/targets.blood) generates the scene, fonts and WGSL from Blood. It also builds the engine and loader as WebAssembly. The [packer](../tools/packer) generates the page and its [startup expression](../tools/packer/startup.blood). The browser executes 66 bytes of JavaScript to start the Wasm bridge.

The two fallback films live on the [published game branch](https://github.com/britonbaker/second-light/tree/gh-pages). The [media step](../tools/build/media.blood) reads a pinned copy from local Git objects first. For a source ZIP or shallow clone it uses `curl`. Both paths check SHA-256 before writing the films. For a network-free build with cached packages, you can also put `film.mp4` and `portrait.mp4` from the [Web ZIP](https://github.com/britonbaker/second-light/releases/latest) in `assets/`. Existing local recordings take priority.

## Windows

Use the same Linux toolchain under WSL. Install Visual Studio 2022 Build Tools with the x64 C++ toolset and the Windows SDK. Extract [bgpu-native-windows-x86_64.zip from v0.1.4](https://github.com/Joseluk/bgpu/releases/tag/bgpu-native-v0.1.4) and set `SL_BGPU_ROOT` to the folder containing `lib/`.

```sh
export SL_BGPU_ROOT=/absolute/path/to/bgpu-native
blood run -- windows
```

The [Windows builder](../tools/build/windows.blood) verifies the GPU DLL, compiles the shared game to native code and embeds the scene, shaders and icon. To override discovery, point `SL_MSVC_ROOT` and `SL_SDK_ROOT` at the folders containing the versioned MSVC and Windows Kits library directories.

Keep `out/win/play/Second Light.exe` beside `wgpu_native.dll`. It needs a compatible GPU and the x64 Visual C++ runtime. It uses Win32, WinMM and bgpu-native. The browser and the fallback films aren’t required. See the [controls](../game/windows/PLAY.txt).

## Tests and distribution

```sh
blood run -- check
blood run -- all release
```

The first command checks, lints and tests nine packages. The second rebuilds the web player and writes verified ZIP files and `out/SHA256SUMS.txt`. If a Windows executable exists, it gets a separate ZIP. Use `blood run -- all windows release` to refresh both players before packaging.

The optional [browser and native tests](https://github.com/britonbaker/second-light/tree/qa) compare the game against the movie, render the same shots on both platforms and check the audio tracks. To use them in a fresh clone after building the game, run `git restore --source=origin/qa --worktree -- qa` and follow the instructions on that branch. The local fixture is `node qa/serve.mjs`. Type `exit` to stop it.

## Record a new film

The [recorder](../tools/recording.blood) drives the live scene in a WebGPU-capable Chrome. Set `SL_CHROME` to the executable. For example, with Chrome installed on Windows, run this from WSL.

```sh
export SL_CHROME='/mnt/c/Program Files/Google/Chrome/Application/chrome.exe'
blood run -- movies
```

This records the square master, both fallback films and the poster. The recorder sends frames over loopback to the Blood [AVC](../tools/film/avc.blood), [AAC](../tools/film/aac.blood) and [MP4](../tools/film/movie.blood) writers. Only a completed set replaces the local web media. GPU and browser differences can change individual pixels. To prepare individual retakes use `blood run -- all recorder`, then run a command below.

```sh
./out/encode-square master direct      # 480 frames at 24 fps
./out/encode-square study direct       # opening projection
./out/encode-square district direct    # snow city
./out/encode steps                     # stereo footsteps
./out/encode-square form probe 0 6     # six views of Wide
```

## Controls

Move the mouse or drag to aim. Click, tap or press Enter to switch worlds. Right-drag to orbit. Press **R** to replay, **Space** to pause, **C** to hold the city or **F** to toggle the flashlight. **4** selects the film move and **6** the handheld view. Turn on browser sound with the speaker control. **M** mutes and **A** switches ambience. **P** shows the meter and **H** hides the browser overlay. On Windows, **F11** toggles full screen and **Esc** leaves it.

## Credits

[Second Light](../LICENSE) is MIT-licensed. The distribution retains the [Anomaly](credits/ANOMALY-LICENSE.txt) and [three.js](credits/THREE-LICENSE.txt) notices and the [Wide credit](credits/WIDE-CREDIT.txt). The Windows ZIP also includes the bgpu-native license and third-party notices.
