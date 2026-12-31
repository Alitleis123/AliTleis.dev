"""Draws the outlines of the horse and its rider for the reel, one for every frame of the gallop.

usage: python make-reel-ink.py
Needs numpy, scipy and pillow. Reads public/reel/gallop.webp and writes public/reel/ink.webp, laid out the same way.
"""
import pathlib
import numpy as np
from PIL import Image
from scipy import ndimage as nd

REEL = pathlib.Path(__file__).parent.parent / "public/reel"
sheet = Image.open(REEL / "gallop.webp").convert("RGB")
w, h = sheet.width // 4, sheet.height // 6
yy, xx = np.mgrid[0:h * 2, 0:w * 2] / 2


def ink(n):
    box = ((n % 4) * w, (n // 4) * h, (n % 4) * w + w, (n // 4) * h + h)
    a = np.asarray(sheet.crop(box).resize((w * 2, h * 2), Image.LANCZOS), np.float32) / 255
    a = np.stack([nd.gaussian_filter(a[..., i], 1.2) for i in range(3)], -1)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    light = a @ np.float32([0.3, 0.55, 0.15])
    # The horse is the only big pale thing with no blue in it. Its straps cut it into a few pieces.
    pale = (b - r < 0.07) & (light > 0.3) & (abs(g - r) < 0.07) & (xx > 185) & (xx < 535) & (yy > 46) & (yy < 292)
    pale = nd.binary_opening(pale, iterations=2)
    names, count = nd.label(pale)
    sizes = nd.sum(pale, names, range(1, count + 1))
    horse = np.isin(names, 1 + np.flatnonzero(sizes > 700))
    # The rider is dark, and the sky behind him is blue.
    rider = (b - g < 0.035) & (light < 0.5) & (xx > 322) & (xx < 500) & (yy > 8) & (yy < 212 - ((xx - 392) / 60) ** 2 * 12) & (yy > (xx - 440) * 1.1)
    rider = nd.binary_opening(rider, iterations=2)
    both = nd.binary_closing(horse | rider, iterations=9)
    names, count = nd.label(both)
    both = nd.binary_fill_holes(names == 1 + np.argmax(nd.sum(both, names, range(1, count + 1))))
    both = nd.gaussian_filter(both.astype(np.float32), 3) > 0.5
    inside = nd.binary_erosion(both, iterations=5)
    slope = np.hypot(nd.sobel(light, 0), nd.sobel(light, 1))
    lines = np.clip((slope - 0.32) / 0.5, 0, 1) * inside
    rim = np.abs(nd.gaussian_filter(both.astype(np.float32), 1.6) - 0.5) < 0.24
    return np.clip(nd.gaussian_filter(np.maximum(lines * 0.8, rim), 0.8) * 1.35, 0, 1)


cw, ch = 480, 270
out = Image.new("L", (cw * 4, ch * 6))
for n in range(24):
    out.paste(Image.fromarray((ink(n) * 255).astype(np.uint8)).resize((cw, ch), Image.LANCZOS), ((n % 4) * cw, (n // 4) * ch))
out.convert("RGB").save(REEL / "ink.webp", quality=74, method=6)
