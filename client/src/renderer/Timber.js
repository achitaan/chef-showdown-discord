import * as THREE from 'three';

// Face grain cut along X. Kept quiet on purpose: the plank look comes from
// the modelled boards (bevels, gaps, height steps), not from this texture.
// Height and roughness are linear data, not colour.
let finish, boardFinish;
export function timberFinish() {
  if(finish) return finish;
  const w=256,h=96, grain=new Uint8Array(w*h*4), relief=grain.slice(), gloss=grain.slice();
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
    const x=2*Math.PI*i/w,y=2*Math.PI*j/h;
    const knot=Math.exp(3.8*(Math.cos(x-1.8)-1)+2*(Math.cos(y-2.4)-1));
    const ring=y*4+.45*Math.sin(x+y)+.6*Math.cos(x*2-y)+3.4*knot;
    const band=.5+.5*Math.cos(ring), pore=Math.pow(band,5);
    const fiber=.5+.5*Math.sin(7*ring+.61*Math.sin(4*x));
    const tone=252-9*pore-3*fiber-6*knot, k=(j*w+i)*4;
    grain.set([tone,tone-1-2*pore,tone-3-4*pore,255],k);
    const b=156-40*pore-12*fiber,r=150+50*pore;
    relief.set([b,b,b,255],k);gloss.set([r,r,r,255],k);
  }
  function map(data,color=false) {
    const t=new THREE.DataTexture(data,w,h);t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;
    if(color)t.colorSpace=THREE.SRGBColorSpace;
    t.anisotropy=4;t.needsUpdate=true;return t;
  }
  finish=new THREE.MeshStandardMaterial({map:map(grain,true),bumpMap:map(relief),bumpScale:.008,
    roughnessMap:map(gloss),roughness:.8});
  return finish;
}

// One real board: four rounded long edges, a slightly crowned face, chamfered
// ends. Sizes are true sizes, so the bevel is the same on a short stub and on
// a three metre plank (a scaled unit box squashes it to nothing).
const ARC=2, RING=4*(ARC+1)+2, VERTS=4*RING+2*(RING+1), TRIS=3*RING*2+2*RING;
const AXES=['x','y','z'];
const rand=(i,salt)=>{const v=Math.sin(i*127.1+salt*311.7+.37)*43758.5453;return v-Math.floor(v);};
const _m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_p=new THREE.Vector3(),
  _one=new THREE.Vector3(1,1,1),_v=new THREE.Vector3(),_n=new THREE.Vector3(),_c=new THREE.Color();

/**
 * Builds every board as modelled geometry in one merged mesh (one draw call).
 * parts: [{ x, y, z, rx, ry, rz, sx, sy, sz, color }] where sx/sy/sz are the board's
 * real size along its local axes. The thinnest axis is the face unless `face`
 * ('x'|'y'|'z') names it. Optional per board: bevel, crown, gap, jitter, tone, ao, lift.
 * options (defaults for all boards):
 *   bevel  .03   edge radius in world units (capped by the board's thickness and width)
 *   crown  .25   face bulge as a fraction of the edge radius
 *   gap    .008  taken off the board's width so neighbours laid edge to edge show a seam
 *   jitter .006  random proud/recessed offset along the face normal (capped by thickness)
 *   tone   .06   random lightness spread per board
 *   ao     0     darkening down the board's sides (0..1), for boards lying face up
 *   rim    0     extra brightness on the rounded top edges of face-up boards
 *   seed   0     changes the random pattern
 */
