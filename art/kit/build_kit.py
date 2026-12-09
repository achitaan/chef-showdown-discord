"""Chef Showdown kitchen kit: chunky bevelled station and furniture models for the game's GLB library.

Run headless:  blender --background --factory-startup --python art/kit/build_kit.py
Writes client/src/assets/kitchen-kit.glb, art/kit/kitchen-kit.blend, art/kit/kit-preview.png,
art/kit/kit-preview-top.png and art/kit/build_kit.log.

Conventions: one kitchen tile is 1 x 1; every asset root sits at the tile centre on the counter
top (z = 0) and its working face looks down -Y (the cooks' aisle; +Z in the game). Moving parts
are separate child empties: fryer_Basket, cooker_Lid, cooker_Rice, chop_Knife, prep_Knife.
Furniture (bench, tabletop, pedestal, stool, lowtable, cushion) stands on the floor (z = 0) at real
size; the game tints its materials per room by name (seat, stripe, table-top, low-a ...).
Everything here is original work.
"""
from math import cos, pi, radians, sin, sqrt
from pathlib import Path
import sys
import traceback

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
GLB = HERE.parents[1] / 'client' / 'src' / 'assets' / 'kitchen-kit.glb'
LOG = HERE / 'build_kit.log'
log_lines = []


def log(*parts):
    log_lines.append(' '.join(str(p) for p in parts))
    print(*parts)
    LOG.write_text('\n'.join(log_lines) + '\n')


# name: (hex, roughness, metallic[, emission hex, strength])
PAL = {
    'iron': ('20242b', .42, .2), 'iron-light': ('343b46', .38, .25), 'bed': ('0d0908', .8, 0),
    'ember': ('ffc040', .6, 0, 'ff7a00', 1.25), 'steel': ('c3ccd6', .26, .75), 'knob': ('121418', .4, .1),
    'red': ('e2343c', .4, 0), 'cream': ('fff4e2', .42, 0), 'led-red': ('ff4b3a', .3, 0, 'ff2a1a', .9),
    'led-green': ('5bf06a', .3, 0, '22d438', 1.0),
    'fry-blue': ('2f8fd6', .4, .02), 'fry-deep': ('1a5c93', .45, .02), 'fry-lip': ('86caf5', .3, .05),
    'oil': ('f5b62a', .2, 0), 'wire': ('b4c4d1', .3, .6), 'handle': ('1d1716', .5, 0), 'hoop': ('4a3731', .5, .1),
    'teal': ('2b8a94', .45, 0), 'slate': ('514c5c', .4, .1), 'screen': ('23202b', .28, .1),
    'tap-yellow': ('ffd23a', .35, 0), 'tap-blue': ('3da9f5', .35, 0), 'mint': ('8ff0e4', .3, 0, '5fe8d8', .8),
    'pot-blue': ('637e94', .36, .13), 'pot-band': ('303e4f', .31, .2), 'black': ('161922', .36, .1),
    'rice': ('fbf7ee', .7, 0),
    'kettle': ('19c3d3', .3, .05), 'kettle-band': ('8ff0f2', .3, .05), 'kettle-dark': ('0d8fa3', .3, .05),
    'burner': ('2a2f36', .5, .2), 'walnut': ('5a3a26', .7, 0), 'walnut-light': ('7a5033', .7, 0),
    'bin': ('17935d', .45, 0), 'bin-light': ('34c98a', .42, 0), 'bin-dark': ('0f2b24', .6, 0),
    'board': ('24466b', .45, 0), 'board-top': ('487a9b', .52, 0), 'board-rim': ('183759', .34, .12), 'board-deep': ('14283e', .5, 0),
    'grate': ('4b5562', .34, .35), 'chrome': ('d6cdea', .22, .8),
    'seat': ('e0525d', .5, 0), 'seat-deep': ('b53c49', .55, 0), 'seat-light': ('ea6a72', .45, 0), 'stripe': ('fff3ee', .5, 0),
    'table-rim': ('ffd3da', .4, 0), 'table-top': ('ee7479', .35, 0), 'stool': ('f47a90', .45, 0), 'stool-deep': ('c9566e', .5, 0),
    'low-a': ('6f4a35', .7, 0), 'low-b': ('7c5540', .7, 0), 'low-c': ('66432f', .7, 0), 'low-dark': ('4a3023', .75, 0),
    'cushion': ('c2392f', .7, 0), 'cushion-dark': ('8f2a24', .75, 0),
    'wood-a': ('f0cb93', .7, 0), 'wood-b': ('dfb06c', .7, 0), 'wood-c': ('efc486', .7, 0),
    'blade': ('e9f0f6', .2, .6), 'grip': ('2c1f1a', .6, 0), 'brass': ('e0b85c', .35, .5),
    'pad-rim': ('ffc928', .42, 0), 'pad': ('fffaf0', .3, 0), 'floor': ('d9c9a8', .8, 0),
}
MATS = {}


def lin(c):
    return c / 12.92 if c < .04045 else ((c + .055) / 1.055) ** 2.4


def rgb(hexa):
    return [lin(int(hexa[i:i + 2], 16) / 255) for i in (0, 2, 4)]


