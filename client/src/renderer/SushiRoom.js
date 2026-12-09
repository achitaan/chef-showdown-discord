import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { bakeGroup, makeInstanced, lam, phong, shade } from './RenderUtils.js';
import { timberBoards } from './Timber.js';
import { partKit, plankTop, plankWall, canvasTexture, picture, glowPlane, glowField } from './RoomParts.js';
import { ACCENT, floorLantern, mascotFigure, pictogramFace, plantPot, tagFace } from './BrandArt.js';

// Repeating slate pavers inside the pass and woven tatami panels in the dining room.
export function sushiFloorTexture(palette, slate, border = 4) {
  const canvas = document.createElement('canvas');
  const size = canvas.width = canvas.height = slate ? 192 : 384;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = slate ? '#22252b' : palette.dinerA;
  ctx.fillRect(0, 0, size, size);
  const w = size / 2, h = size / 4, edge = slate ? 1 : border;
  for (let row = 0; row < 4; row++) {
    for (let col = -1; col < 2; col++) {
      const x = (col + (row % 2) * .5) * w, y = row * h;
      if (slate) {
        ctx.fillStyle = (row + col) % 2 ? palette.kitchenA : palette.kitchenB;
        ctx.fillRect(x + 1, y + 1, w - 3, h - 3);
        ctx.fillStyle = 'rgba(255,255,255,.09)';
        ctx.fillRect(x + 2, y + 2, w - 5, 1);
        continue;
      }
      // Tatami: a woven mat inside a dark cloth border.
      ctx.fillStyle = palette.dinerB;
      ctx.fillRect(x + edge, y + edge, w - edge * 2, h - edge * 2);
      ctx.fillStyle = (row + col) % 2 ? 'rgba(255,244,214,.07)' : 'rgba(30,22,34,.06)';
      ctx.fillRect(x + edge, y + edge, w - edge * 2, h - edge * 2);
      ctx.fillStyle = 'rgba(40,34,30,.07)';
      for (let k = edge + 4; k < h - edge; k += 6) ctx.fillRect(x + edge, y + k, w - edge * 2, 2);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
function turned(profile, segments = 20) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
}

let lanternGlow;
function lanternHalos(spots, night, strength = 1) {
  if (!lanternGlow) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const glow = ctx.createRadialGradient(32, 32, 3, 32, 32, 31);
    glow.addColorStop(0, '#ffe0aaff');
    glow.addColorStop(.38, '#ffc78388');
    glow.addColorStop(.72, '#ffa66d26');
    glow.addColorStop(1, '#ffa66d00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
    lanternGlow = new THREE.CanvasTexture(canvas);
    lanternGlow.colorSpace = THREE.SRGBColorSpace;
  }
  const material = new THREE.MeshBasicMaterial({
    map: lanternGlow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    toneMapped: false, opacity: (night ? .98 : .58) * strength, fog: false,
  });
  return makeInstanced(new THREE.PlaneGeometry(night ? 3.25 : 1.77, night ? 2.70 : 1.65), material,
    spots.map(({x,y,z}) => ({x,y:y-.04,z:z-.12,rx:-.57})));
}

// Dyed linen hangs from the timber beam. The pleats and scalloped hem are
// modeled so their silhouettes and highlights survive at gameplay scale.
function shopValance(span, backZ, night) {
  const group = new THREE.Group();
  const segments = 10, clothWidth = span / segments;
  const fabric = new THREE.MeshStandardMaterial({color:night?'#914754':'#176c73',
    roughness:.94,side:THREE.DoubleSide});
  const ink = new THREE.MeshBasicMaterial({color:night?'#ffd080':'#ffe7a7',side:THREE.DoubleSide});
  for (let i=0;i<segments;i++) {
    const geometry = new THREE.PlaneGeometry(clothWidth*.975,.68,12,4);
    const p = geometry.attributes.position;
    for (let j=0;j<p.count;j++) {
      const t=p.getX(j)/clothWidth+.5, drop=.5-p.getY(j)/.68;
      p.setXYZ(j,p.getX(j),p.getY(j)-.09*drop*Math.sin(Math.PI*t),
        .055*Math.cos(4*Math.PI*t)+drop*.09);
    }
    geometry.computeVertexNormals();
    const panel = new THREE.Mesh(geometry,fabric);
    panel.position.set((i+.5)*clothWidth-span/2,3.08,backZ+.89);
    group.add(panel);
    if(i%3===1) {
      // Three rice grains form the shop's own woven mark.
      for(const [x,y,r] of [[-.10,0,-.55],[.10,0,.55],[0,.13,0]]) {
        const grain = new THREE.Mesh(new THREE.CircleGeometry(.085,12),ink);
        grain.scale.x=.42;
        grain.rotation.z=r;
        grain.position.copy(panel.position).add(new THREE.Vector3(x,y,.14));
        group.add(grain);
      }
    }
  }
  bakeGroup(group,{receiveShadow:true});
  return group;
}

// Bound bamboo ribs cantilever over the tea stall. Their two feet stay
// behind the queue, leaving the cooks' sightlines and movement untouched.
function teaCanopy(span, mid, backZ) {
  const group = new THREE.Group();
  const bamboo = lam('#a7ad60'), binding = lam('#704d37');
  const silk = new THREE.MeshLambertMaterial({color:'#cfeb98', emissive:'#a7d567', emissiveIntensity:.5});
  const leaf = new THREE.Shape();
  leaf.moveTo(0,-.51);
  leaf.bezierCurveTo(-.38,-.12,-.29,.22,.03,.54);
  leaf.bezierCurveTo(.27,.18,.33,-.09,0,-.51);
  const shade = new THREE.ExtrudeGeometry(leaf,{depth:.13, bevelEnabled:true,
    bevelThickness:.065, bevelSize:.055, bevelSegments:2, steps:1, curveSegments:10});
  const anchors=[];
  for (const sign of [-1,1]) {
    const x=mid+sign*(span/2-.25);
    const path=new THREE.CatmullRomCurve3([[x,0,backZ+.42],[x,2.5,backZ+.60],
      [x-sign*.10,3.60,backZ+1.05],[x-sign*.52,4.03,backZ+2.03],
      [x-sign*.92,3.77,backZ+2.90]].map(p=>new THREE.Vector3(...p)));
    for (const offset of [0,.17]) {
      const pole=new THREE.Mesh(new THREE.TubeGeometry(path,28,.077,8,false),bamboo);
      pole.position.x=offset*sign;
      group.add(pole);
    }
    for (const t of [.13,.37,.55,.73,.96]) {
      const knot=new THREE.Mesh(new THREE.CylinderGeometry(.146,.146,.075,10),binding);
      knot.position.copy(path.getPointAt(t));
      knot.position.x+=.085*sign;
      knot.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),path.getTangentAt(t));
      group.add(knot);
    }
    const hook=path.getPoint(1);
    const pendant=new THREE.Mesh(shade,silk);
    pendant.position.copy(hook); pendant.position.y-=.70;
    pendant.rotation.z=.21*sign;
    group.add(pendant);
    const cord=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.32,8),binding);
    cord.position.copy(hook); cord.position.y-=.14;
    group.add(cord);
    anchors.push(hook);
  }
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.082,.088,anchors[1].x-anchors[0].x+.5,10),bamboo);
  beam.rotation.z=Math.PI/2;
  beam.position.copy(anchors[0]).lerp(anchors[1],.5);
  group.add(beam);
  // A fan of split cane bridges the deep eave. The gaps let the light
  // through so that the shop windows are still visible behind the frame.
  const slats=[], knots=[];
  for(let i=0;i<=24;i++) {
    const u=i/24-.5;
    const x=mid+u*(span-1.8), rise=.24*(1-4*u*u);
    slats.push({x,y:3.78+rise,z:backZ+1.92,sx:.105,sy:.09,sz:2.13,rx:-.12,ry:u*.19,
      color:i%3===0?'#b87e42':'#d3b16a'});
    knots.push({x,y:3.86+rise,z:backZ+2.58,sx:.12,sy:.097,sz:.08,rx:-.12,ry:u*.19});
  }
  group.add(makeInstanced(new THREE.BoxGeometry(1,1,1),lam('#ffffff'),slats),
    makeInstanced(new THREE.BoxGeometry(1,1,1),binding,knots));
  bakeGroup(group,{receiveShadow:true});
  return group;
}

// Double-sided shop lightboxes. All lettering and marks are drawn here;
// the face, lit edge and dark wooden frame read as three separate layers.
function shopLightbox(glyphs, accent) {
  const g=new THREE.Group();
  const housing=new THREE.Mesh(new RoundedBoxGeometry(.84,2.22,.25,2,.048),lam('#372823'));
  g.add(housing);
  const face=new THREE.Mesh(new THREE.PlaneGeometry(.72,2.02),
    new THREE.MeshBasicMaterial({map:pictogramFace(glyphs,accent),toneMapped:false}));
  face.position.z=.131; g.add(face);
  return g;
}

