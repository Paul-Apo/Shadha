"""Checkpoint renders for the skeleton: strong poses, to catch bad weights.

blender -b rig.blend --python test_poses.py -- <out_prefix>
Rotations are in degrees about world axes: x is the camel's side axis (+ is nose/tip down or
forward), y its length (roll), z up (turn).
"""
import math
import os
import sys

import bpy
from mathutils import Quaternion, Vector

sys.path.insert(0, os.path.dirname(__file__))
from common import args, camel_mesh, shoot  # noqa: E402

prefix = args()[0]
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
mesh = camel_mesh()

POSES = {
    "rest": {},
    "head_up": {"neck3": (-12, 0, 0), "neck4": (-15, 0, 0), "head": (-18, 0, 0)},
    "toss": {"neck2": (-8, 0, 0), "neck3": (-18, 0, 0), "neck4": (-22, 0, 0), "head": (-30, 0, 0), "jaw": (22, 0, 0)},
    "bow": {"neck0": (12, 0, 0), "neck1": (18, 0, 0), "neck2": (20, 0, 0), "neck3": (14, 0, 0), "head": (15, 0, 0)},
    "tilt": {"neck4": (0, 0, 14), "head": (0, 26, 10)},
    "ears_fwd": {"ear.L.0": (45, 0, 0), "ear.R.0": (45, 0, 0), "ear.L.1": (15, 0, 0), "ear.R.1": (15, 0, 0)},
    "ears_back": {"ear.L.0": (-45, 0, 0), "ear.R.0": (-45, 0, 0)},
    "ears_split": {"ear.L.0": (40, 0, 0), "ear.R.0": (-40, 0, 0)},
    "stomp": {"front.upper.L": (-30, 0, 0), "front.lower.L": (65, 0, 0), "front.foot.L": (20, 0, 0)},
    "tail": {"tail0": (0, 0, 25), "tail1": (0, 0, 25), "tail2": (0, 0, 20)},
    # The live laugh at the top of a "ha": what the kiosk actually shows.
    "laugh": {
        "neck0": (-1.7, 0, 0), "neck1": (-2.5, 0, 0), "neck2": (-2.8, 0, 0), "neck3": (-3.1, 0, 0),
        "neck4": (-6.9, 0, 0), "head": (-23, 0, 0), "jaw": (20, 0, 0),
        "_keys": {"mouth_open": 1.0, "upper_lip_lift": 0.4},
    },
}


def pose(spec):
    for pb in arm.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = (1, 0, 0, 0)
    keys = mesh.data.shape_keys.key_blocks if mesh.data.shape_keys else {}
    for kb in keys:
        kb.value = spec.get("_keys", {}).get(kb.name, 0.0)
    for name, rot in spec.items():
        if name == "_keys":
            continue
        rx, ry, rz = rot
        pb = arm.pose.bones[name]
        rest = (arm.matrix_world @ pb.bone.matrix_local).to_quaternion()
        q = Quaternion(Vector((0, 0, 1)), math.radians(rz)) @ Quaternion(Vector((0, 1, 0)), math.radians(ry)) @ Quaternion(Vector((1, 0, 0)), math.radians(rx))
        pb.rotation_quaternion = rest.inverted() @ q @ rest
    bpy.context.view_layer.update()


which = args()[1].split(",") if len(args()) > 1 else list(POSES)
for name in which:
    pose(POSES[name])
    if name.startswith("ears") or name in ("toss", "tilt", "laugh"):
        shoot(f"{prefix}-{name}.png", (-0.04, -0.75, 0.6), (0.9, -1.0, 0.25), 0.55, 512)
    else:
        shoot(f"{prefix}-{name}.png", (0, 0, 0), (1, -0.9, 0.25), 2.3, 512)
