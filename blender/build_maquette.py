#!/usr/bin/env python3
"""Build the Special Projects daylight coastal architectural maquette.

Run inside Blender:
  blender --background --python blender/build_maquette.py

Five cutaway rooms on a sand and stone plinth, Rob's real photos as interior
finishes, warm sun and sea-haze lighting, orbit camera.
"""
from __future__ import annotations

import math
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parent.parent
TEX = ROOT / "blender" / "textures"
BLEND = ROOT / "blender" / "maquette.blend"

# Room ids must match hotspot ids in the web player.
ROOMS = [
    {
        "id": "theming",
        "label": "Theming",
        "mood": "lounge",
        "angle": math.radians(18),
        "radius": 0.42,
        "wall": "wall_theming.jpg",
        "frame": "frame_theming.jpg",
        "side": "tex_gold.jpg",
        "floor": (0.42, 0.32, 0.24, 1),
    },
    {
        "id": "plaster",
        "label": "Ornamental Plaster",
        "mood": "venetian",
        "angle": math.radians(90),
        "radius": 0.44,
        "wall": "wall_mural.jpg",
        "frame": "frame_mural.jpg",
        "side": "tex_venetian.jpg",
        "floor": (0.62, 0.58, 0.52, 1),
    },
    {
        "id": "restoration",
        "label": "Restoration",
        "mood": "shell",
        "angle": math.radians(162),
        "radius": 0.42,
        "wall": "wall_restoration.jpg",
        "frame": "wall_framing.jpg",
        "side": "wall_framing.jpg",
        "floor": (0.50, 0.42, 0.32, 1),
    },
    {
        "id": "residential",
        "label": "Luxury Residential",
        "mood": "coastal",
        "angle": math.radians(234),
        "radius": 0.43,
        "wall": "wall_residential.jpg",
        "frame": "frame_residential.jpg",
        "side": "tex_mica.jpg",
        "floor": (0.70, 0.66, 0.58, 1),
    },
    {
        "id": "textures",
        "label": "Textures",
        "mood": "library",
        "angle": math.radians(306),
        "radius": 0.40,
        "wall": "tex_turquoise.jpg",
        "frame": "tex_marble.jpg",
        "side": "tex_blue.jpg",
        "floor": (0.36, 0.40, 0.42, 1),
    },
]


def clear():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.lights, bpy.data.cameras, bpy.data.curves):
        for b in list(block):
            block.remove(b)


def smooth(ob):
    for p in ob.data.polygons:
        p.use_smooth = True


def link(ob, col):
    col.objects.link(ob)
    if ob.name in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.unlink(ob)
    return ob


def principled(name, **kw):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    mapping = {
        "base_color": "Base Color",
        "metallic": "Metallic",
        "roughness": "Roughness",
        "specular": "Specular IOR Level",
        "ior": "IOR",
        "alpha": "Alpha",
        "emission": "Emission Color",
        "emission_strength": "Emission Strength",
        "coat": "Coat Weight",
        "coat_roughness": "Coat Roughness",
    }
    for k, v in kw.items():
        sock = mapping.get(k, k)
        if sock in bsdf.inputs:
            bsdf.inputs[sock].default_value = v
    return mat