export function timberBoards(parts, options={}) {
  const {bevel=.03,crown=.25,gap=.008,jitter=.006,tone=.06,ao=0,aoDepth=.07,seed=0,rim=0,
    castShadow=false,receiveShadow=true}=options;
  const count=parts.length, extra=parts.filter(p=>p.knot!=null).length*5*RING;
  const vertices=count*VERTS+extra;
  const position=new Float32Array(vertices*3), normal=new Float32Array(vertices*3),
    uv=new Float32Array(vertices*2), color=new Float32Array(vertices*3);
  const index=new (vertices>65535?Uint32Array:Uint16Array)((count*TRIS+2*extra)*3);
  const ring=new Float32Array(RING*6);            // z, y, shade nz, shade ny, inset nz, inset ny
  const local=[0,0,0];
  let o=0, t=0;
  parts.forEach((it,i)=>{
    const dims=[it.sx??1,it.sy??1,it.sz??1];
    let aT=AXES.indexOf(it.face);
    if(aT<0) aT=dims[0]<=dims[1] && dims[0]<=dims[2]?0:dims[1]<=dims[2]?1:2;
    const rest=[0,1,2].filter(a=>a!==aT);
    const aL=dims[rest[0]]>=dims[rest[1]]?rest[0]:rest[1], aW=aL===rest[0]?rest[1]:rest[0];
    const L=dims[aL], T=dims[aT];
    const W=dims[aW]-Math.min(it.gap??gap,.06*dims[aW]);
    const r=Math.max(.0005,Math.min(it.bevel??bevel,.42*T,.3*W)), re=Math.min(r,.25*L);
    const bulge=(it.crown??crown)*r, tilt=Math.atan2(2*bulge,Math.max(.001,W/2-r));
    const proud=(it.lift??0)+(rand(i,seed+1)*2-1)*Math.min(it.jitter??jitter,.15*T);
    const shadeTone=1+(rand(i,seed+2)*2-1)*(it.tone??tone);
    const u0=rand(i,seed+3), v0=rand(i,seed+4);
    // Cross-section, counter-clockwise in (width, thickness).
    let k=0;
    for(let c=0;c<4;c++) {
      const cz=(c===0||c===3?1:-1)*(W/2-r), cy=(c<2?1:-1)*(T/2-r);
      for(let s=0;s<=ARC;s++) {
        const a=(c+s/ARC)*Math.PI/2, cos=Math.cos(a), sin=Math.sin(a);
        // Lean the face normals a little so the crown shades as a soft pillow.
        const flat=Math.abs(sin)>.999, lean=flat?Math.sign(cz)*Math.sin(tilt):cos;
        const up=flat?Math.sign(sin)*Math.cos(tilt):sin;
        ring.set([cz+r*cos,cy+r*sin,lean,up,cos,sin],k);k+=6;
      }
      if(c===0||c===2) { const sign=c===0?1:-1; ring.set([0,sign*(T/2+bulge),0,sign,0,sign],k);k+=6; }
    }
    _e.set(it.rx||0,it.ry||0,it.rz||0);_q.setFromEuler(_e);
    _m.compose(_p.set(it.x||0,it.y||0,it.z||0),_q,_one);
    _c.set(it.color||'#ffffff').multiplyScalar(shadeTone);
    const first=o;
    function push(cx,cy,cz,nx,ny,nz) {
      local[aL]=cx;local[aT]=cy+proud;local[aW]=cz;
      _v.set(local[0],local[1],local[2]).applyMatrix4(_m);
      position.set([_v.x,_v.y,_v.z],o*3);
      local[aL]=nx;local[aT]=ny;local[aW]=nz;
      _n.set(local[0],local[1],local[2]).applyQuaternion(_q).normalize();
      normal.set([_n.x,_n.y,_n.z],o*3);
      uv.set([cx/1.3+u0,cz/.5+v0],o*2);
      o++;
    }
    const knot=it.knot!=null, center=L*((it.knot??.5)-.5),
      spread=Math.min(.24,(L/2-re-Math.abs(center))*.46);
    const xs=[-L/2,-L/2+re,...(knot?[-2,-1,0,1,2].map(v=>center+v*spread):[]),L/2-re,L/2];
    const endRing=xs.length-1;
    for(let ringNo=0;ringNo<=endRing;ringNo++) for(let j=0;j<RING;j++) {
      const cap=ringNo===0?-Math.SQRT1_2:ringNo===endRing?Math.SQRT1_2:0, inset=cap?re:0;
      const z=ring[j*6]-ring[j*6+4]*inset, y=ring[j*6+1]-ring[j*6+5]*inset;
      const side=cap?Math.SQRT1_2:1, ny=ring[j*6+3]*side;
      const dx=xs[ringNo]-center, wz=W*.41;
      const rise=knot && ny>0 && !cap ? .071*ny*Math.exp(-.5*(dx/spread)**2-.5*(z/wz)**2) : 0;
      push(xs[ringNo],y+rise,z,cap+rise*dx/(spread*spread),ny,ring[j*6+2]*side+rise*z/(wz*wz));
    }
    for(const end of [0,endRing]) {
      for(let j=0;j<RING;j++) push(xs[end],ring[j*6+1]-ring[j*6+5]*re,ring[j*6]-ring[j*6+4]*re,end?1:-1,0,0);
      push(xs[end],0,0,end?1:-1,0,0);
    }
    function tri(a,b,c) {
      // Wind every face outward, whichever way the board's axes were permuted.
      const ax=position[a*3],ay=position[a*3+1],az=position[a*3+2];
      const ux=position[b*3]-ax,uy=position[b*3+1]-ay,uz=position[b*3+2]-az;
      const wx=position[c*3]-ax,wy=position[c*3+1]-ay,wz=position[c*3+2]-az;
      const nx=normal[a*3]+normal[b*3]+normal[c*3],ny=normal[a*3+1]+normal[b*3+1]+normal[c*3+1],
        nz=normal[a*3+2]+normal[b*3+2]+normal[c*3+2];
      const facing=(uy*wz-uz*wy)*nx+(uz*wx-ux*wz)*ny+(ux*wy-uy*wx)*nz;
      if(facing<0) index.set([a,c,b],t); else index.set([a,b,c],t);
      t+=3;
    }
    for(let ringNo=0;ringNo<endRing;ringNo++) for(let j=0;j<RING;j++) {
      const a=first+ringNo*RING+j, b=first+ringNo*RING+(j+1)%RING;
      tri(a,b,b+RING);tri(a,b+RING,a+RING);
    }
    for(let end=0;end<2;end++) {
      const start=first+xs.length*RING+end*(RING+1);
      for(let j=0;j<RING;j++) tri(start+RING,start+j,start+(j+1)%RING);
    }
    // Colour, with optional contact shading down the sides of face-up boards.
    const shadow=it.ao??ao;
    let top=-Infinity;
    if(shadow) for(let v=first;v<o;v++) top=Math.max(top,position[v*3+1]);
    for(let v=first;v<o;v++) {
      let dark=shadow?1-shadow*THREE.MathUtils.clamp((top-position[v*3+1])/aoDepth-.2,0,1):1;
      // rim: the rounded shoulders of a face-up board catch the light, its middle stays plain.
      const ny=normal[v*3+1];
      if(rim && ny>.3 && ny<.97) dark*=1+rim;
      color.set([_c.r*dark,_c.g*dark,_c.b*dark],v*3);
    }
  });
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(position,3));
  geometry.setAttribute('normal',new THREE.BufferAttribute(normal,3));
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  geometry.setAttribute('color',new THREE.BufferAttribute(color,3));
  geometry.setIndex(new THREE.BufferAttribute(index,1));
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  if(!boardFinish) { boardFinish=timberFinish().clone();boardFinish.vertexColors=true; }
  const mesh=new THREE.Mesh(geometry,boardFinish);
  mesh.name='Timber boards';
  mesh.castShadow=castShadow;mesh.receiveShadow=receiveShadow;
  return mesh;
}
