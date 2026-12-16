#!/usr/bin/env python3
"""Select, crop, and export Rob's real photos for the mockups.

Only A-tagged YouTube frames by default, plus B-tagged frames that are
clearly job-site or finished-work footage (Pier 22, Beachplace, coastal
plaster, last-job interiors). Never C-tagged frames.
Gallery stills from srqwalls.com are his published photography.
"""
from __future__ import annotations

import json
import shutil
from pathlib import Path

from PIL import Image, ImageOps, ImageFilter, ImageStat

SRC = Path("/tmp/sp-extract")
ROOT = Path("/workspace")
OUT_FULL = ROOT / "photos" / "full"
OUT_THUMB = ROOT / "photos" / "thumbs"
OUT_TEX = ROOT / "blender" / "textures"
OUT_CAT = ROOT / "photos" / "catalog.json"

# crop is (left, top, right, bottom) as fractions of width/height.
# None means auto: letterbox trim + default overlay crop for shorts.

YT = "https://www.youtube.com/watch?v="


def item(
    src,
    slug,
    *,
    crop=None,
    overlay="auto",
    group,
    room,
    caption,
    video=None,
    video_title=None,
    confidence="A",
    role=None,
    blender=None,
):
    return {
        "src": src,
        "slug": slug,
        "crop": crop,
        "overlay": overlay,
        "group": group,
        "room": room,
        "caption": caption,
        "video": video,
        "video_title": video_title,
        "confidence": confidence,
        "role": role or [],
        "blender": blender,
    }


# Overlay presets for vertical shorts with CapCut / SRQWALLS text.
TOP_CAP = (0.0, 0.055, 1.0, 0.88)  # drop CapCut + bottom caption
TOP_HEAVY = (0.0, 0.16, 1.0, 0.92)  # heavy top copy block
MID_TEXT = (0.0, 0.08, 1.0, 0.86)
CLEAN = (0.0, 0.02, 1.0, 0.98)

