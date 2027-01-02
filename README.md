# alitleis.dev

Ali Tleis's portfolio. A Next.js site statically exported to GitHub Pages, with a small Vercel backend in `ask/`.

**Live:** [alitleis.dev](https://alitleis.dev)

## Pages

- `/` is a chooser between the two views below.
- `/galaxy/` is the reading view, one scrolling page with Intro, Experience and education, Projects, Skills, Video editing, Resume and Contact. Its command palette searches the site and holds the Ask panel.
- `/studio/` is a video editor that runs in the browser. It opens on the raw shots of the Attack on Titan edit, cut to the song, with seven tracks, effects, transitions, text, keyframes and speed ramps. Visitors can add their own files, compare their version with the finished edit and save it as an MP4. Nothing is uploaded.
- `/studio/?c=intro` opens the portfolio reel as an editable timeline. The other chapters are `projects`, `timeline`, `stack`, `offclock`, `resume` and `contact`.
- `/mediapool/` is the owner's way into Media Pool, his own app, where the log of visits and Ask questions is read. It sends a browser that can reach the app on to it, shows anyone else a lock, and asks search engines not to index it.

## Stack

- **Next.js 16** (App Router, `output: "export"`)
- **React 19** + **TypeScript**
- **Tailwind CSS 4**
- **Framer Motion** for scroll and stagger animations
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
  page.tsx                 # the chooser at /
  galaxy/                  # the reading view
  studio/                  # the editing suite view
  mediapool/               # the lock in front of Media Pool
  ask-context.txt/         # plain-text profile the Ask backend reads
  opengraph-image.png      # 1200x630 share card (+ .alt.txt for alt text)
  sitemap.ts / robots.ts   # generated as static files on export
  globals.css              # design tokens, keyframes, studio and door styles
  components/
    SiteShell.tsx          # nav, footer and command palette for the reading view
    sections/              # the reading view's sections
    projectCovers/         # hand-built SVG covers per project
  lib/                     # shared hooks and helpers
ask/                       # Vercel functions for Ask and visits
scripts/                   # image, search index, resume preview and TikTok helpers
public/
  resume/resume.pdf        # linked from home, the developer page and the reel
  choose/ projects/ timeline/ portrait/ offclock/ studio/
```

### Editing content

Edit the experience entries, projects, skills and social links in `src/app/data.ts`. The reading view and reel share these records. For a featured project, add its short description in `components/sections/Projects.tsx` and its line in the reel in `studio/presets.ts`, which also holds the chapter start times.

`isCurrentEntry` checks each role's start and end months against the build month in `NEXT_PUBLIC_NOW_SORTKEY`. Leave `endKey` out for an ongoing role.

The share card is a static `opengraph-image.png` rather than a generated route. GitHub Pages sets `Content-Type` from the file extension, so an extensionless `/opengraph-image` route gets served as `application/octet-stream` and scrapers like LinkedIn reject it.

### The editor

Everything is in `src/app/studio/`.

- `project.ts` holds clips and the changes you can make to them, as plain functions. `saved.ts` reads autosaved projects and drops anything broken. `npm run test:editor` tests both and the beat finder, and needs Node 22.6 or newer.
- `presets.ts` holds the three projects and the files in the media panel.
- `gl/` draws a frame from a list of layers with WebGL2. To add an effect, describe it in `gl/fx.ts` and write its shader in `gl/shaders.ts`. Its card comes from `public/studio/effect-cards.webp`, six across in the order of `FX` and then `CUTS`.
- `player.ts` plays the timeline and `save.ts` exports it. Both use the same drawing code and the same sound mix. Browsers that can't pack AAC sound load `@mediabunny/aac-encoder` when somebody saves.
- `scripts/make-editor-sounds.py` makes six of the sound effects. Press and Thud are CC0 recordings.

## Deployment

Pushing to `main` triggers `.github/workflows/pages.yml`, which builds the
static export and publishes `./out` to GitHub Pages. The custom domain is set
via `public/CNAME`. The same workflow rebuilds at 07:00 UTC on the 1st of each
month, so current roles and the copyright year stay up to date.

`.github/workflows/tiktok-stats.yml` refreshes `src/app/tiktokStats.ts` every
Monday and commits it when the numbers change.

`ask/` deploys on its own with the Vercel CLI. Merging to `main` does not
deploy it. See `ask/README.md`.
