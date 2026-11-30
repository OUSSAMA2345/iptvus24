#!/usr/bin/env python3
"""
Generate cinematic showcase videos for IPTVUS24 from the site's own artwork.

- hero-showcase.mp4 : 12s Ken Burns montage (hero -> stadium -> devices), loopable
- how-it-works.mp4  : 15s 3-step walkthrough with baked-in captions

Both are 1280x720, 24fps, H.264, faststart. Run:
    python3 scripts/generate-videos.py
Requires: Pillow, numpy, imageio-ffmpeg (provides the ffmpeg binary).
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
IMG = ROOT / "public" / "images"
OUT = ROOT / "public" / "videos"
OUT.mkdir(parents=True, exist_ok=True)

W, H = 1280, 720
FPS = 24
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def load_cover(path: Path) -> Image.Image:
    """Load image and return a version oversampled for Ken Burns cropping."""
    im = Image.open(path).convert("RGB")
    # Oversample 1.25x so zoom/pan never reveals edges
    scale = max(W * 1.25 / im.width, H * 1.25 / im.height)
    nw, nh = int(im.width * scale), int(im.height * scale)
    return im.resize((nw, nh), Image.LANCZOS)


def ken_burns(base: Image.Image, t: float, direction: int = 1) -> Image.Image:
    """t in [0,1] -> cropped 1280x720 frame with slow zoom + drift."""
    bw, bh = base.size
    # zoom from 1.00 -> 1.14 (or reverse)
    zoom = 1.0 + 0.14 * (t if direction == 1 else 1 - t)
    cw, ch = int(W * 1.25 / zoom * 1.25), int(H * 1.25 / zoom * 1.25)
    # Actually crop window in base coords:
    cw = int(bw / zoom)
    ch = int(bh / zoom)
    cw = min(cw, bw)
    ch = min(ch, bh)
    # drift: pan slightly across the frame
    max_x, max_y = bw - cw, bh - ch
    x = int(max_x * (0.5 + 0.5 * (t - 0.5) * direction))
    y = int(max_y * 0.5)
    x = max(0, min(x, max_x))
    y = max(0, min(y, max_y))
    crop = base.crop((x, y, x + cw, y + ch))
    return crop.resize((W, H), Image.LANCZOS)


def add_vignette(im: Image.Image, strength: float = 0.32) -> Image.Image:
    """Subtle cinematic vignette + bottom gradient for text legibility."""
    arr = np.asarray(im).astype(np.float32)
    yy, xx = np.mgrid[0:H, 0:W]
    cx, cy = W / 2, H / 2
    dist = np.sqrt(((xx - cx) / (W * 0.62)) ** 2 + ((yy - cy) / (H * 0.62)) ** 2)
    vig = 1.0 - strength * np.clip(dist - 0.55, 0, 1) ** 1.6
    arr *= vig[..., None]
    # bottom gradient darkening
    grad = np.linspace(1.0, 0.55, H)[:, None]
    arr *= grad[..., None]
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


def blend(a: Image.Image, b: Image.Image, alpha: float) -> Image.Image:
    return Image.blend(a, b, max(0.0, min(1.0, alpha)))


def encode(frames_iter, out_path: Path, crf: int = 28):
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [
        ffmpeg, "-y",
        "-f", "rawvideo", "-pix_fmt", "rgb24",
        "-s", f"{W}x{H}", "-r", str(FPS),
        "-i", "-",
        "-an",
        "-c:v", "libx264", "-pix_fmt", "yuv420p",
        "-crf", str(crf), "-preset", "fast",
        "-movflags", "+faststart",
        "-profile:v", "high", "-level", "4.0",
        str(out_path),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    count = 0
    for frame in frames_iter:
        proc.stdin.write(np.asarray(frame, dtype=np.uint8).tobytes())
        count += 1
    proc.stdin.close()
    proc.wait()
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg failed for {out_path}")
    print(f"  -> {out_path.relative_to(ROOT)}  ({count} frames, {out_path.stat().st_size/1e6:.2f} MB)")


def hero_frames():
    scenes = [
        (IMG / "hero-cinema-living.jpg", 1),
        (IMG / "sports-stadium.jpg", -1),
        (IMG / "devices-ecosystem.jpg", 1),
    ]
    bases = [load_cover(p) for p, _ in scenes]
    dirs = [d for _, d in scenes]
    scene_len = 4.0  # seconds per scene
    fade = 0.9       # crossfade seconds
    total = scene_len * len(scenes)
    n = int(total * FPS)
    for i in range(n):
        t_sec = i / FPS
        idx = int(t_sec // scene_len)
        idx = min(idx, len(scenes) - 1)
        local = (t_sec - idx * scene_len) / scene_len
        frame = add_vignette(ken_burns(bases[idx], local, dirs[idx]))
        # crossfade into next scene at the tail of each scene
        if idx < len(scenes) - 1 and local > 1 - fade / scene_len:
            a = (local - (1 - fade / scene_len)) / (fade / scene_len)
            nxt = add_vignette(ken_burns(bases[idx + 1], 0.0, dirs[idx + 1]))
            frame = blend(frame, nxt, a)
        yield frame


def draw_step(im: Image.Image, number: str, title: str, sub: str, alpha: float, progress: float) -> Image.Image:
    """Draw a glass caption card at bottom-left, fading with alpha."""
    if alpha <= 0:
        return im
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    a = int(255 * max(0.0, min(1.0, alpha)))
    # card
    x0, y0, x1, y1 = 48, H - 200, 640, H - 48
    d.rounded_rectangle([x0, y0, x1, y1], radius=20, fill=(7, 17, 31, int(205 * alpha)), outline=(138, 186, 255, int(120 * alpha)))
    f_num = ImageFont.truetype(FONT_BOLD, 22)
    f_title = ImageFont.truetype(FONT_BOLD, 40)
    f_sub = ImageFont.truetype(FONT_REG, 22)
    d.text((x0 + 28, y0 + 24), number, font=f_num, fill=(110, 231, 245, int(255 * alpha)))
    d.text((x0 + 28, y0 + 54), title, font=f_title, fill=(240, 244, 252, int(255 * alpha)))
    d.text((x0 + 28, y0 + 102), sub, font=f_sub, fill=(163, 175, 196, int(255 * alpha)))
    # progress bar
    bx0, by0, bx1 = x0 + 28, y1 - 16, x1 - 28
    d.rounded_rectangle([bx0, by0, bx1, by0 + 5], radius=3, fill=(255, 255, 255, int(40 * alpha)))
    d.rounded_rectangle([bx0, by0, bx0 + (bx1 - bx0) * progress, by0 + 5], radius=3, fill=(110, 231, 245, int(255 * alpha)))
    return Image.alpha_composite(im.convert("RGBA"), overlay).convert("RGB")


def how_it_works_frames():
    steps = [
        (IMG / "devices-ecosystem.jpg", "STEP 01", "Check your device", "Confirm your TV, Firestick or box model.", 1),
        (IMG / "hero-cinema-living.jpg", "STEP 02", "Review the instructions", "Ask support which app fits your device.", -1),
        (IMG / "sports-stadium.jpg", "STEP 03", "Enjoy streaming", "Follow your order steps — never share credentials.", 1),
    ]
    bases = [load_cover(p) for p, *_ in steps]
    dirs = [s[4] for s in steps]
    scene_len = 5.0
    fade = 1.0
    total = scene_len * len(steps)
    n = int(total * FPS)
    for i in range(n):
        t_sec = i / FPS
        idx = min(int(t_sec // scene_len), len(steps) - 1)
        local = (t_sec - idx * scene_len) / scene_len
        frame = add_vignette(ken_burns(bases[idx], local, dirs[idx]))
        if idx < len(steps) - 1 and local > 1 - fade / scene_len:
            a = (local - (1 - fade / scene_len)) / (fade / scene_len)
            nxt = add_vignette(ken_burns(bases[idx + 1], 0.0, dirs[idx + 1]))
            frame = blend(frame, nxt, a)
        # caption fade in/out (0.6s each edge)
        edge = 0.6 / scene_len
        if local < edge:
            alpha = local / edge
        elif local > 1 - edge:
            alpha = (1 - local) / edge
        else:
            alpha = 1.0
        _, num, title, sub, _ = steps[idx]
        frame = draw_step(frame, num, title, sub, alpha, local)
        yield frame


def main():
    print("Generating hero-showcase.mp4 ...")
    encode(hero_frames(), OUT / "hero-showcase.mp4")
    print("Generating how-it-works.mp4 ...")
    encode(how_it_works_frames(), OUT / "how-it-works.mp4", crf=27)
    # WebM (VP9) variants for modern browsers — smaller on Chrome/Android
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    for name in ("hero-showcase", "how-it-works"):
        src = OUT / f"{name}.mp4"
        dst = OUT / f"{name}.webm"
        print(f"Transcoding {name}.webm ...")
        subprocess.run(
            [ffmpeg, "-y", "-i", str(src), "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "34",
             "-row-mt", "1", "-an", str(dst)],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False,
        )
        if dst.exists():
            print(f"  -> {dst.relative_to(ROOT)}  ({dst.stat().st_size/1e6:.2f} MB)")
    print("Done.")


if __name__ == "__main__":
    main()
