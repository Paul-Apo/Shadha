"""The head's own frame, measured from the painted eyes, so mouth and eyelid work can be symmetric.

The source head is turned and tilted a little, so world axes do not line up with it. Eyes are the
darkest patches of the base colour texture in the head region.
"""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector

EYE_DARK = 0.10  # luminance below this (0..1) counts as eye


def texture_luminance(image, size=1024):
    small = image.copy()
    small.scale(size, size)
    px = np.empty(size * size * 4, dtype=np.float32)
    small.pixels.foreach_get(px)
    bpy.data.images.remove(small)
    px = px.reshape(size, size, 4)
    return 0.2126 * px[..., 0] + 0.7152 * px[..., 1] + 0.0722 * px[..., 2]


def base_image(mesh):
    for node in mesh.data.materials[0].node_tree.nodes:
        if node.type == "TEX_IMAGE" and node.image and max(node.image.size) >= 8000:
            return node.image
    return max((n.image for n in mesh.data.materials[0].node_tree.nodes if n.type == "TEX_IMAGE"),
               key=lambda i: i.size[0])


def vertex_luminance(mesh, lum):
    """Mean luminance at each vertex's UVs (head region only, to save time)."""
    me = mesh.data
    size = lum.shape[0]
    uv = me.uv_layers.active.data
    acc, cnt = {}, {}
    for loop in me.loops:
        co = me.vertices[loop.vertex_index].co
        if co.y > -0.7 or co.z < 0.5:
            continue
        u, v = uv[loop.index].uv
        l = lum[min(size - 1, max(0, int(v * size))), min(size - 1, max(0, int(u * size)))]
        acc[loop.vertex_index] = acc.get(loop.vertex_index, 0.0) + float(l)
        cnt[loop.vertex_index] = cnt.get(loop.vertex_index, 0) + 1
    return {i: acc[i] / cnt[i] for i in acc}


def eye_centres(mesh, lum_by_vertex):
    me = mesh.data
    # Dark texels above the muzzle and behind the nostrils (which are dark too).
    dark = [me.vertices[i].co.copy() for i, l in lum_by_vertex.items() if l < EYE_DARK and me.vertices[i].co.z > 0.6 and me.vertices[i].co.y > -0.89]
    if len(dark) < 20:
        raise RuntimeError(f"only {len(dark)} dark vertices; eyes not found")
    # Two clusters split by the plane through their mean, along x.
    mx = sum(c.x for c in dark) / len(dark)
    a = [c for c in dark if c.x > mx]
    b = [c for c in dark if c.x <= mx]
    ca = sum(a, Vector()) / len(a)
    cb = sum(b, Vector()) / len(b)
    return ca, cb, a, b  # ca is the +x eye


def head_frame(mesh):
    """Matrix from head space to world. Head space: origin between the eyes, +x towards the +x eye,
    -y forward (the way the snout points), +z up."""
    lum = texture_luminance(base_image(mesh))
    by_vertex = vertex_luminance(mesh, lum)
    right, left, _, _ = eye_centres(mesh, by_vertex)
    origin = (right + left) / 2
    x = (right - left).normalized()
    tip = min((v.co for v in mesh.data.vertices), key=lambda c: c.y)
    fwd = tip - origin
    fwd = (fwd - x * fwd.dot(x)).normalized()  # forward, perpendicular to the eye axis
    y = -fwd
    z = x.cross(y).normalized()
    m = Matrix((x, y, z)).transposed().to_4x4()
    m.translation = origin
    return m, right, left, by_vertex


if __name__ == "__main__":
    from common import camel_mesh

    mesh = camel_mesh()
    m, r, l, _ = head_frame(mesh)
    yaw = math.degrees(math.atan2(m.col[0][1], m.col[0][0]))
    roll = math.degrees(math.asin(max(-1, min(1, m.col[0][2]))))
    pitch = math.degrees(math.atan2(-m.col[1][2], -m.col[1][1]))
    print("EYE_R", tuple(round(c, 3) for c in r), "EYE_L", tuple(round(c, 3) for c in l))
    print("YAW", round(yaw, 1), "ROLL", round(roll, 1), "PITCH", round(pitch, 1), "ORIGIN", tuple(round(c, 3) for c in m.translation))
