"""Step 3: eyes that blink. The source eyes are painted on, so this adds:

- "eyelids": one mesh with an upper and a lower lid per eye, coloured like the coat around the
  eye, with a dark lash line. Shape keys: blink, half_closed, happy_squint. At rest the lids are
  tucked into thin lines at the edges of the eye.
- "eye_gloss": a glossy dark cap over each eye opening, so the eyes catch the light.

blender -b rig.blend --python eyes.py -- <out.blend>
"""
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.interpolate import poly_3d_calc
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(__file__))
from common import args, camel_mesh  # noqa: E402
from head_frame import EYE_DARK, base_image, eye_centres, texture_luminance, vertex_luminance  # noqa: E402

COLS, ROWS = 14, 6
REST_UPPER, REST_LOWER = 0.06, 0.04  # how far the lids reach over the eye at rest (0..1)
LID_LIFT = 0.0034  # lids sit this far off the eye, clear of the gloss


def texture_rgb(image, size=512):
    small = image.copy()
    small.scale(size, size)
    px = np.empty(size * size * 4, dtype=np.float32)
    small.pixels.foreach_get(px)
    bpy.data.images.remove(small)
    return px.reshape(size, size, 4)[..., :3]


def coat_colour(mesh, rgb, centre, normal, up):
    """Mean texture colour of the coat 1.5-3 cm above the eye."""
    me = mesh.data
    uv = me.uv_layers.active.data
    size = rgb.shape[0]
    acc, n = Vector(), 0
    for loop in me.loops:
        co = me.vertices[loop.vertex_index].co
        d = co - centre
        h = d.dot(up)
        if 0.015 < h < 0.03 and (d - up * h).length < 0.02:
            u, v = uv[loop.index].uv
            acc += Vector(rgb[min(size - 1, int(v * size)), min(size - 1, int(u * size))])
            n += 1
    return acc / max(n, 1)


def opening(mesh, lum_by_vertex, centre):
    """Fit the eye opening: centre, outward normal, along-eye axis, up axis, half sizes."""
    me = mesh.data
    pts = [me.vertices[i] for i, l in lum_by_vertex.items() if l < EYE_DARK and (me.vertices[i].co - centre).length < 0.03]
    c = sum((v.co for v in pts), Vector()) / len(pts)
    n = sum((v.normal for v in pts), Vector()).normalized()
    up = Vector((0, 0, 1))
    up = (up - n * up.dot(n)).normalized()
    along = up.cross(n).normalized()
    xs = [(v.co - c).dot(along) for v in pts]
    ys = [(v.co - c).dot(up) for v in pts]
    a = (max(xs) - min(xs)) / 2 * 1.12
    b = (max(ys) - min(ys)) / 2 * 1.2
    cx = (max(xs) + min(xs)) / 2
    cy = (max(ys) + min(ys)) / 2
    c = c + along * cx + up * cy
    return c, n, along, up, a, b


def conform(bvh, point, n, lift):
    """Snap a point to the nearest eye surface, then lift it off along the eye normal by `lift`.
    (Nearest point, not a ray: on one side the brow overhangs the eye and would catch rays.)"""
    loc, _nrm, _i, _d = bvh.find_nearest(point)
    return (loc + n * lift) if loc is not None else point


def lid_rows(eye, closure, upper, bvh, lift):
    """Vertex positions of one lid at a closure (0..1, the share of the eye it covers)."""
    c, n, along, up, a, b = eye
    rows = []
    for r in range(ROWS + 1):
        s = r / ROWS  # 0 at the lid's fixed edge, 1 at its moving edge (the lash line)
        reach = closure * s
        y = (b - 2 * b * reach) if upper else (-b + 2 * b * reach)
        row = []
        for k in range(COLS + 1):
            u = -1 + 2 * k / COLS
            # follow the almond outline, tapering to the corners
            half = a * math.sqrt(max(0.0, 1 - (y / (b * 1.05)) ** 2)) if abs(y) < b * 1.05 else 0.0
            x = u * max(half, a * 0.35 * (1 - abs(y) / b) + 1e-4)
            p = c + along * x + up * y
            row.append(conform(bvh, p, n, lift + 0.0006 * (1 - u * u)))
        rows.append(row)
    return rows