export function buildSushiRoom(width, height, backZ, night, storefront = false, measured = false) {
  if (storefront) return buildStorefront(width, height, backZ, night, measured);
  const group = new THREE.Group();
  group.name = night ? 'Lantern market stalls' : 'Cedar teahouse';
  const mid = width / 2, cedar = night ? '#693c34' : '#725440';
  const indigo = night ? '#974c4b' : '#436766';
  const boxes = [], cushion = [], bowls = [], bottles = [], papers = [], bands = [], caps = [], tassels = [];
  const boards=[];
  const timber=(x,y,z,sx,sy,sz,color)=>{
    const n=Math.max(1,Math.ceil(sz/.35));
    for(let j=0;j<n;j++) boards.push({x,y:y+.008*Math.sin(j*2+x),z:z-sz/2+(j+.5)*sz/n,
      sx,sy,sz:sz/n-.016,color});
  };
  const box = (x,y,z,sx,sy,sz,color,rx=0) => {
    if(!rx && sx>.64 && sz>.26 && sy<.32) return timber(x,y,z,sx,sy,sz,color);
    if(!rx && ((sx<.23 && sy>.62) || (sy>1 && sz>1))){
      const n=Math.max(1,Math.ceil(sx/.46));
      for(let j=0;j<n;j++) boards.push({x:x-sx/2+(j+.5)*sx/n,y,z:z+.008*(j%3),
        sx:sy,sy:sx/n-.012,sz,rz:Math.PI/2,color});
      return;
    }
    boxes.push({x,y,z,sx,sy,sz,color,rx});
  };
  const doorPosition = new THREE.Vector3(mid, 0, backZ + .6);
  // A split curtain under a cedar lintel keeps the customer entrance visible.
  box(mid,1.17,backZ-.29,2.45,2.34,.17,night?'#383563':'#294b47');
  box(mid,2.36,backZ+.32,3.08,.18,.38,cedar);
  for (const side of [-1,1]) {
    box(mid+side*1.29,1.14,backZ+.27,.15,2.28,.24,cedar);
    for(let k=0;k<3;k++) {
      const x=mid+side*(.18+.39*k), y=1.91;
      box(x,y,backZ+.48,.366,.69+(k%2)*.08,.045,indigo);
      box(x,y-.25,backZ+.51,.366,.036,.018,'#e0c298');
    }
  }

  for (const side of [-1,1]) {
    // Alcoves face the service counter. The market gets timber booths with pitched canvas.
    const x = mid + side * (width*.5 + .7);
    const z = night ? -2.85 : -3.35;
    box(x,.62,z,3.35,.17,.75,cedar);
    box(x,1.16,z-.25,3.05,.09,.37,'#af815a');
    for(const offset of [-1.36,1.36]) {
      box(x+offset,night?1.08:.37,z-.18,.13,night?2.16:.74,.15,cedar);
    }
    if(night) {
      for(let k=0;k<7;k++) {
        const xx=x+(k-3)*.48, color=k%2?'#f7ce93':'#ae5155';
        box(xx,2.21,z,.49,.085,1.08,color,.19);
        box(xx,2.02,z+.52,.49,.18,.06,color);
      }
    }
    for(let k=0;k<7;k++) {
      const xx=x+(k-3)*.37;
      if(k%3===1) bottles.push({x:xx,y:.71,z,color:k%2?'#658f7a':'#a26e4c'});
      else bowls.push({x:xx,y:1.21,z:z-.18,color:k%2?'#557f89':'#d2ab86'});
    }
    // Low tables and padded floor seats form a dining area at the sides of the pass.
    const seating = Array.from({length:Math.ceil((height+2.9)/2.75)},(_,i)=>-.9+i*2.75);
    for(const zTable of seating) {
      const xx=side<0?-2.6:width+2.6;
      box(xx,.39,zTable,2.66,.11,1.45,'#493832');
      for (let k=0;k<5;k++) timber(xx,.48+(k%3)*.011,zTable+(k-2)*.32,2.73,.12,.303,
        ['#a66e49','#b58052','#9a6948','#b87d52','#a5714e'][k]);
      for(const dx of [-.58,.58]) {
        box(xx+dx,.17,zTable,.105,.34,.68,cedar);
        box(xx+dx,.055,zTable,.17,.10,.79,'#543d34');
      }
      box(xx,.17,zTable,1.22,.075,.095,'#654939');
      for(const dz of [-1.18,1.18]) cushion.push({x:xx,y:.085,z:zTable+dz,sx:1.37,sz:1.39,color:night?'#b65c50':'#a65a46',ry:dz*.08});
      bowls.push({x:xx-.26,y:.56,z:zTable,color:'#b8d1c0',sx:1.6,sz:1.6,sy:1.5});
      bowls.push({x:xx-.26,y:.62,z:zTable,color:'#477394',sx:1.6,sz:1.6,sy:1.5});
      bottles.push({x:xx+.35,y:.565,z:zTable-.12,color:'#368367',sx:1.26,sy:1.6,sz:1.26});
      for(const dx of [-.03,.03]) box(xx+.14+dx,.567,zTable+.1,.018,.014,.38,'#e6bd86');
    }
  }

  // Lantern profiles have their own paper ribs, end caps and pull tassels.
  const start = -1.4, end = width-start;
  const count = Math.ceil((end-start) / 1.45);
  const cordPoint = t => {
    const sag = Math.sin(Math.PI*t);
    return new THREE.Vector3(start+(end-start)*t, 3.36-.43*sag, -2.45-.60*sag);
  };
  const cord = new THREE.CatmullRomCurve3(Array.from({length:9},(_,i)=>cordPoint(i/8)));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(cord,32,.023,5,false),lam('#493831')));
  for(let i=0;i<=count;i++) {
    const {x,y,z}=cordPoint(i/count);
    const wide = i % 2 === 0 ? 1.65 : 1.32;
    const tall = i % 2 === 0 ? 1.43 : 1.60;
    const drop=.17;
    const cy = y - drop - .28 * tall;
    box(x,y-drop/2,z,.019,drop,.019,'#4e4239');
    papers.push({x,y:cy,z,sx:wide,sy:tall,sz:wide,color:'#fff2d1'});
    for(const dy of [-.21,-.12,0,.12,.21]) {
      const r = dy === 0 ? .283 : Math.abs(dy) > .15 ? .226 : .265;
      bands.push({x,y:cy+dy*tall,z,sx:(r+.007)*wide,sy:tall*1.65,sz:(r+.007)*wide});
    }
    for(const dy of [-.276,.276]) caps.push({x,y:cy+dy*tall,z,sx:wide,sz:wide});
    tassels.push({x,y:cy-.28*tall-.074,z});
  }
  const add = (geometry, material, spots) => group.add(makeInstanced(geometry,material,spots,{receiveShadow:true}));
  add(new THREE.BoxGeometry(1,1,1),lam('#ffffff'),boxes);
  group.add(timberBoards(boards));
  add(new RoundedBoxGeometry(.82,.15,.56,2,.07),lam('#ffffff'),cushion);
  add(turned([[.06,0],[.085,.015],[.14,.085],[.142,.11],[.127,.11],[.095,.065],[.05,.04],[0,.04]]),phong('#ffffff',24),bowls);
  add(turned([[.062,0],[.092,.025],[.1,.17],[.045,.23],[.036,.32],[.047,.33],[.047,.35],[.026,.35]]),phong('#ffffff',33),bottles);
  const paper = new THREE.MeshLambertMaterial({
    color: '#ffffff', emissive: '#fff2d5', emissiveIntensity: night ? .98 : .87,
  });
  const paperShape=turned([[.14,-.28],[.20,-.24],[.26,-.15],[.285,0],[.26,.15],[.20,.24],[.14,.28]]);
  add(paperShape,paper,papers.filter(s=>s.color==='#fff2d1'));
  group.add(lanternHalos(papers,night));
  add(new THREE.CylinderGeometry(1,1,.021,20,1,true),lam('#c5432d'),bands);
  add(new THREE.CylinderGeometry(.14,.14,.052,16),lam('#5d453b'),caps);
  add(new THREE.ConeGeometry(.027,.105,7),lam('#b4594a'),tassels);
  return {group,doorPosition};
}