def material(key):
    if key in MATS:
        return MATS[key]
    spec = PAL[key]
    mat = bpy.data.materials.new(key)
    mat.use_nodes = True
    mat.diffuse_color = (*rgb(spec[0]), 1)
    node = mat.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value = (*rgb(spec[0]), 1)
    node.inputs['Roughness'].default_value = spec[1]
    node.inputs['Metallic'].default_value = spec[2]
    if len(spec) > 3:
        node.inputs['Emission Color'].default_value = (*rgb(spec[3]), 1)
        node.inputs['Emission Strength'].default_value = spec[4]
    MATS[key] = mat
    return mat


ROOTS = []


def asset(name):
    root = bpy.data.objects.new('kit_' + name, None)
    bpy.context.collection.objects.link(root)
    root['asset_type'] = 'kit'
    ROOTS.append(root)
    return root


def pivot(name, parent, loc=(0, 0, 0)):
    ob = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(ob)
    ob.parent = parent
    ob.location = loc
    return ob


def finish(bm, name, mat, parent, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0, segs=3):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.parent = parent
    ob.location = loc
    ob.rotation_euler = rot
    me.materials.append(material(mat))
    for poly in me.polygons:
        poly.use_smooth = True
    if bevel:
        mod = ob.modifiers.new('Bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = segs
        mod.limit_method = 'ANGLE'
        mod.angle_limit = radians(35)
    wn = ob.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    wn.keep_sharp = True
    return ob


def box(parent, name, size, loc, mat, bevel=.03, rot=(0, 0, 0), segs=3):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    b = min(bevel, min(size) * .45)
    return finish(bm, name, mat, parent, loc, rot, b, segs)


def cyl(parent, name, r, h, loc, mat, bevel=.012, rot=(0, 0, 0), r2=None, n=28):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)
    return finish(bm, name, mat, parent, loc, rot, min(bevel, h * .45, r * .45), 2)


