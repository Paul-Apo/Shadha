"""Step 0: import the source camel, report what it contains, decimate it, save a working .blend.

blender -b --python inspect_and_decimate.py -- <source.glb> <out.blend> [target_tris]
"""
import bpy
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import args, camel_mesh  # noqa: E402

src, out = args()[:2]
target = int(args()[2]) if len(args()) > 2 else 120000

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src, merge_vertices=True)
for o in bpy.data.objects:
    print("OBJECT", o.name, o.type, "parent", o.parent.name if o.parent else None)
mesh = camel_mesh()
me = mesh.data
tris = sum(len(p.vertices) - 2 for p in me.polygons)
print("MESH", mesh.name, "verts", len(me.vertices), "tris", tris)
print("SHAPE_KEYS", me.shape_keys.key_blocks.keys() if me.shape_keys else None)
print("VERTEX_GROUPS", [g.name for g in mesh.vertex_groups])
print("ARMATURES", [o.name for o in bpy.data.objects if o.type == "ARMATURE"])
print("MATERIALS", [m.name for m in me.materials])
for img in bpy.data.images:
    print("IMAGE", img.name, tuple(img.size))
print("DIMENSIONS", tuple(round(v, 3) for v in mesh.dimensions), "LOCATION", tuple(mesh.location))
# Bake any object transform into the mesh, so later scripts work in plain world space.
for o in bpy.data.objects:
    o.select_set(o == mesh)
bpy.context.view_layer.objects.active = mesh
mesh.parent = None
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(bpy.data.objects):
    if o != mesh:
        bpy.data.objects.remove(o)
mesh.name = "camel"
# Non-manifold / loose parts tell us whether the mouth or eyes are separate shells.
import bmesh  # noqa: E402

bm = bmesh.new()
bm.from_mesh(me)
islands = 0
seen = set()
for v in bm.verts:
    if v.index in seen:
        continue
    islands += 1
    stack = [v]
    while stack:
        x = stack.pop()
        if x.index in seen:
            continue
        seen.add(x.index)
        stack.extend(e.other_vert(x) for e in x.link_edges)
boundary = sum(1 for e in bm.edges if e.is_boundary)
print("ISLANDS", islands, "BOUNDARY_EDGES", boundary)
bm.free()

# Keep the head (the muzzle, lips and eyes are cut and animated) near full detail; the body takes
# the rest of the triangle budget.
HEAD_Y, HEAD_Z = -0.70, 0.42
head_ids = [v.index for v in me.vertices if v.co.y < HEAD_Y and v.co.z > HEAD_Z]
head_tris = sum(1 for p in me.polygons if all(me.vertices[i].co.y < HEAD_Y and me.vertices[i].co.z > HEAD_Z for i in p.vertices))
print("HEAD tris", head_tris)
head_keep = min(head_tris, int(target * 0.4))
group = mesh.vertex_groups.new(name="body")
body_ids = sorted(set(range(len(me.vertices))) - set(head_ids))
group.add(body_ids, 1.0, "REPLACE")
# Pass 1: decimate only the body (vertices in the "body" group), down to the remaining budget.
mod = mesh.modifiers.new("decimate_body", "DECIMATE")
mod.ratio = min(1.0, (target - head_keep) / max(1, tris - head_tris))
mod.vertex_group = "body"
mod.vertex_group_factor = 1000.0
mod.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=mod.name)
tris_mid = sum(len(p.vertices) - 2 for p in me.polygons)
print("AFTER_BODY tris", tris_mid)
# Pass 2: bring the whole mesh to the target, which now mostly thins the head.
if tris_mid > target:
    mod = mesh.modifiers.new("decimate_all", "DECIMATE")
    mod.ratio = target / tris_mid
    mod.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=mod.name)
mesh.vertex_groups.clear()
tris2 = sum(len(p.vertices) - 2 for p in me.polygons)
print("DECIMATED tris", tris2, "verts", len(me.vertices))
bpy.ops.wm.save_as_mainfile(filepath=out, compress=False)
print("SAVED", out)
