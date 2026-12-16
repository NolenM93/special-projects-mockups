#!/usr/bin/env python3
"""Build the Special Projects black-and-gold architectural maquette.

Run inside Blender:
  blender --background --python blender/build_maquette.py

Creates blender/maquette.blend with five miniature rooms on a plinth,
Rob's real photos as wall textures and gold-framed panels, warm studio
lighting, and an orbit camera.
"""
from __future__ import annotations

import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent.parent
TEX = ROOT / "blender" / "textures"
BLEND = ROOT / "blender" / "maquette.blend"

# Room ids must match hotspot ids in the web player.
ROOMS = [
    {
        "id": "theming",
        "label": "Theming",
        "angle": math.radians(18),
        "radius": 0.42,
        "wall": "wall_theming.jpg",
        "frame": "frame_theming.jpg",
        "side": "tex_gold.jpg",
        "floor": (0.12, 0.09, 0.07, 1),
    },
    {
        "id": "plaster",
        "label": "Ornamental Plaster",
        "angle": math.radians(90),
        "radius": 0.44,
        "wall": "wall_mural.jpg",
        "frame": "frame_mural.jpg",
        "side": "tex_venetian.jpg",
        "floor": (0.16, 0.15, 0.14, 1),
    },
    {
        "id": "restoration",
        "label": "Restoration",
        "angle": math.radians(162),
        "radius": 0.42,
        "wall": "wall_restoration.jpg",
        "frame": "wall_framing.jpg",
        "side": "wall_coffers.jpg",
        "floor": (0.18, 0.14, 0.10, 1),
    },
    {
        "id": "residential",
        "label": "Luxury Residential",
        "angle": math.radians(234),
        "radius": 0.43,
        "wall": "wall_residential.jpg",
        "frame": "frame_residential.jpg",
        "side": "tex_mica.jpg",
        "floor": (0.22, 0.19, 0.15, 1),
    },
    {
        "id": "textures",
        "label": "Textures",
        "angle": math.radians(306),
        "radius": 0.40,
        "wall": "tex_turquoise.jpg",
        "frame": "tex_marble.jpg",
        "side": "tex_blue.jpg",
        "floor": (0.10, 0.10, 0.11, 1),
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


def photo_mat(name, path, emit=0.22, rough=0.32):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(str(path))
    img.colorspace_settings.name = "sRGB"
    tex.image = img
    tex.location = (-400, 0)
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Specular IOR Level"].default_value = 0.45
    bsdf.inputs["Emission Strength"].default_value = emit
    bsdf.inputs["Coat Weight"].default_value = 0.35
    bsdf.inputs["Coat Roughness"].default_value = 0.12
    return mat


def gold():
    return principled(
        "GoldLeaf",
        base_color=(0.67, 0.50, 0.22, 1),
        metallic=1.0,
        roughness=0.34,
        specular=0.55,
        coat=0.18,
        coat_roughness=0.22,
    )


def black_stone():
    return principled(
        "BlackStone",
        base_color=(0.012, 0.011, 0.012, 1),
        metallic=0.08,
        roughness=0.28,
        specular=0.5,
        coat=0.25,
        coat_roughness=0.2,
    )


def plaster(color=(0.18, 0.16, 0.14, 1), rough=0.42):
    return principled(
        "Plaster",
        base_color=color,
        metallic=0.0,
        roughness=rough,
        specular=0.4,
        coat=0.15,
        coat_roughness=0.25,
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


def make_plinth(col, g, stone):
    add_cyl(col, "Plinth", 0.78, 0.11, (0, 0, 0.055), mat=stone, segs=64)
    add_cyl(col, "PlinthGoldRim", 0.785, 0.012, (0, 0, 0.112), mat=g, segs=64)
    add_cyl(col, "PlinthGoldBase", 0.79, 0.008, (0, 0, 0.004), mat=g, segs=64)
    # inset gold ring
    add_cyl(col, "PlinthInlay", 0.62, 0.004, (0, 0, 0.114), mat=g, segs=64)
    # top deck
    add_cyl(col, "Deck", 0.60, 0.016, (0, 0, 0.122), mat=stone, segs=64)

    # Unaltered mark on a two-sided gold plaque in the front yard of the deck.
    logo_path = TEX / "logo.png"
    plaque = photo_mat("LogoEmblemPlaque", logo_path, emit=0.85, rough=0.38)
    add_box(col, "LogoPlaque", (0.12, 0.008, 0.12), (0, -0.50, 0.192), (0, 0, 0), g)
    add_plane(col, "LogoFront", (0.11, 0.11), (0, -0.505, 0.192), (math.pi / 2, 0, 0), plaque)
    add_plane(col, "LogoBack", (0.11, 0.11), (0, -0.495, 0.192), (-math.pi / 2, 0, math.pi), plaque)


def make_frame(col, g, photo_mat, loc, rot, w=0.09, h=0.12):
    thick = 0.005
    depth = 0.006
    # four moulding sides, open in the middle
    add_box(col, "FrameT", (w + thick * 2, depth, thick), (loc[0], loc[1], loc[2] + h / 2), rot, g)
    add_box(col, "FrameB", (w + thick * 2, depth, thick), (loc[0], loc[1], loc[2] - h / 2), rot, g)
    add_box(col, "FrameL", (thick, depth, h), (loc[0] - math.cos(rot[2]) * (w / 2), loc[1] - math.sin(rot[2]) * (w / 2), loc[2]), rot, g)
    add_box(col, "FrameR", (thick, depth, h), (loc[0] + math.cos(rot[2]) * (w / 2), loc[1] + math.sin(rot[2]) * (w / 2), loc[2]), rot, g)
    add_plane(
        col,
        "FramePhoto",
        (w, h),
        (
            loc[0] + math.sin(rot[2]) * (depth * 0.4),
            loc[1] - math.cos(rot[2]) * (depth * 0.4),
            loc[2],
        ),
        (math.pi / 2, 0, rot[2]),
        photo_mat,
    )


def make_room(col, spec, g, stone):
    ang = spec["angle"]
    rad = spec["radius"]
    x = math.cos(ang) * rad
    y = math.sin(ang) * rad
    # local -Y is the open front, aimed outward
    rot_z = ang + math.pi / 2
    w, d, h = 0.30, 0.22, 0.20
    z0 = 0.13  # deck height

    wall_path = TEX / spec["wall"]
    frame_path = TEX / spec["frame"]
    side_path = TEX / spec["side"]
    m_wall = photo_mat(f"Wall_{spec['id']}", wall_path, emit=0.28, rough=0.28)
    m_frame = photo_mat(f"Frame_{spec['id']}", frame_path, emit=0.32, rough=0.3)
    m_side = photo_mat(f"Side_{spec['id']}", side_path, emit=0.18, rough=0.4)
    m_floor = plaster(spec["floor"], 0.5)
    m_ceil = plaster((0.10, 0.09, 0.08, 1), 0.55)

    def world(lx, ly, lz):
        ca, sa = math.cos(rot_z), math.sin(rot_z)
        return (x + ca * lx - sa * ly, y + sa * lx + ca * ly, z0 + lz)

    # floor
    add_box(col, f"{spec['id']}_floor", (w, d, 0.012), world(0, 0, 0.006), (0, 0, rot_z), m_floor)
    # ceiling (shorter so orbit can see in)
    add_box(col, f"{spec['id']}_ceil", (w, d * 0.92, 0.008), world(0, 0.01, h), (0, 0, rot_z), m_ceil)
    # back wall with photo
    add_box(col, f"{spec['id']}_back", (w, 0.012, h), world(0, d / 2, h / 2), (0, 0, rot_z), m_wall)
    # photo plane slightly in front of back wall so it reads
    pw, ph = w * 0.88, h * 0.78
    add_plane(
        col,
        f"{spec['id']}_photo",
        (pw, ph),
        world(0, d / 2 - 0.008, h * 0.52),
        (math.pi / 2, 0, rot_z),
        m_wall,
    )
    # side walls
    add_box(col, f"{spec['id']}_L", (0.012, d, h), world(-w / 2, 0, h / 2), (0, 0, rot_z), m_side)
    add_box(col, f"{spec['id']}_R", (0.012, d, h), world(w / 2, 0, h / 2), (0, 0, rot_z), m_side)
    # gold corner posts
    for sx in (-w / 2, w / 2):
        add_cyl(col, f"{spec['id']}_post", 0.006, h + 0.01, world(sx, d / 2, h / 2), mat=g, segs=12)
        add_cyl(col, f"{spec['id']}_postF", 0.006, h + 0.01, world(sx, -d / 2, h / 2), mat=g, segs=12)
    # gold threshold
    add_box(col, f"{spec['id']}_thresh", (w + 0.01, 0.014, 0.006), world(0, -d / 2, 0.004), (0, 0, rot_z), g)
    # thin gold eave, not a gold lid
    add_box(col, f"{spec['id']}_eaveF", (w + 0.016, 0.012, 0.005), world(0, -d / 2, h + 0.002), (0, 0, rot_z), g)
    add_box(col, f"{spec['id']}_eaveB", (w + 0.016, 0.012, 0.005), world(0, d / 2, h + 0.002), (0, 0, rot_z), g)
    add_box(col, f"{spec['id']}_eaveL", (0.012, d, 0.005), world(-w / 2, 0, h + 0.002), (0, 0, rot_z), g)
    add_box(col, f"{spec['id']}_eaveR", (0.012, d, 0.005), world(w / 2, 0, h + 0.002), (0, 0, rot_z), g)

    # framed sample leaning inside
    make_frame(
        col,
        g,
        m_frame,
        world(-0.07, 0.02, 0.09),
        (0, 0, rot_z + math.radians(12)),
        w=0.07,
        h=0.10,
    )
    make_frame(
        col,
        g,
        m_side,
        world(0.08, 0.04, 0.085),
        (0, 0, rot_z - math.radians(8)),
        w=0.055,
        h=0.08,
    )

    # tiny interior light
    bpy.ops.object.light_add(type="POINT", location=world(0, 0.02, h * 0.82))
    lamp = bpy.context.object
    lamp.name = f"{spec['id']}_lamp"
    lamp.data.energy = 12
    lamp.data.color = (1.0, 0.90, 0.72)
    lamp.data.shadow_soft_size = 0.04
    link(lamp, col)

    # hotspot empty at the open mouth of the room
    hs = empty(f"hs_{spec['id']}", world(0, -d * 0.15, h * 0.55), col)
    hs.empty_display_size = 0.03
    return hs


def make_scaffold(col, g, stone):
    # abstract gold-and-steel scaffold beside restoration
    ang = math.radians(162)
    cx = math.cos(ang) * 0.68
    cy = math.sin(ang) * 0.68
    z0 = 0.13
    steel = principled("Steel", base_color=(0.18, 0.18, 0.19, 1), metallic=0.7, roughness=0.42)
    for i, (dx, dy) in enumerate(((-0.05, -0.05), (0.05, -0.05), (-0.05, 0.05), (0.05, 0.05))):
        add_cyl(col, f"ScafPost{i}", 0.004, 0.22, (cx + dx, cy + dy, z0 + 0.11), mat=steel, segs=8)
    for z in (0.18, 0.26, 0.32):
        add_box(col, f"ScafBeam{z}", (0.12, 0.012, 0.006), (cx, cy, z), mat=g)
    # abstract figure (torso + head), matte black, no face
    fig = principled("Figure", base_color=(0.04, 0.04, 0.045, 1), roughness=0.7)
    add_box(col, "FigTorso", (0.018, 0.012, 0.04), (cx, cy, z0 + 0.19), mat=fig)
    add_uv_sphere(col, "FigHead", 0.01, (cx, cy, z0 + 0.22), fig, segs=12)


def make_bench(col, g):
    wood = principled("BenchWood", base_color=(0.12, 0.08, 0.05, 1), roughness=0.45)
    add_box(col, "Bench", (0.22, 0.08, 0.012), (0, 0, 0.165), mat=wood)
    add_box(col, "BenchGold", (0.224, 0.084, 0.004), (0, 0, 0.158), mat=g)
    # sample tiles on the bench
    for i, (name, x) in enumerate((("tex_polished.jpg", -0.07), ("tex_marble.jpg", 0.0), ("tex_ocean.jpg", 0.07))):
        p = TEX / name
        if p.exists():
            m = photo_mat(f"Tile{i}", p, emit=0.4, rough=0.2)
            add_box(col, f"Tile{i}", (0.055, 0.055, 0.006), (x, 0.0, 0.176), (math.radians(8), 0, math.radians(i * 6 - 6)), m)


def make_palms(col):
    leaf_mat = bronze()
    gold_mat = gold()
    for cluster, (cx, cy, yaw) in enumerate(((-0.74, -0.22, 0.5), (0.74, -0.20, -0.6))):
        add_cyl(col, f"PalmStem{cluster}", 0.006, 0.16, (cx, cy, 0.20), mat=gold_mat, segs=8)
        for i in range(5):
            a = yaw + (i - 2) * 0.18
            add_box(
                col,
                f"PalmLeaf{cluster}_{i}",
                (0.012, 0.09, 0.002),
                (cx + math.cos(a) * 0.04, cy + math.sin(a) * 0.04, 0.30),
                (0.85, 0.05 * (i - 2), a),
                leaf_mat,
            )


def studio(col):
    floor = principled("StudioFloor", base_color=(0.02, 0.018, 0.016, 1), metallic=0.04, roughness=0.45, specular=0.35)
    add_cyl(col, "StudioFloor", 3.4, 0.04, (0, 0, -0.02), mat=floor, segs=64)
    cyc = principled("Cyc", base_color=(0.008, 0.007, 0.007, 1), roughness=1.0)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=4.2, location=(0, 0, 1.2), segments=48, ring_count=24)
    dome = bpy.context.object
    dome.name = "Cyc"
    dome.scale = (1, 1, 0.55)
    bpy.ops.object.transform_apply(scale=True)
    # invert normals so we light the inside
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.flip_normals()
    bpy.ops.object.mode_set(mode="OBJECT")
    dome.data.materials.append(cyc)
    link(dome, col)


def lights():
    # key
    bpy.ops.object.light_add(type="AREA", location=(1.6, -1.4, 1.8))
    k = bpy.context.object
    k.name = "Key"
    k.rotation_euler = (math.radians(48), 0, math.radians(40))
    k.data.size = 1.8
    k.data.energy = 320
    k.data.color = (1.0, 0.91, 0.74)
    # fill
    bpy.ops.object.light_add(type="AREA", location=(-1.8, -0.6, 1.2))
    f = bpy.context.object
    f.name = "Fill"
    f.rotation_euler = (math.radians(70), 0, math.radians(-50))
    f.data.size = 2.4
    f.data.energy = 90
    f.data.color = (0.72, 0.80, 1.0)
    # rim / gold kiss
    bpy.ops.object.light_add(type="AREA", location=(0.4, 1.8, 1.1))
    r = bpy.context.object
    r.name = "Rim"
    r.rotation_euler = (math.radians(65), 0, math.radians(180))
    r.data.size = 1.2
    r.data.energy = 90
    r.data.color = (1.0, 0.82, 0.50)
    # downlight on the model
    bpy.ops.object.light_add(type="AREA", location=(0, 0, 2.1))
    d = bpy.context.object
    d.name = "Top"
    d.rotation_euler = (0, 0, 0)
    d.data.size = 1.0
    d.data.energy = 80
    d.data.color = (1.0, 0.95, 0.85)


def camera():
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=(0, 0, 0.22))
    pivot = bpy.context.object
    pivot.name = "OrbitPivot"
    bpy.ops.object.camera_add(location=(0, -2.05, 0.48))
    cam = bpy.context.object
    cam.name = "OrbitCam"
    cam.data.lens = 55
    cam.data.clip_start = 0.05
    cam.data.clip_end = 20
    cam.data.dof.use_dof = True
    cam.data.dof.focus_object = pivot
    cam.data.dof.aperture_fstop = 2.8
    # look at pivot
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
    bg.inputs["Color"].default_value = (0.008, 0.007, 0.007, 1)
    bg.inputs["Strength"].default_value = 0.35


def render_settings():
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 28
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.max_bounces = 6
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 4
    sc.cycles.transparent_max_bounces = 4
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.cycles.filter_width = 1.5
    sc.render.resolution_x = 1280
    sc.render.resolution_y = 720
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "WEBP"
    sc.render.image_settings.quality = 82
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "Filmic"
    sc.view_settings.look = "Medium High Contrast"
    sc.view_settings.exposure = 0.35
    sc.view_settings.gamma = 1.0
    try:
        bpy.context.preferences.addons["cycles"].preferences.compute_device_type = "NONE"
    except Exception:
        pass
    sc.render.threads = 0  # auto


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
