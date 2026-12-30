# Second Light

**[Try the phone preview](https://britonbaker.github.io/second-light/phone/)** · Tap the lower-left status to see the frame rate and render resolution. On dense touchscreens the game starts sharper and adjusts the pixel count as GPU work completes. The original game stays at the link below.

**[Play live](https://britonbaker.github.io/second-light/)** · [Downloads](https://github.com/britonbaker/second-light/releases/latest) · [Build guide](docs/Build.md) · [MIT license](LICENSE)

A flashlight game written in [Blood](https://github.com/anomalyco/blood). One tabletop holds four worlds. Click to pin the moving colors to the cubes, then find a city in the snow. In the tiled room, listen for footsteps.

[![A black flashlight rests on the tabletop in front of projected calibration squares.](docs/poster.jpg)](https://britonbaker.github.io/second-light/)

**Move the mouse or drag** to aim. **Click, tap or press Enter** to switch every light at once. Press **R** to replay the 20-second camera move. Turn on sound and point at the left cube to see who runs past.

The live game uses WebGPU. If it’s unavailable, you can watch the film instead. There’s also a [ChatGPT Sites mirror](https://second-light.britonbaker.chatgpt.site/) and a native Windows build in [Downloads](https://github.com/britonbaker/second-light/releases/latest).

## Build

With Blood 0.0.24 and LLVM 19 on Linux or WSL, run these commands from the project root.

```sh
blood run -- fetch
blood run
```

Open `out/Second Light.html` in Chrome. For the Windows build, recordings and tests, see the [build guide](docs/Build.md).

## Inside

- [game](game) contains the [camera](game/engine/tabletop.blood), [lighting](game/shaders/table.blood), [procedural art](game/art), [sound](game/engine/feature_sound.blood) and players for [web](game/web) and [Windows](game/windows).
- [tools](tools) builds the game, [records the film](tools/film) and [packages the release](tools/packer). Blood generates the [66 bytes of JavaScript](tools/packer/startup.blood) that start WebAssembly in the browser.
- [docs](docs) explains [how to build](docs/Build.md) and [how Wide is sculpted](docs/Wide.md). See the [credits](docs/credits) for third-party notices.

The first projection was inspired by [Cartesian Caramel’s moving textures](https://x.com/Cartesian_C/status/2137598781642121301).
