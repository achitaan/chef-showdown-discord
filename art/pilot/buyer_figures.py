"""Two original articulated guests, in a camp shirt and a belted spring coat."""

from math import cos, pi, sin, sqrt

from chef_figures import form, piping, sculpt_head, strip


def haircut(head, section, coat, api):
    # Sweep a continuous shell from an asymmetric hairline to an offset part.
    # A bob drops below the jaw behind the ears. The crop exposes the neck.
    def surface(angle,u,relief=0):
        fringe = max(0,min(1,(-sin(angle)+.08)/.83))
        fringe = fringe**2*(3-2*fringe)
        hem = (-.205 if coat else -.065) + (.317 if coat else .202)*fringe
        hem += .018*cos(angle)*fringe + .011*sin(3*angle)
        y = hem + (.224-hem)*u
        skull_y = min(.202,y-.022*u*u)
        w,d,z = section(max(.015,skull_y) if coat else skull_y)
        fullness = (1-u**5)*(.012 + (.009 if coat else .012)*sin(pi*u))
        ridge = .007*(1-u*u)*(.5+.5*cos(11*angle+3.9*u))**2
        return (.012*u*u+(w+fullness+ridge+relief)*cos(angle),y+.4*u*relief,
                z-(d+fullness+ridge+relief)*sin(angle))

    # Leave the hairline open. A flat end cap across a bob's irregular hem
    # would cut through the forehead and appear as a triangle over the eyes.
    rows = [[surface(col*2*pi/48,row/24) for col in range(49)] for row in range(25)]
    strip(head,'Side-part bob' if coat else 'Brushed crop',rows,'guest-hair',api,.002)
    for lock in range(4):
        ribbon = []
        for j in range(19):
            t = j/18
            angle = -3.14+.28*lock + (1.5-.16*lock)*t
            u = .015+.075*lock + (.88-.08*lock)*sin(.5*pi*t)
            width = .012+.14*sin(pi*t)
            ribbon.append([surface(angle+v*width,u,.001+.012*(1-v*v)*sin(pi*t))
                           for v in (-1,-.5,0,.5,1)])
        strip(head,'Swept lock',ribbon,'guest-hair',api,.001)


def garment(body, coat, api):
    cloth = 'guest-coat' if coat else 'guest-cloth'
    trim = 'coat-trim' if coat else 'guest-trim'
    if coat:
        sections = [(.52,.177,.112,0,-.009),(.534,.177,.115,0,-.009),
                    (.62,.158,.111,0,-.006),(.74,.143,.105,0,0),(.84,.117,.090,0,0),
                    (.91,.127,.103,0,0),(1.02,.160,.123,0,0),(1.09,.168,.106,0,-.003),
                    (1.125,.133,.080,0,-.003),(1.146,.059,.057,0,0)]
    else:
        sections = [(.687,.142,.106,0,-.006),(.701,.148,.108,0,-.004),
                    (.779,.139,.105,0,-.002),(.854,.128,.098,0,0),(.94,.144,.106,0,0),
                    (1.034,.167,.122,0,0),(1.089,.175,.107,0,-.002),
                    (1.124,.137,.081,0,-.003),(1.146,.059,.057,0,0)]
    form(body, 'Gored coat panels' if coat else 'Camp shirt with curved hem', sections, cloth, api, .014)
    def surface(x,y,ease):
        for lo, hi in zip(sections, sections[1:]):
            if y <= hi[0]:
                t = max(0,(y-lo[0])/(hi[0]-lo[0]))
                w,d = (lo[k]+t*(hi[k]-lo[k]) for k in (1,2))
                return (x,y,d*sqrt(max(0,1-(x/w)**2)) + ease)
        return (x,y,.048+ease)
    for side in (-1, 1):
        collar = []
        for inner,outer,y in ((.047,.071,1.139),(.034,.100,1.12),(.026,.105,1.10),
                              (.017,.084,1.082),(.011,.058 if coat else .075,1.064),
                              (.010,.020,1.019 if coat else 1.046)):
            collar.append([surface(side*(inner+(outer-inner)*t),y,.006+.006*sin(pi*t))
                           for t in (0,.25,.5,.75,1)])
        strip(body,'Folded lapel' if coat else 'Open camp collar',
              collar if side < 0 else collar[::-1],trim,api,.003)
    if coat:
        form(body,'Narrow belt',[(.826,.125,.096,0,0),(.836,.126,.097,0,0),
             (.856,.122,.095,0,0)],trim,api)
        for side in (-1,1):
            piping(body,'Slant pocket welt',[(side*.125,.724,.060,.6),
                   (side*.103,.693,.084,1),(side*.088,.668,.100,.6)],.006,trim,api)
        strip(body,'Crossbody strap',[
            [(-.124,1.119,.048),(-.100,1.123,.050)],
            [(-.071,1.024,.119),(-.048,1.026,.124)],
            [(.017,.909,.114),(.040,.912,.111)],
            [(.092,.807,.091),(.116,.811,.078)],
            [(.136,.732,.068),(.159,.738,.055)],
        ],'bag-leather',api,.004)
        form(body,'Soft leather satchel',[(.589,.045,.032,.128,.072),(.605,.069,.040,.134,.076),
             (.682,.074,.047,.134,.078),(.729,.063,.040,.134,.076),
             (.737,.052,.032,.134,.073)],'bag-leather',api)
        piping(body,'Satchel flap edge',[(.079,.692,.106,.5),(.115,.679,.120,1),
               (.145,.678,.127,1),(.186,.694,.110,.5)],.005,'oat',api)
    else:
        strip(body,'Chest patch pocket',[
            [(.060,.937,.105),(.107,.948,.089)],[(.049,1.007,.122),(.114,1.007,.096)]
        ], 'guest-trim', api, .003)
    for y,z in ((.92,.110),(.87,.104),(.78,.107)):
        api.oval(body,'Shell button',(.009,y,z+.006),(.008,.008,.004),'pearl')


