"""Cuts the footage for the reel's "My edits" part, with every change on a beat.

usage: python make-reel-footage.py <cut.mp4>
Needs ffmpeg, numpy and pillow. Reads public/studio/eyes.mp4 (the finished edit) and source.mp4 (what it was cut from).
<cut.mp4> is the edit already cut to this song: git show ba784aa:public/reel/cut.mp4
Writes public/reel/making.mp4 and making-s.mp4, with the edit on top and its raw footage underneath, and making.webp
with the four frames the camera goes in through. scenes/edits.ts holds the same beats.
"""
import pathlib, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

PUBLIC = pathlib.Path(__file__).parent.parent / "public"
EDIT, RAW, CUT = PUBLIC / "studio/eyes.mp4", PUBLIC / "studio/source.mp4", pathlib.Path(sys.argv[1])
W, H, FPS = 1280, 720, 30
BEAT, FROM, TO = 0.69931, 8, 32
FINE = 120


def frames(path, a, b, slow):
    """Every frame between two times. Slowed footage gets the frames in between drawn first."""
    fine = f",minterpolate=fps={FINE}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none" if slow else ""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{a:.4f}", "-t", f"{b - a:.4f}", "-i", str(path), "-vf", f"scale={W}:{H}:flags=lanczos{fine}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3), (FINE if slow else FPS)


# Beat it starts, beat it ends, footage, and the times it runs between. It holds its last frame until the next one starts.
TOP = [
    (8, 9, EDIT, 34.0, 34.0), (9, 9.25, EDIT, 34.0, 34.2), (9.25, 12, EDIT, 34.2, 35.44),
    (14.3, 14.5, EDIT, 2.92, 2.92), (14.5, 16.1, EDIT, 2.92, 3.15),
    (18.3, 18.5, EDIT, 28.27, 28.27), (18.5, 20.2, EDIT, 28.27, 28.79),
    (22.3, 22.5, EDIT, 19.87, 19.87), (22.5, 24.6, EDIT, 19.87, 20.28),
]
LOW = [(12, 14.5, RAW, 2.63, 2.92), (14.5, 16.1, RAW, 2.92, 3.15), (16.2, 20.2, RAW, 28.27, 28.79), (20.3, 24.6, RAW, 19.7, 20.28)]
# Then six more finished shots at full speed, one for each beat.
TOP += [(26 + i, 27 + i, CUT, n * BEAT, (n + 1) * BEAT) for i, n in enumerate([2, 4, 5, 6, 7, 8])]


def lay(track):
    out = np.zeros((round((TO - FROM) * BEAT * FPS), H, W, 3), np.uint8)
    with ThreadPoolExecutor(6) as pool:
        shots = list(pool.map(lambda s: frames(s[2], s[3], max(s[4], s[3] + 0.05) + 0.04, s[2] != CUT and 0 < s[4] - s[3] < (s[1] - s[0]) * BEAT * 0.9), track))
    for n, (k0, k1, path, a, b) in enumerate(track):
        until = track[n + 1][0] if n + 1 < len(track) else TO
        got, rate = shots[n]
        for i in range(round((k0 - FROM) * BEAT * FPS), min(len(out), round((until - FROM) * BEAT * FPS))):
            u = min(1, max(0, (i / FPS / BEAT + FROM - k0) / (k1 - k0)))
            out[i] = got[min(len(got) - 1, int((b - a) * u * rate + 0.01))]
    return out


def save(job):
    name, scale, crf = job
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H * 2}", "-r", str(FPS), "-i", "-", "-vf", f"scale={scale}:flags=lanczos", "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-g", "15", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", str(PUBLIC / f"reel/{name}.mp4")], stdin=subprocess.PIPE)
    for a, b in zip(top, low):
        p.stdin.write(np.concatenate([a, b]).tobytes())
    p.stdin.close()
    if p.wait():
        sys.exit(f"{name} failed")


top, low = lay(TOP), lay(LOW)
with ThreadPoolExecutor(2) as pool:
    list(pool.map(save, [("making", "1280:1440", 28), ("making-s", "640:720", 29)]))

sheet = Image.new("RGB", (1920, 1080))
for n, k in enumerate([12.5, 16.5, 20.5, 24.9]):
    sheet.paste(Image.fromarray(top[round((k - FROM) * BEAT * FPS)]).resize((960, 540), Image.LANCZOS), (960 * (n % 2), 540 * (n // 2)))
sheet.save(PUBLIC / "reel/making.webp", quality=80, method=6)
