"""Draws the song for the tunnel in the reel: one row for each sixteenth of a beat, one column for each band of pitch.

usage: python make-reel-song.py <song.m4a>
Needs ffmpeg, numpy and pillow. The song is the untouched one, see mix-reel-sound.py. Writes public/reel/song.webp.
"""
import pathlib, subprocess, sys
import numpy as np
from PIL import Image

SR, BANDS = 44100, 32
beat = lambda k: 0.61 + 0.69931 * k
FROM, TO, PER = 7, 15, 16
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
song = np.frombuffer(raw, np.float32)
size = 4096
edges = np.geomspace(45, 11000, BANDS + 1)
hz = np.fft.rfftfreq(size, 1 / SR)
rows = []
for i in range((TO - FROM) * PER):
    a = int(beat(FROM + i / PER) * SR) - size // 3
    power = np.abs(np.fft.rfft(song[a:a + size] * np.hanning(size))) ** 2
    rows.append([power[(hz >= lo) & (hz < max(hi, lo + SR / size))].mean() for lo, hi in zip(edges, edges[1:])])
level = 10 * np.log10(np.array(rows) + 1e-9)
# Each band against its own range, so the high ones move as much as the low ones.
lo, hi = np.percentile(level, 8, axis=0), np.percentile(level, 99, axis=0)
level = np.clip((level - lo) / (hi - lo), 0, 1) ** 1.5
Image.fromarray((level * 255).astype(np.uint8)).convert("RGB").save(pathlib.Path(__file__).parent.parent / "public/reel/song.webp", lossless=True)
print(level.shape, level.mean().round(2))
