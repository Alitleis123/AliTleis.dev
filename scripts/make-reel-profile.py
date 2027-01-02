"""Draws the phone's screen for the reel: the TikTok profile, from its public page.

usage: python make-reel-profile.py <posts.json> <covers folder> <avatar> <chrome>
<posts.json> is `yt-dlp --flat-playlist -J https://www.tiktok.com/@.justlightt`, and the covers are saved as <post id>.jpg.
Writes public/reel/profile.webp, and posts.webp with the cover of every post, 8 across.
scenes/phone.ts holds the same places for the posts.
"""
import base64, io, json, pathlib, subprocess, sys, tempfile
from PIL import Image

ROOT = pathlib.Path(__file__).parent.parent
posts, covers, avatar, chrome = json.load(open(sys.argv[1]))["entries"], pathlib.Path(sys.argv[2]), sys.argv[3], sys.argv[4]
PINNED = ["7677287806443539743", "7666533647440203038", "7514868893152824583"]
FOLLOWING, FOLLOWERS, LIKES = "224", "12.7K", "1.4M"
posts = sorted(posts, key=lambda p: PINNED.index(p["id"]) if p["id"] in PINNED else 9)


def cover(p, w, h):
    a = Image.open(covers / f"{p['id']}.jpg").convert("RGB")
    k = max(w / a.width, h / a.height)
    a = a.resize((round(a.width * k), round(a.height * k)), Image.LANCZOS)
    x, y = (a.width - w) // 2, (a.height - h) // 2
    return a.crop((x, y, x + w, y + h))


def uri(a):
    b = io.BytesIO()
    a.save(b, "JPEG", quality=94)
    return "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()


def count(n):
    return f"{n / 1e6:.1f}M" if n >= 1e6 else f"{n / 1e3:.1f}K".replace(".0K", "K") if n >= 1e4 else f"{n:,}"


