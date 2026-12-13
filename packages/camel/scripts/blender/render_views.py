"""Workbench renders of a .blend for review.

blender -b <file.blend> --python render_views.py -- <out_prefix> <preset>
Presets: muzzle (front, side, three-quarter, under), head, body.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import args, shoot  # noqa: E402

prefix, preset = args()[:2]
size = int(args()[2]) if len(args()) > 2 else 640
MUZZLE = (-0.07, -0.88, 0.58)
HEAD = (0.0, -0.84, 0.6)
views = {
    "muzzle": [("front", MUZZLE, (0, -1, 0), 0.2), ("side", MUZZLE, (1, 0, 0), 0.2),
               ("left", MUZZLE, (-1, 0, 0), 0.2), ("34", MUZZLE, (0.8, -1, 0.15), 0.22),
               ("under", MUZZLE, (0, -0.3, -1), 0.2)],
    "head": [("side", HEAD, (1, 0, 0.05), 0.45), ("34", HEAD, (0.9, -1, 0.2), 0.5), ("front", HEAD, (0, -1, 0.05), 0.4)],
    "body": [("side", (0, 0, 0), (1, 0, 0), 2.1), ("34", (0, 0, 0), (1, -1.2, 0.3), 2.3)],
}[preset]
for name, target, direction, scale in views:
    shoot(f"{prefix}-{name}.png", target, direction, scale, size)
