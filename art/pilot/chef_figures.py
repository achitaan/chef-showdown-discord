"""Original articulated kitchen staff. Dimensions use the game's Y-up tile units."""

from math import atan2, cos, exp, pi, sin, sqrt

import bpy


def skin_mesh(parent, name, vertices, faces, tone, api):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([api.xyz(p) for p in vertices], [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for poly in mesh.polygons:
        poly.use_smooth = True
    return api.finish(obj, name, parent, (0, 0, 0), tone)


def strip(parent, name, rows, tone, api, thick=0):
    n = len(rows[0])
    faces = [(r*n+i, r*n+i+1, (r+1)*n+i+1, (r+1)*n+i)
             for r in range(len(rows)-1) for i in range(n-1)]
    obj = skin_mesh(parent, name, [p for row in rows for p in row], faces, tone, api)
    if thick:
        mod = obj.modifiers.new('Fabric thickness', 'SOLIDIFY')
        mod.thickness = thick
        mod.use_even_offset = True
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


def piping(parent, name, points, radius, tone, api):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 4
    curve.bevel_depth = radius
    curve.bevel_resolution = 2
    spline = curve.splines.new('BEZIER')
    spline.bezier_points.add(len(points)-1)
    for pt, (x, y, z, weight) in zip(spline.bezier_points, points):
        pt.co = api.xyz((x, y, z))
        pt.handle_left_type = pt.handle_right_type = 'AUTO'
        pt.radius = weight
    o = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(o)
    o.parent = parent
    curve.materials.append(api.material(tone))
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')


def form(parent, name, sections, tone, api, ripple=0):
    # Each section controls width, depth and the sweep of the centre line.
    rings = []
    for h, w, d, x, z in sections:
        ring = []
        for i in range(24):
            t = 2*pi*i/24
            r = 1 + ripple * (sin(5*t + 4*h) + .42*sin(8*t - 2*h))
            ring.append((x + w*cos(t)*r, h, z - d*sin(t)*r))
        rings.append(ring)
    return api.loft(parent, name, (0, 0, 0), rings, tone, smooth=True)


def sculpt_head(head, diner, api, haircut=None):
    # A single face surface carries the brow, cheekbones, nose bridge, lips and chin.
    skin = 'umber-skin' if diner else 'apricot-skin'
    hair = 'guest-hair' if haircut else ('espresso' if diner else 'black-tea')
    skull = [(-.171,.019,.045,.033),(-.16,.062,.084,.025),(-.132,.101,.103,.014),
             (-.095,.131,.122,.006),(-.045,.151,.132,.0),(.008,.156,.140,-.004),
             (.067,.158,.149,-.012),(.121,.151,.147,-.020),(.159,.126,.127,-.022),
             (.188,.081,.085,-.022),(.202,.005,.007,-.024)]

    def section(y):
        for k, (a, b) in enumerate(zip(skull, skull[1:])):
            if y <= b[0]:
                u = max(0, (y-a[0])/(b[0]-a[0]))
                prev = skull[max(0,k-1)]
                following = skull[min(len(skull)-1,k+2)]
                span = b[0]-a[0]
                w,d,z = [((2*u-3)*u*u+1)*a[j]+(3-2*u)*u*u*b[j]
                         + u*(1-u)**2*span*(b[j]-prev[j])/(b[0]-prev[0])
                         + (u-1)*u*u*span*(following[j]-a[j])/(following[0]-a[0])
                         for j in (1,2,3)]
                jaw = exp(-((y+.10)/.080)**2)
                return w*(1+(.10 if diner else -.055)*jaw),d,z
        return skull[-1][1:]

    def relief(x,y):
        def bump(cx,cy,w,h,amount):
            return amount*exp(-((x-cx)/w)**2-((y-cy)/h)**2)
        v = bump(0,.005,.022,.067,.031)+bump(0,-.036,.034 if diner else .027,.023,.051)
        v += bump(0,-.10,.057,.018,.016)+bump(0,-.143,.047,.025,.016)
        for s in (-1,1):
            v += bump(s*.082,-.044,.044,.037,.020)+bump(s*.062,.055,.045,.018,.013)
            v += bump(s*.061,.023,.039,.018,-.014)
        return v

    def face_z(x,y):
        w,d,z = section(y)
        f = sqrt(max(0,1-(x/w)**2))
        return z + d*f + relief(x,y)*f**2

    rings = []
    for j in range(45):
        y = -.171 + .373*j/44
        w,d,zc = section(y)
        ring = []
        for i in range(72):
            t = 2*pi*i/72
            x = w*cos(t)
            f = -sin(t)
            ring.append((x,y,zc+d*f+relief(x,y)*max(f,0)**2))
        rings.append(ring)
    api.loft(head, 'Face planes and jaw', (0,0,0), rings, skin, smooth=True)
    for s in (-1,1):
        api.oval(head, 'Ear helix', (s*.151,-.012,-.003), (.027,.045,.024), skin)
        api.oval(head, 'Ear concha', (s*.172,-.009,.008), (.006,.022,.012), 'rosewood')
        eye = []
        upper = []
        brow = []
        for i in range(13):
            u = i/12
            x = s*(.029+.067*u)
            arch = sin(pi*u)
            mid = .020 + .008*u
            lo, hi = mid-.010*arch, mid+.017*arch
            eye.append([(x,lo,face_z(x,lo)+.002),(x,mid,face_z(x,mid)+.005*arch+.002),
                        (x,hi,face_z(x,hi)+.002)])
            upper.append((x,hi,face_z(x,hi)+.004,.30+.65*arch))
            y = .054+(.010 if diner else .014)*arch+.002*u
            brow.append((x,y,face_z(x,y)+.003,1.25-.85*u))
        # Row order keeps both eyes outward-facing.
        strip(head, 'Almond eye', eye if s < 0 else eye[::-1], 'linen', api, .001)
        x,y = s*.060,.026
        api.oval(head, 'Iris', (x,y,face_z(x,y)+.006), (.013,.014,.006), 'espresso')
        api.oval(head, 'Catchlight', (x-.004,y+.005,face_z(x,y)+.012), (.003,.003,.002), 'linen')
        piping(head, 'Upper eyelid', upper, .0045, hair, api)
        piping(head, 'Shaped brow', brow, .007, hair, api)
    smile = []
    for i in range(11):
        u = (i-5)/5
        x,y = u*(.047 if diner else .040),-.096+(.012 if diner else .006)*u*u
        smile.append((x,y,face_z(x,y)+.002,1-.7*abs(u)))
    piping(head, 'Mouth line', smile, .0038, 'rosewood', api)
    if haircut:
        haircut(head, section, api)
        return skin
    # The hairline is high over the forehead and sweeps below the ears at the nape.
    hair_rings = []
    for j in range(13):
        ring = []
        for i in range(48):
            t = 2*pi*i/48
            front = -sin(t)
            base = -.023+.112*front+.012*sin(3*t+.6)
            y = base+(.199-base)*j/12
            w,d,z = section(y)
            scallop = .004*(1+cos((14 if diner else 9)*t+.4*j))
            tuck = 1 if haircut else 1-.23*min(1,max(0,(y-.065)/.06))
            ring.append(((w+.006+scallop)*cos(t)*tuck,y+.004,z-(d+.006+scallop)*sin(t)*tuck))
        hair_rings.append(ring)
    api.loft(head,'Swept hairline and nape',(0,0,0),hair_rings,hair,smooth=True)
    if not diner and not haircut:
        api.oval(head,'Tied chignon',(0,.031,-.173),(.094,.085,.078),hair)
    return skin


def bend_trouser(mesh, pivot, api):
    # Two authored bend shapes keep the knee fabric continuous between walk poses.
    _, cy, cz = api.xyz(pivot)
    mesh.shape_key_add(name='Basis')
    for name, bend in [('HalfBend', .4), ('FullBend', .8)]:
        shape = mesh.shape_key_add(name=name)
        for v in mesh.data.vertices:
            x, y, z = v.co
            flex = max(0, min(1, (cz+.08-z)/.16))
            angle = bend*flex*flex*(3-2*flex)
            shape.data[v.index].co = (x, cy+(y-cy)*cos(angle)-(z-cz)*sin(angle),
                                       cz+(y-cy)*sin(angle)+(z-cz)*cos(angle))


def build_chef(outfit, api):
    diner = outfit == 'diner'
    a = api.asset('chef_'+outfit,'chef')
    cloth, apron = ('chef-white','pearl') if diner else ('porcelain-blue','mist-linen')
    stitch = 'cool-stitch' if diner else 'denim'
    torso = api.group('Chef_Torso',a)
    head = api.group('Chef_Head',a,(0,1.421,.003))
    skin = sculpt_head(head,diner,api)
    form(torso,'Neck and clavicle',[(1.177,.094,.069,0,0),(1.231,.066,.058,0,-.009),
         (1.29,.065,.065,0,-.005)],skin,api)
    body = [(.67,.183,.125,0,-.012),(.686,.194,.138,0,-.010),(.75,.196,.143,0,-.014),
            (.834,.176,.127,0,-.008),(.903,.167,.119,0,0),(.998,.197,.142,0,.003),
            (1.081,.222,.161,0,.005),(1.126,.233,.147,0,-.002),(1.158,.211,.122,0,-.002),
            (1.186,.158,.100,0,-.005),(1.211,.084,.076,0,-.005)]
    form(torso,'Tailored jacket with shoulder slope',body,cloth,api,.016)
    # The back yoke can be read while a player faces a stove.
    back = []
    for i in range(19):
        u=(i-9)/9
        x=.182*u
        y=1.080+.032*u*u
        back.append((x,y,-.161*sqrt(1-(x/.226)**2)-.006,.70))
    piping(torso,'Curved yoke seam',back,.0035,'oat' if diner else 'denim',api)
    for s in (-1,1):
        piping(torso,'Pressed back pleat',[(s*.052,1.079,-.160,.3),(s*.050,1.024,-.157,.88),
               (s*.042,.957,-.147,.68),(s*.041,.909,-.134,.2)],.004,cloth,api)
    def front(x,y):
        for lo,hi in zip(body,body[1:]):
            if y <= hi[0]:
                t = max(0,(y-lo[0])/(hi[0]-lo[0]))
                w,d,_,z = [lo[i]+(hi[i]-lo[i])*t for i in (1,2,3,4)]
                return z + d*sqrt(max(.01,1-(x/w)**2))+.006
        return .07
    def jacket_line(name,xy,tone,width):
        piping(torso,name,[(x,y,front(x,y)+.005,r) for x,y,r in xy],width,tone,api)
    # Rolled asymmetric collar and the diagonal overlap of a wrap or chef jacket.
    rows=[]
    for i in range(13):
        t=i/12
        x=.074*(1-t)-(.118 if diner else .158)*t
        y=1.206-.23*t
        width=(.021 if diner else .034)*(1-.42*t)
        rows.append([(x+v*width,y,front(x+v*width,y)+.004+.003*(1-v*v)) for v in (-1,0,1)])
    strip(torso,'Folded crossover lapel',rows[::-1],'cream' if diner else 'denim',api,.004)
    collar = []
    for j in range(4):
        row=[]
        for i in range(33):
            t=.39+(2*pi-.78)*i/32
            height=1.182+.043*j/3-.018*(max(0,cos(t))**2)
            row.append(((.085-.008*j/3)*sin(t),height,(.079-.006*j/3)*cos(t)-.003))
        collar.append(row)
    strip(torso,'Open stand collar',collar,cloth,api,.006)
    jacket_line('Lapel piping',[(.068,1.198,.5),(.018,1.131,1),(-.066,1.05,1),(-.116,.981,.45)],stitch,.006)
    for x in (-.087,.066) if diner else (-.13,):
        for y in (1.08,1.018,.957):
            api.oval(torso,'Fabric-covered button',(x,y,front(x,y)+.009),(.012,.012,.009),'espresso' if diner else 'oat')
    # The apron wraps the hips. Its free hem, folds and pocket follow the same surface.
    def skirt(t,u):
        angle = u*(1.73-.10*t)
        fold = (1-t)**1.2*(.011*sin(4*angle+.6)+.008*cos(8*angle))
        w=.207-.036*t
        d=.150-.022*t
        h=(.577 if diner else .535)+(.894-(.577 if diner else .535))*t
        return ((w+fold)*sin(angle),h+(1-t)*(.016*sin(2*angle)+.009*cos(5*angle)),
                (d+fold)*cos(angle)+.012)
    rows=[[skirt(j/8,(i-15)/15) for i in range(31)] for j in range(9)]
    strip(torso,'Wrap apron with fluted hem',rows,apron,api,.008)
    piping(torso,'Turned apron hem',[(*skirt(.047,(i-12)/12),1) for i in range(25)],.004,stitch,api)
    pocket=[]
    for j in range(5):
        row=[]
        for i in range(9):
            u=i/8
            x,y,z=skirt(.29+.37*j/4+.055*(2*u-1)**2,-.48+.57*u)
            row.append((x,y,z+.010+.008*sin(pi*u)))
        pocket.append(row)
    strip(torso,'Curved patch pocket',pocket,apron,api,.005)
    piping(torso,'Pocket welt',[(*p,1) for p in pocket[-1]],.006,stitch,api)
    accent = api.group('Chef_Accent',torso)
    form(accent,'Sash',[(.856,.188,.147,0,.004),(.867,.193,.151,0,.004),(.902,.182,.14,0,.002)],apron,api)
    api.oval(accent,'Apron knot',(.070,.881,-.143),(.049,.034,.037),apron)
    for s in (-1,1):
        piping(accent,'Trailing waist tie',[(.071,.881,-.149,.9),(.071+s*.04,.829,-.163,1),
               (.071+s*.058,.751+(s+1)*.027,-.15,.63)],.016,apron,api)
    # Cap and head wrap both follow the skull and leave the face uncovered.
    hat=api.group('Chef_Hat',a,(0,1.421+.105,.003))
    if diner:
        form(hat,'Pleated linen toque',[(.04,.161,.155,0,-.014),
             (.063,.181,.160,-.004,-.013),(.104,.195,.176,-.012,-.024),(.153,.196,.171,-.022,-.026),
             (.188,.158,.148,-.027,-.027),(.198,.083,.084,-.030,-.027),(.202,.015,.02,-.030,-.027)],'chef-white',api,.071)
        form(hat,'Toque binding',[(-.018,.166,.163,0,-.014),(-.010,.172,.169,0,-.014),
             (.052,.167,.162,0,-.014),(.059,.163,.156,0,-.014)],'pearl',api)
        hat.scale = (.92,.95,.80)
    else:
        form(hat,'Folded indigo headcloth',[(-.005,.161,.158,0,-.017),(.008,.168,.164,0,-.016),
             (.029,.173,.165,0,-.018),(.072,.146,.147,0,-.018),(.104,.083,.092,0,-.021),
             (.111,.016,.022,0,-.020)],'pine-linen',api,.012)
        form(hat,'Woven headband',[(-.033,.169,.166,0,-.017),(-.025,.176,.171,0,-.017),
             (-.001,.176,.174,0,-.017)],'oat',api)
        for sign in (-1,1):
            piping(hat,'Bandana tie',[(.116,-.014,-.118,1),(.131+sign*.016,-.037,-.157,1),
                   (.134+sign*.030,-.100-.021*sign,-.160,.38)],.017,'pine-linen',api)
    for side,s in [('L',-1),('R',1)]:
        arm=api.group('Chef_Arm_'+side,a,(s*.206,1.128,-.004))
        form(arm,'Shaped jacket sleeve',[(-.235,.060,.062,s*.032,-.015),(-.21,.076,.071,s*.029,-.021),
             (-.166,.074,.077,s*.029,-.024),(-.096,.079,.087,s*.024,-.017),(-.042,.082,.089,s*.012,-.006),
             (.003,.077,.079,0,0),(.035,.058,.062,-s*.008,0),(.047,.031,.043,-s*.018,0)],cloth,api,.040)
        form(arm,'Turned-back cuff',[(-.24,.068,.067,s*.031,-.015),(-.233,.077,.075,s*.031,-.017),
             (-.204,.079,.076,s*.030,-.020),(-.196,.071,.069,s*.029,-.021)],'cream' if diner else 'denim',api,.029)
        elbow=api.group('Chef_Elbow_'+side,arm,(s*.032,-.218,-.016))
        form(elbow,'Forearm wrist and palm',[(-.209,.028,.031,-s*.014,.085),
             (-.192,.037,.042,-s*.014,.079),(-.170,.034,.035,-s*.010,.063),
             (-.151,.030,.032,-s*.007,.055),(-.139,.035,.038,-s*.005,.050),
             (-.096,.043,.048,0,.029),(-.048,.054,.057,s*.004,.012),(0,.052,.052,0,0)],skin,api)
        if diner:
            form(elbow,'Long cotton undersleeve',[(-.147,.034,.037,-s*.006,.053),
                 (-.144,.038,.040,-s*.006,.052),(-.132,.039,.042,-s*.005,.048),
                 (-.098,.048,.054,0,.030),(-.052,.058,.063,s*.004,.013),
                 (.007,.056,.057,0,0)],'ink-knit',api,.018)
        for i in range(4):
            length=(.045,.054,.051,.040)[i]
            d=.064+i*.014
            form(elbow,'Relaxed finger',[(-.20-length,.006,.006,-s*.025,d+.008),
                 (-.191-length,.012,.009,-s*.024,d+.008),(-.215,.012,.009,-s*.010,d+.005),
                 (-.198,.011,.010,-s*.008,d)],skin,api)
        api.oval(elbow,'Opposed thumb',(-s*.039,-.193,.098),(.015,.028,.017),skin)
        leg=api.group('Chef_Leg_'+side,a,(s*.102,.738,0))
        knee=api.group('Chef_Knee_'+side,leg,(s*.009,-.302,.021))
        trousers=form(leg,'Flex_Trouser_'+side,[(-.642,.057,.062,s*.009,-.018),
             (-.628,.068,.074,s*.008,-.015),(-.602,.063,.068,s*.010,-.016),
             (-.542,.068,.074,s*.014,-.023),(-.456,.079,.085,s*.017,-.011),
             (-.38,.075,.083,s*.016,.008),(-.337,.073,.080,s*.013,.016),
             (-.312,.077,.082,s*.011,.023),(-.284,.078,.086,s*.009,.020),
             (-.247,.083,.091,s*.009,.016),(-.178,.088,.101,s*.008,.005),
             (-.067,.100,.108,0,-.006),(.038,.101,.108,0,-.012)],'ink-knit' if diner else 'slate-cloth',api,.023)
        bend_trouser(trousers,(s*.009,-.302,.021),api)
        form(knee,'Kitchen clog',[(-.428,.062,.098,0,.010),(-.422,.078,.124,0,.019),
             (-.394,.080,.128,0,.02),(-.364,.074,.117,0,.017),(-.338,.063,.084,0,-.001),
             (-.31,.049,.061,0,-.022)],'ink-knit',api)
        form(knee,'Crepe sole',[(-.434,.068,.112,0,.02),(-.429,.080,.128,0,.021),
             (-.411,.081,.129,0,.021)],'cool-stitch',api)
    # Fit whole garments and their seams together. Limb origins move with the
    # shoulder and pelvis, while ankle height, knee bends and hand sockets stay aligned.
    torso.scale = (.75 if diner else .73, .80, 1)
    for piece in a.children:
        if piece.name.startswith('Chef_Arm'):
            piece.location.x *= .75 if diner else .73
            piece.scale = (.68, .76, 1.045)
        elif piece.name.startswith('Chef_Leg'):
            piece.location.x *= .78
            piece.scale = (.74, .81, 1)
