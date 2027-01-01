"""Cuts the footage for the reel's "My edits" part, with every change on a beat.

usage: python make-reel-footage.py <cut.mp4>
Needs ffmpeg, numpy and pillow. Reads public/studio/eyes.mp4 (the finished edit) and source.mp4 (what it was cut from).
<cut.mp4> is the edit already cut to this song: git show ba784aa:public/reel/cut.mp4
Writes public/reel/making.mp4 and making-s.mp4, which hold four pictures at once, and cuts.webp with the last frame of
the first six shots on the phone. scenes/footage.ts and scenes/storm.ts hold the same beats.
"""
import pathlib, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

PUBLIC = pathlib.Path(__file__).parent.parent / "public"
EDIT, RAW, CUT = PUBLIC / "studio/eyes.mp4", PUBLIC / "studio/source.mp4", pathlib.Path(sys.argv[1])
W, H, FPS = 1280, 720, 30
BEAT, FROM, TO = 0.69931, 8, 35
FINE = 120

# Beat it starts, beat it ends, footage, and the times it runs between. It waits on its first frame for a beat before
# it starts, while it is still in its drop, and holds its last frame until the next one is due. The last number is how
# much of the picture is kept, from the top, where a line of the song would sit under the reel's own words.
SHOTS = {
    # Finished, top left. First what the big drop shows, and then the first and the last shot on the water.
    (0, 0): [(8.9, 11, EDIT, 34.1, 35.55), (11, 12.2, EDIT, 21.2, 21.95), (13, 17.2, EDIT, 2.7, 3.27, 0.84), (20, 23.4, EDIT, 39.4, 39.93), (25, 26, EDIT, 41.0, 41.7)]
    # Then nine more finished shots at full speed, one for each beat. The last three play while the phones leave the crowd.
    + [(26 + i, 27 + i, CUT, n * BEAT, (n + 1) * BEAT) for i, n in enumerate([2, 4, 5, 6, 7, 8, 9, 10, 11])],
    # Finished, top right.
    (0, 1): [(17, 20.4, EDIT, 11.95, 12.58)],
    # Raw, bottom left, and one more finished one once it is free. A raw shot runs in step with its finished one.
    (1, 0): [(13, 17.2, RAW, 2.7, 3.27, 0.84), (20, 23.4, RAW, 39.4, 39.93), (24, 25.8, EDIT, 3.9, 5.0)],
    # Raw, bottom right.
    (1, 1): [(17, 20.4, RAW, 11.95, 12.58), (23, 24.8, EDIT, 19.72, 20.43)],
}
# When each one is on screen from, if that is not a beat before it starts.
EARLY = {(0, 0, 8.9): 8, (0, 0, 11): 11, (0, 0, 13): 12.7, (1, 0, 13): 12.1}
LEAD = 1.15
# Until this beat the two on the right are 32 small ones, each a different part of the edit.
SMALL, ACROSS = 13.4, 4


def frames(path, a, b, slow, w=W, h=H, keep=1):
    """Every frame between two times. Slowed footage fades from each frame to the next."""
    fine = f",minterpolate=fps={FINE}:mi_mode=blend:scd=none" if slow else ""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{a:.4f}", "-t", f"{b - a:.4f}", "-i", str(path), "-vf", f"crop=iw*{keep}:ih*{keep}:iw*{(1 - keep) / 2}:0,scale={w}:{h}:flags=lanczos{fine}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3), (FINE if slow else FPS)


out = np.zeros((round((TO - FROM) * BEAT * FPS), H * 2, W * 2, 3), np.uint8)
at = lambda k: round((k - FROM) * BEAT * FPS)


def lay(job):
    (row, col), n = job
    track = SHOTS[row, col]
    k0, k1, path, a, b, *keep = track[n]
    slow = path != CUT and b - a < (k1 - k0) * BEAT * 0.9
    got, rate = frames(path, a, b + 0.06, slow, keep=keep[0] if keep else 1)
    start = EARLY.get((row, col, k0), k0 - LEAD if path != CUT else k0)
    end = min(TO, EARLY.get((row, col, track[n + 1][0]), track[n + 1][0] - LEAD if track[n + 1][2] != CUT else track[n + 1][0]) if n + 1 < len(track) else TO)
    for i in range(at(start), min(len(out), at(end))):
        u = min(1, max(0, (i / FPS / BEAT + FROM - k0) / (k1 - k0)))
        out[i, row * H:(row + 1) * H, col * W:(col + 1) * W] = got[min(len(got) - 1, int((b - a) * u * rate + 0.01))]


def small(n):
    w, h = W // ACROSS, H // ACROSS
    got, _ = frames(EDIT, 0.4 + n * 1.28, 0.4 + n * 1.28 + (SMALL - FROM) * BEAT + 0.1, False, w, h)
    y, x = (n // 16) * H + (n % 16) // ACROSS * h, W + n % ACROSS * w
    for i in range(at(SMALL)):
        out[i, y:y + h, x:x + w] = got[min(len(got) - 1, i)]


def save(job):
    name, scale, crf = job
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W * 2}x{H * 2}", "-r", str(FPS), "-i", "-", "-vf", f"scale={scale}:flags=lanczos", "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-g", "15", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", str(PUBLIC / f"reel/{name}.mp4")], stdin=subprocess.PIPE)
    for f in out:
        p.stdin.write(f.tobytes())
    p.stdin.close()
    if p.wait():
        sys.exit(f"{name} failed")


with ThreadPoolExecutor(6) as pool:
    list(pool.map(small, range(32)))
    list(pool.map(lay, [(q, n) for q in SHOTS for n in range(len(SHOTS[q]))]))
with ThreadPoolExecutor(2) as pool:
    list(pool.map(save, [("making", "2560:1440", 27), ("making-s", "1280:720", 28)]))

# The last frame of each shot on the phone. The fourth one ends on a white flash, so that one is kept from before it.
w, h, sheet = 640, 360, Image.new("RGB", (1920, 720))
for n, k in enumerate([26.93, 27.93, 28.93, 29.55, 30.93, 31.93]):
    sheet.paste(Image.fromarray(out[at(k), :H, :W]).resize((w, h), Image.LANCZOS), (w * (n % 3), h * (n // 3)))
sheet.save(PUBLIC / "reel/cuts.webp", quality=80, method=6)
