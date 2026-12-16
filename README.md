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
| `/a/` | Direction A, flagship. Real-time Three.js coastal miniature (drag to rotate, pinch to zoom, tap a room). Falls back to a plain HTML layout if WebGL is missing, after 15 seconds, or with `?plain` / `?list`. |
| `/b/` | Direction B. Coastal editorial site. Also the "Classic site" link from A. |
| `/history/` | Project timeline from Rob's published Our History page, with reserved photo slots for Atlantis, Apple HQ, and the Baseball Hall of Fame. |
| `/fireplaces/` | Fireplaces and staircases as monumental signatures, using real SRQ Walls frames plus reserved artwork slots. |
| `photos/` | Cropped WebP exports of Rob's photos |
| `blender/` | Maquette source, build script, orbit renderer, frame packer |

Secondary names used in the site: Robert Wingate, SRQ Walls. Lead brand: Special Projects / Themed Excellence.

The gold circular palm-and-W emblem is Rob's real mark, stored unaltered as `shared/logo.png` (header, footer, favicon) and `blender/textures/logo.png` (gold plaque on the plinth). The PNG is a 600x600 circle on baked black. Do not redraw it.

## Drone fly-through slots

Real drone fly-through footage is planned later. The mockups already have slots. Drop in an MP4 and it plays muted, autoplay, loop, playsinline, with the still as poster. If the file is missing, the still stays.

| Slot | File to add |
|---|---|
| Direction B, full-bleed hero | `b/media/hero-flythrough.mp4` |
| Direction A, Theming gallery | `a/media/flythrough-theming.mp4` |
| Direction A, Ornamental Plaster gallery | `a/media/flythrough-plaster.mp4` |
| Direction A, Restoration gallery | `a/media/flythrough-restoration.mp4` |
| Direction A, Luxury Residential gallery | `a/media/flythrough-residential.mp4` |
| Direction A, Textures gallery | `a/media/flythrough-textures.mp4` |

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

## Rebuild the miniature (Direction A)

Direction A is a real-time Three.js scene. Source lives in `a/src/`. Bundle it with esbuild:

```bash
npm install
npm run build:a
```

That writes `a/js/app.min.js` (Three.js 0.18x, ESM, es2020). GitHub Pages serves the bundled file. Renderer rules: render on demand, adaptive pixel ratio, Lambert materials, shadows off on phones.

`blender/` still holds the old maquette and wall textures used as real photo maps on the pavilion walls. You do not need Blender to run `/a/`.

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