def skin_uv(mesh, bvh, point):
    """Texture coordinates of the coat at the skin point nearest to `point`."""
    loc, _n, face, _d = bvh.find_nearest(point)
    poly = mesh.data.polygons[face]
    cos = [mesh.data.vertices[i].co for i in poly.vertices]
    weights = poly_3d_calc(cos, loc)
    uv = mesh.data.uv_layers.active.data
    return sum((uv[li].uv * w for li, w in zip(poly.loop_indices, weights)), Vector((0.0, 0.0)))


def lid_uvs(mesh, eye, upper, bvh):
    """Each lid vertex shows the coat of the lid skin just above (or below) the eye: its moving
    edge maps to the lash line, its fixed edge a little further out."""
    c, n, along, up, a, b = eye
    out = []
    sign = 1 if upper else -1
    for r in range(ROWS + 1):
        s = r / ROWS
        y = sign * (b + 0.0015 + (1 - s) * 0.011)
        for k in range(COLS + 1):
            u = -1 + 2 * k / COLS
            out.append(skin_uv(mesh, bvh, c + along * (u * a * 0.9) + up * y))
    return out


def build_lids(eyes, colours, bvh, mesh):
    """One mesh with all four lids; shape keys move them."""
    states = {
        "Basis": {"upper": REST_UPPER, "lower": REST_LOWER},
        "blink": {"upper": 1.0, "lower": 0.12},
        "half_closed": {"upper": 0.55, "lower": REST_LOWER},
        "happy_squint": {"upper": 0.45, "lower": 0.38},
    }
    me = bpy.data.meshes.new("eyelids")
    obj = bpy.data.objects.new("eyelids", me)
    bpy.context.scene.collection.objects.link(obj)
    bm = bmesh.new()
    colour_layer = bm.loops.layers.color.new("Color")
    layout = []  # (eye, upper) per lid, in vertex order
    for eye, colour in zip(eyes, colours):
        for upper in (True, False):
            rows = lid_rows(eye, states["Basis"]["upper" if upper else "lower"], upper, bvh, LID_LIFT)
            grid = [[bm.verts.new(p) for p in row] for row in rows]
            for r in range(ROWS):
                for k in range(COLS):
                    quad = (grid[r][k], grid[r][k + 1], grid[r + 1][k + 1], grid[r + 1][k])
                    f = bm.faces.new(quad)
                    for loop in f.loops:
                        # darker towards the lash line
                        rr = next(i for i, row in enumerate(grid) if loop.vert in row)
                        dark = 0.35 if rr == ROWS else (0.7 if rr == ROWS - 1 else 1.0)
                        loop[colour_layer] = (colour.x * dark, colour.y * dark, colour.z * dark, 1.0)
            layout.append((eye, upper))
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    # Faces must face outwards (along the eye normal); flip any that do not.
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    per_lid = ROWS * COLS
    for i, f in enumerate(bm.faces):
        eye = layout[i // per_lid][0]
        if f.normal.dot(eye[1]) < 0:
            f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    uv_layer = me.uv_layers.new(name=mesh.data.uv_layers.active.name)
    per_lid_verts = (ROWS + 1) * (COLS + 1)
    vert_uv = []
    for eye, upper in layout:
        vert_uv.extend(lid_uvs(mesh, eye, upper, bvh))
    for loop in me.loops:
        uv_layer.data[loop.index].uv = vert_uv[loop.vertex_index]
    obj.shape_key_add(name="Basis", from_mix=False)
    for name, st in list(states.items())[1:]:
        key = obj.shape_key_add(name=name, from_mix=False)
        for li, (eye, upper) in enumerate(layout):
            rows = lid_rows(eye, st["upper" if upper else "lower"], upper, bvh, LID_LIFT)
            flat = [p for row in rows for p in row]
            for j, p in enumerate(flat):
                key.data[li * per_lid_verts + j].co = p
    # The coat's own material, so the lids match the skin around them.
    me.materials.append(mesh.data.materials[0])
    return obj


def build_gloss(eyes, bvh):
    me = bpy.data.meshes.new("eye_gloss")
    obj = bpy.data.objects.new("eye_gloss", me)
    bpy.context.scene.collection.objects.link(obj)
    bm = bmesh.new()
    for c, n, along, up, a, b in eyes:
        rings, segs = 5, 20
        centre = bm.verts.new(conform(bvh, c, n, 0.0009 + 0.0012))
        prev = None
        ring_list = []
        for r in range(1, rings + 1):
            t = r / rings
            ring = []
            for k in range(segs):
                ang = 2 * math.pi * k / segs
                p = c + along * (math.cos(ang) * a * 0.92 * t) + up * (math.sin(ang) * b * 0.82 * t)
                ring.append(bm.verts.new(conform(bvh, p, n, 0.0009 + 0.0012 * (1 - t * t))))
            ring_list.append(ring)
        for k in range(segs):
            bm.faces.new((centre, ring_list[0][k], ring_list[0][(k + 1) % segs]))
        for r in range(rings - 1):
            for k in range(segs):
                k2 = (k + 1) % segs
                bm.faces.new((ring_list[r][k], ring_list[r + 1][k], ring_list[r + 1][k2], ring_list[r][k2]))
    bm.normal_update()
    for f in bm.faces:
        c = f.calc_center_median()
        best = min(eyes, key=lambda e: (e[0] - c).length)
        if f.normal.dot(best[1]) < 0:
            f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    mat = bpy.data.materials.new("eye_gloss")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.07, 0.04, 0.025, 1)
    bsdf.inputs["Roughness"].default_value = 0.05
    mat.diffuse_color = (0.07, 0.04, 0.025, 1)
    me.materials.append(mat)
    return obj


