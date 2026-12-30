# Wide, sculpted at load time

Wide is the original red four-eyed We-Bots character. This edition re-creates the proportions, frown and uneven skin with surfaces generated in Blood. It loads no source model, rig data, hand-painted texture or footstep recording.

## Changing the model

* [Sculpt](../game/engine/sculpt.blood) defines 31 body sections with five rows per interval and 224 samples around each ring. Adjust the profile first. The final ring closes without a detached seam.
* [Hide](../game/engine/hide.blood) adds the soft creases, low lip and irregular follicles. It keeps the relief off the eyes and mouth.
* [Eyes](../game/engine/eyes.blood) generates four globes and four complete eyelid shells. The pupil axes follow the running lane.
* [Pose](../game/engine/wide.blood) and [rendering](../game/shaders/wide.blood) drive 18 joints and shade the exposed skin. The 9 surfaces have 43,986 vertices and 87,936 triangles in total.
* [Soles](../game/engine/soles.blood) synthesizes each plant at 48 kHz. Pressure on the ground, a pad sealing against the floor and the resonant slab share one contact clock. [Score](../game/engine/score.blood) handles placement, stereo delay and the room.

The player builds the character during scene decoding. It retains GPU geometry and the joint transforms afterwards. The recorder uses the same implementation. The recorder's turntable diagnostics show the character in isolation. In play, Wide runs behind the cubes on a level path facing the direction of travel and appears only inside the light.

## Verification

Run the local fixture described in the [build guide](Build.md). Use `node qa/uploads.cjs PORT` before `node qa/rig.cjs`. The second test reads the vertex and index buffers sent to WebGPU. It checks the triangle areas, closed edges, orientation, connectivity and skin data. Run `node qa/clearance.cjs PORT` for both directions, then `node qa/beam.cjs PORT` to check the mask at different aim points.

The checks write mesh and route measurements to the local `review/` directory.
