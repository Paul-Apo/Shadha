"""Checkpoint renders for the eyes: rest, half closed, blink, happy squint.

blender -b eyes.blend --python test_eyes.py -- <out_prefix>
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
from common import args, shoot  # noqa: E402

prefix = args()[0]
lids = bpy.data.objects["eyelids"]
for state in ("rest", "half_closed", "blink", "happy_squint"):
    for kb in lids.data.shape_keys.key_blocks[1:]:
        kb.value = 1.0 if kb.name == state else 0.0
    bpy.context.view_layer.update()
    shoot(f"{prefix}-{state}-r.png", (0.05, -0.85, 0.635), (1, -0.6, 0.15), 0.09, 400)
    shoot(f"{prefix}-{state}-l.png", (-0.152, -0.749, 0.633), (-1, -0.5, 0.15), 0.09, 400)
    shoot(f"{prefix}-{state}-head.png", (-0.04, -0.8, 0.62), (0.7, -1, 0.2), 0.35, 400)