def bind_to_head(obj, arm):
    g = obj.vertex_groups.new(name="head")
    g.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    obj.parent = arm
    m = obj.modifiers.new("rig", "ARMATURE")
    m.object = arm


def main():
    out = args()[0]
    mesh = camel_mesh()
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    image = base_image(mesh)
    lum = texture_luminance(image)
    by_vertex = vertex_luminance(mesh, lum)
    right, left, _, _ = eye_centres(mesh, by_vertex)
    rgb = texture_rgb(image)
    bvh = BVHTree.FromObject(mesh, bpy.context.evaluated_depsgraph_get())
    eyes, colours = [], []
    # Each eye keeps its own measured centre; the direction it faces comes from the skin around it
    # (the socket's own normals scatter), and both share the size of the cleaner +x measurement.
    eyes = []
    for centre in (right, left):
        c, _n, _along, _up, a, b = opening(mesh, by_vertex, centre)
        near = [v.normal for v in mesh.data.vertices if (v.co - c).length < 0.025]
        n = sum(near, Vector()).normalized()
        up = Vector((0, 0, 1))
        up = (up - n * up.dot(n)).normalized()
        eyes.append((c, n, up.cross(n).normalized(), up, a, b))
    a = eyes[0][4]
    b = eyes[0][5]
    eyes = [(c, n, along, up, a, b) for c, n, along, up, _a, _b in eyes]
    colours = [coat_colour(mesh, rgb, e[0], e[1], e[3]) for e in eyes]
    for e in eyes:
        print("EYE", tuple(round(x, 3) for x in e[0]), "n", tuple(round(x, 2) for x in e[1]), "a", round(e[4], 4), "b", round(e[5], 4))
    lids = build_lids(eyes, colours, bvh, mesh)
    gloss = build_gloss(eyes, bvh)
    bind_to_head(lids, arm)
    bind_to_head(gloss, arm)
    bpy.ops.wm.save_as_mainfile(filepath=out, compress=False)
    print("SAVED", out)


if __name__ == "__main__":
    main()