def photo_mat(name, path, emit=0.06, rough=0.38, coat=0.22, coat_rough=0.18, spec=0.45, metal=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(str(path), check_existing=True)
    img.colorspace_settings.name = "sRGB"
    tex.image = img
    tex.location = (-400, 0)
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Specular IOR Level"].default_value = spec
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Emission Strength"].default_value = emit
    bsdf.inputs["Coat Weight"].default_value = coat
    bsdf.inputs["Coat Roughness"].default_value = coat_rough
    return mat


def gold():
    return principled(
        "GoldLeaf",
        base_color=(0.72, 0.52, 0.22, 1),
        metallic=1.0,
        roughness=0.28,
        specular=0.6,
        coat=0.22,
        coat_roughness=0.18,
    )


def black_stone():
    return principled(
        "Limestone",
        base_color=(0.38, 0.34, 0.28, 1),
        metallic=0.02,
        roughness=0.58,
        specular=0.32,
        coat=0.06,
        coat_roughness=0.4,
    )


def plaster(color=(0.72, 0.66, 0.56, 1), rough=0.48):
    return principled(
        "Plaster",
        base_color=color,
        metallic=0.0,
        roughness=rough,
        specular=0.4,
        coat=0.2,
        coat_roughness=0.22,
    )


def bronze():
    return principled(
        "BronzeLeaf",
        base_color=(0.12, 0.16, 0.10, 1),
        metallic=0.55,
        roughness=0.38,
    )


def add_box(col, name, size, loc, rot=(0, 0, 0), mat=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    ob = bpy.context.object
    ob.name = name
    ob.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if mat:
        ob.data.materials.append(mat)
    smooth(ob)
    return link(ob, col)


def add_cyl(col, name, r, depth, loc, rot=(0, 0, 0), mat=None, segs=48):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, rotation=rot, vertices=segs)
    ob = bpy.context.object
    ob.name = name
    if mat:
        ob.data.materials.append(mat)
    smooth(ob)
    return link(ob, col)


def add_plane(col, name, size, loc, rot, mat):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot)
    ob = bpy.context.object
    ob.name = name
    ob.scale = (size[0], size[1], 1)
    bpy.ops.object.transform_apply(scale=True)
    ob.data.materials.append(mat)
    return link(ob, col)


def add_uv_sphere(col, name, r, loc, mat, segs=24):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=segs, ring_count=12)
    ob = bpy.context.object
    ob.name = name
    if mat:
        ob.data.materials.append(mat)
    smooth(ob)
    return link(ob, col)


def empty(name, loc, col):
    bpy.ops.object.empty_add(type="SPHERE", location=loc, radius=0.02)
    ob = bpy.context.object
    ob.name = name
    return link(ob, col)


def add_point(col, name, loc, energy, color, size=0.03):
    bpy.ops.object.light_add(type="POINT", location=loc)
    lamp = bpy.context.object
    lamp.name = name
    lamp.data.energy = energy
    lamp.data.color = color
    lamp.data.shadow_soft_size = size
    return link(lamp, col)


def add_spot(name, loc, rot, energy, color, size_rad, blend=0.35, soft=0.12):
    bpy.ops.object.light_add(type="SPOT", location=loc, rotation=rot)
    lamp = bpy.context.object
    lamp.name = name
    lamp.data.energy = energy
    lamp.data.color = color
    lamp.data.spot_size = size_rad
    lamp.data.spot_blend = blend
    lamp.data.shadow_soft_size = soft
    return lamp


def make_plinth(col, g, stone):
    add_cyl(col, "Plinth", 0.80, 0.13, (0, 0, 0.065), mat=stone, segs=72)
    add_cyl(col, "PlinthGoldRim", 0.808, 0.014, (0, 0, 0.128), mat=g, segs=72)
    add_cyl(col, "PlinthGoldWaist", 0.804, 0.006, (0, 0, 0.065), mat=g, segs=72)
    add_cyl(col, "PlinthGoldBase", 0.818, 0.012, (0, 0, 0.006), mat=g, segs=72)
    add_cyl(col, "PlinthInlay", 0.64, 0.005, (0, 0, 0.132), mat=g, segs=72)
    add_cyl(col, "Deck", 0.62, 0.018, (0, 0, 0.140), mat=stone, segs=72)

    logo_path = TEX / "logo.png"
    plaque = photo_mat("LogoEmblemPlaque", logo_path, emit=0.9, rough=0.36)
    add_box(col, "LogoPlaque", (0.11, 0.008, 0.11), (0, -0.52, 0.210), (0, 0, 0), g)
    add_plane(col, "LogoFront", (0.10, 0.10), (0, -0.525, 0.210), (math.pi / 2, 0, 0), plaque)
    add_plane(col, "LogoBack", (0.10, 0.10), (0, -0.515, 0.210), (-math.pi / 2, 0, math.pi), plaque)


