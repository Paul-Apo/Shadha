"""Shared helpers for the headless Blender model-prep scripts.

Run every script as: blender -b [file.blend] --python <script>.py -- [args]
Axes after glTF import: z is up, the camel faces -y, x is its side.
"""
import sys
import bpy
from mathutils import Vector


def args():
    """Arguments after the `--` on the Blender command line."""
    return sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def camel_mesh():
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("mouth_")]
    return max(meshes, key=lambda o: len(o.data.polygons))


def setup_workbench(size=640):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "TEXTURE"
    scene.display.shading.show_specular_highlight = True
    scene.display.shading.show_backface_culling = True
    scene.render.resolution_x = size
    scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"
    world = scene.world or bpy.data.worlds.new("World")
    scene.world = world
    world.color = (0.93, 0.89, 0.82)


def camera(name="cam"):
    cam = bpy.data.objects.get(name)
    if cam is None:
        data = bpy.data.cameras.new(name)
        cam = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    return cam


def shoot(path, target, direction, scale, size=640):
    """Orthographic render looking at `target` from `direction`, `scale` metres across."""
    setup_workbench(size)
    cam = camera()
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = scale
    cam.data.clip_start = 0.001
    cam.data.clip_end = 20
    d = Vector(direction).normalized()
    cam.location = Vector(target) + d * 4
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