CATALOG = [
    # --- Evolution mural (A) ---
    item(
        "assets/candidates/mural-evolution__z_7Co-d-cOw__t022.jpg",
        "mural-wall-close",
        crop=CLEAN,
        group="ornamental",
        room="plaster",
        caption="Grey and silver marbled mural wall, in progress.",
        video=YT + "z_7Co-d-cOw",
        video_title="Evolution",
        role=["hero-alt", "gallery", "texture-wall"],
        blender="wall_mural.jpg",
    ),
    item(
        "assets/candidates/mural-evolution__z_7Co-d-cOw__t036.jpg",
        "mural-crew-scaffold",
        crop=CLEAN,
        group="ornamental",
        room="plaster",
        caption="Hand finishing the Evolution mural from scaffold.",
        video=YT + "z_7Co-d-cOw",
        video_title="Evolution",
        role=["gallery", "process", "about"],
        blender="frame_mural.jpg",
    ),
    item(
        "assets/candidates/mural-evolution__z_7Co-d-cOw__t046.jpg",
        "mural-wall-span",
        crop=CLEAN,
        group="ornamental",
        room="plaster",
        caption="The mural wall as it grows across the corridor.",
        video=YT + "z_7Co-d-cOw",
        video_title="Evolution",
        role=["gallery"],
    ),
    item(
        "assets/candidates/mural-evolution-magic__JG6T0JE7ZTU__t010.jpg",
        "mural-finished-close",
        crop=CLEAN,
        group="ornamental",
        room="plaster",
        caption="Finished mural surface, grey and silver marble.",
        video=YT + "JG6T0JE7ZTU",
        video_title="Evolution magic",
        role=["gallery", "textures"],
        blender="tex_mural_finish.jpg",
    ),
    item(
        "assets/candidates/mural-evolution-magic__JG6T0JE7ZTU__t018.jpg",
        "mural-corridor",
        crop=CLEAN,
        group="ornamental",
        room="plaster",
        caption="Finished corridor after the mural wall.",
        video=YT + "JG6T0JE7ZTU",
        video_title="Evolution magic",
        role=["gallery", "hero-b-alt"],
    ),
    item(
        "assets/candidates/mural-evolution-magic__JG6T0JE7ZTU__t003.jpg",
        "mural-corridor-entry",
        crop=CLEAN,
        group="ornamental",
        room="plaster",
        caption="Corridor with the finished mural wall.",
        video=YT + "JG6T0JE7ZTU",
        video_title="Evolution magic",
        role=["gallery"],
    ),
    # --- Ornamental plaster residential (A) ---
    item(
        "assets/candidates/ornamental-plaster-residential__tA-5BLaAw-Q__t022.jpg",
        "ornamental-fireplace",
        crop=CLEAN,
        group="ornamental",
        room="plaster",
        caption="Ornamental plaster at a St. Petersburg residence, fireplace wall.",
        video=YT + "tA-5BLaAw-Q",
        video_title="Ornamental Plastering at a home in St. Petersburg, FL",
        role=["gallery"],
        blender="wall_ornamental.jpg",
    ),
    item(
        "assets/candidates/ornamental-plaster-residential__tA-5BLaAw-Q__t006.jpg",
        "ornamental-kitchen",
        crop=CLEAN,
        group="ornamental",
        room="plaster",
        caption="Residential ornamental plaster, kitchen volume.",
        video=YT + "tA-5BLaAw-Q",
        video_title="Ornamental Plastering at a home in St. Petersburg, FL",
        role=["gallery"],
    ),
    item(
        "assets/candidates/ornamental-plaster-residential__tA-5BLaAw-Q__t038.jpg",
        "ornamental-volume",
        crop=CLEAN,
        group="ornamental",
        room="plaster",
        caption="Tall plaster walls and architectural detailing.",
        video=YT + "tA-5BLaAw-Q",
        video_title="Ornamental Plastering at a home in St. Petersburg, FL",
        role=["gallery"],
    ),
    # --- Venetian / liquid marble / textures (A) ---
    item(
        "assets/candidates/authentic-venetian__tEaWLtvwtW4__t014.jpg",
        "venetian-close",
        crop=TOP_CAP,
        group="textures",
        room="textures",
        caption="Authentic Venetian plaster, close surface.",
        video=YT + "tEaWLtvwtW4",
        video_title="AUTHENTIC VENETIAN PLASTER DONE RIGHT!",
        role=["textures", "gallery"],
        blender="tex_venetian.jpg",
    ),
    item(
        "assets/candidates/authentic-venetian__tEaWLtvwtW4__t019.jpg",
        "venetian-sheen",
        crop=TOP_CAP,
        group="textures",
        room="textures",
        caption="Polished Venetian plaster sheen.",
        video=YT + "tEaWLtvwtW4",
        video_title="AUTHENTIC VENETIAN PLASTER DONE RIGHT!",
        role=["textures", "gallery"],
    ),
    item(
        "assets/candidates/polished-venetian__1VxLJmszmi8__t007.jpg",
        "polished-sample",
        crop=TOP_CAP,
        group="textures",
        room="textures",
        caption="Polished Venetian plaster sample on the wall.",
        video=YT + "1VxLJmszmi8",
        video_title="POLISHED VENETIAN PLASTER AT ITS BEST!!",
        role=["textures", "gallery"],
        blender="tex_polished.jpg",
    ),
    item(
        "assets/candidates/liquid-marble__PSGdygkpwg8__t003.jpg",
        "liquid-marble-surface",
        crop=MID_TEXT,
        group="textures",
        room="textures",
        caption="Liquid marble finish under polish.",
        video=YT + "PSGdygkpwg8",
        video_title="LIQUID MARBLE",
        role=["textures", "gallery"],
        blender="tex_marble.jpg",
    ),
    item(
        "assets/candidates/liquid-marble__PSGdygkpwg8__t011.jpg",
        "liquid-marble-polish",
        crop=MID_TEXT,
        group="textures",
        room="textures",
        caption="Polishing a liquid marble surface.",
        video=YT + "PSGdygkpwg8",
        video_title="LIQUID MARBLE",
        role=["textures", "gallery", "process"],
    ),
    item(
        "assets/candidates/ocean-walls__UlTMxDssXNc__t005.jpg",
        "ocean-stucco",
        crop=TOP_CAP,
        group="textures",
        room="textures",
        caption="Ocean Walls stucco texture close-up.",
        video=YT + "UlTMxDssXNc",
        video_title="Ocean Walls",
        role=["textures", "gallery"],
        blender="tex_ocean.jpg",
    ),
    item(
        "assets/candidates/sandpaper-to-rico-suave__EwBTlbNdYcE__t012.jpg",
        "plaster-close-sand",
        crop=TOP_CAP,
        group="textures",
        room="textures",
        caption="Plaster texture close-up, from sandpaper to finish.",
        video=YT + "EwBTlbNdYcE",
        video_title="From sandpaper to Rico Suave",
        role=["textures", "gallery"],
    ),
    # --- Restoration / structure (A) ---
    item(
        "assets/candidates/historical-restoration__rOM2Q-tclM4__t005.jpg",
        "woolworth-timber",
        crop=TOP_HEAVY,
        group="restoration",
        room="restoration",
        caption="F.W. Woolworth building, Clearwater. Exposed timber and historical restoration in progress.",
        video=YT + "rOM2Q-tclM4",
        video_title="HISTORICAL RESTORATION",
        role=["gallery", "process"],
        blender="wall_restoration.jpg",
    ),
    item(
        "assets/candidates/historical-restoration__rOM2Q-tclM4__t002.jpg",
        "woolworth-shell",
        crop=TOP_HEAVY,
        group="restoration",
        room="restoration",
        caption="Historical restoration shell, timber ceiling and open floor.",
        video=YT + "rOM2Q-tclM4",
        video_title="HISTORICAL RESTORATION",
        role=["gallery", "process"],
    ),
    item(
        "assets/candidates/clearwater-framing__wa0wZ-RBwxs__t003.jpg",
        "clearwater-studs",
        crop=TOP_CAP,
        group="restoration",
        room="restoration",
        caption="Metal stud framing in progress, Clearwater.",
        video=YT + "wa0wZ-RBwxs",
        video_title="Clearwater framing",
        role=["gallery", "process"],
        blender="wall_framing.jpg",
    ),
    item(
        "assets/candidates/clearwater-framing__wa0wZ-RBwxs__t009.jpg",
        "clearwater-framing-run",
        crop=TOP_CAP,
        group="restoration",
        room="restoration",
        caption="Metal framing run before drywall.",
        video=YT + "wa0wZ-RBwxs",
        video_title="Clearwater framing",
        role=["gallery", "process"],
    ),
    item(
        "assets/candidates/cowboy-up__koLeIySIzys__t003.jpg",
        "theming-framing",
        crop=TOP_CAP,
        group="theming",
        room="theming",
        caption="Framing a themed interior, in progress.",
        video=YT + "koLeIySIzys",
        video_title="Cowboy Up",
        role=["gallery", "process"],
    ),
    item(
        "assets/candidates/cowboy-up__koLeIySIzys__t006.jpg",
        "theming-framing-2",
        crop=TOP_CAP,
        group="theming",
        room="theming",
        caption="Theming build-out at the framing stage.",
        video=YT + "koLeIySIzys",
        video_title="Cowboy Up",
        role=["gallery", "process"],
    ),
    item(
        "assets/candidates/how-you-finish__qTs2LYuuIDI__t014.jpg",
        "coffered-ceiling",
        crop=TOP_HEAVY,
        group="restoration",
        room="residential",
        caption="Coffered and curved ceiling in progress. It is not how you start, it is how you finish.",
        video=YT + "qTs2LYuuIDI",
        video_title="It's not how you start it's how you finish",
        role=["gallery", "process"],
        blender="wall_coffers.jpg",
    ),
    item(
        "assets/candidates/how-you-finish__qTs2LYuuIDI__t009.jpg",
        "coffered-ceiling-2",
        crop=TOP_HEAVY,
        group="restoration",
        room="residential",
        caption="Architectural ceiling detailing before the finish.",
        video=YT + "qTs2LYuuIDI",
        video_title="It's not how you start it's how you finish",
        role=["gallery", "process"],
    ),
    item(
        "assets/candidates/sandpaper-to-rico-suave__EwBTlbNdYcE__t020.jpg",
        "stilts-finish",
        crop=TOP_CAP,
        group="restoration",
        room="textures",
        caption="Level 5 finishing on stilts.",
        video=YT + "EwBTlbNdYcE",
        video_title="From sandpaper to Rico Suave",
        role=["gallery", "process"],
    ),
    # --- Luxury residential / lobby (A) ---
    item(
        "assets/candidates/lobby-curved-stair-2026__6cGX6MVdC7g__t005.jpg",
        "lobby-slat-wall",
        crop=(0.0, 0.0, 1.0, 0.92),
        group="residential",
        room="residential",
        caption="Lobby feature wall with wood slats and plaster, in progress.",
        video=YT + "6cGX6MVdC7g",
        video_title="Curved stair lobby 2026",
        role=["gallery"],
        blender="wall_lobby.jpg",
    ),
    item(
        "assets/candidates/lobby-curved-stair-2026__6cGX6MVdC7g__t012.jpg",
        "lobby-scaffold",
        crop=(0.0, 0.0, 1.0, 0.94),
        group="residential",
        room="residential",
        caption="Scaffold in a plastered lobby volume.",
        video=YT + "6cGX6MVdC7g",
        video_title="Curved stair lobby 2026",
        role=["gallery", "process"],
    ),
    item(
        "assets/candidates/lobby-curved-stair-2026__6cGX6MVdC7g__t020.jpg",
        "lobby-plaster",
        crop=(0.0, 0.0, 1.0, 0.94),
        group="residential",
        room="residential",
        caption="Plaster walls in a curved-stair lobby.",
        video=YT + "6cGX6MVdC7g",
        video_title="Curved stair lobby 2026",
        role=["gallery"],
    ),
    item(
        "assets/candidates/lobby-curved-stair-2026__6cGX6MVdC7g__t020.jpg",
        "lobby-stair",
        crop=(0.0, 0.34, 1.0, 0.96),
        group="residential",
        room="residential",
        caption="Curved stair during ornamental plaster in a lobby volume.",
        video=YT + "6cGX6MVdC7g",
        video_title="Curved stair lobby 2026",
        role=["gallery", "stairs"],
    ),
    item(
        "assets/candidates/longboat-condo-2017__diwl8ZqSLq8__t015.jpg",
        "rob-longboat",
        crop=None,
        overlay="letterbox",
        group="about",
        room="residential",
        caption="Rob on a Longboat Key condo remodel, 2017.",
        video=YT + "diwl8ZqSLq8",
        video_title="Summer 2017 Condo Remodel Longboat Key",
        role=["about"],
    ),
    item(
        "assets/candidates/longboat-condo-2017__diwl8ZqSLq8__t005.jpg",
        "longboat-plaster-wall",
        crop=None,
        overlay="letterbox",
        group="residential",
        room="residential",
        caption="Tall plaster wall, Longboat Key condo remodel.",
        video=YT + "diwl8ZqSLq8",
        video_title="Summer 2017 Condo Remodel Longboat Key",
        role=["gallery"],
    ),
    # --- Theming: Pier 22 (B, clearly his published job) ---
    item(
        "assets/candidates/pier22-remodel__hG0CXToYSYs__t014.jpg",
        "pier22-waterfront",
        crop=(0.0, 0.22, 1.0, 0.96),
        group="theming",
        room="theming",
        caption="Pier 22, Bradenton. Theming: interior remodel looking to the water.",
        video=YT + "hG0CXToYSYs",
        video_title="Pier 22 remodel",
        confidence="B",
        role=["gallery", "hero-theming"],
        blender="wall_theming.jpg",
    ),
    item(
        "assets/candidates/pier22-remodel__hG0CXToYSYs__t026.jpg",
        "pier22-arches",
        crop=(0.0, 0.22, 1.0, 0.96),
        group="theming",
        room="theming",
        caption="Pier 22 dining room with arched openings and decorative stucco columns.",
        video=YT + "hG0CXToYSYs",
        video_title="Pier 22 remodel",
        confidence="B",
        role=["gallery"],
        blender="frame_theming.jpg",
    ),
    item(
        "assets/candidates/pier22-remodel__hG0CXToYSYs__t008.jpg",
        "pier22-interior",
        crop=(0.0, 0.22, 1.0, 0.96),
        group="theming",
        room="theming",
        caption="Pier 22 restaurant interior after themed remodel.",
        video=YT + "hG0CXToYSYs",
        video_title="Pier 22 remodel",
        confidence="B",
        role=["gallery"],
    ),
    item(
        "assets/candidates/pier22-remodel__hG0CXToYSYs__t032.jpg",
        "pier22-booths",
        crop=(0.0, 0.22, 1.0, 0.96),
        group="theming",
        room="theming",
        caption="Themed dining, Pier 22, Bradenton.",
        video=YT + "hG0CXToYSYs",
        video_title="Pier 22 remodel",
        confidence="B",
        role=["gallery"],
    ),
    item(
        "assets/candidates/pier22__RzI_v9Om8dw__t035.jpg",
        "pier22-build",
        crop=TOP_CAP,
        group="theming",
        room="theming",
        caption="Pier 22, Bradenton. Framing and decorative themed stucco.",
        video=YT + "RzI_v9Om8dw",
        video_title="Pier 22, Bradenton FL",
        confidence="B",
        role=["gallery", "process"],
    ),
    item(
        "assets/candidates/pier22__RzI_v9Om8dw__t020.jpg",
        "pier22-exterior",
        crop=TOP_CAP,
        group="theming",
        room="theming",
        caption="Pier 22 exterior during themed build-out.",
        video=YT + "RzI_v9Om8dw",
        video_title="Pier 22, Bradenton FL",
        confidence="B",
        role=["gallery"],
    ),
    # --- B frames: clearly finished interiors from his channel ---
    item(
        "assets/candidates/coastal-elegant-plaster__PB-cQRUZG3Q__t014.jpg",
        "coastal-plaster-lobby",
        crop=TOP_CAP,
        group="residential",
        room="residential",
        caption="Coastal elegant plaster panels.",
        video=YT + "PB-cQRUZG3Q",
        video_title="Coastal Elegant Plaster",
        confidence="B",
        role=["gallery"],
    ),
    item(
        "assets/candidates/coastal-elegant-plaster__PB-cQRUZG3Q__t019.jpg",
        "coastal-plaster-light",
        crop=TOP_CAP,
        group="residential",
        room="residential",
        caption="Light plaster wall panels in a lobby volume.",
        video=YT + "PB-cQRUZG3Q",
        video_title="Coastal Elegant Plaster",
        confidence="B",
        role=["gallery"],
    ),
    item(
        "assets/candidates/beachplace-502__hM3KgEv8tMc__t030.jpg",
        "beachplace-interior",
        crop=None,
        overlay="letterbox",
        group="residential",
        room="residential",
        caption="Coastal residence interior, Beachplace 502.",
        video=YT + "hM3KgEv8tMc",
        video_title="Beachplace 502",
        confidence="B",
        role=["gallery"],
    ),
    item(
        "assets/candidates/beachplace-502__hM3KgEv8tMc__t050.jpg",
        "beachplace-room",
        crop=None,
        overlay="letterbox",
        group="residential",
        room="residential",
        caption="Beachplace 502 living volume.",
        video=YT + "hM3KgEv8tMc",
        video_title="Beachplace 502",
        confidence="B",
        role=["gallery"],
    ),
    item(
        "assets/candidates/last-job__UhrgYVGAqIA__t014.jpg",
        "last-job-bedroom",
        crop=TOP_CAP,
        group="residential",
        room="residential",
        caption="Finished bedroom with wood accent wall.",
        video=YT + "UhrgYVGAqIA",
        video_title="YOU ARE ONLY AS GOOD AS YOUR LAST JOB!",
        confidence="B",
        role=["gallery"],
    ),
    item(
        "assets/candidates/we-love-what-we-do__BF0Jgmw5Usg__t015.jpg",
        "feature-bath",
        crop=TOP_CAP,
        group="residential",
        room="residential",
        caption="Finished bath and decorative feature wall.",
        video=YT + "BF0Jgmw5Usg",
        video_title="WE LOVE WHAT WE DO",
        confidence="B",
        role=["gallery"],
    ),
    # --- srqwalls.com gallery (published photography) ---
    item(
        "research/srq-gallery-images/luxuryresidential020.jpg",
        "mica-curved-lobby",
        crop=None,
        overlay="letterbox",
        group="residential",
        room="residential",
        caption="Curved lobby walls in mica-infused plaster.",
        role=["hero-b", "gallery", "flythrough-poster"],
        blender="wall_residential.jpg",
    ),
    item(
        "research/srq-gallery-images/luxuryresidential018.jpg",
        "mica-seating",
        crop=None,
        overlay="letterbox",
        group="residential",
        room="residential",
        caption="Mica plaster in a curved seating alcove.",
        role=["gallery"],
        blender="frame_residential.jpg",
    ),
    item(
        "research/srq-gallery-images/luxuryresidential008.jpg",
        "mica-art-wall",
        crop=None,
        overlay="letterbox",
        group="residential",
        room="residential",
        caption="Mica-infused plaster wall with art.",
        role=["gallery"],
    ),
    item(
        "research/srq-gallery-images/luxuryresidential005.jpg",
        "wood-ceiling-hall",
        crop=None,
        overlay="letterbox",
        group="residential",
        room="residential",
        caption="Signature wood ceiling and mica plaster hall.",
        role=["gallery"],
    ),
    item(
        "research/srq-gallery-images/luxuryresidential010.jpg",
        "wood-ceiling-detail",
        crop=None,
        overlay="letterbox",
        group="residential",
        room="residential",
        caption="Diagonal wood ceiling.",
        role=["gallery"],
    ),
    item(
        "research/srq-gallery-images/luxuryresidential015.jpg",
        "wood-bath",
        crop=None,
        overlay="letterbox",
        group="residential",
        room="residential",
        caption="Wood walls and decorative finish in a bath.",
        role=["gallery"],
    ),
    item(
        "research/srq-gallery-images/luxuryresidential016.jpg",
        "condo-towers",
        crop=None,
        overlay="letterbox",
        group="residential",
        room="residential",
        caption="Condo public-space work on Florida's west coast.",
        role=["gallery"],
    ),
    item(
        "research/srq-gallery-images/texture022.jpg",
        "tex-turquoise",
        crop=None,
        overlay="letterbox",
        group="textures",
        room="textures",
        caption="Polished turquoise plaster.",
        role=["textures", "gallery"],
        blender="tex_turquoise.jpg",
    ),
    item(
        "research/srq-gallery-images/texture023.jpg",
        "tex-mica-speckle",
        crop=None,
        overlay="letterbox",
        group="textures",
        room="textures",
        caption="Mica-infused stone plaster.",
        role=["textures", "gallery"],
        blender="tex_mica.jpg",
    ),
    item(
        "research/srq-gallery-images/references001.jpg",
        "tex-blue-mica",
        crop=None,
        overlay="none",
        group="textures",
        room="textures",
        caption="Blue plaster with shaved mica.",
        role=["textures", "gallery"],
        blender="tex_blue.jpg",
    ),
    item(
        "research/srq-gallery-images/references002.jpg",
        "tex-gold-mica",
        crop=None,
        overlay="none",
        group="textures",
        room="textures",
        caption="Gold metallic plaster close-up.",
        role=["textures", "gallery"],
        blender="tex_gold.jpg",
    ),
    item(
        "research/srq-gallery-images/references003.jpg",
        "tex-silver-mica",
        crop=None,
        overlay="none",
        group="textures",
        room="textures",
        caption="Silver metallic plaster close-up.",
        role=["textures", "gallery"],
    ),
    item(
        "research/srq-gallery-images/references004.jpg",
        "tex-stone-plaster",
        crop=None,
        overlay="none",
        group="textures",
        room="textures",
        caption="Pulverized stone plaster close-up.",
        role=["textures", "gallery"],
    ),
    item(
        "research/srq-gallery-images/commercial006.jpg",
        "restaurant-plaster-progress",
        crop=None,
        overlay="letterbox",
        group="theming",
        room="theming",
        caption="Restaurant plaster walls during a remodel.",
        role=["gallery", "process"],
    ),
    item(
        "research/srq-gallery-images/commercial001.jpg",
        "commercial-lounge",
        crop=None,
        overlay="letterbox",
        group="theming",
        room="theming",
        caption="Commercial interior, educational facility lounge.",
        role=["gallery"],
    ),
    item(
        "research/srq-gallery-images/commercial003.jpg",
        "commercial-corridor",
        crop=None,
        overlay="letterbox",
        group="theming",
        room="theming",
        caption="Commercial corridor finishes.",
        role=["gallery"],
    ),
    item(
        "research/srq-gallery-images/commercial010.jpg",
        "commercial-showroom",
        crop=None,
        overlay="letterbox",
        group="theming",
        room="theming",
        caption="Showroom walls in a commercial interior.",
        role=["gallery"],
    ),
    item(
        "research/srq-gallery-images/luxuryresidential012.jpg",
        "res-living",
        crop=None,
        overlay="letterbox",
        group="residential",
        room="residential",
        caption="Luxury residential interior finishes.",
        role=["gallery"],
    ),
    item(
        "research/srq-gallery-images/luxuryresidential021.jpg",
        "res-curved-2",
        crop=None,
        overlay="letterbox",
        group="residential",
        room="residential",
        caption="Curved plaster walls in a condo public space.",
        role=["gallery"],
    ),
    item(
        "research/srq-gallery-images/luxuryresidential024.jpg",
        "res-evening",
        crop=None,
        overlay="letterbox",
        group="residential",
        room="residential",
        caption="Finished residential volume.",
        role=["gallery"],
    ),
]


