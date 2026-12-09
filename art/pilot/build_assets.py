"""Build the original Chef Showdown pilot source and the game's GLB library.

Run with Blender: blender --background --factory-startup --python build_assets.py
"""

from collections import defaultdict
from math import cos, pi, radians, sin
from pathlib import Path
import random
import sys
from types import SimpleNamespace

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree


HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
GLB = HERE.parents[1] / 'client' / 'src' / 'assets' / 'chef-pilot.glb'
PALETTE = {
    'wardrobe-cloth': ('537C84', .87, 0), 'wardrobe-edging': ('E9C777', .79, 0),
    'chef-white': ('FAFAFF', .82, 0), 'pearl': ('EFF0F9', .82, 0),
    'porcelain-blue': ('DFEEF4', .84, 0), 'mist-linen': ('A7C7D8', .86, 0),
    'cool-stitch': ('C1CFDD', .85, 0), 'ink-knit': ('242532', .91, 0),
    'guest-cloth': ('4BA8C5', .84, 0), 'guest-trim': ('B0E2DF', .79, 0),
    'guest-denim': ('394D70', .88, 0), 'guest-hair': ('513340', .64, 0),
    'bag-leather': ('895442', .61, 0),
    'guest-coat': ('D988A6', .86, 0), 'coat-trim': ('F6C4D3', .84, 0),
    'umber-skin': ('A96B50', .62, 0), 'apricot-skin': ('D69875', .64, 0),
    'rosewood': ('713D39', .67, 0), 'espresso': ('392727', .73, 0),
    'black-tea': ('29262D', .64, 0), 'linen': ('F2EADD', .85, 0),
    'oxblood': ('9A413A', .87, 0), 'oat': ('D9BD91', .88, 0),
    'indigo': ('385668', .83, 0), 'slate-cloth': ('39434D', .89, 0),
    'pine-linen': ('286055', .89, 0),
    'ink': ('222C40', .67, .05), 'navy': ('344F68', .42, .14),
    'jade': ('2B847D', .34, .11), 'jade-dark': ('175956', .46, .10),
    'cream': ('F9ECD4', .42, .02), 'steel': ('B4CDD2', .28, .68),
    'copper': ('C67146', .31, .49), 'gold': ('F4AA49', .43, .10),
    'amber': ('D67C26', .43, .07), 'coal': ('24262D', .84, .04),
    'oil': ('9A611F', .26, .16), 'wood': ('B87951', .63, .02),
    'wood-light': ('DAA475', .68, .01), 'clay': ('D85C51', .55, .03),
    'bun': ('DC8434', .5, .0), 'toast': ('A85324', .52, .0),
    'seed': ('F5D68B', .61, .0), 'raw-meat': ('C55B64', .66, .0),
    'fat': ('EFA38C', .74, .0), 'cooked': ('763B29', .75, .0),
    'lettuce': ('589C45', .7, .0), 'overdone': ('3A2827', .87, .0),
    'rice': ('F6EDDF', .63, .0), 'raw-rice': ('D5C1A0', .63, .0),
    'salmon': ('E4664E', .5, .0), 'salmon-light': ('FFBE9D', .5, .0),
    'seaweed': ('31544A', .58, .0), 'denim': ('354A76', .83, .0),
    'skin': ('BF815A', .6, .0), 'glove': ('E7BFA1', .62, .0),
    'porcelain': ('F4DABC', .31, .03), 'persimmon': ('B94D2F', .29, .12),
    'brass': ('DC9D49', .28, .48), 'iron': ('35434B', .47, .44),
    'hot-bronze': ('AD5628', .47, .32), 'walnut': ('734C36', .52, .0),
    'teak': ('CC925F', .66, .0), 'oiled-teak': ('9F6846', .6, .0),
    'edge-steel': ('D2DbD8', .23, .55), 'salmon-dark': ('BC5144', .52, .01),
}
MATERIALS = {}
ASSETS = []


def linear(channel):
    return channel / 12.92 if channel < .04045 else ((channel + .055) / 1.055) ** 2.4


def material(key):
    if key not in MATERIALS:
        tone, rough, metal = PALETTE[key]
        rgb = [linear(int(tone[i:i + 2], 16) / 255) for i in (0, 2, 4)]
        mat = bpy.data.materials.new(key)
        mat.diffuse_color = (*rgb, 1)
        mat.use_nodes = True
        node = mat.node_tree.nodes.get('Principled BSDF')
        node.inputs['Base Color'].default_value = (*rgb, 1)
        node.inputs['Roughness'].default_value = rough
        node.inputs['Metallic'].default_value = metal
        MATERIALS[key] = mat
    return MATERIALS[key]


def xyz(point):
    x, y, z = point
    return (x, -z, y)


