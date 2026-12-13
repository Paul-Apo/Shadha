"""Draw the skeleton as red sticks over Workbench renders, to check joint placement.

blender -b rig.blend --python render_rig.py -- <out_prefix> [body|head]
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
from common import args, shoot  # noqa: E402
from seam import draw_path  # noqa: E402

prefix = args()[0]
preset = args()[1] if len(args()) > 1 else "body"
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
for b in arm.data.bones:
    m = draw_path([arm.matrix_world @ b.head_local, arm.matrix_world @ b.tail_local], "bone_" + b.name)
    m.data.bevel_depth = 0.004 if preset == "body" else 0.002
    m.show_in_front = True
bpy.context.scene.display.shading.color_type = "MATERIAL"
for o in bpy.data.objects:
    if o.type == "MESH":
        o.display_type = "WIRE" if False else "TEXTURED"
bpy.context.scene.display.shading.show_xray = True
bpy.context.scene.display.shading.xray_alpha = 0.6
if preset == "body":
    views = [("side", (0, 0, 0), (1, 0, 0), 2.2), ("front", (0, 0, 0), (0, -1, 0), 2.0), ("top", (0, 0, 0), (0, 0, 1), 2.2)]
else:
    views = [("side", (-0.04, -0.76, 0.6), (1, 0, 0), 0.45), ("front", (-0.04, -0.76, 0.6), (0, -1, 0.1), 0.45),
             ("top", (-0.04, -0.76, 0.6), (0, 0, 1), 0.45), ("back", (-0.04, -0.76, 0.6), (0, 1, 0.3), 0.45)]
for name, t, d, sc in views:
    shoot(f"{prefix}-{name}.png", t, d, sc, 512)
