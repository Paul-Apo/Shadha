"""Checkpoint renders for the mouth: the jaw opened by a temporary hinge bone, and each lip shape.

blender -b mouth.blend --python test_mouth.py -- <out_prefix>
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(__file__))
from common import args, camel_mesh, shoot  # noqa: E402
from head_frame import head_frame  # noqa: E402
from mouth import HINGE  # noqa: E402

prefix = args()[0]
mesh = camel_mesh()
frame = head_frame(mesh)[0]
lat = (frame.to_3x3() @ Vector((1, 0, 0))).normalized()
parts = [o for o in bpy.data.objects if o.type == "MESH"]
for o in parts:
    if "head" not in o.vertex_groups:
        g = o.vertex_groups.new(name="head")
        jaw = o.vertex_groups.get("jaw")
        for v in o.data.vertices:
            w = 0.0
            for ge in v.groups:
                if jaw and ge.group == jaw.index:
                    w = ge.weight
            g.add([v.index], 1.0 - w, "REPLACE")

arm_data = bpy.data.armatures.new("test_rig")
arm = bpy.data.objects.new("test_rig", arm_data)
bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
head = arm_data.edit_bones.new("head")
head.head, head.tail = HINGE + Vector((0, 0.05, 0)), HINGE + Vector((0, 0.05, 0.08))
jb = arm_data.edit_bones.new("jaw")
jb.head = HINGE
jb.tail = HINGE + Vector((0, -0.1, -0.02))
jb.align_roll(Vector((0, 0, 1)))
bpy.ops.object.mode_set(mode="OBJECT")
for o in parts:
    m = o.modifiers.new("rig", "ARMATURE")
    m.object = arm

view = (-0.07, -0.875, 0.565)


def set_pose(open_deg=0.0, keys=None):
    pb = arm.pose.bones["jaw"]
    pb.rotation_mode = "XYZ"
    # Rotate about the head's lateral axis, in the bone's local space.
    local_axis = (arm.matrix_world @ arm.data.bones["jaw"].matrix_local).to_3x3().inverted() @ lat
    pb.rotation_mode = "AXIS_ANGLE"
    pb.rotation_axis_angle = (math.radians(open_deg), *local_axis)
    for kb in mesh.data.shape_keys.key_blocks[1:]:
        kb.value = (keys or {}).get(kb.name, 0.0)


shots = [
    ("closed", 0, {}), ("open30", 6, {"mouth_open": 0.3}), ("open60", 12, {"mouth_open": 0.6}),
    ("open100", 20, {"mouth_open": 1.0}), ("smile", 0, {"lips_wide": 1.0, "upper_lip_lift": 0.4}),
    ("wobble", 4, {"lip_wobble_left": 1.0, "mouth_open": 0.3}), ("chew", 3, {"chew": 1.0}),
    ("lift", 3, {"upper_lip_lift": 1.0}),
]
which = args()[1].split(",") if len(args()) > 1 else None
for name, deg, keys in shots:
    if which and name not in which:
        continue
    set_pose(deg, keys)
    for vname, d in [("34", (0.9, -1.0, 0.1)), ("side", (1, 0, 0)), ("front", (-0.2, -1, 0.15))]:
        shoot(f"{prefix}-{name}-{vname}.png", view, d, 0.24, 512)