def group(name, parent=None, pos=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.empty_display_size = .06
    obj.parent = parent
    obj.location = xyz(pos)
    return obj


def asset(name, kind):
    root = group(name)
    root['asset_type'] = kind
    ASSETS.append(root)
    return root


def finish(obj, name, parent, pos, tone, yaw=0, bevel=0):
    obj.name = name
    obj.parent = parent
    obj.location = xyz(pos)
    obj.rotation_euler.z = radians(yaw)
    obj.data.materials.append(material(tone))
    if bevel:
        modifier = obj.modifiers.new('Soft edges', 'BEVEL')
        modifier.width = bevel
        modifier.segments = 2
        bpy.ops.object.modifier_apply(modifier=modifier.name)
        normals = obj.modifiers.new('Face normals', 'WEIGHTED_NORMAL')
        bpy.ops.object.modifier_apply(modifier=normals.name)
    return obj


def box(parent, name, pos, size, tone, bevel=.012, yaw=0):
    bpy.ops.mesh.primitive_cube_add(size=1)
    obj = bpy.context.object
    w, h, d = size
    obj.scale = (w, d, h)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(obj, name, parent, pos, tone, yaw, bevel)


def oval(parent, name, pos, radii, tone, yaw=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=1)
    obj = bpy.context.object
    w, h, d = radii
    obj.scale = (w, d, h)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return finish(obj, name, parent, pos, tone, yaw)


def loft(parent, name, pos, rings, tone, yaw=0, smooth=False):
    count = len(rings[0])
    points = [xyz(point) for ring in rings for point in ring]
    faces = [(j * count + i, j * count + (i + 1) % count,
              (j + 1) * count + (i + 1) % count, (j + 1) * count + i)
             for j in range(len(rings) - 1) for i in range(count)]
    faces += [tuple(reversed(range(count))), tuple(range(len(points) - count, len(points)))]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for poly in list(mesh.polygons)[:-2]:
        poly.use_smooth = smooth
    return finish(obj, name, parent, pos, tone, yaw)


def turned(parent, name, pos, profile, tone, depth=1, sides=24, yaw=0, variation=0):
    rings = []
    for radius, height in profile:
        ring = []
        for i in range(sides):
            theta = 2 * pi * i / sides
            scale = 1 + variation * (sin(5 * theta + .8) * .54 + cos(9 * theta) * .46)
            ring.append((radius * scale * cos(theta), height, -depth * radius * scale * sin(theta)))
        rings.append(ring)
    return loft(parent, name, pos, rings, tone, yaw, smooth=True)


def chamfered(parent, name, pos, profile, tone):
    rings = []
    for width, depth, cut, height in profile:
        w, d = width / 2, depth / 2
        edge = [(-w + cut, d), (w - cut, d), (w, d - cut), (w, -d + cut),
                (w - cut, -d), (-w + cut, -d), (-w, -d + cut), (-w, d - cut)]
        rings.append([(x, height, z) for x, z in edge])
    return loft(parent, name, pos, rings, tone)


def rod(parent, name, start, end, radius, tone):
    start_v, end_v = Vector(xyz(start)), Vector(xyz(end))
    direction = end_v - start_v
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=radius, depth=direction.length)
    obj = bpy.context.object
    position = [(a + b) / 2 for a, b in zip(start, end)]
    finish(obj, name, parent, position, tone)
    obj.rotation_euler = direction.to_track_quat('Z', 'Y').to_euler()
    return obj


def cylinder(parent, name, pos, radius, height, tone, depth=1):
    return turned(parent, name, pos, [(radius * .92, -height / 2), (radius, -height * .36),
                                    (radius, height * .36), (radius * .92, height / 2)], tone, depth)


def soda_fountain():
    a = asset('soda_machine', 'station')
    chamfered(a, 'Enamel plinth', (0,.88,0),
              [(.64,.65,.075,0),(.77,.71,.08,.045),(.73,.68,.07,.11)], 'persimmon')
    box(a, 'Drip well', (0,1.001,.145), (.60,.033,.28), 'coal', .026)
    for i in range(9):
        box(a, 'Drip grate', ((i-4)*.061,1.023,.139), (.019,.014,.237), 'edge-steel', .005)
    box(a, 'Rolled back panel', (0,1.26,-.20), (.65,.57,.18), 'navy', .066)
    for x in [-.29,.29]:
        rod(a, 'Polished upright', (x,1.05,-.125), (x,1.47,-.125), .025, 'edge-steel')
    chamfered(a, 'Rounded pump canopy', (0,1.41,-.045),
              [(.59,.42,.08,0),(.72,.52,.09,.073),(.74,.53,.11,.21),(.62,.46,.11,.255)], 'clay')
    chamfered(a, 'Ivory crown', (0,1.643,-.045),
              [(.72,.52,.10,0),(.67,.49,.12,.055),(.48,.35,.12,.075)], 'porcelain')
    for i,tone in enumerate(['amber','jade','persimmon']):
        x=(i-1)*.181
        oval(a,'Flavor medallion',(x,1.535,.221),(.061,.058,.015),tone)
        cylinder(a,'Dispensing nozzle',(x,1.402,.114),.035,.093,'iron')
        rod(a,'Lever',(x,1.412,.074),(x,1.305,.089),.014,'steel')
    turned(a,'Tapered soda cup',(-.177,1.03,.151),[(.056,0),(.070,.125),(.075,.132),(.075,.147),(.063,.147)],'cream')
    cylinder(a,'Paper cup band',(-.177,1.10,.151),.064,.042,'clay')
    group('Food_Socket', a, (.15,1.04,.18))