def make_frame(col, g, photo, loc, rot, w=0.09, h=0.12):
    thick = 0.004
    depth = 0.005
    add_box(col, "FrameT", (w + thick * 2, depth, thick), (loc[0], loc[1], loc[2] + h / 2), rot, g)
    add_box(col, "FrameB", (w + thick * 2, depth, thick), (loc[0], loc[1], loc[2] - h / 2), rot, g)
    add_box(col, "FrameL", (thick, depth, h), (loc[0] - math.cos(rot[2]) * (w / 2), loc[1] - math.sin(rot[2]) * (w / 2), loc[2]), rot, g)
    add_box(col, "FrameR", (thick, depth, h), (loc[0] + math.cos(rot[2]) * (w / 2), loc[1] + math.sin(rot[2]) * (w / 2), loc[2]), rot, g)
    add_plane(
        col,
        "FramePhoto",
        (w, h),
        (
            loc[0] + math.sin(rot[2]) * (depth * 0.35),
            loc[1] - math.cos(rot[2]) * (depth * 0.35),
            loc[2],
        ),
        (math.pi / 2, 0, rot[2]),
        photo,
    )


def make_room(col, spec, g, stone):
    ang = spec["angle"]
    rad = spec["radius"]
    x = math.cos(ang) * rad
    y = math.sin(ang) * rad
    rot_z = ang + math.pi / 2
    w, d, h = 0.32, 0.26, 0.22
    z0 = 0.149
    mood = spec["mood"]

    wall_path = TEX / spec["wall"]
    frame_path = TEX / spec["frame"]
    side_path = TEX / spec["side"]

    if mood == "venetian":
        m_wall = photo_mat(f"Wall_{spec['id']}", wall_path, emit=0.16, rough=0.08, coat=0.85, coat_rough=0.05, spec=0.75)
        m_side = photo_mat(f"Side_{spec['id']}", side_path, emit=0.14, rough=0.07, coat=0.9, coat_rough=0.04, spec=0.8)
        m_frame = photo_mat(f"Frame_{spec['id']}", frame_path, emit=0.2, rough=0.1, coat=0.7, coat_rough=0.08)
        m_floor = principled(f"Floor_{spec['id']}", base_color=spec["floor"], metallic=0.12, roughness=0.08, coat=0.7, coat_roughness=0.06, specular=0.7)
    elif mood == "lounge":
        m_wall = photo_mat(f"Wall_{spec['id']}", wall_path, emit=0.10, rough=0.42, coat=0.15, coat_rough=0.3)
        m_side = photo_mat(f"Side_{spec['id']}", side_path, emit=0.22, rough=0.22, coat=0.45, coat_rough=0.18, metal=0.35)
        m_frame = photo_mat(f"Frame_{spec['id']}", frame_path, emit=0.14, rough=0.35)
        m_floor = plaster((0.04, 0.03, 0.025, 1), 0.55)
    elif mood == "coastal":
        m_wall = photo_mat(f"Wall_{spec['id']}", wall_path, emit=0.28, rough=0.22, coat=0.4, coat_rough=0.14)
        m_side = photo_mat(f"Side_{spec['id']}", side_path, emit=0.32, rough=0.18, coat=0.55, coat_rough=0.1)
        m_frame = photo_mat(f"Frame_{spec['id']}", frame_path, emit=0.24, rough=0.24)
        m_floor = plaster((0.32, 0.30, 0.26, 1), 0.28)
    elif mood == "shell":
        m_wall = photo_mat(f"Wall_{spec['id']}", wall_path, emit=0.12, rough=0.55, coat=0.05, coat_rough=0.5)
        m_side = photo_mat(f"Side_{spec['id']}", side_path, emit=0.10, rough=0.6, coat=0.0)
        m_frame = photo_mat(f"Frame_{spec['id']}", frame_path, emit=0.12, rough=0.5)
        m_floor = plaster((0.16, 0.12, 0.08, 1), 0.7)
    else:
        m_wall = photo_mat(f"Wall_{spec['id']}", wall_path, emit=0.22, rough=0.22, coat=0.45, coat_rough=0.12)
        m_side = photo_mat(f"Side_{spec['id']}", side_path, emit=0.20, rough=0.2, coat=0.5, coat_rough=0.1)
        m_frame = photo_mat(f"Frame_{spec['id']}", frame_path, emit=0.24, rough=0.18, coat=0.5, coat_rough=0.1)
        m_floor = plaster(spec["floor"], 0.4)

    def world(lx, ly, lz):
        ca, sa = math.cos(rot_z), math.sin(rot_z)
        return (x + ca * lx - sa * ly, y + sa * lx + ca * ly, z0 + lz)

    # Dark stone shell: cutaway, open front, ceiling only over the back half.
    add_box(col, f"{spec['id']}_floor", (w + 0.008, d + 0.008, 0.01), world(0, 0, 0.005), (0, 0, rot_z), stone)
    add_plane(col, f"{spec['id']}_floorfin", (w * 0.96, d * 0.94), world(0, 0.004, 0.011), (0, 0, rot_z), m_floor)
    add_box(col, f"{spec['id']}_back", (w + 0.01, 0.01, h), world(0, d / 2, h / 2), (0, 0, rot_z), stone)
    add_box(col, f"{spec['id']}_L", (0.01, d, h), world(-w / 2, 0, h / 2), (0, 0, rot_z), stone)
    add_box(col, f"{spec['id']}_R", (0.01, d, h), world(w / 2, 0, h / 2), (0, 0, rot_z), stone)
    add_box(col, f"{spec['id']}_ceil", (w + 0.01, d * 0.55, 0.007), world(0, d * 0.22, h), (0, 0, rot_z), stone)

    # Interior linings
    add_plane(col, f"{spec['id']}_photo", (w * 0.92, h * 0.86), world(0, d / 2 - 0.007, h * 0.52), (math.pi / 2, 0, rot_z), m_wall)
    add_plane(col, f"{spec['id']}_Lfin", (d * 0.92, h * 0.86), world(-w / 2 + 0.007, 0, h * 0.52), (math.pi / 2, 0, rot_z + math.pi / 2), m_side)
    add_plane(col, f"{spec['id']}_Rfin", (d * 0.92, h * 0.86), world(w / 2 - 0.007, 0, h * 0.52), (math.pi / 2, 0, rot_z - math.pi / 2), m_side)

    # Fine gold trim on the cut
    add_box(col, f"{spec['id']}_thresh", (w + 0.012, 0.012, 0.005), world(0, -d / 2, 0.004), (0, 0, rot_z), g)
    add_box(col, f"{spec['id']}_cutL", (0.005, d, 0.005), world(-w / 2, 0, h + 0.001), (0, 0, rot_z), g)
    add_box(col, f"{spec['id']}_cutR", (0.005, d, 0.005), world(w / 2, 0, h + 0.001), (0, 0, rot_z), g)
    add_box(col, f"{spec['id']}_lintel", (w + 0.012, 0.008, 0.006), world(0, d * -0.055, h + 0.003), (0, 0, rot_z), g)
    add_cyl(col, f"{spec['id']}_postFL", 0.0045, h + 0.008, world(-w / 2, -d / 2, h / 2), mat=g, segs=10)
    add_cyl(col, f"{spec['id']}_postFR", 0.0045, h + 0.008, world(w / 2, -d / 2, h / 2), mat=g, segs=10)
    add_cyl(col, f"{spec['id']}_postBL", 0.0045, h + 0.008, world(-w / 2, d / 2, h / 2), mat=g, segs=10)
    add_cyl(col, f"{spec['id']}_postBR", 0.0045, h + 0.008, world(w / 2, d / 2, h / 2), mat=g, segs=10)

    fabric = principled(f"Fabric_{spec['id']}", base_color=(0.08, 0.06, 0.05, 1), roughness=0.7)
    linen = principled(f"Linen_{spec['id']}", base_color=(0.42, 0.40, 0.36, 1), roughness=0.55)
    wood = principled(f"Wood_{spec['id']}", base_color=(0.16, 0.10, 0.06, 1), roughness=0.48)
    steel = principled(f"Stud_{spec['id']}", base_color=(0.22, 0.21, 0.20, 1), metallic=0.65, roughness=0.4)

    if mood == "lounge":
        add_box(col, f"{spec['id']}_banq", (w * 0.72, 0.055, 0.045), world(0, d / 2 - 0.05, 0.028), (0, 0, rot_z), fabric)
        add_box(col, f"{spec['id']}_banqB", (w * 0.72, 0.016, 0.07), world(0, d / 2 - 0.028, 0.055), (0, 0, rot_z), fabric)
        add_cyl(col, f"{spec['id']}_table", 0.035, 0.012, world(0, -0.02, 0.032), mat=g, segs=16)
        add_cyl(col, f"{spec['id']}_ped", 0.008, 0.028, world(0, -0.02, 0.016), mat=g, segs=8)
        for sx in (-0.11, 0.11):
            add_cyl(col, f"{spec['id']}_sconce", 0.012, 0.004, world(sx, d / 2 - 0.012, h * 0.62), rot=(math.pi / 2, 0, rot_z), mat=g, segs=12)
            add_point(col, f"{spec['id']}_glow{sx}", world(sx, d / 2 - 0.03, h * 0.62), 9, (1.0, 0.72, 0.42), 0.025)
        add_point(col, f"{spec['id']}_lamp", world(0, 0.0, h * 0.78), 11, (1.0, 0.74, 0.48), 0.04)
        make_frame(col, g, m_frame, world(0.09, 0.02, 0.10), (0, 0, rot_z - 0.12), w=0.05, h=0.07)

    elif mood == "venetian":
        add_box(col, f"{spec['id']}_hearth", (0.09, 0.04, 0.07), world(0, d / 2 - 0.04, 0.04), (0, 0, rot_z), g)
        add_box(col, f"{spec['id']}_fire", (0.05, 0.02, 0.04), world(0, d / 2 - 0.05, 0.035), (0, 0, rot_z), plaster((0.02, 0.02, 0.02, 1), 0.8))
        for i, sx in enumerate((-0.09, 0.09)):
            add_cyl(col, f"{spec['id']}_plinth{i}", 0.018, 0.04, world(sx, 0.0, 0.026), mat=g, segs=12)
            add_box(col, f"{spec['id']}_sample{i}", (0.032, 0.032, 0.01), world(sx, 0.0, 0.052), (0, 0, rot_z + 0.2 * i), m_side)
        add_point(col, f"{spec['id']}_lamp", world(0, 0.02, h * 0.84), 11, (1.0, 0.94, 0.82), 0.04)
        make_frame(col, g, m_frame, world(-0.08, 0.03, 0.11), (0, 0, rot_z + 0.15), w=0.06, h=0.09)

    elif mood == "shell":
        for i in range(6):
            lx = -w * 0.38 + i * (w * 0.76 / 5)
            add_box(col, f"{spec['id']}_stud{i}", (0.007, 0.012, h * 0.9), world(lx, d / 2 - 0.018, h * 0.48), (0, 0, rot_z), steel)
        for i, lz in enumerate((0.08, 0.14, 0.19)):
            add_box(col, f"{spec['id']}_joist{i}", (w * 0.86, 0.012, 0.01), world(0, 0.04, lz), (0, 0, rot_z), wood)
        add_point(col, f"{spec['id']}_work", world(0.06, -0.04, h * 0.72), 8, (0.85, 0.92, 1.0), 0.05)

    elif mood == "coastal":
        add_box(col, f"{spec['id']}_sofa", (0.14, 0.055, 0.04), world(-0.04, 0.04, 0.026), (0, 0, rot_z), linen)
        add_box(col, f"{spec['id']}_sofaB", (0.14, 0.016, 0.06), world(-0.04, 0.06, 0.05), (0, 0, rot_z), linen)
        add_box(col, f"{spec['id']}_table", (0.07, 0.04, 0.012), world(0.08, -0.02, 0.022), (0, 0, rot_z), wood)
        win = principled(f"Window_{spec['id']}", base_color=(0.75, 0.84, 0.95, 1), emission=(0.65, 0.78, 0.95, 1), emission_strength=1.1, roughness=0.22)
        add_plane(col, f"{spec['id']}_window", (d * 0.42, h * 0.55), world(w / 2 - 0.012, -0.02, h * 0.55), (math.pi / 2, 0, rot_z - math.pi / 2), win)
        add_box(col, f"{spec['id']}_wintrim", (0.006, d * 0.44, h * 0.58), world(w / 2 - 0.008, -0.02, h * 0.55), (0, 0, rot_z), g)
        add_point(col, f"{spec['id']}_lamp", world(-0.02, 0.0, h * 0.8), 6, (1.0, 0.96, 0.9), 0.045)
        make_frame(col, g, m_frame, world(0.07, 0.05, 0.11), (0, 0, rot_z - 0.1), w=0.05, h=0.07)

    else:
        tiles = ["tex_turquoise.jpg", "tex_marble.jpg", "tex_gold.jpg", "tex_blue.jpg", "tex_polished.jpg", "tex_ocean.jpg"]
        for i, name in enumerate(tiles):
            p = TEX / name
            if not p.exists():
                continue
            tm = photo_mat(f"Swatch_{spec['id']}_{i}", p, emit=0.3, rough=0.16, coat=0.5, coat_rough=0.1)
            col_i = i % 3
            row = i // 3
            lx = -0.07 + col_i * 0.07
            lz = 0.07 + row * 0.07
            add_box(col, f"{spec['id']}_sw{i}", (0.055, 0.008, 0.055), world(lx, d / 2 - 0.02, lz), (0, 0, rot_z), tm)
        add_box(col, f"{spec['id']}_console", (0.16, 0.045, 0.012), world(0, -0.02, 0.04), (0, 0, rot_z), wood)
        add_point(col, f"{spec['id']}_lamp", world(0, 0.0, h * 0.8), 9, (1.0, 0.9, 0.72), 0.04)

    hs = empty(f"hs_{spec['id']}", world(0, -d * 0.12, h * 0.52), col)
    hs.empty_display_size = 0.03
    return hs


