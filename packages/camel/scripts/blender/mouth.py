"""Step 1: open the camel's mouth.

Splits the lip seam so the lips can part, weights the lower jaw (vertex group "jaw"), builds an
inner mouth (dark cavity, lower teeth, tongue) and adds lip shape keys.

blender -b base.blend --python mouth.py -- <out.blend>
"""
import heapq
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(__file__))
from common import args, camel_mesh  # noqa: E402
from head_frame import head_frame  # noqa: E402
from seam import find_seam  # noqa: E402

# Jaw hinge (world), below and behind the eyes, read off the side views.
HINGE = Vector((-0.04, -0.775, 0.592))
# The underside of the chin; the fur beard hangs below it.
CHIN_Z = 0.48
HEAD_REGION = dict(y_max=-0.66, z_min=0.40)
NEAR = 0.05  # geodesic reach (m) of the lip labelling


def smoothstep(a, b, x):
    if a == b:
        return 1.0 if x >= b else 0.0
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def in_head(co):
    return co.y < HEAD_REGION["y_max"] and co.z > HEAD_REGION["z_min"]


def geodesic(seeds, limit):
    """Multi-source Dijkstra along edges, up to `limit` metres. Returns {vert: distance}."""
    dist = {v: 0.0 for v in seeds}
    heap = [(0.0, id(v), v) for v in seeds]
    heapq.heapify(heap)
    while heap:
        d, _, v = heapq.heappop(heap)
        if d > dist.get(v, 1e9):
            continue
        for e in v.link_edges:
            w = e.other_vert(v)
            nd = d + e.calc_length()
            if nd < limit and nd < dist.get(w, 1e9):
                dist[w] = nd
                heapq.heappush(heap, (nd, id(w), w))
    return dist


def split_seam(bm, path, corners):
    """Cut the seam open (corners stay joined). Returns (upper copies, lower copies)."""
    seam_verts = set()
    for e in path:
        seam_verts.update(e.verts)
    seam_verts -= {corners[0], corners[2]}
    bmesh.ops.split_edges(bm, edges=path)
    bm.verts.ensure_lookup_table()
    # After the split, each seam vertex has two copies, one on each lip. Each lip's copies form one
    # chain of open (boundary) edges; label each whole chain by which side its faces lie on.
    positions = {tuple(round(c, 6) for c in v.co) for v in seam_verts if v.is_valid}
    copies = {v for v in bm.verts if tuple(round(c, 6) for c in v.co) in positions}
    chains, seen = [], set()
    for v in copies:
        if v in seen:
            continue
        chain, stack = [], [v]
        while stack:
            x = stack.pop()
            if x in seen:
                continue
            seen.add(x)
            chain.append(x)
            for e in x.link_edges:
                w = e.other_vert(x)
                if e.is_boundary and w in copies:
                    stack.append(w)
        chains.append(chain)
    chains.sort(key=len, reverse=True)
    print("CHAINS", [len(c) for c in chains[:4]])
    a, b = chains[0], chains[1]

    def above(chain):
        total = 0.0
        for v in chain:
            centre = sum((f.calc_center_median() for f in v.link_faces), Vector()) / len(v.link_faces)
            total += centre.z - v.co.z
        return total / len(chain)

    upper, lower = (a, b) if above(a) > above(b) else (b, a)
    return upper, lower


def jaw_weights(bm, upper, lower, corners, frame):
    right, front, left = corners
    up_axis = (frame.to_3x3() @ Vector((0, 0, 1))).normalized()
    fwd = (frame.to_3x3() @ Vector((0, -1, 0))).normalized()
    # The lip plane runs through both corners and the hinge; below it is jaw.
    n = (right.co - HINGE).cross(left.co - HINGE).normalized()
    if n.dot(up_axis) < 0:
        n = -n
    d_up = geodesic(upper, NEAR)
    d_low = geodesic(lower, NEAR)
    weights = {}
    for v in bm.verts:
        if not in_head(v.co):
            continue
        plane = smoothstep(0.012, -0.012, n.dot(v.co - HINGE))
        du, dl = d_up.get(v), d_low.get(v)
        if du is not None and dl is not None:
            soft = du / (du + dl + 1e-9)
            mix = smoothstep(0.02, 0.045, min(du, dl))
            base = soft * (1 - mix) + plane * mix
        elif dl is not None:
            base = 1.0 if dl < 0.02 else plane
        elif du is not None:
            base = 0.0 if du < 0.02 else plane
        else:
            base = plane
        back = smoothstep(-0.015, 0.03, fwd.dot(v.co - HINGE))
        # The fur beard hanging under the chin belongs to the throat, not the jaw: tied to the
        # jaw, it tears away from the neck whenever the mouth opens or the head lifts.
        under = smoothstep(CHIN_Z - 0.04, CHIN_Z, v.co.z)
        weights[v] = base * back * under
    # Smooth, so the corners and the cheeks stretch instead of folding. The slit has no edges
    # across it, so the lips stay sharply separate.
    for _ in range(6):
        new = {}
        for v, w in weights.items():
            ns = [weights.get(e.other_vert(v), 0.0) for e in v.link_edges]
            new[v] = 0.5 * w + 0.5 * (sum(ns) / len(ns)) if ns else w
        weights = new
    # Keep the lip edges themselves crisp.
    for v in lower:
        weights[v] = max(weights.get(v, 0.0), 0.98)
    for v in upper:
        weights[v] = 0.0
    return weights, d_up, d_low