sheet = Image.new("RGB", (8 * 192, 8 * 256))
for i, p in enumerate(posts):
    sheet.paste(cover(p, 192, 256), (i % 8 * 192, i // 8 * 256))
sheet.save(ROOT / "public/reel/posts.webp", quality=82, method=6)

font = base64.b64encode((ROOT / "node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2").read_bytes()).decode()
icon = lambda d, s=26, w=2: f'<svg width={s} height={s} viewBox="0 0 24 24" fill=none stroke=currentColor stroke-width={w} stroke-linecap=round stroke-linejoin=round>{d}</svg>'
tiles = "".join(f'<div class=t style="background-image:url({uri(cover(p, 400, 532))})">{"<b>Pinned</b>" if i < 3 else ""}<i>{icon("<path d=\'M6 4l13 8-13 8z\'/>", 15)}{count(p["view_count"])}</i></div>' for i, p in enumerate(posts[:9]))
html = f"""<!doctype html><meta charset=utf-8><style>
@font-face{{font-family:G;src:url(data:font/woff2;base64,{font});font-weight:100 900}}
*{{box-sizing:border-box;margin:0}}body{{width:402px;height:874px;background:#000;color:#fff;font-family:G;position:relative;overflow:hidden}}
.bar{{position:absolute;inset:0 0 auto;height:58px;padding:21px 34px 0 46px;display:flex;justify-content:space-between;font-weight:650;font-size:17px}}.bar span:last-child{{display:flex;gap:6px;align-items:center}}
.nav{{position:absolute;top:66px;left:16px;right:16px;display:flex;justify-content:space-between}}.nav span{{display:flex;gap:18px}}
.who{{position:absolute;top:108px;left:16px}}h1{{font-size:36px;letter-spacing:-1px;line-height:1;font-weight:750}}.at{{color:#9a9a9a;font-size:15px;margin-top:8px}}
.face{{position:absolute;right:16px;top:100px;width:92px;height:92px;border-radius:50%;background:url({uri(Image.open(avatar).convert("RGB"))}) center/cover;box-shadow:0 0 0 2px #000,0 0 0 3.5px #2bd9e8}}
.n{{position:absolute;top:184px;left:16px;display:flex;gap:24px}}.n b{{display:block;font-size:20px;font-weight:700;letter-spacing:-.3px}}.n span{{color:#9a9a9a;font-size:13.5px}}
.bio{{position:absolute;top:238px;left:16px;font-size:14px;line-height:19px;white-space:pre}}
.go{{position:absolute;top:288px;left:16px;right:16px;display:flex;gap:8px}}.go div{{flex:1;height:40px;border-radius:10px;display:grid;place-items:center;font-weight:650;font-size:15.5px;background:#2a2a2a}}.go div:first-child{{background:#fe2c55}}
.tabs{{position:absolute;top:338px;left:0;right:0;height:42px;display:flex;justify-content:space-around;align-items:center;color:#8a8a8a}}.tabs :first-child{{color:#fff}}.tabs::after{{content:"";position:absolute;bottom:0;left:37px;width:60px;height:2.5px;background:#fff}}
.g{{position:absolute;top:381px;left:0;display:grid;grid-template-columns:repeat(3,133px);gap:1.5px}}.t{{height:177px;background-size:cover;position:relative}}
.t b{{position:absolute;left:6px;top:6px;background:#fe2c55;border-radius:3px;font-size:11.5px;padding:2px 5px;font-weight:600}}.t i{{position:absolute;left:5px;bottom:6px;display:flex;align-items:center;gap:3px;font-style:normal;font-weight:650;font-size:13.5px;text-shadow:0 0 5px #000a}}
.foot{{position:absolute;inset:auto 0 0;height:84px;background:#000;display:flex;justify-content:space-around;padding:9px 8px 0;font-size:10.5px;color:#9a9a9a}}.foot div{{display:grid;justify-items:center;align-content:start;gap:3px;width:60px}}.foot div:last-child{{color:#fff}}
.plus{{width:44px!important;height:30px;border-radius:9px;background:#fff;color:#000;box-shadow:-3px 0 #25f4ee,3px 0 #fe2c55;place-content:center!important}}.home{{position:absolute;bottom:8px;left:132px;width:138px;height:5px;border-radius:3px;background:#fff}}
</style><div class=bar><span>9:41</span><span>{icon("<path d='M3 20v-3M9 20v-7M15 20V9M21 20V4'/>", 18, 3.4)}{icon("<path d='M2 9a15 15 0 0 1 20 0M6 13.5a9 9 0 0 1 12 0M12 19h.01'/>", 19, 3)}<svg width=27 height=13><rect x=.5 y=.5 width=23 height=12 rx=3.6 fill=none stroke=#fff opacity=.5 /><rect x=2 y=2 width=20 height=9 rx=2.3 fill=#fff /><rect x=25 y=4 width=1.6 height=5 rx=.8 fill=#fff opacity=.5 /></svg></span></div>
<div class=nav>{icon("<path d='M15 4l-8 8 8 8'/>")}<span>{icon("<path d='M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0'/>", 25)}{icon("<path d='M14 5l7 7-7 7v-4c-6 0-9 2-11 5 0-6 4-11 11-11z'/>", 25)}</span></div>
<div class=who><h1>Lightt</h1><div class=at>@.justlightt</div></div><div class=face></div>
<div class=n><div><b>{FOLLOWING}</b><span>Following</span></div><div><b>{FOLLOWERS}</b><span>Followers</span></div><div><b>{LIKES}</b><span>Likes</span></div></div>
<div class=bio>Davinchi Resolve Studio | AE 2021
Goal: 15k followers</div><div class=go><div>Follow</div><div>Message</div></div>
<div class=tabs>{icon("<path d='M5 4v6M12 4v6M19 4v6M5 14v6M12 14v6M19 14v6'/>", 24, 2.4)}{icon("<path d='M17 2l4 4-4 4M21 6H8a5 5 0 0 0-5 5M7 22l-4-4 4-4M3 18h13a5 5 0 0 0 5-5'/>", 23)}{icon("<path d='M12 20S3 15 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.500C21 15 12 20 12 20z'/>", 23)}</div>
<div class=g>{tiles}</div>
<div class=foot><div>{icon("<path d='M3 11l9-8 9 8v10H3z'/>", 24)}Home</div><div>{icon("<circle cx=9 cy=8 r=4 /><path d='M2 20c0-4 3-6 7-6s7 2 7 6M17 5a4 4 0 0 1 0 7M19 15c2 1 3 3 3 5'/>", 24)}Friends</div><div class=plus>{icon("<path d='M12 5v14M5 12h14'/>", 20, 3)}</div><div>{icon("<path d='M4 4h16v13H9l-5 4z'/>", 24)}Inbox</div><div>{icon("<circle cx=12 cy=8 r=4 /><path d='M4 21c0-5 4-7 8-7s8 2 8 7'/>", 24)}Profile</div></div><div class=home></div>"""
with tempfile.TemporaryDirectory() as d:
    page = pathlib.Path(d) / "p.html"
    page.write_text(html)
    subprocess.run([chrome, "--headless", "--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=3", "--window-size=402,874", "--virtual-time-budget=3000", f"--screenshot={d}/p.png", page.as_uri()], check=True, capture_output=True)
    Image.open(f"{d}/p.png").convert("RGB").save(ROOT / "public/reel/profile.webp", quality=88, method=6)
