"""MV 渲染入口。

    uv run python render.py --frames 12,56.5,100      # 预览若干帧到 build/preview
    uv run python render.py                           # 渲染全片并合成音频
    uv run python render.py --workers 8               # 多进程分段渲染后拼接
"""

import argparse
import math
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
import skia

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))

from mv import timeline as tl  # noqa: E402
from mv.lyrics import Lyrics  # noqa: E402
from mv.post import Post  # noqa: E402
from mv.scene import Camera, Scene  # noqa: E402
from mv.util import clamp, smoothstep  # noqa: E402

AUDIO = ROOT / "music" / "快晴 - Orangestar,初音ミク.mp3"
FLASHES = [(100.0, 0.34, 0.50), (174.0, 0.36, 0.50), (205.4, 0.78, 0.80)]


def flash_amount(t: float) -> float:
    best = 0.0
    for t0, peak, decay in FLASHES:
        if t0 <= t < t0 + decay:
            best = max(best, peak * (1.0 - (t - t0) / decay) ** 1.6)
    return best


class Renderer:
    def __init__(self, width: int, height: int):
        self.w, self.h = width, height
        self.align = tl.load_alignment()
        self.audio = tl.load_audio()
        self.duration = float(self.audio["duration"])
        self.beats = self.audio["beats"]
        self.scene = Scene(width, height)
        self.lyrics = Lyrics(self.align, width, height)
        self.post = Post(width, height)
        self.surface = skia.Surface.MakeRaster(
            skia.ImageInfo.Make(width, height, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType)
        )

    def render(self, t: float) -> np.ndarray:
        canvas = self.surface.getCanvas()
        canvas.clear(skia.ColorBLACK)

        sky = tl.sky_state(t)
        pulse = tl.beat_pulse(t, self.beats)
        state = tl.camera_state(t, pulse)
        cam = Camera(state, self.w, self.h)
        energy = tl.energy_at(t, self.audio)
        az, el = tl.sun_direction(t)

        self.scene.draw_sky(canvas, cam, sky)
        canvas.save()
        canvas.rotate(math.degrees(state["roll"]), self.w / 2, self.h / 2)
        self.scene.draw_stars(canvas, cam, sky, t)
        self.scene.draw_sun(canvas, cam, sky, t, az, el)
        self.scene.draw_rainbow(canvas, cam, tl.curve_value(tl.RAINBOW, t))
        self.scene.draw_clouds(canvas, cam, sky, t)
        self.scene.draw_streaks(canvas, tl.curve_value(tl.CONTRAIL, t), t, "contrail")
        self.scene.draw_streaks(canvas, tl.curve_value(tl.SHOOTING, t), t, "meteor")
        self.scene.draw_sea_and_ground(canvas, cam, sky)
        self.scene.draw_props(canvas, cam, sky, t)
        self.scene.draw_motes(canvas, cam, clamp(sky["sun_amt"] * 0.85), t, sky["warm"])
        self.scene.draw_gate(canvas, cam, sky)
        self.scene.draw_hydrangea(canvas, cam, 1.0 - smoothstep(72.0, 104.0, t), t)
        canvas.restore()

        self.scene.draw_rain(canvas, sky["rain"], t)
        self.post.draw_vignette(canvas)
        self.lyrics.draw(canvas, t)
        self.lyrics.draw_title(canvas, t, self.duration)

        arr = self.surface.toarray(colorType=skia.kRGBA_8888_ColorType)
        arr = self.post.bloom(arr, 0.16 + 0.16 * energy)
        arr = self.post.flash(arr, flash_amount(t))
        return self.post.fade(arr, t, self.duration)

    def frame_bytes(self, t: float) -> bytes:
        return self.render(t).tobytes()


