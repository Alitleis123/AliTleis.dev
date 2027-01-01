"""Mixes the reel's few sound effects into its song, so they can never drift apart.

usage: python mix-reel-sound.py <song.m4a> <out.m4a>
The untouched song is in git history: git show 545defe:public/audio/reel.m4a
The recordings in reel-sound/ are public domain (CC0), from Kenney and from the 100 CC0 SFX packs on OpenGameArt.
hits-aot.ogg and hits-piece.ogg are the drums and impacts out of the two edits, without their songs. demucs took them apart
(htdemucs_ft, the "drums" part), and each is stretched to the reel's beat the way make-reel-footage.py stretches the picture.
"""
import pathlib, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt

SR = 44100
HERE = pathlib.Path(__file__).parent / "reel-sound"
beat = lambda k: 0.61 + 0.69931 * k
START, END = beat(1), beat(97)
# When the finger starts on "Say hi", and each of its strokes. Both come from night/handwriting.ts and reel/door.ts.
WRITE = END + 0.78
STROKES = [(0, .318), (.356, .567), (.605, .698), (.735, .853), (.891, 1.057), (1.174, 1.338), (1.375, 1.519), (1.556, 1.647)]


def load(path, channels):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", str(channels), "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, channels).astype(np.float64)


def low(x, hz, order=4):
    return sosfilt(butter(order, hz, "low", fs=SR, output="sos"), x, axis=0)


def band(x, a, b, order=2):
    return sosfilt(butter(order, [a, b], "band", fs=SR, output="sos"), x, axis=0)


song = load(sys.argv[1], 2)
n = len(song)
t = np.arange(n) / SR
db = lambda v: 10 ** (v / 20)
rng = np.random.default_rng(7)

# The song is outside. From the room it comes through the glass, and it opens up as the camera goes through the dot.
# It closes again while the reel waits for the Approve key, and the press lets it back in.
CUTS = [450, 900, 1800, 3600, 7200]
bank = [sosfiltfilt(butter(2, c, "low", fs=SR, output="sos"), song, axis=0) for c in CUTS] + [song]
OPEN = len(CUTS)
stops = [(0, 0.2), (0.35, 0.5), (START - 0.02, 3.2), (START + 0.01, OPEN), (beat(61), OPEN), (beat(61) + 0.16, 1), (beat(65) - 0.35, 0.7), (beat(65) - 0.004, 0.7), (beat(65) + 0.004, OPEN),
         (END - 0.1, OPEN), (END + 0.7, 1.9), (END + 2.2, 1.4), (n / SR, 1.2)]
stops.sort()
where = np.interp(t, [a for a, _ in stops], [b for _, b in stops])
out = np.zeros_like(song)
for i, layer in enumerate(bank):
    out += layer * np.clip(1 - np.abs(where - i), 0, 1)[:, None]

level = np.sqrt((song ** 2).mean())
fx = np.zeros(n)


def put(x, at, gain, peak_at=None):
    """Lands the loudest moment of a sound on `at`, `gain` dB against the song's own level."""
    x = x / np.abs(x).max()
    i = int(at * SR) - (int(np.argmax(np.abs(x))) if peak_at is None else int(peak_at * SR))
    if i < 0:
        x, i = x[-i:], 0
    x = x[: n - i]
    fx[i:i + len(x)] += x * level * db(gain)


def rec(name, hz=None):
    x = load(HERE / f"{name}.ogg", 1)[:, 0]
    return low(x, hz) if hz else x