def make_scaffold(col, g, stone):
    ang = math.radians(162)
    cx = math.cos(ang) * 0.70
    cy = math.sin(ang) * 0.70
    z0 = 0.149
    steel = principled("Steel", base_color=(0.16, 0.16, 0.17, 1), metallic=0.75, roughness=0.4)
    for i, (dx, dy) in enumerate(((-0.05, -0.05), (0.05, -0.05), (-0.05, 0.05), (0.05, 0.05))):
        add_cyl(col, f"ScafPost{i}", 0.004, 0.22, (cx + dx, cy + dy, z0 + 0.11), mat=steel, segs=8)
    for z in (0.20, 0.28, 0.34):
        add_box(col, f"ScafBeam{z}", (0.12, 0.01, 0.005), (cx, cy, z), mat=g)
    fig = principled("Figure", base_color=(0.035, 0.035, 0.04, 1), roughness=0.72)
    add_box(col, "FigTorso", (0.016, 0.011, 0.038), (cx, cy, z0 + 0.19), mat=fig)
    add_uv_sphere(col, "FigHead", 0.009, (cx, cy, z0 + 0.22), fig, segs=12)


def make_bench(col, g):
    wood = principled("BenchWood", base_color=(0.42, 0.30, 0.18, 1), roughness=0.55)
    add_box(col, "Bench", (0.20, 0.07, 0.01), (0, 0, 0.182), mat=wood)
    add_box(col, "BenchGold", (0.204, 0.074, 0.003), (0, 0, 0.176), mat=g)
    for i, (name, x) in enumerate((("tex_polished.jpg", -0.06), ("tex_marble.jpg", 0.0), ("tex_ocean.jpg", 0.06))):
        p = TEX / name
        if p.exists():
            m = photo_mat(f"Tile{i}", p, emit=0.35, rough=0.12, coat=0.6, coat_rough=0.08)
            add_box(col, f"Tile{i}", (0.048, 0.048, 0.005), (x, 0.0, 0.192), (math.radians(8), 0, math.radians(i * 6 - 6)), m)


