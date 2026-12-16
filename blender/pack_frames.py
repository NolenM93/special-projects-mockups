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


def pack_set(frames, dest_dir, prefix, first_name, chunk=6):
    dest_dir.mkdir(parents=True, exist_ok=True)
    packs = []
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


def resize_mobile(src_frames, dest_dir, w=1280, h=720, quality=80):
    dest_dir.mkdir(parents=True, exist_ok=True)
    out = []
    for f in src_frames:
        dest = dest_dir / f.name
        subprocess.check_call(
            [
                "cwebp",
                "-quiet",
                "-q",
                str(quality),
                "-sharp_yuv",
                "-resize",
                str(w),
                str(h),
                str(f),
                "-o",
                str(dest),
            ]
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
        "stillHi": d_meta.get("stillHi") or d_meta["still"],
        "d": {
            "w": d_meta["w"],
            "h": d_meta["h"],
            "still": d_meta["still"],
            "packs": d_meta["packs"],
        },
        "m": {
            "w": m_meta["w"],
            "h": m_meta["h"],
            "still": m_meta["still"],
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
    p.add_argument("--mobile-width", type=int, default=1280)
    p.add_argument("--mobile-height", type=int, default=720)
    p.add_argument("--mobile-quality", type=int, default=80)
    p.add_argument("--chunk", type=int, default=6)
    p.add_argument("--still-hi", default="")
    args = p.parse_args()
    if args.chunk < 1:
        raise SystemExit("--chunk must be a positive integer")

    src = Path(args.src)
    frames = sorted(src.glob("frame_*.webp"))
    if not frames:
        raise SystemExit(f"no frames in {src}")
    print(f"packing {len(frames)} desktop frames")

    frames_dir = A_MEDIA / "frames"
    if frames_dir.exists():
        shutil.rmtree(frames_dir)
    frames_dir.mkdir(parents=True)

    d_packs, d_still_hi = pack_set(frames, frames_dir, "d", "still-1920.webp", chunk=args.chunk)
    shutil.copy2(frames[0], A_MEDIA / "still-1920.webp")
    still_1600 = A_MEDIA / "still-1600.webp"
    subprocess.check_call(
        [
            "cwebp",
            "-quiet",
            "-q",
            "90",
            "-m",
            "6",
            "-sharp_yuv",
            "-resize",
            "1600",
            "900",
            str(frames[0]),
            "-o",
            str(still_1600),
        ]
    )
    d_still = "media/still-1600.webp"
    still_hi = args.still_hi or d_still_hi
    if args.still_hi:
        src_hi = Path(args.still_hi)
        if src_hi.exists() and src_hi.suffix.lower() == ".webp":
            dest_hi = A_MEDIA / src_hi.name
            if src_hi.resolve() != dest_hi.resolve():
                shutil.copy2(src_hi, dest_hi)
            still_hi = f"media/{dest_hi.name}"

    from PIL import Image

    im = Image.open(frames[0])
    dw, dh = im.size
    d_bytes = sum(sum(pack["len"]) for pack in d_packs)
    print(f"  desktop {dw}x{dh}  {d_bytes/1024:.0f} KB total")

    if args.skip_mobile:
        m_frames = frames
        mw, mh = dw, dh
        m_packs = d_packs
        m_still = d_still
    else:
        tmp_m = Path("/tmp/sp-render/m")
        if tmp_m.exists():
            shutil.rmtree(tmp_m)
        mw, mh = args.mobile_width, args.mobile_height
        m_frames = resize_mobile(frames, tmp_m, mw, mh, args.mobile_quality)
        print(f"packing {len(m_frames)} mobile frames")
        m_packs, m_still = pack_set(m_frames, frames_dir, "m", "still-1280.webp", chunk=args.chunk)
        m_bytes = sum(sum(pack["len"]) for pack in m_packs)
        print(f"  mobile {mw}x{mh}  {m_bytes/1024:.0f} KB total")

    write_manifest(
        {"w": dw, "h": dh, "still": d_still, "stillHi": still_hi, "packs": d_packs},
        {"w": mw, "h": mh, "still": m_still, "packs": m_packs},
        A_MEDIA / "manifest.js",
    )

    track = json.loads(Path(args.track).read_text())
    write_track_js(track, A_JS / "track-data.js")
    print("wrote", A_MEDIA / "manifest.js")
    print("wrote", A_JS / "track-data.js")


if __name__ == "__main__":
    main()
