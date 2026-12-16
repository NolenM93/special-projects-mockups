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
| `/a/` | Direction A, flagship. Pre-rendered 3D miniature world (drag to rotate, click a room). Falls back to a still and a plain layout if WebGL2 is missing, after 15 seconds, with `?plain`, or if the user prefers reduced motion. |
| `/b/` | Direction B. Flat black-and-gold editorial site. Also the "Classic site" link from A. |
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

## Re-render the miniature (Direction A)

Headless Blender 4.2, Cycles, CPU. From the repo root, with Blender on your PATH:

```bash
# 1. Recreate blender/maquette.blend (reads blender/textures/)
blender --background --python blender/build_maquette.py

# 2. Orbit frames (default 60 at 1920x1080). Writes WebP to /tmp/sp-render/d and track.json
blender --background blender/maquette.blend --python blender/render_orbit.py -- --frames 60 --samples 16 --out /tmp/sp-render

# 3. Pack desktop 1920 and mobile 1280 .bin files, stills, manifest, track
python3 blender/pack_frames.py --src /tmp/sp-render/d --track /tmp/sp-render/track.json
```

A four-frame composition check:

```bash
blender --background blender/maquette.blend --python blender/render_orbit.py -- --preview --out /tmp/sp-render
```

Playback is the Camper Island method: WebP frames packed into `.bin` files, decoded into a WebGL2 texture pool, drag to scrub the orbit. Desktop uses 1920x1080 frames; phones get a 1280x720 set. See [NolenM93/NolenM93.github.io `island/`](https://github.com/NolenM93/NolenM93.github.io/tree/main/island).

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
