"""Find the lip seam: the most concave edge path from one mouth corner, through the front of the
mouth, to the other corner. Imported by mouth.py; run alone to render the path for review.

blender -b base.blend --python seam.py -- <out_prefix>
"""
import heapq
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
from common import args, camel_mesh  # noqa: E402

# Points read off orthographic close-ups (world metres, Blender axes; the camel faces -y): each is a
# (y, z) seen from the side named, found on the surface by casting a ray from that side.
CORNER_LEFT = (-0.8625, 0.574, -1)
# The head is turned about 11 degrees, so its right side sits ~2.7 cm further forward.
CORNER_RIGHT = (-0.890, 0.557, +1)
FRONT = Vector((-0.1, -0.928, 0.558))
REGION = dict(y_max=-0.835, z_min=0.49, z_max=0.62)


def nearest_vertex(bm, target):
    return min(bm.verts, key=lambda v: (v.co - target).length)


def side_vertex(bm, mesh, spec):
    """The vertex nearest to where a ray from the given side (+1 is +x) first meets the camel."""
    y, z, side = spec
    hit, loc, _n, _i = mesh.ray_cast(Vector((side * 2.0, y, z)), Vector((-side, 0, 0)))
    if not hit:
        raise RuntimeError(f"no surface at {spec}")
    return nearest_vertex(bm, loc)


def in_region(v):
    return v.co.y < REGION["y_max"] and REGION["z_min"] < v.co.z < REGION["z_max"]


def concave_path(bm, a, b):
    """Dijkstra where concave (crease) edges are cheap and convex ones costly."""
    cost = {}
    for e in bm.edges:
        if not (in_region(e.verts[0]) and in_region(e.verts[1])):
            continue
        try:
            ang = e.calc_face_angle_signed()
        except ValueError:
            ang = 0.0
        # negative angle = concave crease: cheaper
        cost[e.index] = e.calc_length() * math.exp(4.0 * ang)
    dist = {a.index: 0.0}
    prev = {}
    heap = [(0.0, a.index, a)]
    while heap:
        d, i, v = heapq.heappop(heap)
        if v is b:
            break
        if d > dist.get(i, 1e9):
            continue
        for e in v.link_edges:
            c = cost.get(e.index)
            if c is None:
                continue
            w = e.other_vert(v)
            nd = d + c
            if nd < dist.get(w.index, 1e9):
                dist[w.index] = nd
                prev[w.index] = (v, e)
                heapq.heappush(heap, (nd, w.index, w))
    edges, v = [], b
    while v is not a:
        pv, e = prev[v.index]
        edges.append(e)
        v = pv
    return list(reversed(edges))


def mirrored_vertex(bm, mesh, frame, v):
    """The vertex on the other side of the head's centre plane from v, found by casting a ray
    inwards from outside the cheek along the head's x axis."""
    local = frame.inverted() @ v.co
    local.x = -local.x
    target = frame @ local
    axis = (frame.to_3x3() @ Vector((1, 0, 0))).normalized()
    side = 1 if local.x > 0 else -1
    hit, loc, _n, _i = mesh.ray_cast(target + axis * side * 0.3, -axis * side)
    if not hit:
        raise RuntimeError("mirror corner not on the surface")
    return nearest_vertex(bm, loc)


def find_seam(bm, mesh, frame):
    bm.verts.ensure_lookup_table()
    bm.edges.ensure_lookup_table()
    left = side_vertex(bm, mesh, CORNER_LEFT)
    right = side_vertex(bm, mesh, CORNER_RIGHT)
    front = nearest_vertex(bm, FRONT)
    path = concave_path(bm, right, front) + concave_path(bm, front, left)
    return path, (right, front, left)


def draw_path(points, name="seam_marker"):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = 0.0012
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for p, co in zip(spline.points, points):
        p.co = (*co, 1)
    obj = bpy.data.objects.new(name, curve)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (1, 0, 0, 1)
    curve.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


if __name__ == "__main__":
    from common import shoot

    from head_frame import head_frame

    mesh = camel_mesh()
    frame = head_frame(mesh)[0]
    bm = bmesh.new()
    bm.from_mesh(mesh.data)
    path, (r, f, l) = find_seam(bm, mesh, frame)
    print("CORNERS", tuple(round(c, 3) for c in r.co), tuple(round(c, 3) for c in f.co), tuple(round(c, 3) for c in l.co))
    print("PATH_EDGES", len(path))
    pts, v = [r.co.copy()], r
    for e in path:
        v = e.other_vert(v)
        pts.append(v.co.copy())
    draw_path(pts)
    bpy.context.scene.display.shading.color_type = "MATERIAL"
    prefix = args()[0]
    target = (-0.07, -0.88, 0.57)
    for name, d in [("side", (1, 0, 0)), ("left", (-1, 0, 0)), ("under", (0, -0.3, -1)), ("front", (0, -1, 0))]:
        bpy.context.scene.display.shading.color_type = "TEXTURE"
        shoot(f"{prefix}-{name}.png", target, d, 0.2, 640)
