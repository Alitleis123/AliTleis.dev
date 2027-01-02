# alitleis.dev

Ali Tleis's portfolio. A Next.js site statically exported to GitHub Pages, with a small Vercel backend in `ask/`.

**Live:** [alitleis.dev](https://alitleis.dev)

## Pages

- `/` is the portfolio as a 75-second reel. It opens on Ali's fogged window in Boston, where moving the pointer wipes the glass. "Play the reel" runs a real-time 3D edit cut to the beat of the song, with a chapter each for Ali, the edits, Upflow2x, EternalMonitor, Clawtrate and Lincoln Lab. Scrolling moves through the same reel by hand, and the timeline along the bottom jumps to a chapter or scrubs when dragged. Without WebGL or JavaScript, or with reduced motion on, each chapter is a still picture with the same words.
- `/galaxy/` is the recruiter view, one scrolling page with Intro, Experience and education, Projects, Skills, Video editing, Resume and Contact. Its command palette searches the site and holds the Ask panel.
- `/studio/` is a video editor that runs in the browser. It opens on the raw shots of the Attack on Titan edit, cut to the song, with seven tracks, effects, transitions, text, keyframes and speed ramps. Visitors can add their own files, compare their version with the finished edit and save it as an MP4. Nothing is uploaded. "Make it hit" puts effects and transitions on every shot, harder where the song is louder, and each press is another look. Links with an old reel chapter in them, like `/studio/?c=projects`, go to that chapter on the home page.
- `/mediapool/` is the owner's way into Media Pool, his own app, where the log of visits and Ask questions is read. It sends a browser that can reach the app on to it, shows anyone else a lock, and asks search engines not to index it.

## Stack

- **Next.js 16** (App Router, `output: "export"`)
- **React 19** + **TypeScript**
- **Tailwind CSS 4**
- **Framer Motion** for scroll and stagger animations
- **three.js** for the reel and plain WebGL 2 for the fogged window
- **Geist** Sans / Mono and Instrument Serif Italic
- **react-icons** for stack and social glyphs
- **Mediabunny** for reading and writing video in the editor

## Local development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Build

```bash
npm run build   # static export to ./out
```

The build checks that `public/studio/resume-page.webp` was drawn from the current `public/resume/resume.pdf`. A mismatch fails the build in CI and only warns locally. Redraw it with `python scripts/render-resume-preview.py`.

## Structure

```
src/app/
  data.ts                  # all site content: timeline, projects, stack, about
  tiktokStats.ts           # TikTok counts, rewritten by a weekly workflow
  layout.tsx               # metadata (OG/Twitter), fonts, SiteShell
  page.tsx                 # the home page at /
  night/                   # the window, handwriting, sound, timeline and layout
  reel/                    # the 3D reel: cuts.ts holds the timing, scenes/ one file per chapter
  galaxy/                  # the recruiter view
  studio/                  # the video editor
  mediapool/               # the lock in front of Media Pool
  ask-context.txt/         # plain-text profile the Ask backend reads
  opengraph-image.png      # 1200x630 share card (+ .alt.txt for alt text)
  sitemap.ts / robots.ts   # generated as static files on export
  globals.css              # design tokens, keyframes, studio and door styles
  components/
    SiteShell.tsx          # nav, footer and command palette for the recruiter view
    sections/              # the recruiter view's sections
    projectCovers/         # hand-built SVG covers per project
  lib/                     # shared hooks and helpers
ask/                       # Vercel functions for Ask and visits
scripts/                   # image, search index, resume preview and TikTok helpers
public/
  resume/resume.pdf        # linked from both views
  reel/ night/ choose/ projects/ timeline/ portrait/ offclock/ studio/
```

### Editing content

Edit the experience entries, projects, skills and social links in `src/app/data.ts`. For a featured project in the recruiter view, add its short description in `components/sections/Projects.tsx`. The words in the reel are in `reel/captions.tsx`, and its chapters and beats are in `reel/cuts.ts`.

`isCurrentEntry` checks each role's start and end months against the build month in `NEXT_PUBLIC_NOW_SORTKEY`. Leave `endKey` out for an ongoing role.

The share card is a static `opengraph-image.png` rather than a generated route. GitHub Pages sets `Content-Type` from the file extension, so an extensionless `/opengraph-image` route gets served as `application/octet-stream` and scrapers like LinkedIn reject it.

### The editor

Everything is in `src/app/studio/`.

- `project.ts` holds clips and the changes you can make to them, as plain functions. `saved.ts` reads autosaved projects and drops anything broken. `npm run test:editor` tests both, the looks and the beat finder, and needs Node 22.6 or newer.
- `presets.ts` holds the projects and the files in the media panel.
- `mix.ts` holds the looks behind "Make it hit". It leaves clips alone once somebody has changed them by hand, and keeps full-screen flashes more than a second apart.
- `gl/` draws a frame from a list of layers with WebGL2. To add an effect, describe it in `gl/fx.ts` and write its shader in `gl/shaders.ts`. Its card comes from `public/studio/effect-cards.webp`, six across in the order of `FX` and then `CUTS`.
- `player.ts` plays the timeline and `save.ts` exports it. Both use the same drawing code and the same sound mix. Browsers that can't pack AAC sound load `@mediabunny/aac-encoder` when somebody saves.
- `scripts/make-editor-sounds.py` makes six of the sound effects. Press and Thud are CC0 recordings.
- `public/studio/eyes-720.mp4` is the finished edit with its song, for comparing. The home page plays the 1080p `eyes.mp4` with the song beside it.

## Deployment

Pushing to `main` triggers `.github/workflows/pages.yml`, which builds the
static export and publishes `./out` to GitHub Pages. The custom domain is set
via `public/CNAME`. The same workflow rebuilds at 07:00 UTC on the 1st of each
month, so current roles and the copyright year stay up to date.

`.github/workflows/tiktok-stats.yml` refreshes `src/app/tiktokStats.ts` every
Monday and commits it when the numbers change.

`ask/` deploys on its own with the Vercel CLI. Merging to `main` does not
deploy it. See `ask/README.md`.
