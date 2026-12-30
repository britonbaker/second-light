# Second Light

**[Play live](https://britonbaker.github.io/second-light/)** · [Download a build](https://github.com/britonbaker/second-light/releases/latest) · [MIT license](LICENSE)

A flashlight reveals four versions of the same tabletop. A slide drifts across the cubes. Pick up the flashlight and its beam adds a second pattern, brighter where the two cross. Click to pin the squares to the surfaces, then click through a snowy city and a tiled room.

[![Second Light. A black flashlight rests on a tabletop in front of projected calibration squares.](assets/poster.jpg)](https://britonbaker.github.io/second-light/)

**Let it play** for the 20-second camera move. **Move the mouse or drag** to aim. **Click, tap or press Enter** to switch all the lights together. Turn on sound and aim at the left cube in the tiled room. Listen for footsteps behind the cubes.

The game runs locally in your browser with WebGPU. You can also play on [ChatGPT Sites](https://second-light.britonbaker.chatgpt.site/). If the device cannot start WebGPU, it offers the film in portrait or landscape. The first projection study was inspired by [Cartesian Caramel’s moving textures](https://x.com/Cartesian_C/status/2137598781642121301).

## Controls

**R** replays. **C** holds the snowy hotel. **Space** pauses. **M** mutes. **A** switches to the room ambience. **F** turns the lamp off and on. Right drag orbits. **4** chooses the film move. **6** chooses the older 13-second handheld view. In the browser you can also use the Controls button or Shift-drag, press **P** for the meter or **H** to hide the overlay. Use the speaker control to start browser audio. On Windows **F11** toggles full screen and **Esc** exits full screen.

## Open a build

* **Windows** — extract the whole Windows archive. Run `Second Light.exe` beside `wgpu_native.dll`. The player starts square and can be resized. A compatible GPU and the x64 Visual C++ runtime are needed.
* **Single HTML** — open `out/Second Light.html` in Chrome with hardware acceleration. The game and two fallback videos are embedded for offline use.
* **Offline ZIP** — extract the small HTML and both MP4s to the same folder. This is useful for viewers that offer to save a large embedded video.
* **Web ZIP** — keep the six files together on HTTPS or localhost. Use `application/wasm` for `light.wasm`, `application/octet-stream` for `scene.bin` and `video/mp4` for MP4s. Support byte ranges. The live path loads its scene and engine. If WebGPU cannot start, the player offers the recorded version sized for the screen. A recording cannot respond to aim.
* **Source ZIP** — includes the Blood packages, lock files, assets, build scripts and checks. Install the compilers, native GPU library and test tools separately.

## How it works

* The [camera and projection](engine/tabletop.blood) and [handoff](engine/feature.blood) share one clock. The first 160 exposures keep the measured projector track. At a square aspect the camera, lights and transforms match all 480 centre samples of the master. Other shapes retain the eye position and reframe the shot. Aiming holds the view while keeping snow, traffic, footfalls, switch motion and encounters live. A tap without steering can carry the camera to the next reveal.
* The [flashlight and three projectors](src/table.blood) have separate footprints. The moving projector and the lens each render a depth map. Where their beams overlap, the renderer adds colored light before compressing highlights. A surface beyond a beam can pick up bounced light without revealing the world inside it.
* [Artwork](art) generates the stage, car and façade geometry, maps and fonts. [Wide](actor/README.md) is built in memory. [Switches, room and footsteps](engine/feature_sound.blood) are synthesized in Blood at 48 kHz. No imported character mesh or sampled sound is required.
* [Shading](src) is authored in Blood and lowered to WGSL. In the live game the [crossing](src/guides.blood) has a velocity-based shutter with foreground depth and lamp masking. The recorder samples time at up to 21 exposures per frame. Live antialiasing, blur, aspect and video encoding can all change individual pixels.
* The [Windows player](desktop) compiles the same rules, model, light, camera and sound to native code. It calls Win32 and WinMM and uses bgpu-native, the Blood implementation of the WebGPU C interface. The scene and shaders are embedded. There is no JavaScript, WebView, WebAssembly or film file in that build.
* The browser runs [the engine](engine) and [the loader](boot) as WebAssembly with WebGPU and Web Audio. Blood generates [the browser bindings](packer/dispatch.blood), [markup](packer/document.blood), [styles](packer/style.blood) and a [66-byte JavaScript startup expression](packer/startup.blood) shared by the page and audio workers. The packer emits the property reads, URL fallback and guarded browser call from Blood at build time. The browser executes that one expression to start the Wasm bridge. The [entry probes](qa/zero.cjs) test direct Wasm script and module entry separately from the real application's imports. These paths did not instantiate in the tested Chrome, Firefox or WebKit runtimes.
* The [film clock](recording/take.blood), [resolve](src/resolve.blood), [loopback transport](film/transport.blood), [AVC](film/avc.blood), [AAC](film/aac.blood), [MP4 writer](film/movie.blood), [cover encoder](cover/cover.blood), [build steps](maker/targets.blood) and [packaging](packer/release.blood) run in Blood. Only the separate recorder sends frames over loopback.
* Compilers, linkers, browsers, operating system services, GPU and audio drivers are external. Build wrappers are shell and PowerShell. The scripts in [qa](qa) are independent checks. Neither game loads them.

## Build

Tested on x86-64 Ubuntu 24.04 under WSL with Blood 0.0.24, its standard library, Clang and LLD 19 with the Wasm linker, and the native C development files. Use a normal LLVM installation on PATH or set `BLOOD` to an absolute compiler path and `SL_WASM_CC` to the Wasm-capable Clang. A fresh machine needs the package registry once for the pinned packages. Keep the locks. Run from the extracted source root.

```sh
chmod +x clang.sh
bash compile.sh fetch                # only for a cold package cache
bash compile.sh gate artwork all recorder
bash compile.sh release
```

`gate` checks, lints and tests nine packages. `artwork` independently rebuilds and byte-checks the two fonts and packed stage. `bake` deliberately updates those three assets after edits. `all` generates the shaders, compiles the game and loader, packs the scene and writes the player. `recorder` builds the recording engine and the native encoders. `release` reads back each ZIP, checks its entries and writes `out/SHA256SUMS.txt`. The offline and web packages can be rebuilt from the included assets without Chrome. The recording build checks that its four shared score and timing units match the player.

The [build driver](maker/main.blood) can also run directly with Blood and Clang configured on PATH. The shell wrapper is optional on that setup.

```sh
(cd maker && blood --frozen build maker.main --opt 2 -o ../make-light)
./make-light gate artwork all recorder release
```

The program writes into `out`, `site` and `review`. Use a separate output tree for each checkout. If the driver reports a stale unit in a staging directory, inspect the path before rebuilding.

## Publish a web build

Serve the contents of `site/` at the root of a site or in a subfolder. The game resolves each asset relative to the document. The `gh-pages` branch of this repository serves those six files with an empty `.nojekyll` marker. To change the social preview image URL for a fork, edit [the page packer](packer/page.blood) before building.

## Windows player build

Run `all` first to generate the scene, icon and shaders. Use the Windows x64 Blood 0.0.24 compiler, the bgpu-native v0.1.4 Windows x86-64 archive, Visual Studio 2022 Build Tools with the x64 C++ toolset, the Windows SDK and WSL with Clang 19 and llvm-ar. Set `SL_DISTRO` if the WSL distribution name differs from Ubuntu-24.04. The [builder](desktop/build.ps1) checks the expected GPU DLL hash. Supply an absolute compiler path if Blood is outside PATH.

```powershell
$env:SL_BGPU_ROOT = 'C:\path\to\extracted\bgpu-native'
.\desktop\build.ps1 -Compiler blood -Fetch -Verify
```

Omit `-Fetch` with a warm package cache. The script stages the shared Blood sources in `out/win/code`, emits Windows LLVM IR and links the executable in `out/win/play`. Run `bash compile.sh release` in WSL after the native build to include a separate Windows archive. Rebuild the native executable after changes to the engine, artwork or generated shaders.

## Make new films

Use a local WebGPU-capable Chrome binary. A path passed to `SL_CHROME` is an executable, without arguments. Set it to the Linux binary on Linux, or do the following from WSL with Chrome installed on Windows.

```sh
export SL_CHROME='/mnt/c/Program Files/Google/Chrome/Application/chrome.exe'
bash compile.sh movies release
```

`movies` refreshes the poster and both 20-second fallback films and makes the 20-second square master. It repacks the page after every recording has succeeded. It leaves the three previous bundled assets in place on a capture failure. With `SL_CHROME` unset, the recorder prints a single-use link for each take. Open it locally within 30 seconds and let the take finish. The receiver binds to loopback and accepts a fixed sequence of full-size frames. No debug port, browser extension, injected capture script or persistent Chrome profile is needed.

Individual commands after `all recorder` are useful for retakes.

```sh
./out/encode-square master direct        # 480 frames, 1024 x 1024, 24 fps
./out/encode-square study direct         # 160-frame projection study
./out/encode-square district direct      # eight-second city detail
./out/encode steps                       # stereo WAV of both crossings
./out/encode wide direct                 # 1280 x 720 fallback
./out/encode-tall portrait direct        # 640 x 1280 fallback
./out/encode cover probe 24 25
bash compile.sh cover                    # out/poster.jpg
./out/encode-square form probe 0 6       # six views of the generated model
```

The recorder resolves one, three or 21 exposures on the GPU, depending on the shot. Each full-resolution square picture crosses the loopback connection as 1,572,864 bytes of NV12. A regular take writes the MP4 without a frame directory. Diagnostic `probe` ranges are half-open and save raw NV12 frames in `out`. GPU rasterization and browser updates can change individual pixels across recording sessions. A rebuild from the bundled assets does not re-record them.

## Verify

The Blood gate covers nine packages. Browser checks use Node 24, playwright-core, the local Chrome channel and a functioning GPU. For the cross-engine runs set `PW_CORE` to the playwright-core installation that matches the installed Firefox and WebKit test browsers. Use FFmpeg and ffprobe on PATH. The image check needs Python, NumPy and OpenCV.

Start `node qa/serve.mjs` in another terminal. It serves only the test fixtures and static game at 127.0.0.1. Use the printed port in place of PORT. Type `exit` in the server terminal when done.

```sh
node qa/kernels.cjs PORT
node qa/film-pov.cjs
node qa/overlap.cjs PORT
node qa/shot-live.cjs PORT
node qa/autoplay.cjs PORT
node qa/autoplay.cjs PORT --sound
node qa/takeover.cjs PORT
node qa/beam.cjs PORT --film
node qa/linger.cjs PORT
node qa/entry.cjs PORT
node qa/zero.cjs PORT
node qa/engines.cjs PORT
node qa/release-game.cjs PORT
node qa/resilience.cjs PORT
node qa/city-entry.cjs PORT
node qa/offline-city.cjs PORT
node qa/uploads.cjs PORT
node qa/rig.cjs
node qa/clearance.cjs PORT
node qa/beam.cjs PORT
node qa/footsteps.cjs
```

After `movies` use `node qa/footsteps.cjs --steps --video` and `python qa/match.py`. An optional argument to the latter selects a reference square film. The default comparison uses the freshly recorded square master and reads full-size live captures from `qa/shot-live.cjs` at 19 matched times. Keep those captures for `node qa/native.cjs` on Windows. This exercises the real window loop on a hidden surface, checks the playback clock with digital silence, compares all ten planar sound tracks against the Wasm and checks eight live renders. Test reports are written to the local `review/` folder. Phone-sized tests are emulated and WebKit on Windows is distinct from Safari on a device.

The overlap test holds the camera still, shutters the slide and points the flashlight away in turn. It compares the four renders at each of four times. The native shader tests also check that each light can be occluded independently and that their direct contributions add in linear light.

## License

Second Light is released under the [MIT license](LICENSE). The distribution retains the [Anomaly](assets/ANOMALY-LICENSE.txt) and [three.js](assets/THREE-LICENSE.txt) notices and the [Wide credit](assets/WIDE-CREDIT.txt). The Windows archive also contains the license and third-party notices for bgpu-native.