def ellipsoid(name, centre, axes, frame_rot, segments=24, rings=12):
    """A closed ellipsoid mesh in world space; axes are (lateral, forward, up) semi-axes."""
    me = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=1.0)
    scale = Matrix.Diagonal((axes[0], axes[1], axes[2], 1.0))
    bmesh.ops.transform(bm, matrix=Matrix.Translation(centre) @ frame_rot.to_4x4() @ scale, verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return obj


def material(name, color, roughness=0.8):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    mat.diffuse_color = (*color, 1)
    return mat


def weight_parts(obj, jaw_of):
    """Give a mouth part vertex groups "head" and "jaw" from a function of world position."""
    head = obj.vertex_groups.new(name="head")
    jaw = obj.vertex_groups.new(name="jaw")
    for v in obj.data.vertices:
        w = jaw_of(v.co)
        if w > 0:
            jaw.add([v.index], w, "REPLACE")
        if w < 1:
            head.add([v.index], 1 - w, "REPLACE")


def keep_inside(obj, skin, margin):
    """Pull every vertex that is outside the skin, or closer than `margin` to it, to `margin`
    under the surface, so mouth parts line the muzzle and never show through the coat."""
    bvh = BVHTree.FromObject(skin, bpy.context.evaluated_depsgraph_get())
    for v in obj.data.vertices:
        loc, normal, _i, dist = bvh.find_nearest(v.co)
        if loc is None:
            continue
        outside = (v.co - loc).dot(normal) > 0
        if outside or dist < margin:
            v.co = loc - normal * margin
    obj.data.update()


def build_inner_mouth(corners, lower, frame, skin):
    right, front, left = corners
    rot = frame.to_3x3().normalized()
    lat = (rot @ Vector((1, 0, 0))).normalized()
    fwd = (rot @ Vector((0, -1, 0))).normalized()
    up = (rot @ Vector((0, 0, 1))).normalized()
    mid = (right.co + left.co) / 2
    length = fwd.dot(front.co - mid)
    width = (right.co - left.co).length
    # Axes for ellipsoid(): (lateral, forward, up) map to the head frame's (x, -y, z).
    frame_rot = Matrix((lat, fwd, up)).transposed()
    seam_z = sum((v.co for v in lower), Vector()) / len(lower)
    centre = mid + fwd * (length * 0.32) + up * (up.dot(seam_z - mid) - 0.004)
    # Inside out, with back faces culled: from outside only its far inner wall shows, like a real
    # mouth, and any part poking through the skin is invisible.
    cavity = ellipsoid("mouth_cavity", centre - fwd * (length * 0.2), (width * 0.6, length * 1.05, 0.03), frame_rot, 40, 20)
    keep_inside(cavity, skin, 0.005)
    cavity.data.flip_normals()
    inside = material("mouth_inside", (0.05, 0.022, 0.018), 1.0)
    inside.use_backface_culling = True
    cavity.data.materials.append(inside)
    cz = up.dot(centre)
    weight_parts(cavity, lambda co: smoothstep(0.004, -0.004, up.dot(co) - cz))

    tongue = ellipsoid("mouth_tongue", centre - up * 0.009 - fwd * 0.004, (width * 0.24, length * 0.42, 0.006), frame_rot, 16, 8)
    keep_inside(tongue, skin, 0.012)
    tongue.data.materials.append(material("mouth_tongue", (0.42, 0.17, 0.15), 0.55))
    weight_parts(tongue, lambda co: 1.0)

    # Lower incisors: a short curved strip just inside the front of the lower lip.
    me = bpy.data.meshes.new("mouth_teeth")
    teeth = bpy.data.objects.new("mouth_teeth", me)
    bpy.context.scene.collection.objects.link(teeth)
    ring = sorted((v for v in lower if fwd.dot(v.co - mid) > length * 0.72), key=lambda v: lat.dot(v.co))
    step = max(1, len(ring) // 12)
    ring = ring[::step]
    bm = bmesh.new()
    rows = []
    for v in ring:
        inward = (centre - v.co)
        inward = (inward - up * up.dot(inward)).normalized()
        base = v.co + inward * 0.007 - up * 0.006
        rows.append((bm.verts.new(base), bm.verts.new(base + up * 0.006 + inward * 0.001)))
    for (a0, a1), (b0, b1) in zip(rows, rows[1:]):
        bm.faces.new((a0, b0, b1, a1))
    bm.to_mesh(me)
    bm.free()
    keep_inside(teeth, skin, 0.007)
    teeth.data.materials.append(material("mouth_teeth", (0.86, 0.8, 0.66), 0.35))
    weight_parts(teeth, lambda co: 1.0)
    return cavity, tongue, teeth


def add_shape_keys(obj, bm_index_weights, corners, frame, jaw):
    """Lip shape keys, all in the head's frame, with soft falloffs."""
    right, front, left = (c.co.copy() for c in corners)
    rot = frame.to_3x3().normalized()
    lat = (rot @ Vector((1, 0, 0))).normalized()
    fwd = (rot @ Vector((0, -1, 0))).normalized()
    up = (rot @ Vector((0, 0, 1))).normalized()
    mid = (right + left) / 2
    me = obj.data
    if not me.shape_keys:
        obj.shape_key_add(name="Basis", from_mix=False)

    def key(name, offset_of):
        sk = obj.shape_key_add(name=name, from_mix=False)
        for i, du, dl in bm_index_weights:
            off = offset_of(me.vertices[i].co, du, dl, jaw.get(i, 0.0))
            if off is not None:
                sk.data[i].co = me.vertices[i].co + off

    def near(d, r):
        return math.exp(-((d / r) ** 2)) if d is not None else 0.0

    def lower_side(du, dl):
        return dl is not None and (du is None or dl < du)

    def upper_side(du, dl):
        return du is not None and (dl is None or du <= dl)

    def mouth_open(co, du, dl, j):
        if lower_side(du, dl):
            g = near(dl, 0.018)
            return (-up * 0.005 + fwd * 0.002) * g
        if upper_side(du, dl):
            g = near(du, 0.014) * smoothstep(-0.01, 0.02, fwd.dot(co - mid))
            return up * 0.003 * g
        return None

    def lips_wide(co, du, dl, j):
        c = max(math.exp(-(((co - right).length / 0.026) ** 2)), math.exp(-(((co - left).length / 0.026) ** 2)))
        if c < 1e-3:
            return None
        side = 1 if lat.dot(co - mid) > 0 else -1
        return (-fwd * 0.011 + up * 0.007 + lat * side * 0.003) * c

    def upper_lip_lift(co, du, dl, j):
        if not upper_side(du, dl):
            return None
        g = near(du, 0.02) * smoothstep(0.0, 0.03, fwd.dot(co - mid))
        return (up * 0.007 + fwd * 0.002) * g

    def wobble(sign):
        def f(co, du, dl, j):
            if not upper_side(du, dl):
                return None
            s = lat.dot(co - front) * sign
            g = near(du, 0.02) * smoothstep(-0.004, 0.012, s) * smoothstep(0.0, 0.02, fwd.dot(co - mid))
            return (lat * sign * 0.004 - up * 0.003) * g

        return f

    def chew(co, du, dl, j):
        if j < 1e-3:
            return None
        return (lat * 0.006 + fwd * 0.0015) * j

    key("mouth_open", mouth_open)
    key("lips_wide", lips_wide)
    key("upper_lip_lift", upper_lip_lift)
    key("lip_wobble_left", wobble(-1))
    key("lip_wobble_right", wobble(+1))
    key("chew", chew)


def main():
    out = args()[0]
    mesh = camel_mesh()
    frame = head_frame(mesh)[0]
    bm = bmesh.new()
    bm.from_mesh(mesh.data)
    path, corners = find_seam(bm, mesh, frame)
    print("SEAM edges", len(path))
    upper, lower = split_seam(bm, path, corners)
    print("SPLIT upper", len(upper), "lower", len(lower))
    weights, d_up, d_low = jaw_weights(bm, upper, lower, corners, frame)
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    corner_cos = [c.co.copy() for c in corners]
    rows = [(v.index, d_up.get(v), d_low.get(v)) for v in bm.verts if in_head(v.co)]
    jaw = {v.index: w for v, w in weights.items() if w > 1e-4}
    lower_copy = [v.co.copy() for v in lower]
    bm.to_mesh(mesh.data)
    bm.free()
    mesh.data.update()

    group = mesh.vertex_groups.new(name="jaw")
    for i, w in jaw.items():
        group.add([i], min(1.0, w), "REPLACE")

    class P:  # plain stand-ins for the corner vertices, now that the bmesh is gone
        def __init__(self, co):
            self.co = co

    pc = [P(c) for c in corner_cos]
    build_inner_mouth(pc, [P(c) for c in lower_copy], frame, mesh)
    add_shape_keys(mesh, rows, pc, frame, jaw)
    bpy.ops.wm.save_as_mainfile(filepath=out, compress=False)
    print("SAVED", out)


if __name__ == "__main__":
    main()
