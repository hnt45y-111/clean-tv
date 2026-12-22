"""Small helpers for headless Blender scenes: an empty scene, materials, aimed lights and camera, 3D text, renders.

Use from a scene script:
    import sys; sys.path.insert(0, "<this folder>")
    import studio as st
"""
import math
import os

import bpy
from mathutils import Vector


def new_scene(width=1920, height=1080, samples=64, transparent=False, fps=30):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = width, height
    s.render.film_transparent = transparent
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    s.render.fps = fps
    s.world = bpy.data.worlds.new("World")
    return s


def background(color, strength=1.0):
    """Surrounding light and backdrop colour, '#rrggbb'."""
    w = bpy.context.scene.world
    if w.node_tree is None:
        w.use_nodes = True
    b = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    b.inputs[0].default_value = (*linear(color), 1)
    b.inputs[1].default_value = strength


def linear(color):
    """'#rrggbb' -> the linear values Blender works in."""
    c = [int(color.lstrip("#")[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def material(name, color, metallic=0.0, roughness=0.4, emission=0.0):
    """color: '#rrggbb' or a linear (r, g, b)."""
    if isinstance(color, str):
        color = linear(color)
    m = bpy.data.materials.new(name)
    if m.node_tree is None:
        m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = roughness
    if emission:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = emission
    return m


def _link(name, data, location):
    o = bpy.data.objects.new(name, data)
    o.location = location
    bpy.context.scene.collection.objects.link(o)
    return o


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def light(location, target=(0, 0, 0), energy=300, size=3, color=(1, 1, 1)):
    d = bpy.data.lights.new("Light", "AREA")
    d.energy, d.size, d.color = energy, size, color
    o = _link("Light", d, location)
    aim(o, target)
    return o


def camera(location, target=(0, 0, 0), lens=50):
    d = bpy.data.cameras.new("Camera")
    d.lens = lens
    o = _link("Camera", d, location)
    aim(o, target)
    bpy.context.scene.camera = o
    return o


def _outline(body, font, size):
    """Shape the line with HarfBuzz (joined Arabic, right to left) and merge the letters into one outline."""
    import pathops
    import uharfbuzz as hb
    from fontTools.pens.transformPen import TransformPen
    from fontTools.ttLib import TTFont

    tt = TTFont(font)
    face = hb.Face(hb.Blob.from_file_path(font))
    buf = hb.Buffer()
    buf.add_str(body)
    buf.guess_segment_properties()
    hb.shape(hb.Font(face), buf)
    glyphs, names, k = tt.getGlyphSet(), tt.getGlyphOrder(), size / face.upem
    path, x = pathops.Path(), 0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        t = (k, 0, 0, k, (x + pos.x_offset) * k, pos.y_offset * k)
        glyphs[names[info.codepoint]].draw(TransformPen(path.getPen(glyphSet=glyphs), t))
        x += pos.x_advance
    path.simplify(fix_winding=True)
    return path, x * k


def text(body, mat, font, size=1.0, depth=0.15, bevel=0.02, location=(0, 0, 0)):
    """Upright 3D text facing -Y, centred, any script. `font`: a .ttf that has the letters.

    Blender's own text object writes Arabic backwards, so the outline is made here. One direction per line:
    a line that mixes Arabic with Latin words or numbers is several text() calls.
    """
    path, width = _outline(body, os.path.abspath(font), size)
    c = bpy.data.curves.new("Text", "CURVE")
    c.dimensions, c.fill_mode, c.resolution_u = "2D", "BOTH", 12
    c.extrude, c.bevel_depth = depth, bevel
    off = width / 2
    for contour in path.contours:
        pts = []  # [point, left handle, right handle]
        for verb, p in contour.segments:
            if p and p[-1] is None:  # a contour of curves only (an "o"): it starts half way between two control points
                (a, b), (d, e) = p[0], p[-2]
                p = [*p[:-1], ((a + d) / 2, (b + e) / 2)]
                verb = "qCurveTo"
                pts = [[Vector((p[-1][0] - off, p[-1][1], 0))] * 3]
            p = [Vector((a - off, b, 0)) for a, b in p]
            if verb == "moveTo":
                pts.append([p[0], p[0], p[0]])
            elif verb == "lineTo":
                a = pts[-1][0]
                pts[-1][2] = a.lerp(p[0], 1 / 3)
                pts.append([p[0], a.lerp(p[0], 2 / 3), p[0]])
            elif verb == "qCurveTo":
                offs, end = p[:-1], p[-1]
                for i, q in enumerate(offs):
                    e = end if i == len(offs) - 1 else (q + offs[i + 1]) / 2
                    a = pts[-1][0]
                    pts[-1][2] = a.lerp(q, 2 / 3)
                    pts.append([e, e.lerp(q, 2 / 3), e])
            elif verb == "curveTo":
                pts[-1][2] = p[0]
                pts.append([p[2], p[1], p[2]])
        if len(pts) > 1 and (pts[0][0] - pts[-1][0]).length < 1e-6:
            pts[0][1] = pts[-1][1]
            pts.pop()
        else:
            a, b = pts[-1][0], pts[0][0]
            pts[-1][2], pts[0][1] = a.lerp(b, 1 / 3), a.lerp(b, 2 / 3)
        clean = []  # merging leaves pairs of points almost on top of each other; the bevel turns those into thorns
        for q in pts:
            if clean and (q[0] - clean[-1][0]).length < size * 0.004:
                clean[-1][2] = q[2]
            else:
                clean.append(q)
        if len(clean) > 1 and (clean[0][0] - clean[-1][0]).length < size * 0.004:
            clean[0][1] = clean.pop()[1]
        pts = clean
        if len(pts) < 2:
            continue
        sp = c.splines.new("BEZIER")
        sp.bezier_points.add(len(pts) - 1)
        for bp, (co, hl, hr) in zip(sp.bezier_points, pts):
            bp.handle_left_type = bp.handle_right_type = "FREE"
            bp.co, bp.handle_left, bp.handle_right = co, hl, hr
        sp.use_cyclic_u = True
    c.materials.append(mat)
    o = _link("Text", c, location)
    o.rotation_euler = (math.pi / 2, 0, 0)
    return o


def render(path):
    bpy.context.scene.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)


def render_frames(folder, start, end):
    s = bpy.context.scene
    s.frame_start, s.frame_end = start, end
    s.render.filepath = os.path.join(os.path.abspath(folder), "f_")
    bpy.ops.render.render(animation=True)
