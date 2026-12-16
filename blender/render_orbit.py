#!/usr/bin/env python3
"""Render a turntable orbit of blender/maquette.blend and write hotspot tracks.

  blender --background blender/maquette.blend --python blender/render_orbit.py -- --frames 60

Options after -- :
  --frames N       orbit frame count (default 60)
  --preview        4 frames, 960x540, 8 samples
  --samples N
  --width N        desktop width (default 1920)
  --height N       desktop height (default 1080)
  --quality N      WebP quality 1-100 (default 92)
  --out DIR        output directory for frames (default /tmp/sp-render)
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view

ROOT = Path(__file__).resolve().parent.parent


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    p = argparse.ArgumentParser()
    p.add_argument("--frames", type=int, default=60)
    p.add_argument("--preview", action="store_true")
    p.add_argument("--samples", type=int, default=0)
    p.add_argument("--width", type=int, default=1920)
    p.add_argument("--height", type=int, default=1080)
    p.add_argument("--quality", type=int, default=92)
    p.add_argument("--out", default="/tmp/sp-render")
    return p.parse_args(argv)


def hotspot_uv(scene, cam, ob):
    loc = ob.matrix_world.translation
    ndc = world_to_camera_view(scene, cam, loc)
    # world_to_camera_view z is distance in front of the camera, not 0-1 clip.
    # Image y=0 at top. Front of this orbit sits in the lower half of the frame.
    img_x = float(ndc.x)
    img_y = float(1.0 - ndc.y)
    vis = 1 if (0.08 < img_x < 0.92 and img_y > 0.48 and ndc.z > 0.0) else 0
    return [round(img_x, 4), round(img_y, 4)], vis


def main():
    args = parse_args()
    sc = bpy.context.scene
    cam = sc.camera
    pivot = bpy.data.objects.get("OrbitPivot")
    if not pivot or not cam:
        raise RuntimeError("OrbitPivot / camera missing; run build_maquette.py first")

    n = 4 if args.preview else args.frames
    sc.cycles.filter_width = 1.0
    sc.render.image_settings.file_format = "WEBP"
    sc.render.image_settings.quality = max(1, min(100, args.quality))
    if args.preview:
        sc.render.resolution_x = 960
        sc.render.resolution_y = 540
        sc.cycles.samples = 8
        sc.cycles.use_denoising = True
    else:
        sc.render.resolution_x = args.width
        sc.render.resolution_y = args.height
        if args.samples:
            sc.cycles.samples = args.samples

    out = Path(args.out)
    frame_dir = out / ("preview" if args.preview else "d")
    frame_dir.mkdir(parents=True, exist_ok=True)

    hs = [o for o in bpy.data.objects if o.name.startswith("hs_")]
    hs.sort(key=lambda o: o.name)
    track = {o.name[3:]: {"pts": [], "vis": []} for o in hs}
    island_x = []

    print(f"rendering {n} frames at {sc.render.resolution_x}x{sc.render.resolution_y} samples={sc.cycles.samples}")
    for i in range(n):
        angle = (2.0 * math.pi) * (i / n)
        pivot.rotation_euler = (0, 0, angle)
        sc.frame_set(i)
        bpy.context.view_layer.update()
        path = frame_dir / f"frame_{i:03d}.webp"
        sc.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        for o in hs:
            uv, vis = hotspot_uv(sc, cam, o)
            track[o.name[3:]]["pts"].append(uv)
            track[o.name[3:]]["vis"].append(vis)
        c, v = hotspot_uv(sc, cam, pivot)
        island_x.append(c[0])
        print(f"  frame {i:03d}/{n-1} -> {path.name}")

    meta = {
        "n": n,
        "w": sc.render.resolution_x,
        "h": sc.render.resolution_y,
        "hotspots": track,
        "islandX": island_x,
    }
    meta_path = out / ("track-preview.json" if args.preview else "track.json")
    meta_path.write_text(json.dumps(meta))
    print("wrote", meta_path)


if __name__ == "__main__":
    main()