def build_buyer(style, api):
    coat = style == 'coat'
    root = api.asset('buyer_'+style,'buyer')
    body = api.group('Buyer_Torso',root)
    body.scale = (.86,.90,1)
    head = api.group('Buyer_Head',root,(0,1.352,0))
    skin = sculpt_head(head,not coat,api,haircut=lambda head,section,api: haircut(head,section,coat,api))
    head.scale = (.88,.90,.94)
    form(body,'Neck',[(1.107,.065,.060,0,-.003),(1.15,.048,.050,0,-.008),
                       (1.222,.053,.057,0,-.001)],skin,api)
    garment(body,coat,api)
    cloth = 'guest-coat' if coat else 'guest-cloth'
    trim = 'coat-trim' if coat else 'guest-trim'
    for side,s in (('L',-1),('R',1)):
        arm = api.group('Buyer_Arm_'+side,root,(s*(.125 if coat else .134),1.09,0))
        arm.scale = (.84,.91,1)
        form(arm,'Set-in sleeve', [(-.201,.039,.042,s*.021,-.005),(-.184,.048,.049,s*.022,-.006),
             (-.117,.052,.057,s*.023,-.009),(-.050,.060,.062,s*.010,-.005),
             (.008,.052,.051,0,0),(.027,.022,.029,-s*.010,0)],cloth,api,.019)
        form(arm,'Folded sleeve edge',[(-.202,.044,.046,s*.021,-.006),
             (-.179,.050,.052,s*.022,-.006)], trim,api)
        fore = api.group('Buyer_Fore_'+side,arm,(s*.022,-.190,-.005))
        form(fore,'Tapered forearm',[(-.173,.027,.024,0,.026),(-.144,.023,.023,0,.022),
             (-.087,.031,.036,s*.003,.010),(-.044,.040,.042,s*.004,.003),
             (.004,.036,.039,0,0)],skin,api)
        if coat:
            form(fore,'Bracelet sleeve',[(-.128,.031,.033,0,.020),(-.118,.034,.036,0,.019),
                 (-.064,.042,.047,s*.003,.007),(.016,.044,.047,0,0)],cloth,api,.02)
        form(fore,'Relaxed hand',[(-.235,.015,.016,-s*.008,.041),(-.22,.026,.023,-s*.006,.040),
             (-.194,.032,.025,0,.036),(-.173,.029,.026,0,.028),(-.155,.023,.023,0,.024)],skin,api)
        api.oval(fore,'Thumb',(-s*.029,-.193,.051),(.012,.022,.014),skin)
        leg = api.group('Buyer_Leg_'+side,root,(s*.062,.737,0))
        leg.scale = (.88,.92,1)
        form(leg,'Tapered trousers',[(-.640,.040,.049,0,-.003),(-.621,.049,.053,0,-.006),
             (-.54,.046,.053,s*.006,-.006),(-.46,.055,.067,s*.008,-.004),
             (-.34,.052,.058,s*.008,.008),(-.29,.055,.065,s*.006,.013),
             (-.17,.061,.059,-s*.003,0),(-.04,.060,.058,-s*.007,-.002),
             (.010,.059,.055,-s*.009,0)],'guest-denim',api,.018)
        form(leg,'Low walking shoe',[(-.728,.047,.088,0,.022),(-.714,.054,.099,0,.023),
             (-.681,.055,.102,0,.025),(-.657,.053,.084,0,.008),
             (-.621,.041,.054,0,-.007)],'ink-knit',api)
        form(leg,'Walking sole',[(-.736,.048,.093,0,.024),(-.73,.055,.102,0,.024),
             (-.715,.056,.103,0,.024)],'pearl',api)