def make_palms(col):
    leaf_mat = bronze()
    gold_mat = gold()
    for cluster, (cx, cy, yaw) in enumerate(((-0.76, -0.22, 0.5), (0.76, -0.20, -0.6))):
        add_cyl(col, f"PalmStem{cluster}", 0.005, 0.15, (cx, cy, 0.22), mat=gold_mat, segs=8)
        for i in range(5):
            a = yaw + (i - 2) * 0.18
            add_box(
                col,
                f"PalmLeaf{cluster}_{i}",
                (0.01, 0.08, 0.002),
                (cx + math.cos(a) * 0.035, cy + math.sin(a) * 0.035, 0.31),
                (0.85, 0.05 * (i - 2), a),
                leaf_mat,
            )


def studio(col):
    floor = principled("StudioFloor", base_color=(0.46, 0.40, 0.32, 1), metallic=0.0, roughness=0.78, specular=0.16)
    add_cyl(col, "StudioFloor", 3.6, 0.04, (0, 0, -0.02), mat=floor, segs=64)
    cyc = principled("Cyc", base_color=(0.42, 0.56, 0.62, 1), roughness=1.0)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=4.4, location=(0, 0, 1.1), segments=48, ring_count=24)
    dome = bpy.context.object
    dome.name = "Cyc"
    dome.scale = (1, 1, 0.52)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.flip_normals()
    bpy.ops.object.mode_set(mode="OBJECT")
    dome.data.materials.append(cyc)
    link(dome, col)


