"""Fitted uniform layers in torso coordinates and a shopper's hand-held canvas tote."""

from math import cos, pi, sin, sqrt

from chef_figures import form, piping, strip


def build_wardrobe(api):
    bib = api.asset('uniform_bib', 'wardrobe')
    rows = []
    for y,w,d,body_w in ((.883,.154,.151,.183),(.929,.142,.148,.186),
                          (1.008,.117,.169,.205),(1.085,.109,.177,.224),
                          (1.119,.109,.167,.232)):
        row = []
        for i in range(17):
            u = (i-8)/8
            x = w*u
            row.append((x,y+.007*u*u,d*sqrt(1-(x/body_w)**2)+.006+.003*cos(3*pi*u)))
        rows.append(row)
    strip(bib,'Curved bib apron',rows,'wardrobe-cloth',api,.004)
    piping(bib,'Bound bib edge',[(*p,1) for p in rows[-1]],.005,'wardrobe-edging',api)
    for s in (-1,1):
        strap = []
        for x,y,z in ((.098,1.119,.154),(.109,1.158,.115),(.110,1.193,.065),
                      (.108,1.211,-.013),(.109,1.183,-.090),(.085,1.102,-.147),
                      (.062,1.014,-.160),(.029,.892,-.142)):
            strap.append([(s*x+v*.013,y,z) for v in (-1,0,1)])
        strip(bib,'Shoulder tape',strap,'wardrobe-edging',api,.004)
        api.oval(bib,'Brass rivet',(s*.097,1.112,.160),(.009,.009,.006),'brass')

    towel = api.asset('uniform_towel','wardrobe')
    for layer in range(2):
        folds = []
        for j in range(11):
            t = j/10
            row = []
            for i in range(13):
                u = i/12
                angle = .44+u*.91
                ease = .012*cos(u*4*pi+t*.5)*t
                w = .208+.019*t+ease+.008*layer
                d = .159+.013*t+ease+.008*layer
                y = .907-t*(.30+.046*layer) + .012*sin(pi*u+t)*t
                row.append((w*sin(angle),y,d*cos(angle)+.018))
            folds.append(row)
        strip(towel,'Folded side towel',folds,'wardrobe-cloth',api,.004)
        for i in (8,9):
            piping(towel,'Woven selvage',[(*p,1) for p in folds[i]],.004,'wardrobe-edging',api)

    scarf = api.asset('uniform_kerchief','wardrobe')
    form(scarf,'Rolled neckerchief',[(1.167,.096,.089,0,.004),(1.180,.102,.093,0,.005),
         (1.198,.095,.087,0,.005),(1.212,.086,.079,0,0)],'wardrobe-cloth',api,.018)
    api.oval(scarf,'Side knot',(.049,1.17,.082),(.030,.027,.026),'wardrobe-edging')
    for s in (-1,1):
        strip(scarf,'Tapered scarf end',[
            [(.044,1.177,.102),(.060,1.174,.103)],
            [(.045+s*.018,1.144,.134),(.071+s*.020,1.141,.130)],
            [(.055+s*.037,1.113,.156),(.082+s*.035,1.118,.151)],
            [(.073+s*.043,1.084+.012*s,.169),(.076+s*.043,1.088+.012*s,.167)],
        ],'wardrobe-cloth',api,.004)

    bag = api.asset('shopper_tote','wardrobe')
    form(bag,'Box-pleated market tote',[(-.461,.081,.047,-.091,.059),(-.45,.092,.054,-.092,.060),
         (-.353,.103,.052,-.096,.058),(-.288,.106,.047,-.098,.059),
         (-.283,.104,.044,-.098,.058)],'wardrobe-cloth',api,.036)
    for z in (.019,.095):
        piping(bag,'Rolled carry handles',[(-.177,-.293,z,1),(-.124,-.228,z,.9),
               (-.035,-.208,.043,.85),(-.016,-.244,z,.95),(-.022,-.291,z,1)],
               .009,'wardrobe-edging',api)
    piping(bag,'Front welt',[(-.188,-.308,.083,.5),(-.095,-.307,.112,1),
           (-.016,-.306,.083,.5)],.005,'wardrobe-edging',api)


def stage_wardrobe(assets):
    import bpy
    scene = bpy.data.scenes.new('Campaign wardrobe')
    for index,root in enumerate(a for a in assets if a['asset_type'] == 'wardrobe'):
        for obj in [root,*root.children_recursive]:
            for collection in list(obj.users_collection):
                collection.objects.unlink(obj)
            scene.collection.objects.link(obj)
        root.location.x = (index-1.5)*.62
        if root.name == 'shopper_tote':
            root.location.z = 1.26