def tea_urn():
    a = asset('tea_brewer', 'station')
    cylinder(a,'Turned hardwood stand',(0,.929,-.045),.30,.10,'walnut',.88)
    turned(a,'Glazed urn',(0,.969,-.07),[(.14,0),(.20,.035),(.248,.135),(.26,.282),
           (.218,.388),(.158,.416),(.142,.408)],'jade',.89)
    turned(a,'Brass mouth',(0,1.357,-.07),[(.191,0),(.189,.036),(.157,.05)],'brass',.89)
    turned(a,'Domed porcelain lid',(0,1.403,-.07),[(.172,0),(.184,.022),(.158,.053),(.097,.084),(.026,.092)],'porcelain',.89)
    oval(a,'Lid knob',(0,1.518,-.07),(.047,.039,.047),'walnut')
    for side in [-1,1]:
        for h in [1.14,1.24]:
            rod(a,'Handle lug',(side*.21,h,-.05),(side*.295,h+.013,-.05),.022,'brass')
        rod(a,'Side handle',(side*.303,1.147,-.05),(side*.303,1.255,-.05),.029,'walnut')
    rod(a,'Spigot neck',(0,1.135,.11),(0,1.135,.276),.035,'brass')
    cylinder(a,'Spigot outlet',(0,1.108,.273),.030,.069,'brass')
    rod(a,'Tap lever',(0,1.145,.23),(.08,1.212,.23),.016,'brass')
    oval(a,'Tap grip',(.085,1.22,.23),(.043,.022,.024),'walnut')
    turned(a,'Tea bowl',(.17,.91,.25),[(.048,0),(.071,.018),(.096,.078),(.093,.091),
           (.080,.09),(.062,.044),(.030,.029)],'porcelain')
    group('Food_Socket',a,(0,.917,.26))


def grill():
    a = asset('grill', 'station')
    group('Food_Socket', a, (0, 1.157, -.047))
    heat = group('Heat_Glow', a)
    chamfered(a, 'Tapered cast housing', (0, .881, -.015),
              [(.75, .70, .12, 0), (.87, .76, .11, .06), (.89, .76, .09, .171), (.83, .70, .11, .207)], 'navy')
    chamfered(a, 'Recessed firebox', (0, .998, -.048),
              [(.72, .59, .075, 0), (.76, .62, .071, .081), (.66, .53, .06, .081), (.59, .46, .05, .016)], 'coal')
    for x in (-.35, .35):
        box(a, 'Cast side cheek', (x, 1.095, -.061), (.106, .096, .62), 'iron', .024)
        for z in (-.215, .15):
            cylinder(a, 'Brass corner stud', (x, 1.151, z), .025, .022, 'brass')
    box(a, 'Angled rear splashguard', (0, 1.195, -.358), (.85, .19, .073), 'iron', .024).rotation_euler.x = -.18
    box(a, 'Brushed rear lip', (0, 1.28, -.372), (.83, .031, .091), 'edge-steel', .01)
    for i in range(7):
        x = (i - 3) * .084
        rod(a, 'Raised round grate', (x - .025, 1.132, -.302), (x + .025, 1.132, .199), .020, 'iron')
        if i < 6:
            rod(a, 'Ceramic burner beneath grate', (x + .036, 1.071, -.261), (x + .074, 1.071, .176), .016, 'hot-bronze')
            rod(heat, 'Heating wick', (x + .039, 1.091, -.241), (x + .072, 1.091, .158), .011, 'hot-bronze')
    box(a, 'Rounded control fascia', (0, .984, .348), (.69, .164, .09), 'persimmon', .029)
    for x in (-.246, .246):
        knob = group('Burner dial', a, (x, 1.012, .407))
        knob.rotation_euler.x = 1.47
        cylinder(knob, 'Dial collar', (0, -.017, 0), .058, .024, 'brass')
        cylinder(knob, 'Fluted knob', (0, .007, 0), .047, .037, 'ink')
        box(knob, 'Dial witness mark', (0, .025, .012), (.013, .008, .039), 'cream', .003)
    for x in (-.074, -.025, .025, .074):
        box(a, 'Recessed vent', (x, .972, .395), (.022, .045, .009), 'ink', .005)


