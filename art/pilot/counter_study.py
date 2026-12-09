"""Build an editable Blender scene from the exact meshes used by the game."""

import json
from pathlib import Path
import subprocess

import bpy


def add_counter_study():
    source = Path(__file__).with_name('export-worktops.mjs')
    kitchens = json.loads(subprocess.check_output(['node', str(source)]))
    scene = bpy.data.scenes.new('Kitchen worktops')
    colors = {}
    for kitchen_index, kitchen in enumerate(kitchens):
        collection = bpy.data.collections.new(kitchen['name'])
        scene.collection.children.link(collection)
        for run_index, layers in enumerate(kitchen['runs']):
            run = bpy.data.objects.new(f"{kitchen['name']} - run {run_index+1}", None)
            collection.objects.link(run)
            run.location.x = kitchen_index*13
            for layer in layers:
                coords = iter(layer['triangles'])
                vertices, indices, faces = [], {}, []
                # Runtime extrusion repeats vertices for flat shading. Weld these
                # copies so moving an edge in Blender moves the connected faces.
                face = []
                for x,y,z in zip(coords,coords,coords):
                    point = (round(x,6),round(-z,6),round(y,6))
                    if point not in indices:
                        indices[point] = len(vertices)
                        vertices.append(point)
                    face.append(indices[point])
                    if len(face) == 3:
                        if len(set(face)) == 3:
                            faces.append(face)
                        face = []
                mesh = bpy.data.meshes.new(layer['name'])
                mesh.from_pydata(vertices,[],faces)
                mesh.update()
                obj = bpy.data.objects.new(layer['name'],mesh)
                collection.objects.link(obj)
                obj.parent = run
                obj.location.z = layer['height']
                color = layer['color']
                if color not in colors:
                    mat = bpy.data.materials.new('Worktop '+color)
                    srgb = [int(color[i:i+2],16)/255 for i in (0,2,4)]
                    rgba = [v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in srgb]+[1]
                    mat.diffuse_color = rgba
                    mat.use_nodes = True
                    shader = mat.node_tree.nodes.get('Principled BSDF')
                    shader.inputs['Base Color'].default_value = rgba
                    shader.inputs['Roughness'].default_value = .53
                    colors[color] = mat
                mesh.materials.append(colors[color])
