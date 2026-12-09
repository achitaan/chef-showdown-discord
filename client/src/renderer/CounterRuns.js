import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAMPAIGN_ART, FESTIVAL_ART } from './RestaurantArt.js';
import { timberBoards } from './Timber.js';
import { shade } from './RenderUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const key = (x, y) => x + ',' + y;
// r26 measured night Sushi: linear gain on the front run's honey boards.
const NIGHT_FRONT_GAIN = new THREE.Color(3.6, 4.2, 3.1);  // r27: up from (3.0, 3.4, 3.0)
const NIGHT_FRONT_BEVEL = .005;
const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const pickGeometry = new THREE.BoxGeometry(1, 0.89, 1);
const pickMaterial = new THREE.MeshBasicMaterial({ visible: false });

let woodFinish;
function mapleGrain() {
  if (woodFinish) return woodFinish;
  const size=128, pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const phase=2*Math.PI*y/size;
    const fiber=x+.85*Math.sin(phase)+.34*Math.sin(phase*3+x*.18);
    const grain=5*Math.sin(fiber*2*Math.PI/7)+3*Math.cos(fiber*2*Math.PI/4);
    const board=Math.floor(x/32);
    const shade=239+grain+[0,7,-3,4][board]-(x%32===0?30:0);
    pixels.set([shade,shade-3,shade-8,255],4*(y*size+x));
  }
  woodFinish=new THREE.DataTexture(pixels,size,size);
  woodFinish.wrapS=woodFinish.wrapT=THREE.RepeatWrapping;
  woodFinish.minFilter=THREE.LinearMipmapLinearFilter;
  woodFinish.magFilter=THREE.LinearFilter;
  woodFinish.generateMipmaps=true;
  woodFinish.colorSpace=THREE.SRGBColorSpace;
  woodFinish.needsUpdate=true;
  return woodFinish;
}

export function counterPickVolume() {
  const hit = new THREE.Mesh(pickGeometry, pickMaterial);
  hit.position.y = 0.445;
  hit.userData.noBake = true;
  return hit;
}

// Follow only exposed edges. A right turn keeps the current tile on the
// inside when two corners touch. Closed courtyards produce a separate loop.
function outlines(cells) {
  const tiles = new Set(cells.map(({ x, y }) => key(x, y)));
  const edges = new Map();
  function edge(x, y, heading) {
    const start = key(x, y);
    if (!edges.has(start)) edges.set(start, new Set());
    edges.get(start).add(heading);
  }
  for (const { x, y } of cells) {
    if (!tiles.has(key(x, y - 1))) edge(x, y, 0);
    if (!tiles.has(key(x + 1, y))) edge(x + 1, y, 1);
    if (!tiles.has(key(x, y + 1))) edge(x + 1, y + 1, 2);
    if (!tiles.has(key(x - 1, y))) edge(x, y + 1, 3);
  }
  const loops = [];
  while (edges.size) {
    const [start, first] = edges.entries().next().value;
    let [x, y] = start.split(',').map(Number);
    let heading = first.values().next().value;
    const points = [];
    do {
      points.push(new THREE.Vector2(x, -y));
      const exits = edges.get(key(x, y));
      exits.delete(heading);
      if (!exits.size) edges.delete(key(x, y));
      x += directions[heading][0];
      y += directions[heading][1];
      if (key(x, y) === start) break;
      const next = edges.get(key(x, y));
      heading = [(heading + 1) % 4, heading, (heading + 3) % 4].find(d => next.has(d));
    } while (true);
    loops.push(points.filter((p, i) => {
      const a = points[(i + points.length - 1) % points.length];
      const b = points[(i + 1) % points.length];
      return a.x !== b.x && a.y !== b.y;
    }));
  }
  return loops;
}