def render_previews(renderer: Renderer, stamps: list[float], out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    for t in stamps:
        t0 = time.perf_counter()
        arr = renderer.render(t)
        path = out_dir / f"f_{t:07.2f}.png"
        skia.Image.fromarray(arr, colorType=skia.kRGBA_8888_ColorType, alphaType=skia.kOpaque_AlphaType).save(str(path), skia.kPNG)
        print(f"{path.name}  {time.perf_counter() - t0:.3f}s", flush=True)


def render_video(renderer: Renderer, out: Path, fps: int, f0: int, f1: int, with_audio: bool) -> None:
    cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{renderer.w}x{renderer.h}", "-r", str(fps), "-i", "-",
    ]
    if with_audio:
        cmd += ["-i", str(AUDIO)]
    cmd += ["-map", "0:v"]
    if with_audio:
        cmd += ["-map", "1:a", "-c:a", "aac", "-b:a", "192k"]
    cmd += [
        "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-threads", "2", "-pix_fmt", "yuv420p",
        "-vf", "noise=alls=4:allf=t",
        "-r", str(fps), str(out),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    start = time.perf_counter()
    for f in range(f0, f1):
        proc.stdin.write(renderer.frame_bytes(f / fps))
        if (f - f0) % 60 == 0:
            done = f - f0 + 1
            el = time.perf_counter() - start
            rate = done / el if el > 0 else 0.0
            eta = (f1 - f - 1) / rate if rate > 0 else 0.0
            print(f"  frame {done}/{f1 - f0}  {rate:5.2f} fps  eta {eta:6.1f}s", flush=True)
    proc.stdin.close()
    if proc.wait() != 0:
        raise RuntimeError("ffmpeg failed")


def render_parallel(out: Path, width: int, height: int, fps: int, total: int, workers: int) -> None:
    tmp = HERE / "build" / "chunks"
    tmp.mkdir(parents=True, exist_ok=True)
    for old in tmp.glob("*.mp4"):
        old.unlink()
    step = math.ceil(total / workers)
    procs = []
    for i in range(workers):
        f0, f1 = i * step, min(total, (i + 1) * step)
        if f0 >= f1:
            break
        chunk = tmp / f"chunk_{i:02d}.mp4"
        procs.append(
            (
                chunk,
                subprocess.Popen(
                    [sys.executable, str(HERE / "render.py"), "--width", str(width), "--height", str(height),
                     "--fps", str(fps), "--start-frame", str(f0), "--end-frame", str(f1),
                     "--no-audio", "--out", str(chunk)],
                ),
            )
        )
    for chunk, p in procs:
        code = p.wait()
        if code != 0:
            raise RuntimeError(f"chunk failed ({code}): {chunk}")
    listing = tmp / "list.txt"
    listing.write_text("".join(f"file '{c.as_posix()}'\n" for c, _ in procs), encoding="utf-8")
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(listing), "-i", str(AUDIO),
         "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", str(out)],
        check=True,
    )
    print(f"done: {out}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--width", type=int, default=1920)
    ap.add_argument("--height", type=int, default=1080)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--frames", type=str, default="")
    ap.add_argument("--out", type=str, default="")
    ap.add_argument("--workers", type=int, default=1)
    ap.add_argument("--start-frame", type=int, default=0)
    ap.add_argument("--end-frame", type=int, default=-1)
    ap.add_argument("--no-audio", action="store_true")
    args = ap.parse_args()

    renderer = Renderer(args.width, args.height)
    if args.frames:
        stamps = [float(s) for s in args.frames.split(",") if s.strip()]
        render_previews(renderer, stamps, HERE / "build" / "preview")
        return

    total = int(round(renderer.duration * args.fps))
    out = Path(args.out) if args.out else ROOT / "output" / "V1" / "V1.0" / "快晴 - Orangestar,初音ミク (lyric PV).mp4"
    out.parent.mkdir(parents=True, exist_ok=True)
    if args.workers > 1 and args.start_frame == 0 and args.end_frame < 0:
        render_parallel(out, args.width, args.height, args.fps, total, args.workers)
        return
    f0 = args.start_frame
    f1 = total if args.end_frame < 0 else args.end_frame
    render_video(renderer, out, args.fps, f0, f1, not args.no_audio)
    print(f"done: {out}")


if __name__ == "__main__":
    main()