def fryer():
    a = asset('fryer', 'station')
    chamfered(a, 'Enamel kettle shell', (0, .874, -.04),
              [(.69, .68, .10, 0), (.81, .72, .12, .046), (.883, .75, .12, .18), (.857, .737, .12, .231),
               (.706, .592, .106, .231), (.635, .54, .091, .051)], 'jade-dark')
    chamfered(a, 'Rolled steel rim and open vat', (0, 1.088, -.04),
              [(.795, .685, .108, -.096), (.861, .752, .113, 0), (.894, .767, .116, .021), (.846, .71, .112, .048),
               (.698, .576, .09, .048), (.662, .55, .083, .015), (.605, .50, .08, -.09)], 'edge-steel')
    chamfered(a, 'Amber oil level below rim', (0, 1.008, -.04),
              [(.613, .493, .085, 0), (.635, .513, .085, .015)], 'oil')
    box(a, 'Rounded timer housing', (-.28, 1.091, .318), (.225, .15, .165), 'porcelain', .036)
    cylinder(a, 'Mechanical timer dial', (-.28, 1.17, .301), .058, .041, 'ink')
    box(a, 'Timer tick', (-.28, 1.193, .309), (.014, .006, .052), 'brass', .003)
    box(a, 'Heat indicator bezel', (-.284, 1.15, .402), (.109, .046, .02), 'ink', .007)
    for x in (-.416, .416):
        for z in (-.215, .14):
            rod(a, 'Carry lug', (x, .958, z - .039), (x, .958, z + .035), .021, 'brass')
    lamp = group('Heat_Glow', a)
    box(lamp, 'Heat indicator', (-.284, 1.151, .414), (.078, .021, .009), 'hot-bronze', .004)
    basket = group('Fryer_Basket', a, (0, 1.089, -.04))
    group('Food_Socket', basket, (0, .022, -.015))
    for y, w, d in [(.011, .248, .191), (.065, .27, .21), (.143, .293, .236)]:
        for x in (-w, w):
            rod(basket, 'Basket side hoop', (x, y, -d), (x, y, d), .009, 'edge-steel')
        for z in (-d, d):
            rod(basket, 'Basket end hoop', (-w, y, z), (w, y, z), .009, 'edge-steel')
    for i in range(9):
        x = (i - 4) * .057
        rod(basket, 'Basket floor strand', (x, .013, -.193), (x, .013, .193), .005, 'steel')
        for sign in (-1, 1):
            rod(basket, 'Sloping basket end wire', (x, .015, sign * .194), (x * 1.17, .145, sign * .236), .005, 'steel')
    for j in range(7):
        z = (j - 3) * .057
        rod(basket, 'Crossed basket floor strand', (-.247, .016, z), (.247, .016, z), .005, 'steel')
        for sign in (-1, 1):
            rod(basket, 'Sloping basket side wire', (sign * .248, .015, z), (sign * .293, .145, z * 1.20), .006, 'steel')
    for x in (-.091, .091):
        rod(basket, 'Rising brass basket stem', (x, .138, .222), (x, .239, .366), .012, 'brass')
    box(basket, 'Copper bridge grip', (0, .239, .366), (.235, .051, .05), 'persimmon', .016)


def cooker():
    a = asset('rice_cooker', 'station')
    group('Food_Socket', a, (0, 1.103, -.018))
    for x in (-.183, .183):
        for z in (-.145, .145):
            cylinder(a, 'Rubber isolation foot', (x, .915, z), .075, .071, 'ink')
    turned(a, 'Bulging ceramic crock', (0, .934, -.018), [(.222, 0), (.275, .021), (.324, .075),
           (.345, .16), (.329, .235), (.307, .259), (.292, .254), (.233, .094), (.191, .081)], 'porcelain', .94)
    turned(a, 'Enamel skirt', (0, .933, -.018), [(.219, 0), (.274, .022), (.311, .055), (.306, .065)], 'jade-dark', .94)
    turned(a, 'Brass waist band', (0, .934, -.018), [(.312, .061), (.320, .073), (.318, .082)], 'brass', .94)
    turned(a, 'Recessed bowl liner', (0, 1.069, -.018), [(.269, 0), (.305, .068), (.318, .121), (.312, .146),
           (.278, .146), (.259, .107), (.211, .019), (.083, .012)], 'iron', .94, 28)
    for x in (-.349, .349):
        box(a, 'Side grab handle', (x, 1.119, -.012), (.145, .072, .17), 'jade-dark', .029)
        box(a, 'Handle inset', (x, 1.159, -.012), (.103, .013, .095), 'brass', .006)
    box(a, 'Switch panel', (0, 1.073, .301), (.252, .139, .089), 'jade-dark', .032)
    box(a, 'Switch', (.055, 1.06, .354), (.093, .062, .039), 'persimmon', .014)
    box(a, 'Indicator bezel', (-.06, 1.095, .352), (.073, .046, .013), 'walnut', .007)
    lamp = group('Heat_Glow', a)
    oval(lamp, 'Status lens', (-.06, 1.095, .361), (.025, .014, .009), 'hot-bronze')
    for x in (-.103, .103):
        box(a, 'Rear hinge saddle', (x, 1.182, -.293), (.111, .095, .078), 'jade-dark', .015)
    rod(a, 'Exposed brass hinge pin', (-.164, 1.209, -.306), (.164, 1.209, -.306), .024, 'brass')
    lid = group('Cooker_Lid', a, (0, 1.21, -.297))
    for x in (-.071, .071):
        box(lid, 'Lid hinge ear', (x, .023, .023), (.065, .059, .093), 'jade-dark', .016)
    turned(lid, 'Domed enamel lid', (0, .007, .28), [(.275, 0), (.309, .024), (.294, .058),
           (.25, .098), (.18, .128), (.099, .142), (.024, .146)], 'jade', .94)
    turned(lid, 'Lid rolled lip', (0, .013, .28), [(.31, 0), (.318, .008), (.311, .022)], 'brass', .94)
    for x in (-.074, .074):
        rod(lid, 'Raised lifting post', (x, .136, .27), (x, .207, .26), .021, 'iron')
    box(lid, 'Ceramic lifting grip', (0, .208, .26), (.197, .051, .064), 'porcelain', .021)
    for i in range(3):
        cylinder(lid, 'Steam vent', (.121 + .034 * i, .137 - .012 * i, .34), .012, .012, 'jade-dark')