def trim_letterbox(im: Image.Image, thresh: int = 18) -> Image.Image:
    """Crop near-black (or near-grey empty) bars from edges."""
    rgb = im.convert("RGB")
    w, h = rgb.size
    px = rgb.load()

    def row_dark(y):
        s = 0
        step = max(1, w // 80)
        n = 0
        for x in range(0, w, step):
            r, g, b = px[x, y]
            s += r + g + b
            n += 1
        return (s / (n * 3)) < thresh

    def col_dark(x):
        s = 0
        step = max(1, h // 80)
        n = 0
        for y in range(0, h, step):
            r, g, b = px[x, y]
            s += r + g + b
            n += 1
        return (s / (n * 3)) < thresh

    top = 0
    while top < h * 0.35 and row_dark(top):
        top += 1
    bot = h - 1
    while bot > h * 0.65 and row_dark(bot):
        bot -= 1
    left = 0
    while left < w * 0.35 and col_dark(left):
        left += 1
    right = w - 1
    while right > w * 0.65 and col_dark(right):
        right -= 1
    if right - left < w * 0.4 or bot - top < h * 0.4:
        return im
    pad = 2
    box = (
        max(0, left - pad),
        max(0, top - pad),
        min(w, right + 1 + pad),
        min(h, bot + 1 + pad),
    )
    if box == (0, 0, w, h):
        return im
    return im.crop(box)


def apply_frac_crop(im: Image.Image, crop) -> Image.Image:
    w, h = im.size
    l, t, r, b = crop
    return im.crop((int(l * w), int(t * h), int(r * w), int(b * h)))


def save_webp(im: Image.Image, path: Path, max_side: int, quality: int) -> None:
    im = im.convert("RGB")
    w, h = im.size
    scale = min(1.0, max_side / max(w, h))
    if scale < 1:
        im = im.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, "WEBP", quality=quality, method=6)


def save_jpg(im: Image.Image, path: Path, max_side: int) -> None:
    im = im.convert("RGB")
    w, h = im.size
    scale = min(1.0, max_side / max(w, h))
    if scale < 1:
        im = im.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, "JPEG", quality=88, optimize=True)