// ==================== STREET STOREFRONT (Bamboo Counter, Lantern Night Market) ====================
// A pale green wall with dark board panelling stands close behind the buyers.
// Its centre is a lit recess framed by red posts and a stepped header that
// carries menu cards; shelves of crockery and ornaments flank it, and paper
// lanterns hang at two depths. The recess is unlit artwork, so it keeps its
// colour whatever the round's light is doing.
let menuAtlas;
function menuTexture() {
  menuAtlas ??= canvasTexture(640, 96, ctx => {
    for (let i = 0; i < 5; i++) {
      const x = i * 128;
      ctx.fillStyle = '#fff1d2';
      ctx.fillRect(x, 0, 128, 96);
      ctx.fillStyle = ['#d5352b', '#2c8d84', '#e09a2b', '#d5352b', '#2c8d84'][i];
      ctx.fillRect(x, 0, 128, 16);
      ctx.strokeStyle = '#5b3a2c';
      ctx.lineWidth = 5;
      ctx.strokeRect(x + 2.5, 2.5, 123, 91);
      const cx = x + 46, cy = 58;
      if (i === 0) {          // salmon nigiri
        ctx.fillStyle = '#fffdf6'; ctx.beginPath(); ctx.roundRect(cx - 30, cy - 2, 60, 22, 9); ctx.fill();
        ctx.fillStyle = '#ff7648'; ctx.beginPath(); ctx.roundRect(cx - 33, cy - 16, 66, 20, 10); ctx.fill();
        ctx.strokeStyle = '#ffd3bd'; ctx.lineWidth = 3;
        for (const dx of [-16, 0, 16]) { ctx.beginPath(); ctx.moveTo(cx + dx - 5, cy - 14); ctx.lineTo(cx + dx + 5, cy + 2); ctx.stroke(); }
      } else if (i === 1) {   // maki pair
        for (const dx of [-17, 17]) {
          ctx.fillStyle = '#20272b'; ctx.beginPath(); ctx.arc(cx + dx, cy, 17, 0, 7); ctx.fill();
          ctx.fillStyle = '#fffdf6'; ctx.beginPath(); ctx.arc(cx + dx, cy, 12, 0, 7); ctx.fill();
          ctx.fillStyle = dx < 0 ? '#58b25e' : '#ff7a55'; ctx.beginPath(); ctx.arc(cx + dx, cy, 5, 0, 7); ctx.fill();
        }
      } else if (i === 2) {   // noodle bowl
        ctx.fillStyle = '#f3c453'; ctx.beginPath(); ctx.ellipse(cx, cy - 6, 30, 9, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#d5352b'; ctx.beginPath(); ctx.arc(cx, cy - 6, 32, 0, Math.PI); ctx.fill();
        ctx.fillStyle = '#58b25e'; ctx.fillRect(cx - 6, cy - 12, 12, 5);
      } else if (i === 3) {   // tea
        ctx.fillStyle = '#3aa79c'; ctx.beginPath(); ctx.roundRect(cx - 22, cy - 12, 44, 34, 8); ctx.fill();
        ctx.fillStyle = '#b6dc7a'; ctx.beginPath(); ctx.ellipse(cx, cy - 11, 20, 6, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#b9a58d'; ctx.lineWidth = 3;
        for (const dx of [-8, 8]) { ctx.beginPath(); ctx.moveTo(cx + dx, cy - 22); ctx.quadraticCurveTo(cx + dx + 6, cy - 29, cx + dx, cy - 36); ctx.stroke(); }
      } else {                // onigiri
        ctx.fillStyle = '#fffdf6'; ctx.beginPath(); ctx.moveTo(cx, cy - 26); ctx.quadraticCurveTo(cx + 40, cy + 26, cx, cy + 24);
        ctx.quadraticCurveTo(cx - 40, cy + 26, cx, cy - 26); ctx.fill();
        ctx.fillStyle = '#20272b'; ctx.fillRect(cx - 13, cy + 4, 26, 20);
      }
      ctx.fillStyle = '#3d2b25';
      for (let k = 0; k < 3; k++) ctx.fillRect(x + 88, 32 + k * 17, 28 - k * 7, 7);
    }
  });
  return menuAtlas;
}

// Floor and rear wall of the recess: cobalt shop light at night, a dim street by day.
// `violet`: the measured night Showdown lane, a deeper blue-violet (campaign unchanged).
function recessTextures(night, violet = false) {
  const floor = canvasTexture(night?512:128,night?256:64,ctx => {
    if(night)ctx.scale(4,4);
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    for (const [at, c] of night ? (violet ? [[0, '#1d1694'], [.58, '#3a28e0'], [.86, '#4c3af0'], [1, '#3f2cc4']] : [[0, '#172f7c'], [.58, '#2946b1'], [.86, '#415fc1'], [1, '#374498']]) : [[0, '#121a33'], [.5, '#1c3452'], [1, '#446a75']]) g.addColorStop(at, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = night ? 'rgba(12,8,90,.22)' : 'rgba(8,10,40,.24)';
    const rows=night?9:4,rh=64/rows,sw=night?19:32;
    for (let row = 0; row < rows; row++) {
      ctx.fillRect(0,row*rh,128,night?.45:1.5);
      for(let x=-sw;x<128;x+=sw)ctx.fillRect(x+(row%2)*sw/2,row*rh,night?.55:1.5,rh);
    }
    if(night){
      // The flags turn with the street. Cut both edges of each course to
      // the same radial joint so there are no stepped corners at the bend.
      const cuts=[[51,64,81,64],[63,62,86,58],[73,60,91,54],[83,57,97,50],
        [91,53,103,47],[95,49,108,44],[97,45,112,42],[98,40,113,39],
        [97,35,112,35],[96,29,110,30],[94,23,108,24]];
      for(let i=1;i<cuts.length;i++){
        const [a,b,c,d]=cuts[i-1],[e,f,g,h]=cuts[i];
        ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.lineTo(g,h);ctx.lineTo(e,f);ctx.closePath();
        ctx.fillStyle=violet?(i%3?'#5e5ab06e':'#6b63b27a'):(i%3?'#576ca46e':'#6575a17a');ctx.fill();
        ctx.beginPath();ctx.moveTo(e,f);ctx.lineTo(g,h);ctx.strokeStyle='#292f7066';ctx.lineWidth=.29;ctx.stroke();
      }
    }
  });
  const wall = canvasTexture(256, 128, ctx => {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    for (const [at, c] of night ? (violet ? [[0, '#180c58'], [.55, '#3224cc'], [1, '#7c68ff']] : [[0, '#110e43'], [.55, '#20329d'], [1, '#658bef']]) : [[0, '#0c1030'], [.55, '#172b45'], [1, '#456777']]) g.addColorStop(at, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    if (!night) {
      // The far side of the lane at dusk: rooflines, a lit doorway and a few windows.
      ctx.fillStyle = '#121843';
      for (const [x, w, h] of [[0, 46, 58], [46, 30, 40], [112, 36, 50], [196, 60, 64]]) ctx.fillRect(x, 128 - h - 30, w, h + 30);
      ctx.fillStyle = '#3d8fa0';
      ctx.fillRect(150, 44, 40, 84);
      ctx.fillStyle = '#93dcd6';
      ctx.fillRect(156, 52, 28, 76);
      ctx.fillStyle = '#ffd27a';
      for (const [x, y] of [[10, 52], [28, 52], [10, 74], [56, 70], [120, 60], [206, 46], [228, 46], [206, 70]]) ctx.fillRect(x, y, 10, 12);
    } else {
      // Layered distant tile eaves. Keep the middle between the lanterns
      // open; small glazed lights follow the street into the distance.
      for(const [x,y,w,tone] of [[165,68,132,'#293b83'],[-35,77,149,'#24336d'],[167,93,110,'#1d2860']]){
        ctx.fillStyle=tone;ctx.beginPath();ctx.moveTo(x,y);
        ctx.quadraticCurveTo(x+w*.22,y+7,x+w*.48,y-19);
        ctx.quadraticCurveTo(x+w*.74,y+5,x+w,y-2);
        ctx.lineTo(x+w,128);ctx.lineTo(x,128);ctx.fill();
      }
    }
  });
  return { floor, wall };
}

const veils = {};
// Darkness gathered in the top and the sides of the doorway.
function recessVeil(night) {
  return veils[night] ??= canvasTexture(64, 64, ctx => {
    const ink = night ? '8,4,40' : '5,7,26';
    const down = ctx.createLinearGradient(0, 0, 0, 64);
    down.addColorStop(0, `rgba(${ink},.92)`);
    down.addColorStop(.38, `rgba(${ink},.62)`);
    down.addColorStop(.72, `rgba(${ink},.14)`);
    down.addColorStop(1, `rgba(${ink},0)`);
    ctx.fillStyle = down;
    ctx.fillRect(0, 0, 64, 64);
    for (const [x0, x1] of [[0, 20], [64, 44]]) {
      const across = ctx.createLinearGradient(x0, 0, x1, 0);
      across.addColorStop(0, `rgba(${ink},.7)`);
      across.addColorStop(1, `rgba(${ink},0)`);
      ctx.fillStyle = across;
      ctx.fillRect(Math.min(x0, x1), 0, 20, 64);
    }
  });
}

function buildStorefront(width, height, wz, night, measured) {
  const SHELF_REACH = .53;
  const group = new THREE.Group();
  group.name = night ? 'Lantern market storefront' : 'Bamboo storefront';
  const kit = partKit();
  const versus = width > 12, bw = versus ? (width - 1) / 2 : width;
  const centres = versus ? [bw / 2, width - bw / 2] : [width / 2];
  const C = night ? {
    wall: '#402035', panel: '#442338', shelf: '#65303a', header: '#9e303c', post: '#c43632',
    ledge: '#426bcc', eave: '#32182d', glow: '#ff8a46', glowOpacity: .26, table: '#74432f', cushion: '#c2392f',
  } : {
    wall: '#525646', panel: '#46353c', shelf: '#654438', header: '#6e372c', post: '#63322a',
    ledge: '#232c5e', eave: '#3b2a25', glow: '#f4f0b8', glowOpacity: .26, table: '#6f4a35', cushion: '#b4382f',
  };
  // Bamboo: the header beam began about 20 px lower than the reference's, so the opening is taller.
  const RAISE = night ? .82 : .8;
  const HALF = 3, HEAD = 3.3 + RAISE, DEPTH = night ? 8.4 : 4.35, TOP = 6.6 + RAISE, x0 = -16, x1 = width + 16;
  // Recess palette: cobalt street at night, a blue-green evening lane by day.
  const lane = night ? { side: '#2a23bd', near: '#1a1494', far: '#231cb0', roof: '#120d6e', wire: '#0f0a52' }
    : { side: '#1b2456', near: '#141a45', far: '#1a2350', roof: '#0c1030', wire: '#090c24' };
  const art = recessTextures(night, measured && night);
  const papers = [], bands = [], caps = [], tassels = [], reds = [], rings = [], bowls = [], bottles = [], cords = [], plaster = [];
  const tone = night ? ACCENT.lantern : ACCENT.bamboo, halos = [], lamps = [];

  // ----- wall, panelling, recess -----
  const runs = [];
  let from = x0;
  for (const c of centres) { runs.push([from, c - HALF]); from = c + HALF; }
  runs.push([from, x1]);
  for (const [a, b] of runs) {
    // Step the outer dining bays back behind the jambs. The narrow returns
    // (seen from above) reveal the thickness of the threshold wall.
    const setback=night ? 0 : 1.18, wallZ=wz-setback;
    if(setback) for(const edge of [a,b]) {
      kit.box(edge,TOP/2,wz-setback/2,.17,TOP,setback,'#42534b');
      kit.board(edge,.62,wz-setback/2,.23,1.24,setback,'#674836');
    }
    plaster.push({ x: (a + b) / 2, y: TOP / 2, z: wallZ - .2, sx: b - a, sy: TOP, sz: .4 });
    const pa = Math.max(a, -9.5), pb = Math.min(b, width + 9.5);
    if (pb - pa > .3) plankWall(kit, { x0: pa + .03, x1: pb - .03, z: wallZ, h: 1.16, color: C.panel, seed: Math.round(a + 40) });
    if (a < pa) kit.box((a + pa) / 2, .58, wallZ + .05, pa - a, 1.16, .1, C.panel);
    if (b > pb) kit.box((b + pb) / 2, .58, wallZ + .05, b - pb, 1.16, .1, C.panel);
  }
  kit.box((x0 + x1) / 2, TOP + .13, wz + .02, x1 - x0, .26, .96, C.eave);
  kit.box((x0 + x1) / 2, TOP - .05, wz + .3, x1 - x0, .1, .3, shade(C.eave, -.1));
  for (const c of centres) {
    plaster.push({ x: c, y: (TOP + HEAD) / 2, z: wz - .2, sx: HALF * 2, sy: TOP - HEAD, sz: .4 });
    const ground = picture(art.floor, HALF * 2, DEPTH);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(c, .012, wz - DEPTH / 2);
    const rear = picture(art.wall, HALF * 2, HEAD);
    rear.position.set(c, HEAD / 2, wz - DEPTH);
    group.add(ground, rear);
    // The opening reads as a hole: dark under the header and down the jambs, and lit from
    // low down by the lamps of the street behind the buyers.
    const veil = picture(recessVeil(night), HALF * 2, HEAD, { transparent: true });
    veil.position.set(c, HEAD / 2, wz - .34);
    veil.material.depthWrite = false;
    veil.material.opacity = night ? .23 : .55;
    veil.renderOrder = 1;
    group.add(veil);
    const ember = glowPlane(HALF * 1.8, 2.1, night ? (measured ? '#7a62ff' : '#6eabff') : '#96d6d1', night ? .32 : .19);
    ember.position.set(c, .32, wz - .62);
    ember.renderOrder = 2;
    group.add(ember);
    const spillFloor = glowPlane(HALF * 2, 3.3, night ? '#609bfa' : '#8dd0c6', night ? .36 : .20);
    spillFloor.rotation.x = -Math.PI / 2;
    spillFloor.position.set(c, .03, wz + .7);
    group.add(spillFloor);
    if(night) {
      // Shop roofs run *along* the lane. Interrupted eaves, offset doors
      // and a turn at its end avoid a second portal facing the camera.
      for(const [s,dx,dist,len,h,tint] of [
        [-1,2.76,1.55,2.72,1.58,'#363467'],[1,2.78,2.64,2.32,1.89,'#353d74'],
        [-1,2.14,4.13,1.91,1.42,'#414875'],[1,2.61,5.34,2.35,1.58,'#464b7f'],
        [-1,1.62,6.44,1.88,1.08,'#4c5182']]){
        const x=c+s*dx,z=wz-dist;
        kit.lit(x,h/2,z,.47,h,len,tint);
        kit.lit(x-s*.15,h+.09,z,.90,.12,len+.27,'#262947',{rz:s*.31});
        kit.lit(x-s*.56,h-.035,z,.07,.085,len+.31,'#776383');
        for(const t of [-.36,.34]){
          kit.board(x-s*.255,.48*h,z+t*len,.075,.96*h,.085,'#493e59');
        }
        // Warm light under the awning catches a narrow portion of paving.
        kit.lit(x-s*.251,h*.55,z+.11,.024,h*.42,len*.45,'#d29b77');
        kit.lit(x-s*.27,h*.55,z+.13,.045,h*.43,.07,'#4d455b');
      }
      kit.lit(c-.47,.07,wz-6.74,2.78,.14,.25,'#657098',{ry:.26});
      kit.lit(c-.58,2.03,wz-6.83,2.12,.16,.42,'#3b4065',{ry:.26});
      // Across the bend are two overlapping tile roofs, with a visible
      // valley between them. An upswept clay eave overhangs each screen;
      // the near ridge isn't parallel to the gate or to the far ridge.
      for(const [dx,d,w,h,turn] of [[-.70,1.64,3.61,2.20,-.58],[.87,5.21,2.72,1.75,.47]]){
        const roof=new THREE.Group();roof.position.set(c+dx,0,wz-d);roof.rotation.y=turn;
        const kit=partKit();
        // Keep both skyline edges. A turned ridge cap, a lapped lower
        // course and the fascia meet the two fields at hard creases.
        const courses=[[-.64,.48],[-.52,.415],[-.51,.37],[-.39,.27],[.05,.077],[.065,.047],[.49,0],[.52,-.069]];
        const clay=dx<0?['#929aa9','#424760','#596989','#596989','#3d496a','#6d7790','#41465c']:
          ['#9a9fb0','#525873','#657496','#657496','#4e5774','#838ba2','#505775'];
        for(let j=0;j<clay.length;j++){
          const verts=[],indices=[];
          for(let i=0;i<=12;i++){
            const t=i/6-1,tip=t**4,x=t*w/2;
            for(const [z,y] of [courses[j],courses[j+1]]){
              const ridge=dx<0?Math.max(0,-z):0;
              verts.push(x*(1+.055*z),h+y+ridge*.24+tip*(.155+.1*z),z-ridge*.42+tip*.055);
            }
            if(i){const n=i*2;indices.push(n-2,n-1,n,n-1,n+1,n)}
          }
          const geo=new THREE.BufferGeometry();
          geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setIndex(indices);geo.computeVertexNormals();
          roof.add(new THREE.Mesh(geo,lam(clay[j])));
        }
        kit.lit(0,h*.49,-.29,w*.85,h*.98,.73,'#393752');
        // Return the shop around the bend. The short end wall and the
        // diagonal line of its sill separate the front from the alley.
        const end=-Math.sign(dx)*w*.427;
        kit.lit(end,h*.47,-.67,.10,h*.94,1.55,'#37364f');
        kit.lit(end,h-.66,-.49,.115,.30,.64,'#8e7565');
        // The plaster fronts sit on a stepped, projecting masonry foot.
        // It cuts across the blue paving instead of ending in a dark point.
        kit.lit(0,.11,.11,w*.93,.22,.22,'#54516d');
        kit.lit(0,.055,.23,w*.97,.11,.27,'#68718b');
        kit.lit(Math.sign(dx)*w*.28,.46,.084,w*.16,.86,.06,'#28293e');
        // The projecting oriel is on the inner end of each facade. The
        // panes remain in the narrow clear sightline between order cards.
        const wx=-Math.sign(dx)*w*.155, wy=h-.52;
        if(dx<0){
          // The near shop turns out towards the lane. Its solid cheek
          // overlaps the far sash, but the far eave remains visible.
          const cx=end-.23;
          kit.lit(cx,.99,.18,.56,1.98,.71,'#504657');
          kit.lit(cx,1.98,.20,.70,.13,.86,'#42445c',{rx:.17});
          kit.lit(cx,.13,.20,.68,.26,.87,'#665b68');
          kit.lit(cx,1.35,.546,.42,.63,.044,'#937b73');
          kit.lit(cx,1.35,.572,.041,.64,.028,'#514552');
          kit.lit(cx,1.02,.53,.52,.064,.19,'#726377');
        }
        kit.lit(wx,wy,.117,w*.48,.69,.13,'#554657');
        kit.lit(wx,wy+.018,.19,w*.45,.55,.03,dx<0?'#caad95':'#b5a5a3');
        for(const u of [-.13,-.018,.11])kit.lit(wx+w*u,wy,.214,.036,.51,.026,'#594853');
        kit.lit(wx,wy+.039,.215,w*.46,.036,.03,'#594853');
        kit.lit(wx,wy-.325,.14,w*.50,.084,.26,'#766174');
        // Slender upturned drip edge following the actual roof contour.
        const edge=new THREE.CatmullRomCurve3(Array.from({length:13},(_,i)=>{
          const t=i/6-1,k=t**4;return new THREE.Vector3(t*w*.514,h-.017+.207*k,.523+.055*k);
        }));
        roof.add(new THREE.Mesh(new THREE.TubeGeometry(edge,20,.028,6,false),lam('#987e78')));
        kit.flush(roof);group.add(roof);
      }
      // Receding kerbs catch the blue street light; the step and the
      // sides of the reveal meet rather than reading as horizontal stripes.
      for(const side of [-1,1]){
        kit.lit(c+side*2.45,.13,wz-1.55,.20,.26,3.34,'#262e76',{ry:side*.27});
        kit.lit(c+side*2.45,.272,wz-1.55,.16,.024,3.34,'#6578c7',{ry:side*.27});
      }
    }else{
      kit.board(c,.09,wz+.05,5.58,.18,.72,'#b58450');
      kit.lit(c,.19,wz-.19,5.25,.025,.16,'#e3b67a');
      const honey=glowPlane(5.7,2.3,'#f9b46a',.36);
      honey.rotation.x=-Math.PI/2;honey.position.set(c,.195,wz-.09);group.add(honey);
    }
    for (const side of [-1, 1]) {
      if(!night)kit.lit(c + side * (HALF + .04), HEAD / 2, wz - DEPTH / 2, .08, HEAD, DEPTH, lane.side);
      // Dark inner frame: jamb just inside each crimson post. By day (Bamboo) the returns run deeper
      // into the opening so the alcove reads as a box cut into the wall.
      const ret = night ? .7 : 1.25;
      kit.box(c + side * (HALF - .2), HEAD / 2, wz - .2 - (ret - .7) / 2, .4, HEAD, ret, night ? '#2a1330' : '#3d2a26');
      kit.box(c + side * (HALF - .3), HEAD / 2, wz - .3, .1, HEAD, .16, night ? '#40204a' : '#553a32');
      // Posters pinned to the recess returns.
      const colors = side < 0 ? ['#3fc2b4', '#ff7fa8', '#7fd06a', '#ffd84a'] : ['#4aa3f0', '#ff8fb6', '#ffe9a8', '#3fc2b4'];
      if(!night)colors.forEach((color, k) => kit.lit(c + side * (HALF - .02), 1.35 + (k % 2) * .62, wz - .34 - Math.floor(k / 2) * .62 - (k % 2) * .1,
        .03, .5, .46, color));
    }
    // Soffit under the header; deeper by day so the Bamboo alcove has a real ceiling to it.
    if (night) kit.box(c,HEAD-.06,wz-.94,HALF*2,.12,.18,'#22102a');
    else kit.box(c, HEAD - .3, wz - .55, HALF * 2, .6, 1.4, '#2f201d');
    kit.box(c,night?HEAD-.15:HEAD-.43,night?wz-.84:wz+.1,HALF*2,.07,.12,night?'#4a2655':'#5d4036');
    if(!night){
      // Bamboo's teahouse neighbourhood, seen through the inner arch.
      for (const [dx, w, h, dz, tone] of [[-2.3, 1.5, 2.3, 1.7, lane.near], [-1.25, .9, 1.7, 2.0, lane.far], [2.15, 1.7, 2.5, 1.8, lane.near], [1.0, .8, 1.5, 2.2, lane.far]]) {
        kit.lit(c + dx, h / 2, wz - dz, w, h, .2, tone);
        kit.lit(c + dx, h + .06, wz - dz, w + .16, .12, .3, lane.roof);
        for (let k = 0; k < 2; k++) kit.lit(c + dx + (k - .5) * w * .42, h * .62, wz - dz + .11, .2, .26, .02, k ? '#ffd27a' : '#ff9f6a');
      }
      // A string of small bulbs sagging across the street.
      for (let k = 0; k < 9; k++) {
        const t = k / 8, bx = c - 2.6 + 5.2 * t, by = 2.86 - .34 * Math.sin(Math.PI * t);
        kit.lit(bx, by, wz - 1.15, .1, .1, .1, ['#ffe08a', '#ff8fb6', '#9fe8ff'][k % 3]);
      }
      kit.lit(c, 2.96, wz - 1.15, 5.3, .012, .012, lane.wire);
    }
    // The daytime opening looks into a shop; at night this is a street,
    // so no stock or shelf stretches across the far end of the lane.
    if (!night) {
    kit.lit(c, .36, wz - DEPTH + .22, HALF * 2 - .1, .72, .36, C.ledge);
    kit.lit(c, .75, wz - DEPTH + .24, HALF * 2 - .04, .08, .44, shade(C.ledge, .1));
    for (let i = 0; i < 7; i++) {
      const stock = { x: c - 2.4 + i * .8, y: .79, z: wz - DEPTH + .25, sx: 1.9, sy: 1.9, sz: 1.9,
        color: ['#e7533f', '#3f6fd0', '#f0cf8a', '#3f9a62', '#e7533f', '#3f6fd0', '#f0cf8a'][i] };
      (i % 3 === 1 ? bottles : bowls).push(stock);
    }
    }

    // ----- crimson frame: posts and a stepped header built from boards -----
    for (const side of [-1, 1]) {
      const px = c + side * (HALF + .08);
      kit.cyl(px, HEAD / 2, wz + .34, .52, HEAD, .52, C.post);
      kit.cyl(px, .22, wz + .34, .74, .44, .74, shade(C.post, -.1));
      kit.cyl(px, HEAD - .12, wz + .34, .66, .2, .66, shade(C.post, -.1));
      // Lower step of the header over each post.
      kit.box(px + side * .72, HEAD + .28, wz + .38, 1.9, .5, .62, shade(C.header, -.16));
      kit.board(px + side * .72, HEAD + .28, wz + .72, 1.94, .46, .12, shade(C.header, -.04));
      kit.board(px + side * .72, HEAD + .57, wz + .42, 2.06, .12, .8, shade(C.header, .05));
    }
    kit.box(c, HEAD + 1.0, wz + .4, 9.0, .86, .66, shade(C.header, -.16));
    for (let i = 0; i < 5; i++) {
      const tone = [0, .04, -.03, .03, -.04][i], proud = [.0, .03, .012, .034, .018][i];
      kit.board(c - 3.64 + i * 1.82, HEAD + 1.22, wz + .75 + proud, 1.75, .39, .12, shade(C.header, tone));
      kit.board(c - 3.64 + i * 1.82, HEAD + .78, wz + .75 + proud * .6, 1.75, .39, .12, shade(C.header, -tone));
    }
    for (let i = 0; i < 4; i++) kit.board(c - 3.48 + i * 2.32, HEAD + 1.5, wz + .36 + (i % 2) * .02, 2.24, .14, 1.06, shade(C.header, .06 - (i % 2) * .05));

    // ----- menu cards hanging from the header -----
    if(!night){
    const menu = menuTexture();
    for (let i = 0; i < 5; i++) {
      const geometry = new THREE.PlaneGeometry(.8, .6);
      const uv = geometry.attributes.uv;
      for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv.getX(j)) / 5);
      const card = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: menu, toneMapped: false }));
      const mx = c + (i - 2) * .93, my = HEAD - .46 + [.02, .1, -.04, .08, 0][i];
      card.position.set(mx, my, wz + .5);
      card.rotation.x = -.42;
      group.add(card);
      kit.box(mx, my, wz + .47, .86, .66, .03, '#4f3328', { rx: -.42 });
      for (const dx of [-.3, .3]) kit.box(mx + dx, (my + HEAD + .57) / 2 + .1, wz + .56, .02, HEAD + .57 - my - .18, .02, '#3a2a25');
    }

    // ----- signboards -----
    const left = shopLightbox(['fish', 'bowl'], '#ce4f37'), right = shopLightbox(['cup', 'leaf'], '#318c81');
    left.position.set(c - HALF - .72, 2.02, wz + .42);
    right.position.set(c + HALF + .72, 2.02, wz + .42);
    for (const sign of [left, right]) { sign.scale.setScalar(.72); group.add(sign); }
    const board = picture(tagFace('bowl', { bg: '#ffd21c', edge: '#22201f', word: 'OPEN' }), .5, 1.25);
    board.position.set(c + HALF + .5, .72, wz + 1.33);
    board.rotation.x = -.16;
    group.add(board);
    kit.box(c + HALF + .5, .7, wz + 1.29, .58, 1.36, .07, '#22201f', { rx: -.16 });
    }

    // ----- two tall red lanterns at the corners of the header -----
    for (const side of [-1, 1]) {
      const [x,y,z] = measured && !night ? (side<0?[-.59,4.32,-3.76]:[8.74,4.17,-3.76])
        : [c + side * 4.22, HEAD + .45, wz + 1.12];
      reds.push({ x, y, z });
      for (let j = -3; j <= 3; j++) rings.push({ x, y: y + j * .15, z, sx: .44, sy: 1, sz: .44 });
      for (const dir of [-1, 1]) caps.push({ x, y: y + dir * .738, z, sx: 2.36, sz: 2.36 });
      cords.push({ x, y: y + 1.0, z, sx: .03, sy: .56, sz: .03 });
      const label = picture(tagFace('steam', { w: 48, h: 128, bg: '#ffffff', ink: '#1d1f22' }), .22, .86);
      label.position.set(x, y, z + .44);
      group.add(label);
    }
  }

  // ----- shelves of crockery and ornaments on the open wall -----
  // Our mascot stands among the crockery.
  const octopus = (x, y, z) => mascotFigure(kit, x, y, z, 1.25);
  const sushi = (x, y, z, topping) => {
    kit.soft(x, y + .17, z, .6, .34, .42, '#fff8ea');
    kit.soft(x, y + .37, z, .64, .15, .46, topping);
    kit.crisp(x, y + .25, z, .15, .52, .45, '#23272c');
    for (const dx of [-.2, .2]) kit.lit(x + dx, y + .18, z + .215, .05, .06, .02, '#22191a');
    kit.lit(x - .2, y + .1, z + .215, .1, .025, .02, '#e2574c');
  };
  const plates = (x, y, z, color) => {
    for (let k = 0; k < 4; k++) kit.cyl(x + (k % 2) * .012, y + .025 + k * .05, z, .5 - k * .012, .04, .5 - k * .012, shade(color, (k % 2) * .06));
  };
  const cup = (x, y, z, color, s = 2) => bowls.push({ x, y, z, sx: s, sy: s * 1.1, sz: s, color });
  const bottle = (x, y, z, s = 1.9) => bottles.push({ x, y, z, sx: s, sy: s, sz: s, color: '#3f9a62' });
  const sides = [];
  centres.forEach((c, i) => {
    if (i === 0) sides.push([c, -1]);
    if (i === centres.length - 1) sides.push([c, 1]);
  });
  for (const [c, s] of sides) {
    const mid = measured ? (s<0?-2.48:10.03) : c+s*6.4;
    // The measured left wall's upper board runs further toward the pass: both the
    // day and night captures put its exposed end short of the reference's.
    // Only the board and its end upright grow; the stock keeps its places.
    const upA0 = c + s * 5.2, upA = measured && s < 0 ? upA0 + SHELF_REACH : upA0;
    const lowA = measured?mid-s*1.95:c+s*4.45, lowB = measured?mid+s*1.95:c+s*8.35, upB = c + s * 7.9,
      z = measured ? (s<0?-.59:-1.13)-.30 : wz + .33 - (night?0:1.18);
    if(measured){
      // The flanking bays return toward the pass. Keep the lower crockery ledge
      // attached to panelling and carry the upper boards on uprights.
      const xa=s<0?x0:c+HALF, xb=s<0?c-HALF:x1;
      plankWall(kit,{x0:xa,x1:xb,z:z-.36,h:1.81,color:C.panel,seed:s<0?3:1});
      // Full-height uprights stay where they were; the lengthened board end is
      // carried on a short bracket, so no post comes down through the stock below.
      for(const x of [upA0,upB])kit.board(x,1.48,z-.18,.12,2.96,.22,C.shelf);
      if(upA!==upA0)kit.board(upA,2.74,z-.18,.12,.36,.22,C.shelf);
    }
    for (const [a, b, y, seed] of [[lowA, lowB, 1.98, 1], [upA, upB, 2.98, 4]]) {
      plankTop(kit, { x: (a + b) / 2, y, z, w: Math.abs(b - a), d: .56, along: 'z', plank: .5, gap: .065, thick: .12, color: C.shelf, seed });
      for (const t of [.12, .5, .88]) kit.box(a + (b - a) * t, y - .3, z - .1, .09, .36, .3, shade(C.shelf, -.14));
      if(!night){
        const width=Math.abs(b-a),mid=(a+b)/2;
        kit.lit(mid,y-.11,z-.17,width,.20,.22,'#432f29');
        kit.lit(mid,y-.063,z+.30,width+.06,.115,.115,'#936746');
        for(const t of [.12,.88])kit.lit(a+(b-a)*t,y-.21,z+.018,.13,.49,.135,'#81563a',{rx:.78});
      }
    }
    const at = t => lowA + (lowB - lowA) * t, up = t => upA0 + (upB - upA0) * t;
    if(night&&s<0){
      // Ceramicist's side: one cluster of nested celadon bowls, the
      // painted mascot on its own, and a stack of saucers in between.
      octopus(at(.17),2.02,z);
      plates(at(.47),2.02,z,'#b2a397');
      for(const [t,size,layers] of [[.76,2.58,3],[.93,1.65,2]])for(let j=0;j<layers;j++)
        cup(at(t)+j*.025,2.02+j*.106,z,j%2?'#5c8381':'#a5b9aa',size-j*.10);
      sushi(up(.27),3.02,z,'#eca565');
    }else if (s < 0) {
      sushi(at(.1), 2.02, z, '#ffd23e');
      cup(at(.3), 2.02, z, '#3f6fd0'); cup(at(.3), 2.13, z, '#2f55b0');
      cup(at(.44), 2.02, z, '#3f6fd0');
      octopus(at(.62), 2.02, z);
      plates(at(.84), 2.02, z, '#5e7fb6');
      plates(up(.2), 3.02, z, '#6d8fb0');
      bottle(up(.73),3.02,z-.04,2.3);
      bottle(up(.54),3.02,z+.04,1.5);
    } else {
      if(night){
        bottle(at(.15),2.02,z,2.28);bottles.at(-1).color='#667f69';
        bottle(at(.29),2.02,z-.05,1.70);bottles.at(-1).color='#827b65';
        kit.litCyl(at(.15),2.36,z,.226,.087,.226,'#c1b28c');
        cup(at(.54),2.02,z,'#b45850',1.53);
      }else{
        octopus(at(.1),2.02,z);cup(at(.26),2.02,z,'#e24a3c');
        cup(at(.4),2.02,z,'#3f6fd0');cup(at(.54),2.02,z,'#3f6fd0');cup(at(.54),2.13,z,'#2f55b0');
      }
      // Glazed teapot with turned foot, domed lid and a swept brass bail.
      const tx=at(.84), ty=2.02;
      kit.ball(tx,ty+.24,z,.62,.45,.48,'#59847b');
      kit.cyl(tx,ty+.43,z,.40,.062,.34,'#315b57');
      kit.ball(tx,ty+.49,z,.13,.09,.10,'#ae9162');
      kit.cyl(tx-.28,ty+.30,z,.15,.34,.14,'#659288',{rz:.82});
      const bail=new THREE.Mesh(new THREE.TorusGeometry(.215,.024,6,22,Math.PI),lam('#b79963'));
      bail.position.set(tx,ty+.41,z);group.add(bail);
      if(night){plates(up(.74),3.02,z,'#ab948a');plates(up(.49),3.02,z,'#818ea2')}
      else{sushi(up(.72),3.02,z,'#ff8a5c');plates(up(.26),3.02,z,'#5e7fb6')}
    }
  }

  // ----- lanterns: a high spaced front string, a smaller row against the wall -----
  const lantern = (x, y, z, wide, tall, drop) => {
    const cy = y - drop - .29 * tall;
    cords.push({ x, y: y - drop / 2, z, sx: .022, sy: drop, sz: .022 });
    papers.push({ x, y: cy, z, sx: wide, sy: tall, sz: wide });
    for (const [dy, r] of [[-.15, .257], [-.075, .277], [0, .286]]) bands.push({ x, y: cy + dy * tall, z, sx: (r + .008) * wide, sy: tall, sz: (r + .008) * wide });
    for (const dy of [-.276, .276]) caps.push({ x, y: cy + dy * tall, z, sx: wide, sz: wide });
    if(!night){
      // Rolled collars seat the paper on the cap. The visible front
      // row retains its drop; the back row hangs nearer the shelf wall.
      for(const side of [-1,1])kit.litCyl(x,cy+side*.256*tall,z,.39*wide,.072*tall,.39*wide,'#815b42');
    }
    tassels.push({ x, y: cy - .28 * tall - .074, z });
    // Each paper lantern glows locally: a soft warm halo round it, no global bloom.
    halos.push({ x, y: cy, z: z - .2, w: wide * (night?1.12:1.9), h: tall * (night?1.22:1.8) });
    if (measured && night) {
      // Paper light caught on the two solid wall bays only. Not a screen wash:
      // the shops' jambs occlude it and the apron and tatami never receive it.
      const outside = centres.every(c=>Math.abs(x-c)>HALF+.65);
      if (outside) {
        const bounce=glowPlane(3.3,2.4,'#ff9a52',1.05);
        bounce.position.set(x,cy-.16,wz+.06);
        group.add(bounce);
      }
    }
    if (wide > 2) {
      // Our bun stencilled on the paper: a red dome with two pale eyes.
      const fz = z + .283 * wide;
      kit.litCyl(x, cy + .105 * tall, fz, .17 * wide, .02, .13 * wide, '#c8382a', { rx: Math.PI / 2 - .2 });
      for (const dx of [-.032, .032]) kit.lit(x + dx * wide, cy + .11 * tall, fz + .012, .022 * wide, .03 * wide, .02, '#fff3d8');
    }
  };
  const leftEnd = centres[0] - 4.45, rightEnd = centres.at(-1) + 4.45;
  const cordAt = x => {
    const out = x < leftEnd ? leftEnd - x : x > rightEnd ? x - rightEnd : 0;
    if (out) return new THREE.Vector3(x, 5.12 + RAISE - out * .3 - .5 * Math.sin(Math.PI * Math.min(1, out / 5.6)), wz + 1.45 + out * .1);
    let dip = 1;
    for (const c of centres) dip = Math.min(dip, Math.abs(x - c) / 4.45);
    return new THREE.Vector3(x, 4.42 + RAISE + .7 * dip * dip, wz + 1.45);
  };
  if(measured){
    const row=night?[[-5.13,1.35],[-3.37,1.99],[-1.75,2.66],[-.11,3.09],[1.35,2.74],[2.88,2.74],
      [4.69,2.70],[6.13,2.79],[7.57,3],[9.74,2.39],[10.85,2.30],[12.26,1.85],[14.02,1.08]]:
      [[-5.32,1.59],[-3.63,2.40],[-1.99,3.07],[.05,4.06],[1.30,3.46],[2.73,3.15],
      [4.49,3.03],[6.11,3.26],[7.52,3.69],[10.82,3.18],[12.41,2.16],[14.08,1.59]];
    const knots=row.map(([x,y])=>new THREE.Vector3(x,y+.29*1.92+.16,-3.5));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(knots),72,.026,5,false),lam('#463630')));
    for(const p of knots)lantern(p.x,p.y,p.z,2.04,1.92,.16);
    kit.board(3.73,.91,-.88,6.15,.12,.16,C.shelf);
  } else {
  const stops = [];
  for (let x = leftEnd - 5.6; x <= rightEnd + 5.6; x += .7) stops.push(cordAt(x));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stops), 80, .022, 5, false), lam('#463630')));
  const frontXs = [];
  for (const c of centres) for (const dx of night?[-3.45,-1.85,2.65]:[-3.44,-1.72,0,1.72,3.44]) frontXs.push(c+dx);
  for (const out of night?[1.75,4.7]:[1.3,3.0,4.7]) frontXs.push(leftEnd - out, rightEnd + out);
  frontXs.forEach((x, i) => {
    const p = cordAt(x);
    lantern(p.x, p.y, p.z, 2.15, 2.05, [.12, .3, .18, .34, .1, .26, .2][i % 7]);
  });
  for (const [c, s] of sides) {
    const xa = c + s * 4.9, xb = c + s * 9.4;
    const rail = t => new THREE.Vector3(xa + (xb - xa) * t, 4.6 + RAISE - .5 * Math.sin(Math.PI * t), wz + (night?.32:-.49));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, .25, .5, .75, 1].map(rail)), 16, .018, 5, false), lam('#463630')));
    (night?[.18,.78]:[.1, .37, .63, .9]).forEach((t, i) => {
      const p = rail(t);
      lantern(p.x, p.y, p.z, 1.25, 1.25, [.1, .2, .12, .24][i]);
    });
  }

  }
  // ----- low board tables with cushions beside the kitchen -----
  const tables = measured ? [[-3.79,4.03],[11.50,4.13]] : [[-2.9, height * .34-(night?0:.85)], [width + 2.9, height * .58-(night?0:.85)]];
  tables.forEach(([x, z], i) => {
    // Two shallow treads past the service footprint; the raised mat supports
    // the ENTIRE seating vignette rather than clipping through the cushions.
    const seatKit=partKit(), bowlAt=bowls.length,bottleAt=bottles.length,haloAt=halos.length;
    const rise=measured?0:night?0:.34;
    if(rise) {
      const dir=i?1:-1, edge=x-dir*1.86;
      // The platform is built into the wall. A low enclosing parapet
      // follows the outside edge and returns at the front; no loose screens.
      const rear=wz-1.18, front=z+2.42, center=(front+rear)/2, depth=front-rear;
      const outer=x+dir*2.53, px=x+dir*.37;
      kit.board(px,rise/2,center,4.46,rise,depth,'#55413b');
      kit.crisp(px,rise-.025,center,4.46,.05,depth,'#695d45');
      for(const dz of [-1.05,1.05])kit.crisp(px,rise,z+dz,4.19,.035,2.04,'#797956');
      const landing=z-2.11-rear;
      if(landing>.1){
        // The mat ends at an L-shaped built-in backrest. A deep ledge
        // returns to the rear wall above the service-side storage recess.
        const back=z-2.12, well=4.12;
        // Upholstered bench set INTO the return. Rail, seat and short
        // end panel share one corner post instead of standing separately.
        const along=back-rear, sideX=outer-dir*.26;
        // Join the right banquette to the wall behind it. A stepped
        // upholstered back, rather than another shelf over the tatami.
        if(dir>0){
          kit.board(px,rise+.56,rear+.11,well+.20,1.12,.31,'#51473e');
          kit.soft(px,rise+.84,rear+.25,well+.10,.43,.24,'#78765d',{rx:-.13});
          kit.board(px,rise+1.13,rear+.13,well+.22,.082,.38,'#796c51');
          kit.board(px-well*.5,rise+.49,rear+.93,.18,.98,1.77,'#594e3e');
          kit.soft(px-well*.5,rise+1.00,rear+.93,.23,.09,1.81,'#80735a');
          // The former void behind the right backrest is the interior
          // of the fitted bench, not a second stretch of flat tatami.
          // Its cheeks step back to meet the existing rear wall cap.
          const span=well-.27, dep=landing-.56, centre=back-dep*.5-.115;
          kit.board(px+.082,rise+.155,centre,span-.48,.31,dep-.38,'#40382f');
          for(let n=0;n<4;n++){
            // Leave the inner ends of two lid courses open. From above,
            // the lower shelf is visible through the stepped joint; the
            // bench is not a stack of full-width boxes behind the rail.
            const notch=n===1||n===2?.68:0,cz=centre+dep*((n+.5)/4-.5);
            kit.board(px+.082+notch*.5,rise+.525,cz,span-notch,.44,dep/4-.056,'#54483c');
            kit.board(px+.082+notch*.5,rise+.775,cz,span+.076-notch,.083,dep/4-.055,n%2?'#756950':'#71664f');
          }
          for(const end of [-1,1])kit.board(px+.082,rise+.31,centre+end*(dep*.5-.17),
            span-.11,.13,.16,'#655642');
          for(const edge of [-1,1]){
            const ex=px+.082+edge*span*.478;
            kit.board(ex,rise+.94,centre,.18,.32,dep,'#564a39');
            kit.soft(ex,rise+1.12,centre,.23,.075,dep+.045,'#7d7055');
          }
        }
        kit.board(sideX,rise+.63,rear+along*.5,.20,.73,along+.06,'#56463a');
        kit.soft(sideX-dir*.038,rise+1.02,rear+along*.5,.29,.11,along+.12,'#807258');
        kit.soft(sideX-dir*.27,rise+.49,rear+along*.5,.48,.14,along-.16,'#72715a');
        kit.board(sideX,rise+.58,back+.012,.24,1.16,.25,'#5d4a3a');
        // An open L, not a solid lid over the landing. A narrow rear
        // bench and side return keep the floor visible down in the bay.
        kit.crisp(px,rise+.010,rear+landing/2,well,.035,landing-.06,'#454a3e');
        kit.board(px,rise+.24,rear+.41,well,.48,.74,'#55473d');
        kit.soft(px,rise+.51,rear+.44,well,.12,.82,'#625c47');
        kit.board(outer-dir*.36,rise+.22,rear+landing/2,.56,.44,landing,'#514438');
        kit.soft(outer-dir*.36,rise+.47,rear+landing/2,.64,.09,landing,'#625c47');
        kit.board(px+dir*.49,rise+.42,back,3.39,.84,.21,'#594a3e');
        kit.soft(px+dir*.49,rise+.70,back+.085,3.34,.36,.20,'#776955',{rx:-.14});
        kit.board(px+dir*.49,rise+.91,back,3.41,.085,.25,'#78664c');
        kit.soft(px+dir*.49,rise+.38,back+.31,3.32,.15,.61,'#827b60');
        for(const dx of [-1.33,0,1.33])kit.board(px+dir*.49+dx,rise+.23,back+.27,.12,.40,.39,'#54463a');
        // The backrest turns the corner and finishes at the table rather
        // than cutting straight across both wings like another counter.
        kit.board(outer-dir*.12,rise+.65,back+.59,.19,1.30,1.28,'#53453b');
        kit.board(outer-dir*.12,rise+1.32,back+.59,.24,.08,1.30,'#78664c');
        const relief=picture(recessVeil(false),4.15,3.50,{transparent:true});
        relief.rotation.x=-Math.PI/2;relief.position.set(px,rise+.022,back+1.75);
        relief.material.depthWrite=false;relief.material.opacity=.65;group.add(relief);
      }
      kit.board(outer,rise+.48,center,.17,.96,depth,'#534147');
      kit.board(outer,rise+.98,center,.236,.064,depth+.04,'#86664f');
      kit.board(outer-dir*.66,rise+.28,front-.03,1.47,.56,.15,'#534147');
      kit.board(outer-dir*.66,rise+.58,front-.03,1.47,.064,.208,'#86664f');
      kit.board(px,.25,front+.031,4.49,.13,.09,'#86664f');
      kit.crisp(edge-dir*.16,.08,z,.32,.16,4.67,'#745244');
    }
    {
    const kit=seatKit;
    if(night){
      const s=i?1:-1,rx=x+s*2.39,back=z-.81,front=z+1.79;
      // Low joinery on the outside of the dining bay only, behind the
      // cushions; doesn't recolour the floor or put a screen in the aisle.
      for(const zz of [back,(back+front)/2,front])kit.board(rx,.255,zz,.102,.51,.11,'#4c3140');
      kit.board(rx,.47,(front+back)/2,.14,.076,front-back+.07,'#60443f');
      kit.board(rx,.20,(front+back)/2,.076,.062,front-back,'#49333a');
      for(const [zz,reach] of [[front,i?1.68:1.60],[back,.70]]){
        kit.board(rx-s*reach*.5,.47,zz,reach+.09,.076,.14,'#60443f');
        kit.board(rx-s*reach,.24,zz,.125,.48,.13,'#4c3140');
        kit.board(rx-s*reach,.052,zz,.24,.104,.22,'#694c48');
      }
      for(const side of [-1,1])kit.soft(x+side*.94,.195,z,.20,.20,1.18,'#75493c');
    }
    if (!kit.model('lowtable', { 'low-a': C.table, 'low-b': shade(C.table, .06), 'low-c': shade(C.table, -.04), 'low-dark': shade(C.table, -.13) },
      x, 0, z, { sy: measured?.73/.505:1, shadow: [3.3, 2.3] })) {
      plankTop(kit, { x, y: .47, z, w: 2.5, d: 1.56, along: 'x', plank: .5, gap: .09, thick: .2, color: C.table, seed: i * 3, relief: 2.4 });
      for (const dx of [-1.02, 1.02]) for (const dz of [-.56, .56]) kit.board(x + dx, .2, z + dz, .2, .4, .2, shade(C.table, -.08));
    }
    const pads=measured?(i?[[-1.81,.20,.17],[.30,1.19,-.08]]:[[.30,1.34,.14],[1.92,.15,-.12]]):
      [[i?.28:-.36,1.32,i?-.08:.14],[(i?1:-1)*1.70,-.29,i?.17:-.12]];
    for (const [dx, dz, turn] of pads) {
      const pad = shade(C.cushion, (dx > 0 ? .04 : -.03));
      if (kit.model('cushion', { cushion: pad, 'cushion-dark': shade(pad, -.12) }, x + dx, 0, z + dz, { ry: turn, shadow: [1.25, 1.25] })) continue;
      kit.soft(x + dx, .075, z + dz, .86, .15, .86, shade(pad, -.06), { ry: turn });
      kit.ball(x + dx, .13, z + dz, .78, .2, .78, pad);
      kit.ball(x + dx, .225, z + dz, .1, .04, .1, shade(pad, -.14));
    }
    // A paper floor lantern stands behind each table and lights the cushions.
    const side = i ? 1 : -1;
    lamps.push({ ...floorLantern(kit, halos, x + side * 1.45, z - 1.45, 1.3, { paper: night ? '#ffd9a0' : '#ffe9bd', band: '#b4382f', frame: night ? '#3a2233' : '#2f2a3e' }),
      color: night ? '#ff9a55' : '#ffd29a', power: night ? 20 : 13, distance: 6 });
    if(night){
      const lx=x+side*1.45,lz=z-1.45;
      kit.slab(lx,1.40,lz,.67,.12,.67,'#724a46');
      kit.slab(lx,1.49,lz,.39,.09,.39,'#47313b');
      for(const y of [.69,.96])kit.crisp(lx,y,lz,.57,.035,.57,'#795447');
    }
    const surface=measured?.755:.53;
    cup(x - .55, surface, z - .1, '#3f6fd0', 1.9);
    cup(x - .2, surface, z + .28, '#e6d7b4', 1.7);
    if(i)bottle(x + .5, surface, z - .25, 1.7);
    else for(const dz of [.18,.27])kit.board(x+.5,surface-.008,z+dz,.75,.024,.030,'#bf9870',{ry:.22});
    }
    const seating=new THREE.Group();seatKit.flush(seating);seating.position.y=rise;group.add(seating);
    for(const [list,at] of [[bowls,bowlAt],[bottles,bottleAt],[halos,haloAt]])
      for(let j=at;j<list.length;j++)list[j].y+=rise;
    lamps.at(-1).y+=rise;
  });

  // ----- warm light washing the wall beside the shop -----
  for (const [c, s] of sides) {
    const wash = glowPlane(night ? 6 : 11, night ? 3.7 : 6.4, C.glow, C.glowOpacity * (night && s > 0 ? .7 : 1.35));
    wash.position.set(c + s * 5.4, 2.1, wz + .02);
    group.add(wash);
  }

  // Potted plants at the foot of the wall, either side of the shop front.
  for (const [c, s] of sides) {
    if (night) plantPot(kit, c + s * 4.55, wz + .78, { s: 1.15, pot: '#6b4433', leaf: '#4f9a6a', kind: 'fern', stamp: tone.cream });
    else plantPot(kit, c + s * 4.55, wz + .8, { s: 1.0, pot: '#6b4433', leaf: '#8fb86a', kind: 'bamboo', stamp: tone.cream });
  }
  group.add(glowField(halos, night ? '#ff9a4e' : '#ffd08a', night ? .5 : .34));
  kit.flush(group);
  const add = (geometry, material, spots) => { if (spots.length) group.add(makeInstanced(geometry, material, spots, { receiveShadow: true })); };
  // The plaster carries some light of its own: the wall faces away from the key light.
  add(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: C.wall, emissive: C.wall, emissiveIntensity: night ? .22 : .44 }), plaster);
  add(new THREE.BoxGeometry(1, 1, 1), lam('#3f322c'), cords);
  add(turned([[.06,0],[.085,.015],[.14,.085],[.142,.11],[.127,.11],[.095,.065],[.05,.04],[0,.04]]), phong('#ffffff', 24), bowls);
  add(turned([[.062,0],[.092,.025],[.1,.17],[.045,.23],[.036,.32],[.047,.33],[.047,.35],[.026,.35]]), phong('#ffffff', 33), bottles);
  add(turned([[.14,-.28],[.20,-.24],[.26,-.15],[.285,0],[.26,.15],[.20,.24],[.14,.28]]),
    new THREE.MeshLambertMaterial({ color: measured && night ? '#ffeccc' : '#fff3d8', emissive: measured && night ? '#ffd47e' : '#fff0d0',
      emissiveIntensity: night ? (measured ? 1.30 : .95) : 1.12 }), papers);
  add(new THREE.CylinderGeometry(1, 1, .03, 20, 1, true), lam('#e0412d'), bands);
  // Measured rooms: rounder, darker caps so the lantern ends read crisply against the paper.
  add(measured ? new THREE.CylinderGeometry(.15, .15, .06, 28) : new THREE.CylinderGeometry(.14, .14, .052, 16), lam(measured ? '#1d1820' : '#2f2a33'), caps);
  add(new THREE.ConeGeometry(.027, .105, 7), lam('#b4594a'), tassels);
  add(turned([[.31,-.72],[.40,-.65],[.433,-.44],[.435,.44],[.40,.65],[.31,.72]]),
    new THREE.MeshLambertMaterial({ color: '#f5412c', emissive: '#ff2418', emissiveIntensity: .5 }), reds);
  add(new THREE.CylinderGeometry(1, 1, .023, 20, 1, true), lam('#b93226'), rings);
  group.add(lanternHalos(papers.filter(p => p.sx > (night?2:1.2)), night, night?.27:.55), lanternHalos(reds, night, night?.32:.62));
  const mistW = x1 - x0;
  const mist = picture(canvasTexture(8, 64, ctx => {
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    const tone = night ? '100,62,117' : '255,206,150';
    g.addColorStop(0, `rgba(${tone},0)`);
    g.addColorStop(.55, `rgba(${tone},${night ? .06 : .02})`);
    g.addColorStop(1, `rgba(${tone},${night ? .16 : .06})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 8, 64);
  }), mistW, 4.2, { additive: true });
  mist.position.set((x0 + x1) / 2, 2.1, wz + .95);
  mist.material.fog = false;
  group.add(mist);
  return { group, lamps, doorPosition: new THREE.Vector3(centres[0], 0, wz - .9) };
}