def chopping_board():
    a = asset('chopping_board', 'station')
    group('Food_Socket', a, (-.059, 1.035, .012))
    board = group('Laminated chopping block', a, (0, .889, .01))
    board.rotation_euler.z = .057
    chamfered(board, 'Heavy butcher-block base', (0, 0, 0),
              [(.685, .585, .10, 0), (.756, .644, .12, .026), (.748, .633, .095, .109),
               (.698, .589, .094, .137)], 'oiled-teak')
    chamfered(board, 'Chamfered end-grain working face', (0, .124, 0),
              [(.72, .602, .09, 0), (.695, .58, .094, .016)], 'teak')
    for z in (-.177, -.09, .105, .18):
        box(board, 'Laminated timber seam', (-.048, .141, z), (.447, .003, .008), 'oiled-teak', .002)
    for sign in (-1, 1):
        rod(board, 'Juice channel long edge', (-.234, .143, sign * .234), (.234, .143, sign * .234), .008, 'walnut')
        rod(board, 'Juice channel short edge', (sign * .278, .143, -.19), (sign * .278, .143, .19), .008, 'walnut')
        for end in (-1, 1):
            rod(board, 'Juice channel angled corner', (sign * .278, .143, end * .19), (sign * .234, .143, end * .234), .008, 'walnut')
    knife = group('Board_Knife', a, (.226, 1.036, .012))
    blade_outline = [(.015, .088), (.015, -.065), (.041, -.214), (.097, -.166), (.108, .068), (.08, .102)]
    loft(knife, 'Full tang steel knife', (0, 0, 0),
         [[(x, y, z) for y, z in blade_outline] for x in (-.012, .012)], 'edge-steel')
    rod(knife, 'Ground edge of blade', (-.012, .015, .088), (-.012, .014, -.065), .006, 'steel')
    rod(knife, 'Curved knife point', (-.012, .014, -.065), (-.012, .041, -.214), .006, 'steel')
    box(knife, 'Bolster', (0, .071, .103), (.052, .071, .053), 'brass', .011)
    oval(knife, 'Carved walnut grip', (0, .069, .197), (.035, .042, .118), 'walnut')
    for z in (.159, .228):
        rod(knife, 'Brass handle rivet', (-.037, .071, z), (.037, .071, z), .009, 'brass')


def fish_tray():
    a = asset('fish_tray', 'station')
    chamfered(a, 'Deep ceramic fish pan', (0, .891, -.025),
              [(.606, .49, .103, 0), (.705, .561, .113, .033), (.799, .644, .12, .157),
               (.764, .606, .111, .164), (.667, .503, .094, .07), (.518, .395, .072, .059)], 'jade')
    chamfered(a, 'Porcelain drain insert', (0, .965, -.025),
              [(.538, .407, .079, 0), (.561, .428, .08, .019)], 'porcelain')
    for x in (-.376, .376):
        box(a, 'Molded lifting tab', (x, 1.034, -.025), (.125, .048, .245), 'jade-dark', .015)
    for i in range(5):
        rod(a, 'Drain insert ridge', (-.208, .986, (i - 2) * .067), (.208, .986, (i - 2) * .067), .005, 'steel')


def bun_top(a, y, radius):
    turned(a, 'Glazed bun crown', (0, y, 0), [(radius * r, h) for r, h in
           [(.94, 0), (1, .024), (.982, .062), (.911, .096), (.755, .131), (.46, .155), (.14, .163), (.019, .165)]],
           'bun', .94, sides=32, variation=.017)
    rng = random.Random(4)
    for i in range(17):
        angle = i * 2.40
        f = .79 * ((i + 1) / 17) ** .5
        oval(a, 'Sesame seed', (radius * f * cos(angle), y + .17 - .043 * (f / .79) ** 2,
                               radius * f * sin(angle) * .94), (.015, .006, .006), 'seed', rng.randrange(180))


