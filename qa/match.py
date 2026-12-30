"""Compare the live capture to the square movie at matched exposure times.
Run qa/shot-live.cjs first. The optional argument is a previous square master.
All image reads use the original resolution. No resizing or alignment.
"""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import cv2
import numpy as np

root = Path(__file__).resolve().parents[1]
review = root / "review"
movie = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "out/Second Light - The Pickup - Blood.mp4"
frames = (10, 58, 132, 166, 173, 181, 197, 217, 251, 275, 296, 321, 345, 354, 359, 375, 393, 448, 474)


def probe(path, shape):
    args = ["ffprobe", "-v", "error", "-of", "json", "-show_streams", str(path)]
    streams = json.loads(subprocess.check_output(args))["streams"]
    video, audio = streams
    assert (video["width"], video["height"]) == shape
    assert video["codec_name"] == "h264" and video["r_frame_rate"] == "24/1"
    assert int(video["nb_frames"]) == 480 and float(video["duration"]) == 20
    assert audio["codec_name"] == "aac" and audio["channels"] == 2
    assert float(audio["duration"]) == 20 and int(audio["sample_rate"]) == 48000
    payload = subprocess.check_output(["ffmpeg", "-v", "error", "-nostdin", "-i", str(path),
                                       "-vn", "-c:a", "copy", "-f", "adts", "-"])
    return dict(width=shape[0], height=shape[1], frames=480, fps=24,
                sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                audio=hashlib.sha256(payload).hexdigest())


movies = dict(master=probe(movie, (1024, 1024)),
              wide=probe(root / "site/film.mp4", (1280, 720)),
              portrait=probe(root / "site/portrait.mp4", (640, 1280)))
assert len({r["audio"] for r in movies.values()}) == 1
capture = cv2.VideoCapture(str(movie))
pairs = []
for k in range(480):
    assert capture.grab(), k
    if k not in frames:
        continue
    ok, reference = capture.retrieve()
    live = cv2.imread(str(review / f"view-1024-{k}.png"))
    assert ok and live.shape == reference.shape == (1024, 1024, 3)
    diff = cv2.absdiff(live, reference)
    pairs.append(dict(frame=k, t=(k + .5) / 24, mae=float(diff.mean()),
                      p95=float(np.percentile(diff, 95)), max=int(diff.max())))
    print(k, round(pairs[-1]["mae"], 4), pairs[-1]["p95"])
assert not capture.grab()
capture.release()
report = {"movies": movies, "frames": pairs}
(review / "match.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
assert len(pairs) == len(frames)
assert all(p["mae"] < 8 and p["p95"] < 32 for p in pairs), "inspect the original frames"