function roundPath(loop, inset, path, radius) {
  const corners = loop.map((p, i) => {
    const prev = loop[(i + loop.length - 1) % loop.length];
    const next = loop[(i + 1) % loop.length];
    const incoming = p.clone().sub(prev).normalize();
    const outgoing = next.clone().sub(p).normalize();
    const corner = p.clone().add(new THREE.Vector2(incoming.y + outgoing.y, -incoming.x - outgoing.x).multiplyScalar(inset));
    // Keep neighboring fillets apart on the shortest (single-station) runs.
    const r = Math.min(radius, .5 * Math.min(p.distanceTo(prev), p.distanceTo(next)) - inset);
    return [corner.clone().addScaledVector(incoming, -r), corner, corner.clone().addScaledVector(outgoing, r)];
  });
  path.moveTo(corners[0][0].x, corners[0][0].y);
  for (const [a, b, c] of corners) {
    path.lineTo(a.x, a.y);
    const handle = 4 * (Math.SQRT2 - 1) / 3;
    const ab = a.clone().lerp(b, handle), cb = c.clone().lerp(b, handle);
    path.bezierCurveTo(ab.x, ab.y, cb.x, cb.y, c.x, c.y);
  }
  path.closePath();
  return path;
}

export const SERVICE_COUNTER_LIFT = .08;

// A flat panel outline from corner points [x, z, radius]; convex and concave
// corners are both filleted.
function filletShape(points) {
  const shape = new THREE.Shape(), n = points.length, handle = 4 * (Math.SQRT2 - 1) / 3;
  points.forEach(([x, z, radius = .03], i) => {
    const p = new THREE.Vector2(x, -z);
    const prev = new THREE.Vector2(points[(i + n - 1) % n][0], -points[(i + n - 1) % n][1]);
    const next = new THREE.Vector2(points[(i + 1) % n][0], -points[(i + 1) % n][1]);
    const r = Math.min(radius, .5 * p.distanceTo(prev), .5 * p.distanceTo(next));
    const a = p.clone().add(prev.sub(p).setLength(r)), c = p.clone().add(next.sub(p).setLength(r));
    if (i) shape.lineTo(a.x, a.y); else shape.moveTo(a.x, a.y);
    const ab = a.clone().lerp(p, handle), cb = c.clone().lerp(p, handle);
    shape.bezierCurveTo(ab.x, ab.y, cb.x, cb.y, c.x, c.y);
  });
  shape.closePath();
  return shape;
}

