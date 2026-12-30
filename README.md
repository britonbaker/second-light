# Second Light tests

This branch holds the optional test harness for [Second Light](https://github.com/britonbaker/second-light). Stay on `main` and [build the game](https://github.com/britonbaker/second-light/blob/main/docs/Build.md) first. In a fresh clone, bring in the checks with the following command.

```sh
git restore --source=origin/qa --worktree -- qa
```

The harness writes to `review/`. The game never loads it. Use Node 24, `playwright-core`, Chrome with WebGPU and FFmpeg with ffprobe on PATH. For the optional Firefox and WebKit tests use the matching Playwright browsers. If you have more than one Playwright version, set `PW_CORE` to the matching playwright-core folder. The cross-engine suite was tested with 1.60.0 (Firefox 1522, WebKit 2287). The image comparison uses Python with NumPy and OpenCV.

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

After `blood run -- movies` use `node qa/footsteps.cjs --steps --video` and `python qa/match.py`. An optional argument to the latter selects a reference square film. The default comparison uses the freshly recorded square master and reads full-size live captures from `qa/shot-live.cjs` at 19 matched times. Keep those captures for `node qa/native.cjs` on Windows. This exercises the real window loop on a hidden surface, checks the playback clock with digital silence, compares all ten planar sound tracks against the Wasm and checks eight live renders. Test reports are written to the local `review/` folder. Phone-sized tests are emulated and WebKit on Windows is distinct from Safari on a device.

The overlap test holds the camera still, shutters the slide and points the flashlight away in turn. It compares the four renders at each of four times. The native shader tests also check that each light can be occluded independently and that their direct contributions add in linear light.

Run `node qa/native.cjs` after `blood run -- windows` and `node qa/shot-live.cjs PORT`. The native test expects the Windows build under `out/win/play`.

[MIT license](LICENSE)
