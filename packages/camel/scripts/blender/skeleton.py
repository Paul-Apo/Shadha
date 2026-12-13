"""Step 2: give the camel a skeleton and bind it with automatic (bone heat) weights.

blender -b mouth.blend --python skeleton.py -- <out.blend>

Bones: root, spine0-2, neck0-4, head, jaw, ear.L/R.0-1, tail0-2, and upper/lower/foot for each leg.
Joint positions come from orthographic side views (900 px across 2.1 m, centred on the origin);
the midline joints take their x from the mesh, since the neck and head curve a little sideways.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
from common import args, camel_mesh  # noqa: E402
from mouth import HINGE  # noqa: E402

FRONT_X, HIND_X = 0.115, 0.12


def side(px, py, x=0.0):
    """A point read off the 900 px side view, in Blender axes (the camel faces -y)."""
    return Vector((x, (px / 900 - 0.5) * 2.1, (0.5 - py / 900) * 2.1))


def resample(points, n):
    """n+1 evenly spaced points along a polyline."""
    lengths = [0.0]
    for a, b in zip(points, points[1:]):
        lengths.append(lengths[-1] + (b - a).length)
    total = lengths[-1]
    out = []
    for k in range(n + 1):
        t = total * k / n
        for i in range(len(points) - 1):
            if lengths[i + 1] >= t or i == len(points) - 2:
                f = (t - lengths[i]) / max(1e-9, lengths[i + 1] - lengths[i])
                out.append(points[i].lerp(points[i + 1], f))
                break
    return out


def centre_x(verts, co, r=0.03):
    near = [v.x for v in verts if abs(v.y - co.y) < r and abs(v.z - co.z) < r]
    return (min(near) + max(near)) / 2 if near else co.x


HEAD_CX = -0.04  # the head's centre line, halfway between the eyes
POLL = Vector((-0.035, -0.685, 0.625))  # where the skull sits on the neck, behind the ears


def ear_points(verts):
    """Ear tips: on each side, the vertex sticking out furthest sideways and up from the head.
    The root sits 7 cm back along the line towards the top of the skull."""
    region = [v for v in verts if -0.76 < v.y < -0.66 and v.z > 0.62]
    out = {}
    for name, sign in (("L", 1), ("R", -1)):
        tip = max(region, key=lambda v: (v.x - HEAD_CX) * sign + (v.z - 0.62))
        inward = (Vector((HEAD_CX, tip.y, 0.62)) - tip).normalized()
        base = tip + inward * 0.07
        out[name] = (base, base.lerp(tip, 0.5), tip.copy())
    return out


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def ear_weights(mesh, arm):
    """Explicit ear weights: a capsule along each ear, split between its two bones; bone heat
    spreads ears over the skull, because the ears are thin and close to it."""
    groups = {g.name: g for g in mesh.vertex_groups}
    head = groups["head"]
    for s in ("L", "R"):
        b0 = arm.data.bones[f"ear.{s}.0"]
        b1 = arm.data.bones[f"ear.{s}.1"]
        base, tip = b0.head_local, b1.tail_local
        axis = tip - base
        length = axis.length
        axis.normalize()
        g0, g1 = groups[f"ear.{s}.0"], groups[f"ear.{s}.1"]
        for v in mesh.data.vertices:
            ws = {g.group: g.weight for g in v.groups}
            old = ws.get(g0.index, 0.0) + ws.get(g1.index, 0.0)
            t = (v.co - base).dot(axis) / length
            r = ((v.co - base) - axis * (t * length)).length
            ear = smoothstep(-0.05, 0.2, t) * (1 - smoothstep(0.02 + 0.01 * (1 - t), 0.035 + 0.01 * (1 - t), r)) if -0.05 < t < 1.15 else 0.0
            if ear <= 0 and old <= 0:
                continue
            rest = sum(w for gi, w in ws.items() if gi not in (g0.index, g1.index))
            # everything that is not ear goes to the head (keeps the neck's share as it was)
            if ear > 0:
                for gi in list(ws):
                    if gi not in (g0.index, g1.index):
                        mesh.vertex_groups[gi].add([v.index], ws[gi] * (1 - ear) / max(rest, 1e-6) * (1 - 0) if rest > 0 else 0.0, "REPLACE")
                if rest <= 0:
                    head.add([v.index], 1 - ear, "REPLACE")
            elif old > 0:
                head.add([v.index], ws.get(head.index, 0.0) + old, "REPLACE")
            tip_share = smoothstep(0.35, 0.75, t)
            if ear > 0:
                g0.add([v.index], ear * (1 - tip_share), "REPLACE")
                g1.add([v.index], ear * tip_share, "REPLACE")
            else:
                g0.remove([v.index])
                g1.remove([v.index])


def bones_layout(verts):
    spine = [side(760, 320), side(600, 300), side(440, 320), side(370, 330)]
    neck = resample([side(370, 330), side(295, 380), side(215, 375), side(175, 300), POLL], 5)
    head_base = neck[-1]
    snout = Vector((-0.1, -0.93, 0.6))
    tail = resample([side(822, 318), side(832, 420), side(842, 535)], 3)
    for p in spine + neck[:-1] + tail:
        p.x = centre_x(verts, p)
    ears = ear_points(verts)
    B = []

    def bone(name, parent, head, tail):
        B.append((name, parent, head.copy(), tail.copy()))

    bone("root", None, Vector((0, 0, -0.8)), Vector((0, -0.2, -0.8)))
    bone("spine0", "root", spine[0], spine[1])
    bone("spine1", "spine0", spine[1], spine[2])
    bone("spine2", "spine1", spine[2], spine[3])
    for i in range(5):
        bone(f"neck{i}", "spine2" if i == 0 else f"neck{i - 1}", neck[i], neck[i + 1])
    bone("head", "neck4", head_base, snout)
    bone("jaw", "head", HINGE, Vector((-0.1, -0.92, 0.53)))
    for s in ("L", "R"):
        base, mid, tip = ears[s]
        bone(f"ear.{s}.0", "head", base, mid)
        bone(f"ear.{s}.1", f"ear.{s}.0", mid, tip)
    for i in range(3):
        bone(f"tail{i}", "spine0" if i == 0 else f"tail{i - 1}", tail[i], tail[i + 1])
    for s, sign in (("L", 1), ("R", -1)):
        fx, hx = sign * FRONT_X, sign * HIND_X
        bone(f"front.upper.{s}", "spine2", side(415, 420, fx), side(460, 625, fx))
        bone(f"front.lower.{s}", f"front.upper.{s}", side(460, 625, fx), side(465, 745, fx))
        bone(f"front.foot.{s}", f"front.lower.{s}", side(465, 745, fx), side(440, 790, fx))
        bone(f"hind.upper.{s}", "spine0", side(755, 400, hx), side(805, 600, hx))
        bone(f"hind.lower.{s}", f"hind.upper.{s}", side(805, 600, hx), side(792, 745, hx))
        bone(f"hind.foot.{s}", f"hind.lower.{s}", side(792, 745, hx), side(770, 790, hx))
    return B


def build_armature(layout):
    data = bpy.data.armatures.new("rig")
    arm = bpy.data.objects.new("rig", data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    for o in bpy.data.objects:
        o.select_set(o == arm)
    bpy.ops.object.mode_set(mode="EDIT")
    for name, parent, head, tail in layout:
        eb = data.edit_bones.new(name)
        eb.head, eb.tail = head, tail
        # Same roll rule for every bone, so local axes are predictable.
        eb.align_roll(Vector((0, 0, 1)) if abs((tail - head).normalized().z) < 0.9 else Vector((0, -1, 0)))
        if parent:
            eb.parent = data.edit_bones[parent]
            eb.use_connect = False
        eb.use_deform = name != "root"
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm


NECK_GROUPS = ["spine2", "neck0", "neck1", "neck2", "neck3", "neck4", "head"]


def beard_weights(mesh):
    """The fur beard hanging under the chin swings with the head as one piece. Split between
    head and neck, its strands would stretch from chin to throat whenever the head lifts."""
    head = mesh.vertex_groups["head"]
    neck = {mesh.vertex_groups[n].index for n in NECK_GROUPS if n != "head" and n in mesh.vertex_groups}
    moved = 0
    for v in mesh.data.vertices:
        b = smoothstep(-0.67, -0.72, v.co.y) * smoothstep(0.26, 0.32, v.co.z) * smoothstep(0.5, 0.47, v.co.z)
        if b <= 0:
            continue
        ws = {g.group: g.weight for g in v.groups}
        from_neck = sum(w for g, w in ws.items() if g in neck) * b
        if from_neck <= 0:
            continue
        for g, w in ws.items():
            if g in neck:
                mesh.vertex_groups[g].add([v.index], w * (1 - b), "REPLACE")
        head.add([v.index], ws.get(head.index, 0.0) + from_neck, "REPLACE")
        moved += 1
    print("BEARD", moved)


def smooth_neck(mesh, sigma=0.02, passes=2):
    """Blurs the neck and head weights in space. Bone heat hands neighbouring strands of the long
    throat fur to different neck bones, which tears the fur into a zigzag when the neck bends."""
    from mathutils.kdtree import KDTree

    groups = [mesh.vertex_groups[n].index for n in NECK_GROUPS if n in mesh.vertex_groups]
    col = {g: i for i, g in enumerate(groups)}
    verts = mesh.data.vertices
    weights = [[0.0] * len(groups) for _ in verts]
    eligible = []
    for v in verts:
        ws = {g.group: g.weight for g in v.groups if g.weight > 0}
        total = sum(ws.values())
        neck = sum(w for g, w in ws.items() if g in col)
        if total > 0 and neck / total > 0.99:
            for g, w in ws.items():
                if g in col:
                    weights[v.index][col[g]] = w / total
            # The muzzle and mouth stay as the mouth set them.
            if not (v.co.y < -0.66 and v.co.z > 0.4):
                eligible.append(v.index)
    kd = KDTree(len(eligible))
    for i in eligible:
        kd.insert(verts[i].co, i)
    kd.balance()
    near = {i: kd.find_range(verts[i].co, sigma * 2.5) for i in eligible}
    for _ in range(passes):
        nxt = {}
        for i in eligible:
            acc = [0.0] * len(groups)
            norm = 0.0
            for _co, j, d in near[i]:
                k = math.exp(-(d * d) / (2 * sigma * sigma))
                norm += k
                wj = weights[j]
                for c in range(len(groups)):
                    acc[c] += wj[c] * k
            nxt[i] = [a / norm for a in acc]
        for i, w in nxt.items():
            weights[i] = w
    for i in eligible:
        for c, g in enumerate(groups):
            w = weights[i][c]
            if w > 0.002:
                mesh.vertex_groups[g].add([i], w, "REPLACE")
            else:
                mesh.vertex_groups[g].remove([i])
    print("NECK SMOOTHED", len(eligible))


def bind(arm, mesh):
    jaw_group = mesh.vertex_groups.get("jaw")
    jaw_of = {}
    if jaw_group:
        for v in mesh.data.vertices:
            for g in v.groups:
                if g.group == jaw_group.index:
                    jaw_of[v.index] = g.weight
        mesh.vertex_groups.remove(jaw_group)
    for o in bpy.data.objects:
        o.select_set(o in (arm, mesh))
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    # The mouth: split the head's share between head and jaw by the mouth's own jaw weights,
    # which bone heat cannot know (it would spread the jaw into the upper lip).
    head_g, jaw_g = mesh.vertex_groups["head"], mesh.vertex_groups["jaw"]
    for v in mesh.data.vertices:
        ws = {g.group: g.weight for g in v.groups}
        share = ws.get(head_g.index, 0.0) + ws.get(jaw_g.index, 0.0)
        j = jaw_of.get(v.index, 0.0)
        if v.co.y < -0.66 and v.co.z > 0.4:
            if share < 0.95 and j > 0:
                # In the muzzle the head owns everything bone heat gave to the neck.
                share = 1.0
                for g in list(v.groups):
                    if g.group not in (head_g.index, jaw_g.index):
                        mesh.vertex_groups[g.group].remove([v.index])
            head_g.add([v.index], share * (1 - j), "REPLACE")
            if share * j > 0:
                jaw_g.add([v.index], share * j, "REPLACE")
            else:
                jaw_g.remove([v.index])
    # Normalise and keep the four strongest influences (what glTF skinning carries).
    bpy.context.view_layer.objects.active = mesh
    for o in bpy.data.objects:
        o.select_set(o == mesh)
    ear_weights(mesh, arm)
    beard_weights(mesh)
    smooth_neck(mesh)
    bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode="ALL", lock_active=False)


def bind_parts(arm):
    for o in bpy.data.objects:
        if o.type == "MESH" and o.name.startswith("mouth_"):
            o.parent = arm
            m = o.modifiers.new("rig", "ARMATURE")
            m.object = arm


def main():
    out = args()[0]
    mesh = camel_mesh()
    verts = [v.co.copy() for v in mesh.data.vertices]
    layout = bones_layout(verts)
    for name, parent, h, t in layout:
        print("BONE", name, tuple(round(c, 3) for c in h), tuple(round(c, 3) for c in t))
    arm = build_armature(layout)
    bind(arm, mesh)
    bind_parts(arm)
    print("GROUPS", len(mesh.vertex_groups))
    bpy.ops.wm.save_as_mainfile(filepath=out, compress=False)
    print("SAVED", out)


if __name__ == "__main__":
    main()
