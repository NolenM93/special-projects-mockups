# Special Projects / Themed Excellence

Website mockups for Rob Wingate's luxury construction and decorative finishing studio. Two directions, linked to each other, ready for GitHub Pages from the repository root.

**Expected Pages URL:** [https://nolenm93.github.io/special-projects-mockups/](https://nolenm93.github.io/special-projects-mockups/)

Photography is Rob's real work: SRQ Walls YouTube frames (A-tagged by default, plus B-tagged Pier 22, Beachplace, and finished interiors that are clearly job footage) and stills from srqwalls.com. C-tagged frames are not used.

## Enable GitHub Pages

1. Repo **Settings → Pages**
2. Source: **Deploy from a branch**
3. Branch: **main** / **/** (root)
4. Save. The site is served from the root of `main`.

Local preview (any static server):

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080/`.

## What's here

| Path | What it is |
|---|---|
| `/` | Chooser between the two mockups |
| `/a/` | Direction A, flagship. Black and gold miniature pavilion: an 8 second remodel intro, then the finished still with room callouts. Falls back to a plain HTML layout with `?plain` / `?list`. |
| `/b/` | Direction B. Coastal editorial site. Also the "Classic site" link from A. |
| `/history/` | Project timeline from Rob's published Our History page, with reserved photo slots for Atlantis, Apple HQ, and the Baseball Hall of Fame. |
| `/fireplaces/` | Fireplaces and staircases as monumental signatures, using real SRQ Walls frames plus reserved artwork slots. |
| `photos/` | Cropped WebP exports of Rob's photos |
| `blender/` | Maquette source, build script, orbit renderer, frame packer |

Secondary names used in the site: Robert Wingate, SRQ Walls. Lead brand: Special Projects / Themed Excellence.

The gold circular palm-and-W emblem is Rob's real mark, stored unaltered as `shared/logo.png` (header, footer, favicon) and `blender/textures/logo.png` (gold plaque on the plinth). The PNG is a 600x600 circle on baked black. Do not redraw it.

## Media slots

| Slot | File |
|---|---|
| Direction A remodel intro (H.264 + AAC) | `a/media/pavilion-remodel-timelapse.mp4` |
| Direction A finished still | `a/media/pavilion-finished.jpg` |
| Direction A ambient loop (AAC copy of the intro music) | `a/media/pavilion-ambient.m4a` |
| Direction B, full-bleed hero fly-through | `b/media/hero-flythrough.mp4` |

Direction B's hero fly-through is still reserved. Drop in an MP4 and it plays muted, autoplay, loop, playsinline, with the still as poster.

## History and fireplaces artwork slots

Rob's project photography for the national marquee jobs and extra fireplace/stair frames is still coming. Until a real file is present, each slot shows a typographic texture placeholder (Rob's own plaster close-ups, not stock and not photos of those buildings). Drop a WebP in and the page swaps it in on the next load.

| Slot | File to add |
|---|---|
| Atlantis Casino & Resort, Bahamas | `history/media/atlantis.webp` |
| Apple HQ, Santa Clara | `history/media/apple.webp` |
| BaseBall Hall of Fame, Cooperstown, NY | `history/media/cooperstown.webp` |
| First construction job, 1972 | `history/media/first-job.webp` |
| Fireplace artwork | `fireplaces/media/fireplace-01.webp`, `fireplace-02.webp` |
| Staircase / railing artwork | `fireplaces/media/stair-01.webp`, `stair-02.webp` |
| Tournament Players' Clubhouse @ Sawgrass | `fireplaces/media/sawgrass.webp` |

## Direction A pavilion

`/a/` plays `a/media/pavilion-remodel-timelapse.mp4` on load (autoplay, muted, playsinline), then holds on `a/media/pavilion-finished.jpg`. Sound On unmutes the original AAC music, then loops `a/media/pavilion-ambient.m4a` (stream copy of that track). Replay Build restarts the intro. Skip Intro and `prefers-reduced-motion: reduce` go straight to the finished pavilion.

Room logic lives in `a/js/rooms.js` and `a/js/pavilion.js`. No bundle step. GitHub Pages serves the modules as written.

`blender/` still holds an older maquette reference. You do not need Blender to run `/a/`.

## Copy rules used here

- Real photos only. No invented projects, clients, testimonials, stats, awards, or prices.
- No private job-site addresses.
- No em dashes in copy.
- Contact details match the current public site: Sarasota, FL 34240, (941) 914-7736, robert@robertwingate.com.
- The Carol Shepard review is not used until it is confirmed for reuse.

## Photo processing

```bash
python3 scripts/process_photos.py
```

Reads the extracted asset pack (or edit `SRC` in the script), crops overlays and letterboxing, writes `photos/full`, `photos/thumbs`, `blender/textures`, and `photos/catalog.json`.