def patty(a, y, tone, size=.165):
    turned(a, 'Irregular hand-pressed patty', (0, y, 0), [(size * f, h) for f, h in
           [(.83, 0), (.944, .009), (1, .027), (.99, .052), (.903, .068), (.61, .073), (.047, .074)]],
           tone, .93, 26, variation=.09 if tone == 'overdone' else .05)
    rng = random.Random(17)
    edge_tone = 'fat' if tone == 'raw-meat' else 'coal' if tone == 'overdone' else 'overdone'
    for i in range(14):
        angle = i * 2 * pi / 14 + rng.uniform(-.1, .1)
        oval(a, 'Crumb at edge of patty', ((size * .953) * cos(angle), y + rng.uniform(.024, .05),
                                           size * .89 * sin(angle)), (.014, .013, .013), edge_tone)
    for i in range(4):
        x = (i - 1.5) * .064
        if tone == 'raw-meat':
            oval(a, 'Marbling', (x, y + .075, .042 * cos(i * 2)), (.019, .003, .009), 'fat', i * 49)
        else:
            box(a, 'Grill mark', (x, y + .074, 0), (.013, .006, .15 if i in (0, 3) else .19), edge_tone, .003, 19)


def diner_food():
    a = asset('bun', 'food')
    cylinder(a, 'Sliced heel', (0, .03, 0), .159, .057, 'toast', .94)
    bun_top(a, .061, .165)
    for key, tone in [('raw_patty', 'raw-meat'), ('cooked_patty', 'cooked'), ('charred_patty', 'overdone')]:
        patty(asset(key, 'food'), .005, tone)
    a = asset('classic_burger', 'food')
    cylinder(a, 'Bun heel', (0, .04, 0), .184, .075, 'toast', .94)
    cylinder(a, 'Cut bun face', (0, .077, 0), .185, .02, 'seed', .94)
    patty(a, .092, 'cooked', .188)
    turned(a, 'Tan toasted edge of upper bun', (0, .166, 0), [(.166, 0), (.184, .004), (.184, .019)], 'seed', .94)
    bun_top(a, .183, .19)
    a = asset('raw_fries', 'food')
    for i in range(6):
        box(a, 'Potato baton', ((i % 3 - 1) * .065, .022 + .036 * (i // 3), (i % 2 - .5) * .066),
            (.047, .043, .18), 'seed', .009, i * 17 - 32)
    a = asset('crispy_fries', 'food')
    chamfered(a, 'Folded open paper carton', (0, .002, 0),
              [(.142, .117, .017, 0), (.158, .124, .02, .032), (.227, .171, .025, .142),
               (.209, .157, .025, .143), (.137, .104, .013, .025)], 'clay')
    box(a, 'Carton cuff', (0, .133, .073), (.195, .023, .019), 'persimmon', .004)
    box(a, 'Carton mark', (0, .079, .083), (.095, .039, .009), 'cream', .006)
    for i in range(9):
        x = (i % 4 - 1.5) * .048
        z = (i // 4 - 1) * .039
        stick = box(a, 'Golden fry', (x, .157 + .018 * (i % 4), z), (.028, .132, .025), 'gold' if i % 3 else 'amber', .005, i * 13)
        stick.rotation_euler.y = radians(i % 5 * 7 - 14)


def fish(a, y, size, sliced=False, z=0):
    w, h, d = size
    shape = [(-.48, .08), (-.24, .45), (.33, .5), (.49, .27), (.50, -.15), (.27, -.46), (-.29, -.43), (-.49, -.18)]
    # The cross sections taper to the rounded spine and the thin belly edge.
    rings = []
    for breadth, elevation in [(.78, 0), (1, .25), (.94, .70), (.69, .98), (.32, 1.02)]:
        rings.append([(w * breadth * x, h * elevation * (1 - .24 * x + .08 * dep), d * breadth * dep)
                      for x, dep in shape])
    fillet = loft(a, 'Tapered skinless salmon', (0, y, z), rings, 'salmon', smooth=True)
    surface = BVHTree.FromPolygons([v.co for v in fillet.data.vertices], [p.vertices for p in fillet.data.polygons])
    for i in range(3 if sliced else 4):
        center = (i - (1 if sliced else 1.5)) * w * .178
        points = []
        for step in range(9):
            depth = d * (step / 8 - .5) * .71
            x = center + depth * .22 - abs(depth) * .53
            pair = [surface.ray_cast(Vector((edge, -depth, h * 2)), Vector((0, 0, -1)))
                    for edge in (x - .006, x + .006)]
            if all(point is not None for point, _, _, _ in pair):
                points.extend((point.x, point.y, point.z + .0018) for point, _, _, _ in pair)
        if len(points) >= 4:
            mesh = bpy.data.meshes.new('Salmon chevron tissue')
            mesh.from_pydata(points, [], [(j, j + 2, j + 3, j + 1) for j in range(0, len(points) - 2, 2)])
            mesh.update()
            stripe = bpy.data.objects.new('Salmon chevron tissue', mesh)
            bpy.context.collection.objects.link(stripe)
            finish(stripe, 'Salmon chevron tissue', a, (0, y, z), 'salmon-light')


def rice(a, cooked, y=.008):
    tone = 'rice' if cooked else 'raw-rice'
    oval(a, 'Rice mound', (0, y + .045, 0), (.119, .05, .099), tone)
    rng = random.Random(17 if cooked else 11)
    for _ in range(15):
        theta = rng.uniform(0, 2 * pi)
        radius = rng.uniform(.03, .092)
        oval(a, 'Rice grain', (radius * cos(theta), y + .098 - radius * .27, radius * sin(theta) * .89),
             (.025 if cooked else .017, .009, .009), tone, rng.randrange(180))


def sushi_food():
    rice(asset('raw_rice', 'food'), False)
    rice(asset('sushi_rice', 'food'), True)
    fish(asset('raw_salmon', 'food'), .003, (.33, .098, .18))
    a = asset('sliced_salmon', 'food')
    for z in (-.051, .058):
        fish(a, .004, (.237, .041, .09), True, z)
    a = asset('salmon_nigiri', 'food')
    turned(a, 'Glazed ceramic plate', (0, .004, 0), [(.155, 0), (.185, .013), (.205, .032), (.196, .045)], 'jade', .78)
    cylinder(a, 'Plate center', (0, .042, 0), .155, .014, 'cream', .77)
    box(a, 'Rice pillow', (0, .086, 0), (.211, .08, .125), 'rice', .028, 8)
    for x in (-.07, -.02, .04, .074):
        oval(a, 'Rice texture', (x, .112, .063), (.019, .012, .012), 'rice', 8)
    fish(a, .12, (.237, .043, .129), True)


def consolidate(parent):
    by_material = defaultdict(list)
    for child in list(parent.children):
        if child.type == 'MESH':
            by_material[child.data.materials[0].name].append(child)
        else:
            consolidate(child)
    for name, meshes in by_material.items():
        if len(meshes) < 2:
            continue
        bpy.ops.object.select_all(action='DESELECT')
        for mesh in meshes:
            mesh.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        bpy.ops.object.join()
        meshes[0].name = f'{parent.name} - {name}'


def point_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()


def catalog_label(parent, caption, x, y, size):
    data = bpy.data.curves.new(caption, 'FONT')
    data.body = caption
    data.align_x = 'CENTER'
    data.size = size
    label = bpy.data.objects.new(caption, data)
    bpy.context.collection.objects.link(label)
    label.parent = parent
    label.location = (x, y, -.014)
    label.data.materials.append(material('cream'))


def make_catalog():
    # Align the display surfaces of stations and food without changing game transforms.
    coordinates = {
        'grill': (-3.6, 2), 'fryer': (-2.4, 2), 'soda_machine': (-1.2, 2), 'rice_cooker': (0, 2),
        'tea_brewer': (1.2, 2), 'chopping_board': (2.4, 2), 'fish_tray': (3.6, 2),
        'bun': (-3.4, .65), 'raw_patty': (-2.45, .65), 'cooked_patty': (-1.5, .65),
        'charred_patty': (-.55, .65), 'classic_burger': (1.5, .65), 'crispy_fries': (2.6, .65),
        'raw_fries': (3.5, .65), 'raw_rice': (-3.35, -.65), 'sushi_rice': (-2.37, -.65),
        'raw_salmon': (-1.36, -.65), 'sliced_salmon': (-.35, -.65), 'salmon_nigiri': (1.32, -.65),
        'chef_diner': (-2.7, -3.05), 'chef_sushi': (-.88, -3.05),
        'buyer_shirt': (.95, -3.05), 'buyer_coat': (2.75, -3.05),
    }
    labels = {'charred_patty': 'Burnt patty', 'sushi_rice': 'Cooked rice', 'chef_diner': 'Diner chef', 'chef_sushi': 'Sushi chef'}
    staging = group('Render staging')
    for root in ASSETS:
        if root['asset_type'] == 'wardrobe':
            continue
        x, y = coordinates[root.name]
        kind = root['asset_type']
        height = .84 if kind == 'station' else 0
        root.location = (x, y, -height + .055)
        caption = labels.get(root.name, root.name.replace('_', ' ').capitalize())
        catalog_label(staging, caption, x, y - (.57 if kind == 'station' else .45), .13 if kind != 'food' else .107)
        if kind in ('chef', 'buyer'):
            continue
        size = 1.18 if kind == 'station' else .7
        box(staging, 'Display plinth', (x, .024, -y), (size, .058, size * .82), 'navy' if kind == 'station' else 'cream', .035)
    box(staging, 'Studio floor', (0, -.18, 0), (200, .32, 200), 'ink', .035)
    bpy.ops.object.camera_add(location=(2.1, -13, 15.6))
    camera = bpy.context.object
    point_at(camera, (0, .1, .2))
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = 9.8
    bpy.context.scene.camera = camera
    for name, origin, energy, size, color in [
        ('Key', (-3, -4, 7), 1520, 3.4, (1, .86, .72)),
        ('Fill', (4, -1, 3), 620, 5, (.58, .74, 1)),
        ('Rim', (1, 4, 5), 1650, 3.4, (1, .74, .52)),
    ]:
        bpy.ops.object.light_add(type='AREA', location=origin)
        lamp = bpy.context.object
        lamp.name = name
        lamp.data.energy = energy
        lamp.data.size = size
        lamp.data.color = color
        point_at(lamp, (0, 0, .1))
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 14
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1440
    scene.render.resolution_y = 1050
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(HERE / 'pilot-catalog.png')
    scene.world.color = (.20, .20, .20)
    bpy.ops.object.select_all(action='DESELECT')


def render_station_closeups():
    """Arrange the exported parts for a separate low, three-quarter review render."""
    positions = {
        'grill': (-1.29, .87), 'fryer': (0, 1.17), 'rice_cooker': (1.26, .74),
        'chopping_board': (-.79, -.63), 'fish_tray': (.76, -.68),
    }
    for obj in bpy.data.objects:
        if obj.parent and obj.parent.name == 'Render staging' and obj.name != 'Studio floor':
            obj.hide_render = True

    for root in ASSETS:
        if root.name in positions:
            root.location = (*positions[root.name], -.871)
        else:
            for obj in [root, *root.children_recursive]:
                obj.hide_render = True

    bpy.data.objects['Cooker_Lid'].rotation_euler.x = -.93
    bpy.data.objects['Fryer_Basket'].location.z += .105
    salmon = bpy.data.objects['raw_salmon']
    salmon.location = (.75, -.64, .119)
    salmon.scale = (1.32, 1.32, 1.32)
    for obj in [salmon, *salmon.children_recursive]:
        obj.hide_render = False

    scene = bpy.context.scene
    camera = scene.camera
    camera.location = (2.44, -7, 4.8)
    point_at(camera, (0, .22, .16))
    camera.data.ortho_scale = 4.16
    scene.render.resolution_x = 1550
    scene.render.resolution_y = 1100
    scene.render.filepath = str(HERE / 'station-closeups.png')
    bpy.ops.render.render(write_still=True)


def render_chef_closeups():
    for obj in bpy.data.objects:
        if obj.parent and obj.parent.name == 'Render staging' and obj.name != 'Studio floor':
            obj.hide_render = True
    for root in ASSETS:
        show = root['asset_type'] == 'chef'
        for obj in [root, *root.children_recursive]:
            obj.hide_render = not show
        if not show:
            continue
        diner = root.name == 'chef_diner'
        root.location = (-.54 if diner else .54, 0, 0)
        root.rotation_euler.z = radians(16 if diner else -28)
        elbow = next(c for c in root.children_recursive if c.name.startswith('Chef_Elbow_R'))
        elbow.rotation_euler.x = -.55 if diner else -.27
    scene = bpy.context.scene
    scene.camera.location = (.10, -6, 2.13)
    point_at(scene.camera, (0, 0, .87))
    scene.camera.data.ortho_scale = 2.58
    scene.render.resolution_x = 1100
    scene.render.resolution_y = 860
    scene.render.filepath = str(HERE / 'chef-closeups.png')
    bpy.ops.render.render(write_still=True)


def render_buyer_closeups():
    for root in ASSETS:
        show = root['asset_type'] == 'buyer'
        for obj in [root, *root.children_recursive]:
            obj.hide_render = not show
        if show:
            shirt = root.name == 'buyer_shirt'
            root.location = (-.44 if shirt else .44, 0, 0)
            root.rotation_euler.z = radians(12 if shirt else -16)
    scene = bpy.context.scene
    scene.camera.location = (.08, -6, 2.13)
    point_at(scene.camera, (0, 0, .80))
    scene.camera.data.ortho_scale = 2.20
    scene.render.filepath = str(HERE / 'buyer-closeups.png')
    bpy.ops.render.render(write_still=True)


def main():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    grill()
    fryer()
    cooker()
    soda_fountain()
    tea_urn()
    chopping_board()
    fish_tray()
    diner_food()
    sushi_food()
    from chef_figures import build_chef
    from buyer_figures import build_buyer
    from service_wardrobe import build_wardrobe, stage_wardrobe
    api = SimpleNamespace(xyz=xyz, group=group, asset=asset, loft=loft, oval=oval, finish=finish, material=material)
    for outfit in ('diner', 'sushi'):
        build_chef(outfit, api)
    for outfit in ('shirt', 'coat'):
        build_buyer(outfit, api)
    build_wardrobe(api)
    for root in ASSETS:
        consolidate(root)
    GLB.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(GLB), export_format='GLB', export_apply=False,
                             export_extras=True, export_animations=False)
    stage_wardrobe(ASSETS)
    make_catalog()
    from counter_study import add_counter_study
    add_counter_study()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / 'chef-showdown-pilot.blend'), compress=True)
    bpy.ops.render.render(write_still=True)
    render_station_closeups()
    render_chef_closeups()
    render_buyer_closeups()


if __name__ == '__main__':
    main()
