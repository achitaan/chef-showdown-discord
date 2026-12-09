"""Second tray of the original kitchen kit. Uses build_kit's unit-scale studio and metalwork tools."""
def showdown_appliances():
    PAL.update({'berry': ('e786ac', .30, .12), 'oxblood': ('983b51', .36, .1),
                'copper': ('b7673e', .28, .47), 'ale': ('a75b27', .42, .09),
                'aqua': ('61cfbe', .23, .12), 'juice': ('e47938', .24, .04),
                'lime': ('b4d355', .48, .02), 'cocoa': ('633622', .32, .08),
                'fir': ('31605a', .33, .20), 'custard': ('f5cb69', .33, .04)})
    def foot(g, width, depth, color):
        box(g,'Rubber foot',(width*.90,depth*.9,.055),(0,0,.034),'knob',.026)
        box(g,'Enamel plinth',(width,depth,.108),(0,0,.103),color,.048)
        box(g,'Drip tray',(width*.8,depth*.34,.035),(0,-depth*.23,.164),'steel',.018)
        for i in range(5):
            box(g,'Tray slot',(.028,depth*.23,.009),((i-2)*width*.129,-depth*.23,.184),'iron',.004)
    def tap(g,x,y,z,knob):
        cyl(g,'Spigot',.052,.17,(x,y-.065,z),'brass',rot=(pi/2,0,0))
        cyl(g,'Nozzle',.041,.10,(x,y-.133,z-.051),'steel')
        cyl(g,'Valve',.023,.13,(x,y-.11,z+.062),'steel')
        ball(g,'Tap knob',.050,(x,y-.11,z+.14),knob,(1,1,1.25))

    # Mid-century spindle mixer: overhanging candy-pink motor and fluted shake tin.
    g=asset('gen_milkshake')
    foot(g,.67,.73,'berry')
    lathe(g,'Flared pedestal',[(0,.14),(.19,.14),(.14,.21),(.084,.31),(.079,.74),(.095,.81),(0,.82)],'berry',(0,.19,0))
    box(g,'Motor',(.47,.62,.26),(0,-.02,.83),'berry',.12,segs=5)
    box(g,'Motor stripe',(.465,.6,.025),(0,-.02,.82),'cream',.011)
    cyl(g,'Spindle',.028,.28,(0,-.17,.617),'steel')
    lathe(g,'Mixing beaker',[(0,0),(.116,0),(.16,.30),(.164,.325),(.15,.325),(.143,.30)],'chrome',(0,-.16,.178))
    cyl(g,'Pink shake',.143,.016,(0,-.16,.477),'berry')
    for i in range(3): box(g,'Motor grille',(.23,.022,.014),(0,.05+i*.049,.96),'oxblood',.006)

    # Keg on a dark trestle, individual golden oak staves and hoop bands.
    g=asset('gen_rootbeer')
    foot(g,.81,.78,'walnut')
    for x in (-.215,.215): box(g,'Cradle',(.11,.56,.23),(x,.035,.246),'walnut-light',.045)
    prof=[(0,-.28),(.235,-.28),(.28,-.22),(.312,-.03),(.31,.10),(.278,.25),(.237,.28),(0,.28)]
    lathe(g,'Oak barrel',prof,'ale',(0,.04,.55),n=18,rot=(pi/2,0,0))
    for y,r in ((-.16,.295),(.20,.315)):
        cyl(g,'Iron hoop',r,.053,(0,y,.55),'iron-light',rot=(pi/2,0,0))
    cyl(g,'Stamped end',.21,.022,(0,-.249,.55),'walnut-light',rot=(pi/2,0,0))
    torus(g,'Brass end band',.195,.012,(0,-.265,.55),'brass',rot=(pi/2,0,0))
    tap(g,0,-.265,.49,'cream')
    cyl(g,'Keg bung',.055,.043,(0,.06,.872),'walnut')

    # Compact two-group espresso machine with copper boiler, pressure dial, steam wand.
    g=asset('gen_coffee')
    foot(g,.88,.73,'fir')
    box(g,'Belly',(.70,.29,.47),(0,.135,.398),'fir',.064)
    box(g,'Copper boiler',(.86,.51,.26),(0,.023,.69),'copper',.10,segs=5)
    for x in (-.203,.203):
        cyl(g,'Group head',.095,.12,(x,-.12,.54),'chrome')
        box(g,'Portafilter handle',(.059,.225,.04),(x,-.23,.50),'handle',.020,rot=(0,0,.22))
    cyl(g,'Gauge bezel',.087,.03,(0,-.233,.697),'brass',rot=(pi/2,0,0))
    cyl(g,'Porcelain dial',.071,.016,(0,-.255,.697),'cream',rot=(pi/2,0,0))
    box(g,'Gauge needle',(.014,.008,.07),(.012,-.266,.711),'black',.003,rot=(0,.58,0))
    tube(g,'Steam wand',[(.31,-.12,.54),(.38,-.20,.47),(.35,-.26,.30)],.018,'steel')
    for x in (-.28,.28): cyl(g,'Boiler plug',.054,.033,(x,.08,.828),'brass')

    # Twin soda fountain with curved chromed swan-neck nozzles and citrus medallions.
    g=asset('gen_drink')
    foot(g,.8,.68,'aqua')
    for x, tone in ((-.177,'custard'),(.177,'aqua')):
        lathe(g,'Porcelain fount',[(0,0),(.146,0),(.153,.05),(.08,.12),(.083,.37),(.121,.44),(.124,.50),(.072,.55),(0,.55)],tone,(x,.095,.15))
        tube(g,'Swan neck',[(x,.095,.68),(x,.09,.76),(x,.015,.80),(x,-.10,.76),(x,-.14,.68)],.042,'chrome')
        cyl(g,'Medallion',.075,.028,(x,-.042,.58),'cream',rot=(pi/2,0,0))
        ball(g,'Tap switch',.045,(x,-.085,.58),tone)

    # Agua fresca in a ribbed vitrolero; fruit beneath a broad green lid, on a raised foot.
    g=asset('gen_aguafresca')
    foot(g,.77,.78,'lime')
    lathe(g,'Glass urn foot',[(0,.15),(.231,.15),(.22,.204),(.125,.238),(.12,.28),(.21,.30)],'teal',(0,.06,0))
    lathe(g,'Juice jar',[(0,.285),(.19,.285),(.267,.325),(.29,.405),(.29,.693),(.263,.76),(.202,.79),(.20,.82),(0,.82)],'juice',(0,.06,0),n=24)
    for z in (.375,.43,.655,.716): torus(g,'Glass rib',.283,.012,(0,.06,z),'custard',n=28,m=6)
    for x,z in ((-.11,.53),(.088,.57)):
        cyl(g,'Citrus peel',.081,.026,(x,-.214,z),'lime',rot=(pi/2,0,0))
        cyl(g,'Citrus pulp',.064,.027,(x,-.227,z),'custard',rot=(pi/2,0,0))
    cyl(g,'Jar lid',.232,.08,(0,.06,.818),'lime')
    ball(g,'Lid finial',.043,(0,.06,.888),'teal')
    tap(g,0,-.202,.36,'fir')

    # Open clamshell iron: waffle pockets inset in each plate, proud hinge and insulated grip.
    g=asset('waffle_iron')
    foot(g,.84,.78,'oxblood')
    for is_lid in (False,True):
        part=pivot('Raised lid' if is_lid else 'Lower iron',g,(0,.235,.211) if is_lid else (0,-.016,.177))
        if is_lid: part.rotation_euler.x=radians(65)
        y=.235 if is_lid else 0
        box(part,'Enamel shell',(.70,.55,.095),(0,y,0),'oxblood',.046)
        z=.061
        box(part,'Seasoned cast iron',(.635,.495,.035),(0,y,z),'iron',.017)
        for i in range(6):
            box(part,'Cross rib',(.025,.46,.024),((i-2.5)*.111,y,z*1.44),'grate',.007)
        for i in range(5):
            box(part,'Cross rib',(.61,.026,.024),(0,y+(i-2)*.103,z*1.44),'grate',.007)
        if is_lid: box(part,'Insulated grip',(.34,.094,.095),(0,.551,.015),'handle',.044)
    cyl(g,'Hinge',.068,.73,(0,.233,.223),'brass',rot=(0,pi/2,0))
    ball(g,'Ready lamp',.03,(.32,-.30,.162),'led-green')

    # Lidded chalet chocolate urn, twin ear handles and an ivory thermostat.
    g=asset('choc_heater')
    foot(g,.79,.76,'fir')
    lathe(g,'Copper urn',[(0,.16),(.17,.16),(.17,.224),(.239,.265),(.265,.32),(.263,.64),(.239,.704),(.20,.73),(0,.73)],'copper',(0,.04,0))
    for z in (.31,.625): torus(g,'Boiler band',.262,.017,(0,.04,z),'brass')
    lathe(g,'Lid',[(0,.70),(.248,.70),(.249,.738),(.20,.766),(.11,.80),(0,.808)],'fir',(0,.04,0))
    ball(g,'Walnut knob',.062,(0,.04,.84),'walnut')
    for s in (-1,1): tube(g,'Ear handle',[(s*.238,.04,.62),(s*.34,.04,.63),(s*.37,.04,.53),(s*.254,.04,.45)],.033,'brass')
    tap(g,0,-.203,.39,'cream')
    cyl(g,'Thermostat',.075,.022,(0,-.22,.567),'cream',rot=(pi/2,0,0))