function buildRun(cells, theme, lift) {
  const loops = outlines(cells);
  const outer = loops.find(p => THREE.ShapeUtils.isClockWise(p));
  const inner = loops.filter(p => p !== outer);
  const bins = cells.filter(c => c.type === 'trash');
  const group = new THREE.Group();
  group.name = 'Connected worktop';
  const team = cells[0].team;
  const diner = theme.id === 'burger_diner';
  const sushi = theme.id === 'sushi_bar';
  const leftX=Math.min(...cells.map(c=>c.x)), rightX=Math.max(...cells.map(c=>c.x))+1;
  const frontZ=Math.max(...cells.map(c=>c.y))+1;
  const paired=team==='red'||team==='blue';
  const l=leftX, r=rightX-1, b=Math.min(...cells.map(c=>c.y)), f=frontZ-1;
  // A closed rectangular ring of counters around the cooks (every service level).
  const ring=inner.length===1 && r-l>3 && f-b>3 && cells.length===2*(r-l+1)+2*(f-b+1)-4;
  const woodDeck=sushi && Boolean(theme.compactService) && ring;
  const slabDeck=diner && Boolean(theme.compactService) && ring;
  const wing=theme.compactService?(sushi?.90:theme.setting==='sunset_grill'?.65:.48):0;
  const measuredBurger=theme.mapKey==='sd_burger', measuredSushi=theme.mapKey==='sd_sushi';
  const apron=measuredBurger?1.38:measuredSushi?.55:theme.compactService?(theme.setting==='sunset_grill'?1.38:.65):0;
  // Keep the standing strip clear of the customers anchored at z=-.65.
  const pass=measuredBurger?-.14:measuredSushi?.28:theme.compactService && sushi?.29:0;
  // Measured on the raw frames, from the inner lip to the outside of the dark rail. Bamboo (row y=290):
  // 68 and 67 px, 0.78 of a tile beyond the stations on both sides. Lantern (rows y=230, 260, 300):
  // 52-60 px on the left and 57-62 px on the right, so its left wing is the narrower one.
  const wingR=sushi && theme.compactService?.78:wing;
  const wingL=sushi && theme.compactService && theme.setting==='night_market'?.6:wingR;
  const leftWing=measuredBurger?.50:measuredSushi?.51:paired && team==='blue'?.17:wingL,
    rightWing=measuredBurger?.48:measuredSushi?.40:paired && team==='red'?.17:wingR;
  for(const p of outer){
    if(p.x===leftX)p.x-=leftWing;
    else if(p.x===rightX)p.x+=rightWing;
    if(p.y===-frontZ)p.y-=apron;
    else if(p.y===0)p.y+=pass;
  }
  const colors = FESTIVAL_ART[theme.setting]?.counter ?? CAMPAIGN_ART[theme.id]?.counter;
  const base = team === 'red' ? '#bd4a43' : team === 'blue' ? '#386d99' :
    colors?.base ?? (diner ? '#d84967' : sushi ? '#295c55' : theme.counterBase);
  const top = colors?.top ?? (diner ? (theme.compactService?'#f3373f':'#ff545a') : sushi ? '#f6d88c' : theme.counterTop);
  const teamTrim = theme.setting === 'night_market' && (team==='red' || team==='blue')
    ? (team==='red' ? '#ff8465' : '#74cce6') : null;
  const trim = sushi && theme.compactService ? '#66362a' : teamTrim ?? colors?.trim ?? (diner ? '#f7d6e7' : sushi ? '#edbc79' : '#f6dfb9');

  const corner = woodDeck ? .08 : sushi ? .27 : .45;
  function layer(name, low, high, inset, color, bevel, cutBins = false) {
    const shape = roundPath(outer, inset, new THREE.Shape(), Math.max(.01, corner - inset));
    shape.holes = inner.map(loop => roundPath(loop, inset, new THREE.Path(), corner + inset));
    if (cutBins) for (const bin of bins) {
      const hole = new THREE.Path();
      const support=(measuredBurger||measuredSushi)&&bin.supportXYZ;
      hole.absarc(support?support[0]:bin.x+.5, support?-support[2]:-bin.y-.5, .375, 0, Math.PI * 2, false);
      shape.holes.push(hole);
    }
    const surface = addProfile(shape, name, low, high, color, bevel);
    if (cutBins && sushi) {
      // Orient the laminated staves along each run, including the end rails.
      const {position,uv}=surface.geometry.attributes;
      const firstRow=Math.min(...cells.map(c=>c.y)), lastRow=Math.max(...cells.map(c=>c.y));
      for(let i=0;i<position.count;i+=3) {
        const row=(position.getZ(i)+position.getZ(i+1)+position.getZ(i+2))/3;
        const across=row<firstRow+1 || row>lastRow;
        for(let j=i;j<i+3;j++) {
          const x=position.getX(j), z=position.getZ(j);
          uv.setXY(j,(across?z:x)*.8,(across?x:z)*.34);
        }
      }
      surface.material.map=mapleGrain();
      surface.material.roughness=.34;
    }
    return surface;
  }

  function addProfile(shape, name, low, high, color, bevel) {
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: high - low - 2 * bevel,
      bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 6 });
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: .53 }));
    mesh.name = name;
    mesh.position.y = low + bevel;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  if (woodDeck) {
    // Dark carcass: everything seen between the boards is in shadow.
    layer('Recessed toe kick', .01, .23, .21, '#3d2219', .015);
    layer('Cabinet fascia', .21, .707 + lift, .13, '#33201a', .025);
    layer('Shadow reveal', .697 + lift, .748 + lift, .095, '#2a1711', .009);
    layer('Bullnose edge band', .738 + lift, .80 + lift, .034, trim, .022);
    // Continuous joinery below the lowest board, not a plane clipping its crown.
    layer('Continuous work surface', .79 + lift, .823 + lift, .03, '#b98856', .008);
  } else if (slabDeck) {
    const kick = layer('Recessed toe kick', .01, .23, .17, '#e1e6f0', .015);
    kick.material.metalness = .4;
    kick.material.roughness = .26;
    layer('Cabinet fascia', .21, .707 + lift, .13, base, .025);
    layer('Shadow reveal', .697 + lift, .748 + lift, .095, '#824255', .009);
    // The pale band runs proud of the slabs all round, so it reads from above.
    // The r10 Diner solve gained outer convergence but put the near inner
    // corners 2.9 native pixels too far apart on EACH side. Dress only the
    // visible lip; the outer rail, well floor and every station stay fixed.
    const edge=layer('Bullnose edge band', .738 + lift, .882 + lift, .024, trim, .022);
    if(!theme.setting){
      const pos=edge.geometry.attributes.position,mid=(l+r+1)/2;
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),z=pos.getZ(i);
        if(x<l+.46||x>r+.54||z<b+.4||z>f+.6)continue;
        const near=THREE.MathUtils.clamp((z-b-1)/(f-b-1),0,1);
        pos.setX(i,x+(mid-x)/(mid-l-1)*.054*near);
      }
      edge.geometry.computeVertexNormals();
    }
    // Sits just above the band and below the slab tops: only the open joints show it.
    layer('Panel joint shadow', .82 + lift, .887 + lift, .13, shade(top, -.2, -.08), .008);
    coralSlabs();
  } else {
    layer('Recessed toe kick', .01, .23, .21, sushi ? '#614537' : '#463a48', .015);
    layer('Cabinet fascia', .21, .707 + lift, .13, base, .025);
    layer('Shadow reveal', .697 + lift, .748 + lift, .095, sushi ? '#915f42' : '#824255', .009);
    const lodge=theme.mapKey==='sd_waffle', lounge=theme.mapKey==='sd_happy';
    layer('Bullnose edge band', .738 + lift, .813 + lift, .034, trim, .022);
    if(lodge||lounge){
      layer('Rounded perimeter rail', .795+lift, .873+lift, .0005, lodge?'#966343':'#b59565', .018);
      const surface=layer('Inlaid worktop', .855+lift,.892+lift,.081,top,.014,true);
      if(lodge){surface.material.map=mapleGrain();surface.material.roughness=.48;}
    } else layer('Continuous work surface', .813 + lift, .892 + lift, .021, top, .018, true);
  }

  // Rounded coral slabs with open joints every two tiles. The four corner
  // slabs are L-shaped and carry both the outside round and the inside fillet.
  function coralSlabs() {
    const X0=l-leftWing, X1=r+1+rightWing, Z0=b-pass, Z1=f+1+apron;
    const bevel=.022, outside=.055+bevel, inside=.085+bevel, joint=.016+bevel;
    const slabs=[];
    const cuts=(from,to)=>{
      const marks=[from];
      while(to-marks.at(-1)>3) marks.push(marks.at(-1)+2);
      marks.push(to);
      return marks;
    };
    const across=cuts(l+2,r-1), along=cuts(b+2,f-1);
    for(const [xo,xi,xj,ux,wingWidth] of [[X0,l+1,l+2,1,leftWing],[X1,r,r-1,-1,rightWing]]) {
      const edge=xo+ux*outside, lip=xi-ux*inside;
      for(const [zo,zi,zj,uz] of [[Z0,b+1,b+2,1],[Z1,f,f-1,-1]]) {
        const round=Math.max(.05,Math.min(corner,wingWidth+.5)-outside);
        slabs.push(filletShape([[edge,zo+uz*outside,round],[xj-ux*joint,zo+uz*outside],
          [xj-ux*joint,zi-uz*inside],[lip,zi-uz*inside,corner+inside],[lip,zj-uz*joint],[edge,zj-uz*joint]]));
      }
      for(let i=0;i+1<along.length;i++) slabs.push(filletShape([[edge,along[i]+joint],[lip,along[i]+joint],
        [lip,along[i+1]-joint],[edge,along[i+1]-joint]]));
    }
    for(const [zo,zi,uz] of [[Z0,b+1,1],[Z1,f,-1]]) for(let i=0;i+1<across.length;i++)
      slabs.push(filletShape([[across[i]+joint,zo+uz*outside],[across[i+1]-joint,zo+uz*outside],
        [across[i+1]-joint,zi-uz*inside],[across[i]+joint,zi-uz*inside]]));
    const low=.836, pieces=slabs.map(shape=>new THREE.ExtrudeGeometry(shape,{depth:.892-low-2*bevel,
      bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:8}));
    const mesh=new THREE.Mesh(mergeGeometries(pieces).rotateX(-Math.PI/2),
      new THREE.MeshStandardMaterial({color:top,roughness:.42}));
    pieces.forEach(piece=>piece.dispose());
    mesh.name='Continuous work surface';
    mesh.position.y=low+bevel+lift;
    mesh.receiveShadow=true;
    group.add(mesh);
  }
  if(theme.compactService && !theme.mapKey){
    const right=Math.max(...cells.map(c=>c.x)),front=Math.max(...cells.map(c=>c.y));
    const candidates=cells.filter(c=>c.type==='counter' && (sushi?
      c.x===right && c.y>0 && c.y<front : c.y===front));
    const pads=candidates.sort((a,b)=>sushi?a.y-b.y:b.x-a.x).slice(0,2);
    for(const {x,y} of pads){
      for(const [h,w,d,yLift,col] of [[.107,.84,.77,.084,sushi?'#d94c39':'#ebad30'],[.035,.74,.666,.147,'#fff8ea']]){
        const pad=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,3,.047),new THREE.MeshStandardMaterial({color:col,roughness:.39}));
        // Rest on the planks (sushi) or directly on the slab.
        pad.position.set(x+.5,.892+lift+yLift-(woodDeck?0:.032),y+.5);group.add(pad);
      }
    }
  }
  if(woodDeck){
    // Plank deck. Every board is its own bevelled mesh: courses run the length
    // of each counter, stand at different heights and leave open seams over
    // the dark carcass. The course under the stations stays level.
    const S=.892+lift, X0=l-leftWing, X1=r+1+rightWing, Z0=b-pass, Z1=f+1+apron;
    // Pale straw to honey: the honey boards lean orange, not mustard.
    const tint=(dh,ds,dl)=>'#'+new THREE.Color(top).offsetHSL(dh,ds,dl).getHexString();
    // Five clearly different boards, from pale straw through honey to a toasted amber.
    const tones=[tint(.006,.02,.075),tint(0,.08,.02),tint(-.018,.14,-.085),tint(-.006,.1,.04),tint(-.012,.12,-.04)];
    // Rail: the reference reads #70261f to #7c2a21 at play size, a dark red rather than a brown.
    // The night-market lip and kerb are a lighter honey so they read against the dark stone and red rails.
    const rail='#631c1c', lipWood=theme.setting==='night_market'?'#e8a466':'#d2854a', serveRail='#e4572c';
    const SEAM=.012, BUTT=.015, THICK=.2, LIP=.12, STATION=.49, NOSE=.12;
    // A thick rail on an open side; the slim one against the divider of a two-kitchen match.
    // The reference rail is 7-10 px wide at 603 px, about 0.28 of a tile.
    const RL=leftWing<.3?.16:.3, RR=rightWing<.3?.16:.3;
    const deck=[], fronts=[];
    let courseNo=0;
    const frac=n=>{const v=Math.sin(n*91.7+4.1)*4375.85;return v-Math.floor(v);};
    const plank=(x0,x1,z0,z1,top,thick,color,more)=>deck.push({x:(x0+x1)/2,z:(z0+z1)/2,y:top-thick/2,
      sx:Math.abs(x1-x0),sy:thick,sz:Math.abs(z1-z0),color,face:'y',...more});
    // One course of boards from a0 to a1, occupying c0..c1 across. Butt joints
    // are staggered from course to course and the free ends are ragged.
    function course(alongX,a0,a1,c0,c1,top,wobble) {
      const id=courseNo++;
      const lo=Math.min(c0,c1)+SEAM/2, hi=Math.max(c0,c1)-SEAM/2;
      const start=a0+.014*frac(id), end=a1-.014*frac(id+17);
      for(let s=start,i=0;s<end-.01;i++) {
        let e=s+(i===0?1.5+.85*((id*2)%3):2.5+.6*((id+i)%3));
        if(end-e<1.1) e=end;
        const from=s+(i?BUTT/2:0), to=e-(e<end?BUTT/2:0);
        const height=top+wobble*(((id*3+i*2)%5)/2-1);
        const color=tones[(id*2+i*3)%tones.length];
        if(alongX) plank(from,to,lo,hi,height,THICK,color); else plank(lo,hi,from,to,height,THICK,color);
        // One broad undulation in the face, never a separate disk on top.
        if((id*5+i)%3===0 && to-from>1.1 && hi-lo>.16)
          deck.at(-1).knot=.28+.44*frac(id*7+i*13);
        s=e;
      }
    }
    // Courses stepping outward from the level station course: low, high, low...
    function courses(alongX,a0,a1,edge,outward,depth,stationTop) {
      course(alongX,a0,a1,edge+outward*LIP,edge+outward*(LIP+STATION),stationTop,.002);
      // Narrow outer courses that step down and up by several centimetres: the side of each
      // high board catches the light, so the deck reads as planks even at 600 px wide.
      const rest=depth-LIP-STATION, n=rest<.2?0:Math.max(1,Math.round(rest/.40));
      for(let k=0;k<n;k++) {
        const c0=edge+outward*(LIP+STATION+k*rest/n), c1=edge+outward*(LIP+STATION+(k+1)*rest/n);
        course(alongX,a0,a1,c0,c1,stationTop+[-.044,.035,-.027][k%3],.014);
      }
    }
    // Side runs go from the back wall to the front edge; back and front runs fit between them.
    const supportTop=measuredSushi?S:S+.036;
    courses(false,Z0+.02,Z1-NOSE-.02,l+1,-1,1+leftWing-RL,supportTop);
    courses(false,Z0+.02,Z1-NOSE-.02,r,1,1+rightWing-RR,supportTop);
    const frontFrom=deck.length;
    courses(true,l+1-LIP,r+LIP,f,1,1+apron-NOSE,supportTop);
    // r26 measured night Sushi: the front run (and its nose, below) is paler honey; the night grade's foot wash
    // otherwise holds it near (208,160,100) against the reference's (247,210,144).
    const frontLift=measuredSushi && theme.setting==='night_market' ? c=>new THREE.Color(c).multiply(NIGHT_FRONT_GAIN) : c=>c;  // a Color, not a hex string: no clamp at 1
    // r28 measured night Sushi: the front run's boards are flat (no rounded edges or crowned faces, whose shading
    // held the reference's evenly lit counter about 18 levels short), as well as paler.
    const nightFront=measuredSushi && theme.setting==='night_market';
    for(let k=frontFrom;k<deck.length;k++) { deck[k].color=frontLift(deck[k].color); if(nightFront) Object.assign(deck[k],{bevel:NIGHT_FRONT_BEVEL,crown:0}); }
    courses(true,l+1-LIP,r+LIP,b+1,-1,1+pass-.27,S+.05);
    // Raised orange-brown lip framing the cooks' floor.
    for(const [x0,x1] of [[l+1-LIP,l+1],[r,r+LIP]]) plank(x0,x1,b+1-LIP,f+LIP,S+.07,.22,lipWood,{bevel:.03,crown:.2});
    for(const [z0,z1] of [[b+1-LIP,b+1],[f,f+LIP]]) plank(l+1+.012,r-.012,z0,z1,S+.07,.22,lipWood,{bevel:.03,crown:.2});
    // Lantern only: a low kerb at the foot of the side and back counters. In that reference the dark
    // stone stops short of the counters (8 px at each side and 10 px at the back, at 603 px wide);
    // in the Bamboo reference it runs right up to them.
    if(theme.setting==='night_market') for(const [x0,x1] of [[l+1-.1,l+1+.17],[r-.17,r+.1]]) plank(x0,x1,b+1-.1,f+.1,.055,.08,lipWood,{bevel:.02,crown:.2});
    if(theme.setting==='night_market') plank(l+1+.17,r-.17,b+1-.3,b+1+.34,.055,.08,'#b8663c',{bevel:.02,crown:.2});
    // Dark outer rails, the red-orange serving rail and the thick rounded front edge.
    // Stained rails aren't a light source: don't put them in the honey-lit deck batch.
    const rails=[[X0,X0+RL],[X1-RR,X1]].map(([a,b])=>({x:(a+b)/2,y:S-.015,z:(Z0+Z1)/2,
      sx:b-a,sy:.29,sz:Z1-Z0,color:rail,face:'y'}));
    group.add(timberBoards(rails,{bevel:.065,crown:.35,gap:0,jitter:0,tone:0,castShadow:true}));
    plank(l+1-LIP+.02,r+LIP-.02,Z0,b-.02,S+.115,.30,serveRail,{bevel:.045,crown:.3});
    plank(X0+RL+.03,X1-RR-.03,Z1-NOSE,Z1,S+.085,.24,frontLift(tones[2]),{bevel:.045,crown:.3});
    const deckMesh=timberBoards(deck,{bevel:.088,crown:.68,gap:0,jitter:0,tone:.055,ao:.32,aoDepth:.14,rim:.12,castShadow:true});
    deckMesh.name='Plank deck';
    deckMesh.material=deckMesh.material.clone();
    deckMesh.material.emissive=new THREE.Color('#ffc46a');
    deckMesh.material.emissiveIntensity=theme.setting==='night_market'?.1:.2;
    group.add(deckMesh);

    // Cabinet fronts: upright boards with gaps, on a dark red-brown plinth.
    const cedar=['#c08652','#b17543','#cb955f','#b87d4b'], gold=['#f1c46d','#e8b257','#f6ce7e','#e3ab52'];
    const foot=.20, head=S-.14, tall=head-foot;
    function upright(alongX,a0,a1,at,woods) {
      const n=Math.max(1,Math.round((a1-a0)/.34)), pitch=(a1-a0)/n;
      for(let j=0;j<n;j++) {
        const a=a0+(j+.5)*pitch, proud=.009*((j*3)%4-1.5), color=woods[(j*3+(j>>2))%woods.length];
        fronts.push(alongX?{x:a,y:foot+tall/2,z:at,sx:pitch-.04,sy:tall,sz:.06,color,lift:proud}
          :{x:at,y:foot+tall/2,z:a,sx:.06,sy:tall,sz:pitch-.04,color,lift:proud});
      }
    }
    upright(true,X0+.03,X1-.03,Z1-.075,cedar);
    fronts.push({x:(X0+X1)/2,y:.11,z:Z1-.085,sx:X1-X0-.04,sy:.22,sz:.13,color:'#4f251b',face:'z'});
    fronts.push({x:(X0+X1)/2,y:S-.19,z:Z1-.06,sx:X1-X0-.06,sy:.07,sz:.09,color:rail,face:'z'});
    for(const [edge,inward,wingWidth] of [[X0,1,leftWing],[X1,-1,rightWing]]) {
      if(wingWidth<.3) continue;       // hidden against the divider in a two-kitchen match
      upright(false,Z0+.03,Z1-.03,edge+inward*.075,cedar);
      fronts.push({x:edge+inward*.085,y:.11,z:(Z0+Z1)/2,sx:.13,sy:.22,sz:Z1-Z0-.04,color:'#4f251b',face:'x'});
    }
    // The face under the pass is the one the camera sees: pale golden boards
    // washed by a light strip tucked under the lip.
    upright(true,l+1+.02,r-.02,b+1-LIP,gold);
    const frontMesh=timberBoards(fronts,{bevel:.022,crown:.3,gap:0,jitter:0,tone:.05});
    frontMesh.name='Boarded cabinet fronts';
    group.add(frontMesh);
    const glow=new THREE.Mesh(new THREE.BoxGeometry(r-l-1.1,.04,.03),new THREE.MeshStandardMaterial({
      color:'#fff0b8',emissive:'#ffc24a',emissiveIntensity:1.7,roughness:.6}));
    glow.name='Under-counter glow';
    glow.position.set((l+r+1)/2,S-.20,b+1-LIP+.05);
    group.add(glow);
  }
  if (sushi && inner.length && !theme.compactService) {
    // Woven rolling mats mark two landing spaces beside the active stations.
    const rows = cells.map(c => c.y);
    const sides = cells.map(c => c.x);
    const first = Math.min(...rows), last = Math.max(...rows);
    const reeds = [], threads = [];
    for (const x of [Math.min(...sides), Math.max(...sides)]) {
      const pad = cells.filter(c => c.x === x && c.type === 'counter' && c.y > first && c.y < last)
        .sort((a,b) => Math.abs(a.y-(first+last)/2) - Math.abs(b.y-(first+last)/2))[0];
      if (!pad) continue;
      for (let k=-5;k<=5;k++) {
        const reed = new THREE.CylinderGeometry(.032,.032,.74,8).toNonIndexed();
        reeds.push(reed.rotateZ(Math.PI/2).translate(x+.5,.024,pad.y+.5+k*.068));
      }
      for (const offset of [-.24,.24]) {
        const cord = new THREE.CylinderGeometry(.012,.012,.755,6).toNonIndexed();
        threads.push(cord.rotateX(Math.PI/2).translate(x+.5+offset,.054,pad.y+.5));
      }
    }
    for (const [pieces, name, color] of [[reeds,'Split bamboo rolling mats','#c99253'],[threads,'Woven cotton ties','#fff0c9']]) {
      if (!pieces.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(pieces),new THREE.MeshStandardMaterial({color,roughness:.76}));
      mesh.name = name;
      mesh.position.y = .892 + lift;
      mesh.receiveShadow = true;
      group.add(mesh);
      pieces.forEach(piece => piece.dispose());
    }
  }
  // The cook-facing liner follows the interior bends independently of the
  // colored outer cabinet. Open-ended counters have no courtyard to line.
  if (diner || sushi) for (const loop of inner) {
    const lining = roundPath(loop, .145, new THREE.Shape(), corner + .145);
    lining.holes.push(roundPath(loop, .087, new THREE.Path(), corner + .087));
    addProfile(lining, sushi ? 'Maple apron' : 'Enamel liner', .31, .70 + lift,
      sushi ? '#cc9c71' : '#dbd5df', .008);
    const molding = roundPath(loop, .11, new THREE.Shape(), corner + .11);
    molding.holes.push(roundPath(loop, .068, new THREE.Path(), corner + .068));
    addProfile(molding, 'Inside molding', .57 + lift, .603 + lift,
      sushi ? '#996445' : '#aaa0b3', .006);
  }
  if(measuredSushi||measuredBurger){
    // The photographed outer rails flare toward the near apron independently
    // of the square inner tile boundary. Taper only the outer worktop stock.
    const dl=measuredSushi?.22:.01, dr=measuredSushi?.28:.04;
    for(const part of group.children){
      if(!part.geometry || part.isInstancedMesh)continue;
      const p=part.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i)+part.position.x,z=p.getZ(i)+part.position.z;
        const t=THREE.MathUtils.clamp((z+pass)/(frontZ+apron+pass),0,1);
        const dx=x<1 ? -dl*(1-x)/(1+leftWing) : x>r ? dr*(x-r)/(1+rightWing) : 0;
        if(dx)p.setX(i,p.getX(i)+t*dx);
      }
      part.geometry.computeBoundingBox();
      part.geometry.computeBoundingSphere();
    }
  }
  return group;
}

export function createCounterRuns(stations, theme, lift = 0) {
  const group = new THREE.Group();
  const remaining = new Map(stations.filter(s => s.type !== 'divider' && s.type !== 'pillar')
    .map(s => [key(s.x, s.y), s]));
  while (remaining.size) {
    const first = remaining.values().next().value;
    const cells = [first];
    remaining.delete(key(first.x, first.y));
    for (const cell of cells) for (const [dx, dy] of directions) {
      const id = key(cell.x + dx, cell.y + dy);
      const neighbor = remaining.get(id);
      if (neighbor && neighbor.team === first.team) {
        remaining.delete(id);
        cells.push(neighbor);
      }
    }
    group.add(buildRun(cells, theme, lift));
  }
  return group;
}