def lathe(parent, name, profile, mat, loc=(0, 0, 0), n=40, rot=(0, 0, 0)):
    """Surface of revolution about Z from (radius, z) pairs, bottom to top."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-5:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * cos(2 * pi * i / n), r * sin(2 * pi * i / n), z)) for i in range(n)])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                bm.faces.new((a[0], b[i], b[j]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    return finish(bm, name, mat, parent, loc, rot)


def torus(parent, name, R, r, loc, mat, n=40, m=12, rot=(0, 0, 0), arc=2 * pi):
    bm = bmesh.new()
    closed = abs(arc - 2 * pi) < 1e-5
    count = n if closed else n + 1
    rings = []
    for i in range(count):
        a = arc * i / n
        rings.append([bm.verts.new(((R + r * cos(2 * pi * k / m)) * cos(a), (R + r * cos(2 * pi * k / m)) * sin(a), r * sin(2 * pi * k / m))) for k in range(m)])
    for i in range(n if closed else n):
        a, b = rings[i], rings[(i + 1) % count]
        for k in range(m):
            bm.faces.new((a[k], b[k], b[(k + 1) % m], a[(k + 1) % m]))
    return finish(bm, name, mat, parent, loc, rot)


def spline(points, per=8):
    """Catmull-Rom through the points (open)."""
    pts = [Vector(p) for p in points]
    ext = [pts[0] * 2 - pts[1], *pts, pts[-1] * 2 - pts[-2]]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for s in range(per):
            t = s / per
            out.append(.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(pts[-1])
    return out


def rounded_rect(hx, hy, corner, z=0, per=6):
    pts = []
    for cx, cy, start in ((hx - corner, hy - corner, 0), (-hx + corner, hy - corner, 90), (-hx + corner, -hy + corner, 180), (hx - corner, -hy + corner, 270)):
        for i in range(per + 1):
            a = radians(start + 90 * i / per)
            pts.append(Vector((cx + corner * cos(a), cy + corner * sin(a), z)))
    return pts


def formed(parent, name, sections, mat, loc=(0,0,0)):
    """Stack rounded-rectangle sections; corner radius independent of panel thickness."""
    bm=bmesh.new()
    rings=[[bm.verts.new(p) for p in rounded_rect(*section)] for section in sections]
    bm.faces.new(rings[0])
    for a,b in zip(rings,rings[1:]):
        for i in range(len(a)):
            j=(i+1)%len(a)
            bm.faces.new((a[i],a[j],b[j],b[i]))
    bm.faces.new(rings[-1])
    return finish(bm,name,mat,parent,loc)


def tube(parent, name, path, radius, mat, loc=(0, 0, 0), closed=False, sides=10, caps=True, rot=(0, 0, 0)):
    """Round tube swept along a polyline with a rotation-minimising frame."""
    pts = [Vector(p) for p in path]
    n = len(pts)
    bm = bmesh.new()
    rings = []
    normal = None
    for i, p in enumerate(pts):
        if closed:
            tangent = (pts[(i + 1) % n] - pts[i - 1]).normalized()
        else:
            tangent = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        if normal is None:
            seed = Vector((0, 0, 1)) if abs(tangent.z) < .9 else Vector((1, 0, 0))
            normal = (seed - tangent * seed.dot(tangent)).normalized()
        else:
            normal = (normal - tangent * normal.dot(tangent)).normalized()
        binormal = tangent.cross(normal)
        rings.append([bm.verts.new(p + radius * (cos(2 * pi * k / sides) * normal + sin(2 * pi * k / sides) * binormal)) for k in range(sides)])
    for i in range(n if closed else n - 1):
        a, b = rings[i], rings[(i + 1) % n]
        for k in range(sides):
            bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    if caps and not closed:
        bm.faces.new(rings[0])
        bm.faces.new(list(reversed(rings[-1])))
    return finish(bm, name, mat, parent, loc, rot)


def ball(parent, name, r, loc, mat, scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=r)
    for v in bm.verts:
        v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2]))
    return finish(bm, name, mat, parent, loc)


X90 = (radians(90), 0, 0)


# ----------------------------------------------------------------------------------------------
def grill():
    g = asset('grill')
    for sx in (-.33, .33):
        for sy in (-.27, .27):
            cyl(g, 'grill_Foot', .09, .08, (sx, sy, .04), 'knob', .028, r2=.075)
    formed(g,'grill_Body',[(.278,.221,.063,.172),(.347,.277,.071,.191),
          (.413,.343,.081,.221),(.414,.345,.078,.263)],'iron')
    tube(g, 'grill_Frame', rounded_rect(.405, .328, .071, .275), .026, 'iron-light', closed=True)
    box(g, 'grill_Bed', (.76, .62, .03), (0, 0, .268), 'bed', .004)
    # Crosswise heat tubes below the grate. The iron now interrupts the firelight
    # into little windows rather than looking like five luminous racing stripes.
    # Parallel fired channels. Cross braces attach underneath, outside the
    # bright area, so the long grate reads as bars rather than waffle holes.
    for i in range(5):
        y = (i - 2) * .125
        tube(g,'grill_Bar',spline([(-.385,y,.282),(-.345,y,.316),(-.26,y,.322),(.26,y,.322),(.345,y,.316),(.385,y,.282)]),.025,'grate')
        if i < 4:
            box(g, 'grill_Glow', (.64, .033, .024), (0, y+.0625, .283), 'ember', .01)
    for sx in (-.369,.369):
        box(g, 'grill_Tie', (.026, .6, .036), (sx, 0, .292), 'iron-light', .009)
    box(g, 'grill_Fascia', (.80,.145,.12), (0,-.375,.221), 'iron', .043, (radians(-25),0,0), segs=5)
    # Raised back guard and a steel drip tray: the grill steps up from front to back.
    box(g, 'grill_Guard', (.86, .1, .16), (0, .37, .35), 'iron-light', .045, segs=4)
    box(g, 'grill_Vent', (.6, .03, .05), (0, .318, .37), 'bed', .01)
    # An exposed pressed-steel pan: turned-under base above the feet,
    # rolled rim and a dark air gap below the tapered cast-iron firebox.
    formed(g,'grill_Drip',[(.416,.383,.112,.046),(.470,.43,.13,.067),(.489,.456,.15,.123),
          (.49,.457,.15,.146),(.465,.432,.139,.152),(.434,.401,.12,.091)],'steel',(0,-.048,0))
    tube(g,'grill_DripLip',rounded_rect(.482,.45,.145,.145),.013,'steel',(0,-.048,0),closed=True)
    # Contrast the folded front of the cradle with the black firebox. The
    # two shoulder cheeks leave a dark channel below the control fascia.
    for sx in (-.423,.423):
        formed(g,'grill_CradleFlank',[(.057,.378,.05,.069),(.061,.381,.052,.135),(.035,.313,.03,.196)],'iron-light',(sx,-.043,0))
        tube(g,'grill_CradleCheek',spline([(sx,.314,.278),(sx,.235,.231),(sx,-.30,.194),(sx,-.445,.134),(sx*.83,-.475,.103)]),.034,'steel',sides=12)
    box(g,'grill_CradleFront',(.713,.084,.091),(0,-.481,.091),'steel',.032)
    box(g,'grill_DrainRebate',(.54,.025,.033),(0,-.511,.103),'bed',.014)
    for sx in (-.219,.219):
        cyl(g,'grill_Collar',.064,.027,(sx,-.426,.237),'steel',.009,(radians(59),0,0))
        cyl(g,'grill_Knob',.048,.063,(sx,-.444,.25),'knob',.011,(radians(59),0,0))
        box(g,'grill_Mark',(.014,.025,.034),(sx,-.471,.269),'cream',.005)
    # Stand the casting on two transverse saddles in the reservoir.
    # The air slot between the pan and the deck stays open at the sides.
    for y in (-.21,.21):
        box(g,'grill_Saddle',(.54,.072,.093),(0,y,.136),'iron-light',.022)


def fryer():
    g = asset('fryer')
    for sx in (-.34, .34):
        for sy in (-.29, .35):
            cyl(g, 'fryer_Foot', .08, .05, (sx, sy, .025), 'knob', .02)
    box(g, 'fryer_Plinth', (.84, .76, .07), (0, .03, .06), 'fry-deep', .03)
    box(g, 'fryer_Tub', (.86, .78, .31), (0, .03, .21), 'fry-blue', .095, segs=4)
    tube(g, 'fryer_Lip', rounded_rect(.39, .35, .12, .366), .062, 'fry-lip', loc=(0, .03, 0), closed=True, sides=12)
    box(g, 'fryer_Stripe', (.875, .795, .05), (0, .03, .16), 'fry-deep', .022)
    box(g, 'fryer_Oil', (.68, .6, .03), (0, .03, .352), 'oil', .004)
    formed(g,'fryer_Controls',[(.398,.091,.053,.38),(.395,.104,.062,.57),(.368,.10,.059,.733)],'cream',(0,.386,0))
    cyl(g,'fryer_DialBezel',.098,.022,(-.273,.383,.739),'steel',.008)
    cyl(g,'fryer_Dial',.081,.057,(-.273,.383,.770),'knob',.012)
    box(g,'fryer_Pointer',(.023,.083,.01),(-.269,.397,.799),'cream',.004,(0,0,radians(-27)))
    ball(g, 'fryer_LedRed', .03, (.16, .39, .736), 'led-red')
    ball(g, 'fryer_LedGreen', .03, (.06, .39, .736), 'led-green')
    # Raised basket: rest position is clear of the oil.
    b = pivot('fryer_Basket', g, (0, .03, .43))
    hx, hy, h = .275, .241, .30
    tube(b, 'fryer_Hoop', rounded_rect(hx + .02, hy + .02, .07, h), .023, 'steel', closed=True)
    tube(b, 'fryer_MidWire', rounded_rect(hx-.005, hy-.005, .06, h * .47), .016, 'steel', closed=True)
    for sx in (-1,1):
        tube(b,'fryer_BentStay',[(sx*(hx-.056),-hy,.045),(sx*(hx-.014),-hy,h*.56),(sx*hx,-hy+.055,h)],.020,'steel',sides=8)
    for i in range(5):
        y = -hy + .06 + i * (2 * hy - .12) / 4
        tube(b, 'fryer_WireX', [(-hx, y, h), (-hx+.025, y, .04), (-hx + .05, y, .01), (hx - .05, y, .01), (hx-.025, y, .04), (hx, y, h)], .016, 'wire', sides=8)
    for i in range(6):
        x = -hx + .06 + i * (2 * hx - .12) / 5
        tube(b, 'fryer_WireY', [(x, -hy, h), (x, -hy, .04), (x, -hy + .04, .01), (x, hy - .04, .01), (x, hy, .04), (x, hy, h)], .013, 'wire', sides=8)
    for sx in (-.07, .07):
        tube(b, 'fryer_Arm', [(sx, -hy - .02, h), (sx * .4, -.42, h + .07)], .016, 'wire', sides=8)
    cyl(b, 'fryer_Handle', .05, .26, (0, -.56, h + .085), 'handle', .03, (radians(96), 0, 0))
    box(b, 'fryer_Hook', (.22, .09, .035), (0, hy + .05, h + .01), 'hoop', .014)


def soda():
    g = asset('soda')
    box(g, 'soda_Base', (.88, .58, .15), (0, .16, .075), 'teal', .055)
    box(g, 'soda_Band', (.92, .62, .08), (0, .16, .185), 'red', .034)
    box(g, 'soda_Body', (.78, .48, .42), (0, .18, .43), 'slate', .06)
    box(g, 'soda_Screen', (.52, .04, .26), (0, -.065, .43), 'screen', .02)
    box(g, 'soda_Light', (.44, .045, .05), (0, -.07, .53), 'mint', .012)
    for sx in (-.33, .33):
        box(g, 'soda_Trim', (.06, .06, .38), (sx, -.05, .43), 'red', .022)
    box(g, 'soda_Head', (.92, .68, .11), (0, .1, .685), 'red', .045)
    box(g, 'soda_Crown', (.74, .46, .15), (0, .2, .8), 'cream', .065, segs=4)
    for i, tone in enumerate(('tap-yellow', 'cream', 'tap-blue')):
        x = (i - 1) * .2
        box(g, 'soda_Tap', (.1, .06, .085), (x, -.255, .675), tone, .016)
        cyl(g, 'soda_Nozzle', .03, .09, (x, -.225, .6), 'steel', .008, r2=.036)
    box(g, 'soda_Tray', (.68, .38, .055), (0, -.31, .0275), 'screen', .018)
    for i in range(5):
        box(g, 'soda_Grate', (.54, .028, .012), (0, -.42 + i * .055, .058), 'steel', .004)
    cup = [(0, 0), (.07, 0), (.095, .2), (.085, .2), (.064, .02), (0, .02)]
    lathe(g, 'soda_Cup', cup, 'cream', (-.2, -.31, .06), n=20)
    for z in (.07, .13):
        lathe(g, 'soda_CupStripe', [(.076 + z * .125, z - .02), (.08 + z * .125, z - .018), (.084 + z * .125, z + .018), (.08 + z * .125, z + .02)], 'red', (-.2, -.31, .06), n=20)


def cooker():
    g = asset('cooker')
    for i in range(3):
        a = radians(90 + 120 * i)
        cyl(g, 'cooker_Foot', .075, .09, (.28 * cos(a), .28 * sin(a), .045), 'black', .02, r2=.06)
    pot = [(0,.061),(.323,.061),(.355,.073),(.383,.101),(.399,.142),(.410,.214),(.418,.327),(.416,.424),(.404,.496),(.398,.527),(.383,.538),(.376,.513),(.366,.158),(.337,.139),(0,.139)]
    lathe(g, 'cooker_Pot', pot, 'pot-blue')
    lathe(g,'cooker_Band',[(.352,.069),(.371,.080),(.375,.089),(.370,.095)],'black')
    lathe(g,'cooker_Rim',[(.402,.489),(.411,.50),(.415,.529),(.408,.546),(.391,.55),(.382,.537)],'pot-band',n=48)
    lathe(g,'cooker_SpunLip',[(.383,.528),(.404,.53),(.410,.543),(.405,.555),(.383,.554),(.376,.545)],'steel',n=48)
    for sx in (-1, 1):
        tube(g,'cooker_Ear',spline([(sx*.395,-.13,.379),(sx*.461,-.103,.403),(sx*.473,0,.406),(sx*.461,.103,.403),(sx*.395,.13,.379)],6),.023,'black')
    box(g,'cooker_Plate',(.254,.055,.154),(0,-.404,.266),'pot-band',.029)
    box(g,'cooker_SwitchWell',(.132,.027,.092),(-.032,-.438,.268),'black',.022)
    box(g,'cooker_Lever',(.095,.055,.044),(-.032,-.46,.259),'steel',.014,(radians(-13),0,0))
    # Incline the pilot lens toward a standing cook. From above the front
    # panel alone is foreshortened almost to a line.
    cyl(g,'cooker_PilotBezel',.067,.043,(.096,-.418,.323),'black',.011,(radians(48),0,0))
    cyl(g,'cooker_Button',.046,.019,(.096,-.439,.344),'led-green',.007,(radians(48),0,0))
    r = pivot('cooker_Rice', g, (0, 0, .47))
    profile = [(0,0),(.368,0)]+[(.388*cos(i*pi/24),.051+.123*sin(i*pi/24)) for i in range(13)]
    lathe(r, 'cooker_RiceHeap', profile,'rice',n=48)
    lid = pivot('cooker_Lid', g, (0, .41, .59))
    lathe(lid, 'cooker_LidDome', [(0, 0), (.425, 0), (.44, .035), (.385, .105), (.23, .155), (0, .17)], 'pot-band', (0, -.41, 0))
    torus(lid, 'cooker_LidRim', .425, .03, (0, -.41, .015), 'black')
    tube(lid, 'cooker_LidHandle', spline([(-.18,-.41,.135),(-.142,-.41,.22),(-.082,-.41,.243),(.082,-.41,.243),(.142,-.41,.22),(.18,-.41,.135)]),.027,'black')


def kettle():
    g = asset('kettle')
    p = (0, .1, 0)
    lathe(g, 'kettle_Burner', [(0, 0), (.3, 0), (.335, .03), (.335, .085), (.285, .12), (0, .12)], 'burner', p)
    torus(g, 'kettle_Flame', .215, .038, (0, .1, .108), 'ember')
    for i in range(3):
        a = radians(30 + 120 * i)
        box(g, 'kettle_Support', (.17, .05, .04), (.21 * cos(a), .1 + .21 * sin(a), .132), 'knob', .014, (0, 0, a))
    lathe(g, 'kettle_Body', [(0, .15), (.17, .15), (.28, .195), (.325, .29), (.31, .4), (.22, .475), (.14, .5), (0, .505)], 'kettle', p)
    lathe(g, 'kettle_Band', [(.322, .26), (.337, .273), (.337, .335), (.32, .348)], 'kettle-band', p)
    lathe(g, 'kettle_Lid', [(0, .495), (.145, .495), (.153, .513), (.105, .548), (0, .56)], 'kettle-dark', p)
    ball(g, 'kettle_Knob', .048, (0, .1, .595), 'black')
    tube(g, 'kettle_Handle', spline([(0, -.13, .44), (0, -.15, .63), (0, .1, .76), (0, .35, .63), (0, .33, .44)]), .034, 'black')
    for y in (-.13, .33):
        ball(g, 'kettle_Lug', .045, (0, y, .44), 'black')
    tube(g, 'kettle_Spout', spline([(0, -.17, .28), (0, -.28, .35), (0, -.345, .46)], 6), .052, 'kettle')
    torus(g, 'kettle_SpoutLip', .05, .015, (0, -.35, .465), 'kettle-dark', n=20, m=8, rot=(radians(-35), 0, 0))
    box(g, 'kettle_Stand', (.42, .27, .05), (0, -.372, .017), 'walnut', .016)
    tube(g, 'kettle_StandRim', rounded_rect(.19, .115, .04, .05), .018, 'walnut-light', loc=(0, -.372, 0), closed=True)


def recycle_bin():
    g = asset('bin')
    box(g, 'bin_Shell', (.88, .78, .4), (0, .08, .1), 'bin', .09, segs=4)
    box(g, 'bin_Band', (.9, .8, .07), (0, .08, .17), 'bin-light', .03)
    tube(g, 'bin_Rim', rounded_rect(.4, .35, .11, .3), .065, 'bin-light', loc=(0, .08, 0), closed=True)
    box(g, 'bin_Inside', (.66, .56, .03), (0, .08, .3), 'bin-dark', .004)
    box(g, 'bin_Pocket', (.58, .24, .34), (0, -.385, .0), 'bin', .07)
    box(g, 'bin_Plate', (.52, .32, .05), (0, -.4, .168), 'bin-light', .02, (.62, 0, 0))


def tray(g, prefix, w, d):
    # One drawn-metal shell: curved corners survive even with very low sidewalls.
    # The well is physically lower than the lip, not a buried box.
    bm=bmesh.new()
    rings=[]
    side = w/2
    for inset,z,lip in [(.039,.006,0),(.018,.018,0),(0,.063,0),(.003,.078,0),(.015,.084,0),(.029,.077,.078),(.042,.053,.080),(.060,.038,.080)]:
        rings.append([bm.verts.new(p) for p in rounded_rect(side-inset-lip,d/2-inset,.161-inset,z)])
    bm.faces.new(rings[0])
    for a,b in zip(rings,rings[1:]):
        for j in range(len(a)):
            k=(j+1)%len(a)
            bm.faces.new([a[j],a[k],b[k],b[j]])
    well=bm.faces.new(rings[-1])
    well.material_index=1
    shell=finish(bm,prefix+'_Pan','board-rim',g)
    shell.data.materials.append(material('board-top'))
    # Punch the oblongs THROUGH the widened rim, not into ears hanging
    # off its ends. Apply the cuts now so the source and export agree.
    for sign in [-1,1]:
        cutter=formed(g,'tool',[(.029,.147,.028,-.055),(.029,.147,.028,.060),(.038,.158,.037,.10)],'board-rim',(sign*(side-.059),0,0))
        mod=shell.modifiers.new('Pressed handhold','BOOLEAN')
        mod.operation='DIFFERENCE';mod.object=cutter
        bpy.context.view_layer.objects.active=shell
        bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(cutter,do_unlink=True)


def knife(parent, name, loc):
    k = pivot(name, parent, loc)
    bm = bmesh.new()
    outline = [(0, 0), (0, .27), (.012, .33), (.04, .325), (.085, .27), (.105, .13), (.11, 0)]
    low = [bm.verts.new((x - .055, y, 0)) for x, y in outline]
    high = [bm.verts.new((x - .055, y, .016)) for x, y in outline]
    bm.faces.new(low)
    bm.faces.new(high)
    for i in range(len(outline)):
        j = (i + 1) % len(outline)
        bm.faces.new((low[i], low[j], high[j], high[i]))
    finish(bm, name + '_Blade', 'blade', k, (0, -.14, .012), bevel=.004, segs=2)
    box(k, name + '_Bolster', (.075, .04, .034), (-.02, -.15, .02), 'steel', .01)
    box(k, name + '_Grip', (.062, .19, .044), (-.022, -.255, .022), 'grip', .018)
    for y in (-.2, -.255, -.31):
        cyl(k, name + '_Rivet', .009, .05, (-.022, y, .022), 'brass', .002, n=10)
    return k


def boards():
    g = asset('board')
    tray(g, 'board', .86, .86)
    g = asset('chop')
    tray(g, 'chop', .99, .9)
    for i, (h, tone) in enumerate(((.052, 'wood-a'), (.066, 'wood-b'), (.055, 'wood-c'))):
        box(g, 'chop_Plank', (.8 - (0 if i == 1 else .025), .222, h), (.01 * (i - 1), (1 - i) * .232, .051 + h / 2), tone, .021)
    for sx in (-.3, .3):
        box(g, 'chop_Batten', (.07, .69, .022), (sx, 0, .044), 'walnut-light', .008)
    cyl(g, 'chop_Hole', .03, .005, (-.34, 0, .118), 'walnut', .002, n=14)
    knife(g, 'chop_Knife', (.27, -.07, .118))
    g = asset('knife')
    knife(g, 'prep_Knife', (0, 0, 0))


def pad():
    g = asset('pad')
    box(g, 'pad_Rim', (.86, .86, .1), (0, 0, .03), 'pad-rim', .045, segs=5)
    tube(g, 'pad_Bead', rounded_rect(.375, .375, .11, .072), .03, 'pad-rim', closed=True, sides=10)
    box(g, 'pad_Plate', (.67, .67, .045), (0, 0, .078), 'pad', .026, segs=4)
    cyl(g, 'pad_BellBase', .08, .024, (.335, -.335, .09), 'grip', .008)
    lathe(g, 'pad_Bell', [(0, 0), (.068, 0), (.068, .014), (.06, .044), (.038, .066), (0, .074)], 'brass', (.335, -.335, .1), n=20)
    ball(g, 'pad_BellTip', .018, (.335, -.335, .182), 'grip')


# ---------------------------------------------------------------------------------- furniture
def bench():
    """Diner booth bench, 2.2 long along X, sitter faces -Y. The game stretches it along X only."""
    g = asset('bench')
    L = 2.2
    box(g, 'bench_Plinth', (L - .12, .46, .3), (0, -.02, .15), 'seat-deep', .04)
    box(g, 'bench_Kick', (L - .2, .03, .06), (0, -.255, .06), 'chrome', .012)
    box(g, 'bench_Seat', (L, .66, .25), (0, -.06, .425), 'seat', .112, segs=5)
    tube(g, 'bench_Piping', [(-L / 2 + .11, -.375, .46), (L / 2 - .11, -.375, .46)], .03, 'seat-deep', sides=10)
    box(g, 'bench_Back', (L-.1, .185, .85), (0, .25, .85), 'seat', .083, segs=5)
    for sx in (-1,1):
        tube(g,'bench_EndSeam',spline([(sx*(L/2-.12),.25,.51),(sx*(L/2-.058),.25,.76),(sx*(L/2-.058),.25,1.12),(sx*(L/2-.12),.25,1.24)]),.021,'seat-light')
    # Rolled top cushion.
    tube(g, 'bench_Roll', [(-L / 2 + .1, .25, 1.25), (L / 2 - .1, .25, 1.25)], .097, 'seat-light', sides=16)
    for sx in (-1, 1):
        ball(g, 'bench_RollEnd', .097, (sx * (L / 2 - .1), .25, 1.25), 'seat-light')
    # A single horizontal inset broadstripe follows the upholstered bolster.
    insert=formed(g,'bench_Bolster',[(.98,.18,.12,0),(1,.198,.14,.035),(.96,.175,.121,.065)],'seat-light',(0,.16,.95))
    insert.rotation_euler=X90
    tube(g,'bench_Welt',[(-.91,.102,.91),(.91,.102,.91)],.014,'stripe')
    # A floating lumbar insert nests into the seat shell, leaving a reveal
    # under its top roll. The ends taper back into the upholstery.
    for side in (-1,1):
        pad=formed(g,'bench_LumbarInset',[(.442,.149,.084,0),(.448,.161,.089,.037),(.411,.128,.096,.092),(.37,.107,.085,.109)],'seat',(side*.466,.094,.935))
        pad.rotation_euler.x=radians(90)
        # The shell turns around each end of the foam. Stepped end sections
        # expose the setback between the upholstered insert and top roll.
        shell=formed(g,'bench_EndReturn',[(.359,.140,.075,0),(.366,.151,.081,.022),
            (.331,.124,.091,.047)],'seat-deep',(side*.994,.193,.87))
        shell.rotation_euler.y=side*radians(90)
        inset=formed(g,'bench_EndInset',[(.232,.105,.06,0),(.251,.113,.081,.028),
            (.212,.096,.073,.061)],'seat-light',(side*1.037,.105,.91))
        inset.rotation_euler.y=side*radians(90)


def table():
    """Laminate top (1 x 2, long side along Y) with a chrome band; the pedestal is a separate asset."""
    g = asset('tabletop')
    formed(g,'table_Rim',[(.46,.96,.135,.03),(.5,1,.164,.064),(.5,1,.164,.09),(.489,.989,.151,.1)],'table-rim')
    formed(g,'table_Top',[(.489,.989,.152,.096),(.488,.988,.15,.106)],'table-top')
    tube(g,'table_Band',rounded_rect(.496,.996,.163,.069),.012,'chrome',closed=True)
    tube(g,'table_EdgeBead',rounded_rect(.489,.989,.151,.100),.008,'table-rim',closed=True)
    g = asset('pedestal')
    lathe(g, 'ped_Foot', [(0, 0), (.25, 0), (.275, .018), (.25, .045), (.11, .075), (.06, .12)], 'chrome', n=28)
    cyl(g, 'ped_Column', .058, .58, (0, 0, .4), 'chrome', .004, n=20)
    lathe(g, 'ped_Head', [(.058, .66), (.15, .695), (.165, .73), (0, .73)], 'chrome', n=28)


def stool():
    g = asset('stool')
    lathe(g, 'stool_Foot', [(0, 0), (.215, 0), (.235, .018), (.205, .045), (.08, .075), (.048, .12)], 'chrome', n=28)
    cyl(g, 'stool_Column', .046, .44, (0, 0, .33), 'chrome', .004, n=18)
    lathe(g, 'stool_Plate', [(.046, .53), (.19, .565), (.215, .6), (0, .6)], 'chrome', n=28)
    lathe(g, 'stool_Seat', [(0, .59), (.2, .59), (.25, .615), (.266, .69), (.25, .755), (.2, .792), (.1, .808), (0, .812)], 'stool', n=32)
    torus(g, 'stool_Piping', .262, .02, (0, 0, .69), 'stool-deep', n=32, m=8)
    ball(g, 'stool_Button', .04, (0, 0, .808), 'stool-deep', (1, 1, .4))


def lowtable():
    """Low plank table for the sushi rooms: 2.5 x 1.56, top at .47-.50."""
    g = asset('lowtable')
    for i, (y, top, tone, trim) in enumerate(((-.54, .47, 'low-a', 0), (0, .505, 'low-b', .07), (.54, .485, 'low-c', .03))):
        box(g, 'low_Board', (2.5 - trim, .5, .2), (.02 * (i - 1), y, top - .1), tone, .055, segs=4)
    box(g, 'low_Apron', (2.16, 1.2, .1), (0, 0, .3), 'low-dark', .02)
    for sx in (-.89,.89):
        formed(g,'low_Trestle',[(.076,.49,.061,.044),(.068,.41,.052,.128),(.092,.47,.076,.29),(.105,.55,.09,.335)],'low-dark',(sx,0,0))
        formed(g,'low_Shoe',[(.123,.61,.099,.006),(.129,.64,.103,.035),(.10,.57,.085,.080)],'low-dark',(sx,0,0))


def cushion():
    g = asset('cushion')
    formed(g,'cushion_Top',[(.32,.31,.12,.007),(.409,.391,.144,.061),(.429,.409,.147,.095),(.413,.393,.143,.124),(.344,.325,.136,.168),(.22,.206,.1,.19),(.075,.07,.038,.178)],'cushion')
    tube(g,'cushion_Piping',rounded_rect(.426,.406,.145,.095),.009,'cushion-dark',closed=True)


PREVIEW_ROWS = (('grill', 'fryer', 'soda', 'cooker', 'kettle', 'bin'),
                ('board', 'chop', 'knife', 'pad', 'stool', 'pedestal', 'cushion'),
                ('bench', 'tabletop', 'lowtable'))
PREVIEW_WIDTH = {'bench': 2.7, 'tabletop': 1.6, 'lowtable': 3.0, 'knife': .8, 'stool': 1.0, 'pedestal': 1.0, 'cushion': 1.2}


def preview(path, pitch, ortho, res, columns):
    scene = bpy.context.scene
    ground = bpy.data.objects.get('Studio floor')
    if not ground:
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            v.co = Vector((v.co.x * 18, v.co.y * 13, v.co.z * .02))
        ground = finish(bm, 'Studio floor', 'floor', None, (0, 0, -.011))
        for name, loc, energy, size, color in (('Key', (-3.5, -4, 6), 520, 5, (1, .95, .88)), ('Fill', (4, -2, 4), 190, 6, (.8, .88, 1)), ('Rim', (1, 5, 4), 240, 4, (1, .9, .8))):
            data = bpy.data.lights.new(name, 'AREA')
            data.energy, data.size, data.color = energy, size, color
            lamp = bpy.data.objects.new(name, data)
            bpy.context.collection.objects.link(lamp)
            lamp.location = loc
            lamp.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera'))
        bpy.context.collection.objects.link(cam)
        cam.data.type = 'ORTHO'
        scene.camera = cam
        world = bpy.data.worlds.new('Studio')
        world.use_nodes = True
        world.node_tree.nodes['Background'].inputs[0].default_value = (.5, .52, .58, 1)
        world.node_tree.nodes['Background'].inputs[1].default_value = .3
        scene.world = world
    by_name = {root.name[4:]: root for root in ROOTS}
    for row, names in enumerate(PREVIEW_ROWS):
        widths = [PREVIEW_WIDTH.get(n, 1.35) for n in names]
        x = -sum(widths) / 2
        for n, w in zip(names, widths):
            rows_y = (.82, -.85) if len(PREVIEW_ROWS) == 2 else (2.0, .35, -1.9)
            by_name[n].location = (x + w / 2, rows_y[row], .01 if n == 'knife' else 0)
            x += w
    if 'tabletop' in by_name:
        by_name['tabletop'].location.z = .73   # shown at table height; the game seats it on its pedestals
    lid = bpy.data.objects.get('cooker_Lid')
    if lid:
        lid.rotation_euler.x = -1.0
    cam = scene.camera
    a = radians(pitch)
    cam.location = (0, -12 * cos(a), 12 * sin(a))
    cam.rotation_euler = (Vector((0, 0, .2)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.ortho_scale = ortho
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 40
    scene.cycles.use_denoising = False
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    log('rendered', path)


def main():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    if '--showdown' in sys.argv:
        global PREVIEW_ROWS, LOG
        LOG = HERE / 'showdown-build.log'
        exec(compile((HERE / 'showdown_appliances.py').read_text(), 'showdown_appliances.py', 'exec'), globals())
        showdown_appliances()
        output = GLB.with_name('showdown-kit.glb')
        bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB', export_apply=True,
                                  export_extras=True, export_animations=False, export_yup=True)
        log('exported', output, output.stat().st_size, 'bytes')
        PREVIEW_ROWS = (('gen_milkshake', 'gen_rootbeer', 'gen_coffee', 'gen_drink'),
                        ('gen_aguafresca', 'waffle_iron', 'choc_heater'))
        preview(HERE / 'showdown-kit.png', 32, 6.0, (1080, 640), 4)
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(HERE / 'showdown-kit.blend'), compress=True)
        log('saved blend; done')
        return
    for build in (grill, fryer, soda, cooker, kettle, recycle_bin, boards, pad, bench, table, stool, lowtable, cushion):
        build()
        log('built', build.__name__)
    GLB.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(GLB), export_format='GLB', export_apply=True, export_extras=True,
                             export_animations=False, export_yup=True)
    log('exported', GLB, GLB.stat().st_size, 'bytes;', len(ROOTS), 'assets:', ', '.join(r.name for r in ROOTS))
    preview(HERE / 'kit-preview.png', 38, 9.6, (1800, 1150), 6)
    preview(HERE / 'kit-preview-top.png', 68, 9.6, (1800, 1250), 6)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / 'kitchen-kit.blend'), compress=True)
    log('saved blend; done')


try:
    main()
except Exception:
    log('FAILED\n' + traceback.format_exc())
    sys.exit(1)