def lights():
    bpy.ops.object.light_add(type="AREA", location=(1.4, -1.6, 1.9))
    k = bpy.context.object
    k.name = "Key"
    k.rotation_euler = (math.radians(52), 0, math.radians(38))
    k.data.size = 1.6
    k.data.energy = 170
    k.data.color = (1.0, 0.93, 0.80)

    bpy.ops.object.light_add(type="AREA", location=(-1.6, -0.8, 1.0))
    f = bpy.context.object
    f.name = "Fill"
    f.rotation_euler = (math.radians(72), 0, math.radians(-48))
    f.data.size = 2.6
    f.data.energy = 55
    f.data.color = (0.58, 0.76, 0.86)

    bpy.ops.object.light_add(type="AREA", location=(0.2, 1.7, 0.9))
    r = bpy.context.object
    r.name = "Rim"
    r.rotation_euler = (math.radians(70), 0, math.radians(180))
    r.data.size = 1.2
    r.data.energy = 36
    r.data.color = (1.0, 0.88, 0.72)

    add_spot("SpotA", (0.15, -0.55, 1.85), (math.radians(18), 0, 0), 90, (1.0, 0.96, 0.88), math.radians(40), 0.55, 0.22)
    add_spot("SpotB", (-0.35, 0.4, 1.75), (math.radians(28), 0, math.radians(-25)), 55, (0.85, 0.92, 1.0), math.radians(36), 0.5, 0.2)


