"""Step 4a: export the rigged camel (skin, shape keys as morph targets) to an uncompressed GLB.
The optimise step (scripts/model/optimise-rigged.mjs) compresses it.

blender -b eyes.blend --python export.py -- <out.glb>
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
from common import args  # noqa: E402

out = args()[0]
for o in list(bpy.data.objects):
    if o.type not in ("MESH", "ARMATURE"):
        bpy.data.objects.remove(o)
for o in bpy.data.objects:
    if o.type == "MESH" and o.data.shape_keys:
        for kb in o.data.shape_keys.key_blocks:
            kb.value = 0.0
bpy.ops.export_scene.gltf(
    filepath=out,
    export_format="GLB",
    export_yup=True,
    export_skins=True,
    export_def_bones=False,
    export_morph=True,
    export_morph_normal=False,
    export_animations=False,
    export_apply=False,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_image_format="JPEG",
)
print("EXPORTED", out, os.path.getsize(out))