def process_one(entry: dict) -> dict:
    src = SRC / entry["src"]
    if not src.exists():
        raise FileNotFoundError(src)
    im = Image.open(src)
    im = ImageOps.exif_transpose(im)

    overlay = entry.get("overlay") or "auto"
    if overlay in ("auto", "letterbox"):
        im = trim_letterbox(im)
    if entry.get("crop"):
        im = apply_frac_crop(im, entry["crop"])
    elif overlay == "auto" and im.size[1] > im.size[0] * 1.2:
        im = apply_frac_crop(im, TOP_CAP)

    full = OUT_FULL / f"{entry['slug']}.webp"
    thumb = OUT_THUMB / f"{entry['slug']}.webp"
    save_webp(im, full, 1400, 82)
    save_webp(im, thumb, 640, 72)

    blender_name = entry.get("blender")
    if blender_name:
        save_jpg(im, OUT_TEX / blender_name, 1024)

    w, h = im.size
    return {
        "slug": entry["slug"],
        "src_full": f"photos/full/{entry['slug']}.webp",
        "src_thumb": f"photos/thumbs/{entry['slug']}.webp",
        "width": w,
        "height": h,
        "group": entry["group"],
        "room": entry["room"],
        "caption": entry["caption"],
        "video": entry.get("video"),
        "video_title": entry.get("video_title"),
        "confidence": entry["confidence"],
        "role": entry["role"],
        "blender": blender_name,
        "source_file": entry["src"],
    }


def main():
    for d in (OUT_FULL, OUT_THUMB, OUT_TEX):
        d.mkdir(parents=True, exist_ok=True)
    out = []
    for entry in CATALOG:
        rec = process_one(entry)
        out.append(rec)
        print(f"ok {rec['slug']:28} {rec['width']}x{rec['height']} {rec['confidence']} {rec['group']}")
    OUT_CAT.write_text(json.dumps(out, indent=2))
    print(f"wrote {len(out)} photos -> {OUT_CAT}")


if __name__ == "__main__":
    main()
