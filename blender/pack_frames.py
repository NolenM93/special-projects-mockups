#!/usr/bin/env python3
"""Pack rendered WebP frames into .bin files and write island-style manifests.

Usage:
  python3 blender/pack_frames.py
  python3 blender/pack_frames.py --src /tmp/sp-render/d --frames 60
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
A_MEDIA = ROOT / "a" / "media"
A_JS = ROOT / "a" / "js"


def pack_set(frames, dest_dir, prefix, first_name):
    dest_dir.mkdir(parents=True, exist_ok=True)
    packs = []
    chunk = 12
    for i in range(0, len(frames), chunk):
        group = frames[i : i + chunk]
        lengths = []
        blob = bytearray()
        for f in group:
            data = f.read_bytes()
            lengths.append(len(data))
            blob.extend(data)
        idx = i // chunk
        name = f"{prefix}-{idx:02d}.bin"
        (dest_dir / name).write_bytes(blob)
        packs.append({"u": f"media/frames/{name}", "first": i, "len": lengths})
        print(f"  {name}  {len(group)} frames  {len(blob)//1024} KB")
    still = dest_dir.parent / first_name
    shutil.copy2(frames[0], still)
    w = h = None
    # still path relative
    return packs, f"media/{first_name}"


def resize_mobile(src_frames, dest_dir, w=800, h=450):
    dest_dir.mkdir(parents=True, exist_ok=True)
    out = []
    for f in src_frames:
        dest = dest_dir / f.name
        subprocess.check_call(
            ["cwebp", "-quiet", "-q", "76", "-resize", str(w), str(h), str(f), "-o", str(dest)]
        )
        out.append(dest)
    return out


def write_track_js(track: dict, dest: Path):
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(
        "// Hotspot positions traced from the orbit frames (fractions of the frame).\n"
        "export const TRACK = "
        + json.dumps(track, separators=(",", ":"))
        + ";\n"
    )


def write_manifest(d_meta, m_meta, dest: Path):
    manifest = {
        "stillHi": d_meta["still"],
        "d": {
            "w": d_meta["w"],
            "h": d_meta["h"],
            "still": d_meta["still"],
            "packs": d_meta["packs"],
        },
        "m": {
            "w": m_meta["w"],
            "h": m_meta["h"],
            "still": d_meta["still"],
            "packs": m_meta["packs"],
        },
    }
    dest.write_text(
        "// Frame packs: each .bin is several WebP frames back to back, lengths listed here.\n"
        "export const MANIFEST = "
        + json.dumps(manifest, separators=(",", ":"))
        + ";\n"
    )


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--src", default="/tmp/sp-render/d")
    p.add_argument("--track", default="/tmp/sp-render/track.json")
    p.add_argument("--skip-mobile", action="store_true")
    args = p.parse_args()

    src = Path(args.src)
    frames = sorted(src.glob("frame_*.webp"))
    if not frames:
        raise SystemExit(f"no frames in {src}")
    print(f"packing {len(frames)} desktop frames")

    frames_dir = A_MEDIA / "frames"
    if frames_dir.exists():
        shutil.rmtree(frames_dir)
    frames_dir.mkdir(parents=True)

    d_packs, d_still = pack_set(frames, frames_dir, "d", "still-1280.webp")
    # also copy a larger still alias
    shutil.copy2(frames[0], A_MEDIA / "still-1280.webp")

    from PIL import Image

    im = Image.open(frames[0])
    dw, dh = im.size

    if args.skip_mobile:
        m_frames = frames
        mw, mh = dw, dh
        m_packs = d_packs
    else:
        tmp_m = Path("/tmp/sp-render/m")
        if tmp_m.exists():
            shutil.rmtree(tmp_m)
        mw, mh = 800, 450
        m_frames = resize_mobile(frames, tmp_m, mw, mh)
        print(f"packing {len(m_frames)} mobile frames")
        m_packs, _ = pack_set(m_frames, frames_dir, "m", "still-800.webp")

    write_manifest(
        {"w": dw, "h": dh, "still": "media/still-1280.webp", "packs": d_packs},
        {"w": mw, "h": mh, "still": "media/still-1280.webp", "packs": m_packs},
        A_MEDIA / "manifest.js",
    )

    track = json.loads(Path(args.track).read_text())
    write_track_js(track, A_JS / "track-data.js")
    print("wrote", A_MEDIA / "manifest.js")
    print("wrote", A_JS / "track-data.js")


if __name__ == "__main__":
    main()