def camera():
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=(0, 0, 0.20))
    pivot = bpy.context.object
    pivot.name = "OrbitPivot"
    bpy.ops.object.camera_add(location=(0, -2.32, 0.62))
    cam = bpy.context.object
    cam.name = "OrbitCam"
    cam.data.lens = 50
    cam.data.clip_start = 0.05
    cam.data.clip_end = 20
    cam.data.dof.use_dof = True
    cam.data.dof.focus_object = pivot
    cam.data.dof.aperture_fstop = 2.4
    t = cam.constraints.new("TRACK_TO")
    t.target = pivot
    t.track_axis = "TRACK_NEGATIVE_Z"
    t.up_axis = "UP_Y"
    cam.parent = pivot
    bpy.context.scene.camera = cam
    return pivot, cam


def world():
    w = bpy.context.scene.world
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.40, 0.54, 0.60, 1)
    bg.inputs["Strength"].default_value = 0.42


def render_settings():
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 28
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.max_bounces = 6
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 5
    sc.cycles.transparent_max_bounces = 4
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.cycles.filter_width = 1.0
    sc.render.resolution_x = 1920
    sc.render.resolution_y = 1080
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "WEBP"
    sc.render.image_settings.quality = 92
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "Filmic"
    sc.view_settings.look = "Medium Contrast"
    sc.view_settings.exposure = 0.02
    sc.view_settings.gamma = 1.0
    try:
        bpy.context.preferences.addons["cycles"].preferences.compute_device_type = "NONE"
    except Exception:
        pass
    sc.render.threads = 0


def build():
    clear()
    col = bpy.data.collections.new("Maquette")
    bpy.context.scene.collection.children.link(col)
    g = gold()
    stone = black_stone()
    studio(col)
    make_plinth(col, g, stone)
    make_bench(col, g)
    for spec in ROOMS:
        make_room(col, spec, g, stone)
    make_scaffold(col, g, stone)
    make_palms(col)
    lights()
    camera()
    world()
    render_settings()
    BLEND.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND))
    print("saved", BLEND)


if __name__ == "__main__":
    build()
