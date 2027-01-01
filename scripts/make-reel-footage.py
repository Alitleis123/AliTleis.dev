"""Cuts the footage for the reel's "My edits" part: one unbroken piece of each of the two edits.

usage: python make-reel-footage.py <aot.mp4> <one-piece.mp4>
Needs ffmpeg and pillow. Both are the files Ali exported, 1080p at 20 Mbps: "AOT eyese without a facce_1_1.mp4" and "flashing lights one piece edit_1.mp4".
They are frame for frame the same as TikTok posts 7677287806443539743 and 7666533647440203038, without the blocks TikTok leaves after a cut.
Each edit has a steady beat of its own, so it is sped up or slowed down until its cuts land on the reel's beats.
Every frame keeps its own time instead of being padded out to 60 a second, so nobody's browser decodes the same picture twice.
Writes public/reel/making.mp4 and making-s.mp4, and cuts.webp with the stills on the other phones in the crowd.
scenes/storm.ts and scenes/crowd.ts hold the same beats.
"""
import pathlib, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

REEL = pathlib.Path(__file__).parent.parent / "public/reel"
AOT, PIECE = sys.argv[1], sys.argv[2]
BEAT, FROM, TO = 0.69931, 8, 35

# The beat it starts on, the edit, the time it starts from, and how long one beat of it is. The first is in the big drop,
# slowed down. The next two are what opens on the phone: on beat 17 and on beat 24 they fill the screen.
TRACK = [
    (8, AOT, 20.55, 0.12),
    (14, AOT, 38.54 - 3 * 0.857, 0.857),
    (22.55, PIECE, 4.57 - 1.45 * 0.6631, 0.6631),
]
STILLS = [(AOT, 39.9), (AOT, 2.9), (AOT, 20.95), (PIECE, 6.1), (PIECE, 6.85), (PIECE, 7.5)]


def save(job):
    name, w, h, crf = job
    parts, last = [], len(TRACK) - 1
    for i, (k, src, at, per) in enumerate(TRACK):
        n = (TRACK[i + 1][0] if i < last else TO) - k
        blend = ",minterpolate=fps=240:mi_mode=blend:scd=none" if per < 0.3 else ""
        parts.append(f"[{0 if src == AOT else 1}:v]trim={at:.4f}:{at + n * per + 0.1:.4f},settb=1/90000,setpts=PTS-STARTPTS{blend},settb=1/90000,setpts=PTS*{BEAT / per:.6f},trim=duration={n * BEAT:.5f},setpts=PTS+{(k - FROM) * BEAT:.5f}/TB,scale={w}:{h}:flags=lanczos[v{i}]")
    graph = ";".join(parts) + ";" + "".join(f"[v{i}]" for i in range(len(TRACK))) + f"interleave=n={len(TRACK)}[v]"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", AOT, "-i", PIECE, "-filter_complex", graph, "-map", "[v]", "-fps_mode", "passthrough", "-enc_time_base", "1/90000", "-c:v", "libx264", "-preset", "veryslow", "-refs", "4", "-crf", str(crf), "-g", "20", "-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "4.2",
                    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-video_track_timescale", "90000", "-movflags", "+faststart", "-an", str(REEL / f"{name}.mp4")], check=True)


def still(n):
    src, at = STILLS[n]
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(at), "-i", src, "-frames:v", "1", "-vf", "scale=640:360:flags=lanczos", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    return Image.frombytes("RGB", (640, 360), raw)


with ThreadPoolExecutor(2) as pool:
    list(pool.map(save, [("making", 1920, 1080, 23), ("making-s", 1280, 720, 27)]))
sheet = Image.new("RGB", (1920, 720))
for n in range(len(STILLS)):
    sheet.paste(still(n), (640 * (n % 3), 360 * (n // 3)))
sheet.save(REEL / "cuts.webp", quality=80, method=6)