def rush(length, a, b, shape, rng=rng):
    """Air going past. Noise in a band that slides from `a` to `b`."""
    m = int(length * SR)
    white, u = rng.standard_normal(m + SR), np.linspace(0, 1, m)
    hz = np.geomspace(a, b, 7)
    bands = [band(white, h / 1.6, h * 1.6)[SR // 2:SR // 2 + m] for h in hz]
    bands = [x / x.std() for x in bands]
    p = u * 6
    return sum(x * np.clip(1 - np.abs(p - i), 0, 1) for i, x in enumerate(bands)) * shape(u)


# In: a fingertip on the glass, the rush through the dot, and a drop on the river as the reel starts.
put(rec("tap", 2600), 0.03, 1)
put(rush(START, 260, 2600, lambda u: u ** 2.6 * np.minimum(1, (1 - u) * 40)), START, -3, START)
put(rec("drop", 6000), START, 1)
# The big drop lands, and a finger touches the two posts.
put(rec("drop", 5000), beat(13), -1)
put(rec("tap", 2600), beat(16), -2)
put(rec("tap", 2600), beat(23), -2)
# The ribbon winds out of the crowd, and closes up into the ring.
WIND = beat(34.75) - beat(32.4)
put(rush(WIND, 320, 2000, lambda u: u ** 1.7 * np.minimum(1, (1 - u) * 16), np.random.default_rng(34)), beat(34.75), -7, WIND)
put(rec("land", 1100), beat(34.75), 2)
# The noise this used to take, so the sounds at the end stay exactly as they were.
rng.standard_normal(int((beat(34.75) - beat(33.3)) * SR) + SR)
# The last missing drawing is done, and the ring runs.
put(rec("click", 5200), beat(39.1), 8)
# The window lands on the iPad, and then the iPad lands on the desk.
put(rec("land", 1500), beat(53), 6)
put(rec("land", 800), beat(54.85), 4)
# The Approve key: down, a little weight under it, and back up.
m = np.arange(int(0.22 * SR)) / SR
put(np.sin(2 * np.pi * (62 * m + 46 * (1 - np.exp(-m * 28)) / 28)) * np.exp(-m * 22), beat(65), 6, 0.004)
put(rec("press", 6500), beat(65), 5)
put(rec("press", 3800), beat(65) + 0.13, -6)
# The counter gets to 4,500.
put(rec("click", 3600), beat(79.65), 2)
# Out: the same rush backwards, a drop heard through the glass, and the finger writing.
put(rush(0.95, 2200, 240, lambda u: np.minimum(1, u * 14) * (1 - u) ** 2.2), END - 0.06, -3, 0)
put(rec("drop", 1500), END + 0.72, -2)
for a, b in STROKES:
    m = int((b - a) * SR) + 900
    u = np.linspace(0, 1, m)
    skin = band(rng.standard_normal(m + SR), 700, 2300)[SR // 2:SR // 2 + m]
    # Skin on wet glass catches and lets go.
    skin *= 0.55 + 0.45 * np.sin(2 * np.pi * np.cumsum(38 + 16 * np.sin(u * 7 + a * 9)) / SR)
    put(skin * np.minimum(1, np.minimum(u * 12, (1 - u) * 9)), WRITE + a, -8, 0)

# While one of his edits fills the screen it brings its own hits along, under the song. They come up as the phone opens it
# and go as it closes, or as the camera leaves the phone behind in the crowd. The song steps back a little for them.
hits, near = np.zeros_like(song), np.zeros(n)
for name, first, gain, shape in [("hits-aot", 16, 0, [(16.2, 0), (17, 1), (21.35, 1), (22.3, 0)]), ("hits-piece", 23, -7, [(23.2, 0), (24, 1), (29.7, 1), (31.6, 0)])]:
    x, i = load(HERE / f"{name}.ogg", 2), int(beat(first) * SR)
    up = np.interp(t, [beat(k) for k, _ in shape], [v for _, v in shape]) ** 1.5
    hits[i:i + len(x)] += x * up[i:i + len(x), None] * db(gain)
    near = np.maximum(near, up)
out *= db(-1.5 * near)[:, None]

fx = fx[:, None] + hits
out += fx
top = np.abs(song).max()
out = np.where(np.abs(out) > top, np.sign(out) * (top + (1 - top) * np.tanh((np.abs(out) - top) / max(1 - top, 1e-3))), out)
out = np.clip(out, -1, 1)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", sys.argv[2]], input=out.astype(np.float32).tobytes(), check=True)

# How loud each effect is against the song in the octave where the effect is strongest. Around 0 can be heard without taking over.
OCT = [(60, 125), (125, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000)]
for name, at, span in [("tap", 0.0, .12), ("rush", .8, .5), ("drop", START, .2), ("big drop", beat(13) - .01, .2), ("post 1", beat(16) - .01, .12), ("post 2", beat(23) - .01, .12), ("ribbon", beat(34.2), .3), ("ring", beat(34.75) - .02, .12), ("click", beat(39.1) - .01, .06), ("land", beat(53) - .02, .12), ("ipad", beat(54.85) - .02, .12), ("count", beat(79.65) - .01, .06), ("press", beat(65) - .01, .09), *[(f"edit {k}", beat(k), .15) for k in (17, 18, 19, 21, 24, 25, 26, 27, 28, 29)], ("out", END, .4), ("glass drop", END + .7, .2), ("write", WRITE, 1.6)]:
    s = slice(max(0, int(at * SR)), int((at + span) * SR))
    power = lambda x: [(np.abs(np.fft.rfft(x)) ** 2)[int(a * span):int(b * span) + 1].sum() + 1e-9 for a, b in OCT]
    e, d = power(fx[s].mean(1)), power((out[s] - fx[s]).mean(1))
    i = int(np.argmax(e))
    print(f"{name:10s} {at:6.2f}s  {OCT[i][0]}-{OCT[i][1]} Hz  {10 * np.log10(e[i] / d[i]):6.1f} dB")
print("song peak", round(float(top), 3), "mix peak", round(float(np.abs(out).max()), 3))
