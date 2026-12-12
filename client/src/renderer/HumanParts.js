import * as T from 'three';
import { bakeGroup, std } from './RenderUtils.js';

const tau = 2*Math.PI;
const ink='#222229', ivory='#fffbef', rubber='#e0ded4', CHEF0_SHOE='#f2f0ea';
const sew=g=>bakeGroup(g,{castShadow:true});
// Capture owned geometry at construction: later food children and avatar
// textures belong to shared caches. Endless queues discard figures on removal.
export function retireFigure(root){
  const geometry=new Set(),material=new Set();
  root.traverse(o=>{if(o.isMesh){geometry.add(o.geometry);material.add(o.material)}});
  root.addEventListener('removed',()=>{
    for(const g of geometry)g.dispose();
    for(const m of material)m.dispose();
  });
}
function joint(parent,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);g.userData.keep=true;parent?.add(g);return g;
}
function mesh(parent,geometry,color){
  const m=new T.Mesh(geometry,typeof color==='object'&&color.isMaterial?color:std(color,.73,.015));
  m.castShadow=true;parent.add(m);return m;
}
function oval(g,col,x,y,z,rx,ry,rz,roll=0){
  const m=mesh(g,new T.SphereGeometry(1,16,12),col);
  m.position.set(x,y,z);m.scale.set(rx,ry,rz);m.rotation.z=roll;return m;
}
// Each horizontal loop can change centre, eccentricity and phase. The shared
// vertices across the seam matter on the tiny, grazing-lit fabric shoulders.
function loft(parent,col,loops,n=20,warp=null){
  const p=[],idx=[];
  loops.forEach(([y,w,d,cx=0,cz=0],j)=>{
    for(let i=0;i<n;i++){
      const a=tau*i/n;
      const point=[cx+w*Math.sin(a),y,cz+d*Math.cos(a)];
      if(warp)warp(point,a,j);
      p.push(...point);
      if(j){const l=(j-1)*n+i,r=(j-1)*n+(i+1)%n;idx.push(l,r,l+n,r,r+n,l+n)}
    }
  });
  const top=(loops.length-1)*n;
  for(let i=1;i<n-1;i++)idx.push(0,i+1,i,top,top+i,top+i+1);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setIndex(idx);geo.computeVertexNormals();return mesh(parent,geo,col);
}
function cord(g,col,points,r){
  return mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),Math.max(4,points.length*2),r,6,false),col);
}

// A coat skirt, apron, dress or shirt tail is modelled once, hanging straight
// from an upright torso. Poses then move the torso and the thighs separately,
// which used to push the legs through the cloth. `drape` refits the baked
// garment whenever either moves:
//  1. below the waist the cloth stays over the pelvis, so a lean or a sway
//     bends at the waist instead of sliding the hem off the hips;
//  2. below the hip joint each ring slides with the thigh that pushes it out
//     farthest and stretches along the stride, as a narrow skirt does.
// Nothing is widened at rest, and nothing above the waist moves.
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const _fit=new T.Matrix4(),_unfit=new T.Matrix4(),_down=new T.Vector3();
// Widest thigh section in the body frame, for chefs and buyers alike, plus
// a few millimetres so the cloth never lies flush on the trousers (that
// z-fights into dark specks at lobby size).
const THIGH=.064,give=(d,c)=>d>c?d-c:d<-c?d+c:0;
// Capsule the cloth is kept outside: the tailored thigh's own profile (drop
// below the hip -> widest radius, chef and buyer) plus a few millimetres,
// from the hip to above the knee. Cloth that already clears it never moves.
const SHELL=[[0,.034],[.012,.046],[.06,.054],[.152,.061]],KNEE=.3;
// r25: chef coats only (legs with knee morphs): extra ease round each thigh from 8-12 cm below the hip down,
// so the morphed, bent thigh never shows a sliver at the hem's lower edge. Higher cloth is untouched.
const HEM_EASE=.012;
const shell=t=>{for(let i=1;i<SHELL.length;i++)if(t<=SHELL[i][0]){const [a,ra]=SHELL[i-1],[b,rb]=SHELL[i];return ra+(rb-ra)*(t-a)/(b-a)}return SHELL.at(-1)[1]};
function drape(torso,legs,hip,waist,hemEase=false){
  let parts=null,last=null,bulge=null;
  const prepare=()=>{
    parts=[];
    const S=torso.scale,cx=(legs[0].position.x+legs[1].position.x)/2,cz=(legs[0].position.z+legs[1].position.z)/2;
    for(const m of torso.children){
      if(!m.isMesh)continue;
      const pos=m.geometry.attributes.position,nor=m.geometry.attributes.normal,rest=pos.array.slice(),restN=nor.array.slice();
      const slot=new Int32Array(pos.count).fill(-1),ids=[],still=new T.Box3();
      for(let i=0;i<pos.count;i++){
        if(rest[i*3+1]<waist[1]){slot[i]=ids.length;ids.push(i)}
        else still.expandByPoint(_down.fromArray(rest,i*3));
      }
      if(!ids.length)continue;
      // Per vertex, in the upright body frame: position, how firmly it is
      // pinned to the pelvis, its outward bearing, its side, and for each leg
      // the drop below the hip joint and the offset from the thigh's axis.
      const n=ids.length,at=new Float32Array(n*3),pin=new Float32Array(n),out=new Float32Array(n*2),side=new Float32Array(n),
        ride=new Float32Array(n*6),clear=new Float32Array(n*2),group=new Int32Array(n),welds=new Map();
      ids.forEach((v,k)=>{
        const x=rest[v*3]*S.x,y=rest[v*3+1]*S.y,z=rest[v*3+2]*S.z,r=Math.hypot(x-cx,z-cz);
        at.set([x,y,z],k*3);pin[k]=1-smooth(waist[0],waist[1],y);
        out.set(r>1e-4?[(x-cx)/r,(z-cz)/r]:[0,1],k*2);side[k]=smooth(-.03,.03,x-cx);
        legs.forEach((leg,j)=>{
          const drop=leg.position.y-y,grip=smooth(0,.03,drop);
          ride.set([grip*drop,grip*(x-leg.position.x),grip*(z-leg.position.z)],k*6+j*3);
          // Room the cloth already leaves round this thigh: it only moves once
          // the leg has used that up, so a planted stance keeps a narrow hem.
          clear[k*2+j]=Math.max(0,Math.hypot(x-leg.position.x,z-leg.position.z)-THIGH);
        });
        const key=[0,1,2].map(a=>Math.round(rest[v*3+a]*2e4)).join()+'|'+[0,1,2].map(a=>Math.round(restN[v*3+a]*40)).join();
        if(!welds.has(key))welds.set(key,welds.size);
        group[k]=welds.get(key);
      });
      const tris=[];
      for(let t=0;t<pos.count;t+=3)if(slot[t]>=0||slot[t+1]>=0||slot[t+2]>=0)tris.push(t);
      parts.push({m,pos,nor,rest,restN,slot,ids,still,at,pin,out,side,ride,clear,group,tris,sum:new Float32Array(welds.size*3)});
    }
  };
  const fit=()=>{
    const space=legs[0].parent;
    if(!space||legs[1].parent!==space)return;
    // Torso frame expressed in the frame the hip joints live in.
    _fit.identity();
    for(let o=torso;o!==space;o=o.parent){
      if(!o)return;
      if(o.matrixAutoUpdate)o.updateMatrix();
      _fit.premultiply(o.matrix);
    }
    const now=[..._fit.elements,...legs[0].quaternion.toArray(),...legs[1].quaternion.toArray()];
    if(last&&now.every((v,i)=>Math.abs(v-last[i])<1e-7))return;
    last=now;
    if(!parts)prepare();
    _unfit.copy(_fit).invert();
    const f=_fit.elements,u=_unfit.elements;
    // Each thigh: the way it leans (unit, on the floor plane), how far its
    // axis drifts per unit of drop, and how much a level cut through it grows.
    const lean=legs.map(leg=>{
      _down.set(0,-1,0).applyQuaternion(leg.quaternion);
      const cos=Math.max(.4,-_down.y),far=Math.hypot(_down.x,_down.z);
      return far<1e-6?[0,0,0,0]:[_down.x/far,_down.z/far,Math.min(far,.92)/cos,1/cos-1];
    });
    const [[lx,lz,lt,lg],[rx,rz,rt,rg]]=lean;
    // Each thigh as a capsule round its axis: no cloth may stay inside it.
    // r25: chef trousers carry knee-bend morphs that push the lower thigh forward (up to ~2.3 cm at the knee);
    // the capsule grows by that full bulge toward the knee, so the hem clears the bent knee in every pose.
    // r26: only where the caller asks for it (the first chef slot); other figures keep the r24 drape.
    bulge??=legs.map(leg=>{if(!hemEase)return [0,0];const th=leg.children.find(c=>c.isMesh&&c.geometry.morphAttributes?.position?.length),kn=leg.children.find(c=>c.isGroup);
      return th&&kn?[-kn.position.y,Math.hypot(.025*th.scale.z,.009*th.scale.y)]:[0,0]});
    const axes=legs.map((leg,j)=>{_down.set(0,-1,0).applyQuaternion(leg.quaternion);return [leg.position.x,leg.position.y,leg.position.z,_down.x,_down.y,_down.z,...bulge[j]]});
    for(const p of parts){
      const {pos,nor,rest,restN,ids,at,pin,out,side,ride,clear,group,tris,sum,slot}=p,P=pos.array,N=nor.array,box=p.m.geometry.boundingBox.copy(p.still);
      for(let k=0;k<ids.length;k++){
        const v=ids[k]*3,x0=rest[v],y0=rest[v+1],z0=rest[v+2];
        let x=at[k*3],y=at[k*3+1],z=at[k*3+2];
        if(pin[k]<1){
          const loose=1-pin[k];
          x+=loose*(f[0]*x0+f[4]*y0+f[8]*z0+f[12]-x);y+=loose*(f[1]*x0+f[5]*y0+f[9]*z0+f[13]-y);z+=loose*(f[2]*x0+f[6]*y0+f[10]*z0+f[14]-z);
        }
        const i=k*6,dl=give(ride[i]*lt+lg*(ride[i+1]*lx+ride[i+2]*lz),clear[k*2]),dr=give(ride[i+3]*rt+rg*(ride[i+4]*rx+ride[i+5]*rz),clear[k*2+1]);
        if(dl||dr){
          const nx=out[k*2],nz=out[k*2+1];
          const right=Math.min(1,Math.max(0,side[k]+(dr*(rx*nx+rz*nz)-dl*(lx*nx+lz*nz))/.04));
          x+=(1-right)*dl*lx+right*dr*rx;z+=(1-right)*dl*lz+right*dr*rz;
        }
        for(const [hx,hy,hz,ax,ay,az,bL,bA] of axes){
          const px=x-hx,py=y-hy,pz=z-hz,t=px*ax+py*ay+pz*az;
          if(t<=0||t>(bA?Math.max(KNEE,bL):KNEE))continue;
          const qx=px-t*ax,qy=py-t*ay,qz=pz-t*az,d=Math.hypot(qx,qy,qz),R=shell(t)+(bA?HEM_EASE*smooth(.08,.12,t)+bA*Math.max(0,1-Math.abs(t-bL)/.12):0);
          if(d>=R)continue;
          if(bA){
            // r25 chef coats: clear the thigh by moving the cloth level (in the hip frame), not along the
            // thigh's normal, which on a forward-bent thigh drags the hem down across the knee.
            const hl=Math.hypot(qx,qz);
            if(hl>1e-5){
              const hx_=qx/hl,hz_=qz/hl,hd=hx_*ax+hz_*az,wx=hx_-hd*ax,wy=-hd*ay,wz=hz_-hd*az,A=wx*wx+wy*wy+wz*wz;
              if(A>.05){const B=2*(qx*wx+qy*wy+qz*wz),C=d*d-R*R,k=(-B+Math.sqrt(B*B-4*A*C))/(2*A);x+=hx_*k;z+=hz_*k;continue}
            }
          }
          const s=d>1e-5?R/d-1:0;
          if(s){x+=qx*s;y+=qy*s;z+=qz*s}
          else{x+=out[k*2]*R;z+=out[k*2+1]*R}
        }
        P[v]=u[0]*x+u[4]*y+u[8]*z+u[12];P[v+1]=u[1]*x+u[5]*y+u[9]*z+u[13];P[v+2]=u[2]*x+u[6]*y+u[10]*z+u[14];
        box.expandByPoint(_down.set(P[v],P[v+1],P[v+2]));
      }
      // Smooth normals again over the vertices the bake split apart.
      sum.fill(0);
      for(const t of tris){
        const a=t*3,ux=P[a+3]-P[a],uy=P[a+4]-P[a+1],uz=P[a+5]-P[a+2],vx=P[a+6]-P[a],vy=P[a+7]-P[a+1],vz=P[a+8]-P[a+2];
        const fx=uy*vz-uz*vy,fy=uz*vx-ux*vz,fz=ux*vy-uy*vx;
        for(let c=0;c<3;c++){const k=slot[t+c];if(k>=0){const g=group[k]*3;sum[g]+=fx;sum[g+1]+=fy;sum[g+2]+=fz}}
      }
      for(let k=0;k<ids.length;k++){
        const v=ids[k]*3,g=group[k]*3,l=Math.hypot(sum[g],sum[g+1],sum[g+2]);
        if(l>1e-12){N[v]=sum[g]/l;N[v+1]=sum[g+1]/l;N[v+2]=sum[g+2]/l}
        else{N[v]=restN[v];N[v+1]=restN[v+1];N[v+2]=restN[v+2]}
      }
      pos.needsUpdate=nor.needsUpdate=true;
      box.getBoundingSphere(p.m.geometry.boundingSphere);
    }
  };
  // Every render and every measurement starts by updating world matrices, so
  // the cloth is refitted there: no caller has to remember to ask for it.
  const update=torso.updateMatrixWorld,world=torso.updateWorldMatrix;
  torso.updateMatrixWorld=function(force){fit();update.call(this,force)};
  torso.updateWorldMatrix=function(parents,children){world.call(this,parents,children);fit()};
}

// One continuous cap, with the fringe, temples and nape cut to different
// lengths; independent swept locks break its silhouette without a wig seam.
function hair(g,col,style){
  const bob=style==='bob', afro=style==='afro';
  const rings=9,n=32,p=[],idx=[];
  for(let j=0;j<=rings;j++)for(let i=0;i<n;i++){
    const a=i*tau/n,front=(1+Math.cos(a))*.5;
    let hem=(bob?2.8:2.46)-(bob?1.62:1.28)*Math.pow(front,3)
      +.095*Math.sin(3*a+.65)+.065*Math.sin(7*a-.2);
    const t=.025+(hem-.025)*j/rings,s=Math.sin(t);
    let r=1+(afro?.07*Math.sin(7*a+.8)*Math.sin(4*t)+.038*Math.sin(a*10+2*t):.018*Math.cos(6*a+t));
    const capFit=style==='cap'?.89:1;
    // A fuller cap: the hair stands well clear of the skull all round, so buyers read as full heads of hair at 1x.
    const sweep=style==='cap'?0:.024*s*Math.max(0,Math.cos(a-.9))*Math.sin(t);
    p.push((afro?.222:.197)*s*Math.sin(a)*r-.014*(1-j/rings)+sweep,
      (afro?.24:.213)*Math.cos(t)*r*capFit+.034+sweep-(style==='cap'?.019:0),
      (afro?.194:.179)*s*Math.cos(a)*r-.009);
    if(j){const l=(j-1)*n+i,h=(j-1)*n+(i+1)%n;idx.push(l,l+n,h,h,l+n,h+n)}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(idx);geo.computeVertexNormals();
  mesh(g,geo,col);
  if(style==='bob'){
    for(const s of [-1,1])oval(g,col,s*.142,-.007+s*.018,.032,.044,.113,.086,s*.21);
    // Broad eyelashes of fringe swept off a side part.
    const lock=oval(g,col,-.052,.12,.114,.111,.034,.041,.45);lock.rotation.y=-.17;
  }else if(style==='bun'||style==='pony'){
    const bun=style==='bun',x=bun?-.061:.114;
    oval(g,'#eab760',x,.165,-.104,.072,.045,.065);
    oval(g,col,x+(bun?-.041:.036),bun?.224:.084,-.138,bun?.112:.088,bun?.107:.17,.09,bun?.25:-.3);
  }else if(style==='afro'){
    // Interlocking lobes wrap the crown, leaving the forehead open.
    for(const [rad,y,count,blob] of [[.15,.095,10,.069],[.115,.154,8,.077],[.057,.193,5,.069]]){
      for(let i=0;i<count;i++){
        const a=tau*(i+y*4)/count;
        oval(g,col,rad*Math.sin(a),y+.011*Math.sin(3*a),rad*.85*Math.cos(a)-.014,blob,.065,blob);
      }
    }
  }else if(style==='wave'){
    for(let i=0;i<3;i++){
      const m=loft(g,col,[[0,.044,.050],[.034,.071,.063,.004],[.071,.064,.054,.023],[.093,.039,.031,.048],[.098,.012,.016,.066],[.095,.003,.004,.077]],18);
      m.position.set(-.116+i*.073,.115+.018*Math.sin(i),.104-i*.044);m.rotation.z=-.41+i*.08;
    }
  }
}

function face(parent,skin,dye,style,trim){
  const g=joint(parent);
  // Broad upper cheeks, small jaw and an offset chin (not a ball).
  loft(g,skin,[[-.171,.036,.054,0,.017],[-.154,.083,.088,0,.013],[-.108,.123,.117,0,.013],
    [-.054,.153,.141,0,.005],[.026,.158,.147],[.095,.148,.136],[.145,.119,.105],[.169,.065,.064]]);
  for(const s of [-1,1]){
    oval(g,skin,s*.151,-.025,-.002,.029,.042,.031,s*-.18);
    // Two plain dots and a small smile: nothing else reads at play size.
    oval(g,'#2f2629',s*.062,.006,.139,.019,.026,.01);
  }
  cord(g,'#8f4f49',[[-.024,-.07,.141],[0,-.079,.146],[.024,-.07,.141]],.0045);
  // Simple relief: a small nose, soft cheeks and brows in the hair colour.
  const tone=(to,k)=>'#'+new T.Color(skin).lerp(new T.Color(to),k).getHexString();
  oval(g,tone('#b0553f',.14),0,-.03,.15,.019,.022,.019);
  for(const s of [-1,1]){
    oval(g,tone('#ee7468',.34),s*.099,-.046,.112,.033,.024,.014);
    const brow=oval(g,dye,s*.063,.05,.14,.026,.007,.008,s*-.12);brow.rotation.y=s*.3;
  }
  hair(g,dye,style);
  if(style==='cap'){
    loft(g,trim,[[.077,.173,.157],[.09,.178,.16],[.142,.162,.15],[.181,.116,.11],[.201,.045,.041]]);
    const brim=oval(g,trim,.023,.104,.136,.137,.014,.086);brim.rotation.z=.12;brim.rotation.x=-.17;
    oval(g,ivory,0,.202,-.005,.015,.008,.015);
    cord(g,ivory,[[-.025,.121,.151],[0,.146,.144],[.022,.125,.151]],.006);
  }
  sew(g);return g;
}

function leg(parent,s,chef,pants,shoe,dress,accent=null){
  const hip=chef?.609:.569,shin=hip*.47;
  const g=joint(parent,s*(chef?.072:.079),hip,s*(chef?.016:.014));
  const knee=joint(g,s*.008,-hip+shin,.011);
  // The top ring tucks in under the hip: it never shows below the hem, and a
  // full-width cap rolled through a coat or shirt side whenever the leg turned.
  const thigh=loft(g,pants,chef
    ?[[-hip+shin-.042,.034,.036,s*.008,.011],[-hip+shin-.020,.047,.049,s*.008,.011],[-hip+shin+.032,.052,.053,s*.008,.011],
      [-.152,.058,.060],[-.06,.054,.053],[-.012,.045,.044],[.02,.03,.03]]
    :[[-hip+shin-.037,.046,.048,s*.008,.011],[-hip+shin+.033,.051,.052,s*.008,.011],
      [-.152,.058,.06],[-.06,.053,.052],[-.012,.044,.043],[.02,.03,.03]]);
  // Actual relative morphs ease the front knee outward and compress the
  // back of the fabric. SceneManager drives both weights during gait.
  if(chef){
    const geo=thigh.geometry,pos=geo.attributes.position;geo.morphTargetsRelative=true;
    geo.morphAttributes.position=[.5,1].map((amount,i)=>{
      const a=new T.Float32BufferAttribute(new Float32Array(pos.count*3),3);
      for(let k=0;k<pos.count;k++){
        const w=Math.max(0,1-Math.abs(pos.getY(k)+hip-shin)/.12);
        a.setXYZ(k,0,.009*w*amount,.025*w*amount);
      }
      a.name=i?'FullBend':'HalfBend';return a;
    });thigh.updateMorphTargets();
  }
  // Chefs: tailored trousers taper cleanly into a crisp ankle cuff; top of shin tucks smoothly inside thigh (no knee slit).
  loft(knee,pants,chef?[[-shin+.096,.031,.034,0,-.008],[-shin+.124,.035,.038,0,-.010],[-.136,.040,.043,0,-.007],[-.092,.047,.049,0,-.003],[-.046,.051,.052],[.008,.043,.045],[.030,.032,.034]]
    :[[-shin+.088,.036,.041,0,-.009],[-shin+.119,.041,.044,0,-.012],[-.136,.048,.052,0,-.008],[-.055,.053,.054],[.025,.047,.049]]);
  const foot=joint(knee,0,-shin,0);foot.rotation.y=s*.10;
  if(chef){
    const trim=accent||'#e6493a',lightUpper=shoe===CHEF0_SHOE;
    const sole='#f7f6f2',tread='#232732',collar=lightUpper?shadeOf(trim,-.04):'#33394a';
    // Deliberate arcade sneaker: dark tread outsole + chunky white midsole + sculpted upper + tongue + accent flash.
    loft(foot,tread,[[.002,.055,.118,0,.043],[.010,.060,.123,0,.043]]);
    loft(foot,sole,[[.009,.061,.124,0,.043],[.025,.065,.129,0,.044],[.044,.063,.126,0,.043]]);
    // Sculpted sneaker upper & heel counter
    loft(foot,shoe,[[.040,.061,.122,0,.041],[.060,.062,.118,0,.042],[.080,.056,.094,0,.022],[.104,.047,.064,0,.003],[.124,.038,.043,0,-.009]],22);
    // Padded ankle collar & raised tongue
    loft(foot,collar,[[.108,.044,.054,0,-.006],[.126,.040,.046,0,-.009],[.136,.035,.040,0,-.009]],20);
    oval(foot,lightUpper?'#e7e9ef':shoe,0,.118,.036,.030,.028,.018);
    // Crisp toe cap overlay (white on dark sneakers, soft cool stone on white sneakers)
    oval(foot,lightUpper?'#dde1ea':sole,0,.058,.126,.055,.026,.046);
    // Three crisp contrast laces across the vamp
    const laceCol=lightUpper?'#3a4052':sole;
    for(let k=0;k<3;k++)cord(foot,laceCol,[[-.034,.094+k*.012,.079-k*.019],[0,.106+k*.011,.079-k*.019],[.034,.094+k*.012,.078-k*.019]],.006);
    // Bold team-accent side flash & heel tab (cleanly on the upper above the white midsole)
    for(const side of [-1,1])cord(foot,trim,[[side*.051,.088,-.018],[side*.058,.074,.024],[side*.059,.071,.062]],.007);
    oval(foot,trim,0,.095,-.052,.028,.024,.014);
  }else{
    loft(foot,rubber,[[.005,.052,.114,0,.042],[.01,.062,.12,0,.041],[.032,.063,.124,0,.042],[.04,.059,.12,0,.042]]);
    loft(foot,shoe,[[.035,.061,.119,0,.041],[.054,.062,.117,0,.043],[.074,.057,.095,0,.025],[.10,.048,.066,0,.005],[.126,.045,.05,0,-.011]]);
    oval(foot,ivory,0,.054,.123,.054,.027,.045);
    for(const side of [-1,1])cord(foot,rubber,[[side*.051,.078,-.016],[side*.055,.066,.024],[side*.058,.065,.057]],.006);
    if(dress)loft(foot,ivory,[[.108,.041,.045,0,-.009],[.149,.041,.046,0,-.009]]);
  }
  sew(foot);sew(knee);if(!chef)sew(g);
  else {
    // Tailor the skins, not the joint transforms: ankles still level in
    // world space and the knee morphs keep their original local frame.
    thigh.scale.set(.84,1,.87);
    for(const part of knee.children)if(part.isMesh)part.scale.set(.83,1,.86);
    for(const part of foot.children)if(part.isMesh)part.scale.set(.85,.98,.92);
  }
  return [g,knee,thigh];
}

function arm(body,s,y,skin,cloth,lower,longSleeve,guest=false,glove=null){
  const a=joint(body,s*.133,y-.016,-.004),e=joint(a,s*.031,-.192,-.018);
  if(glove){
    // Chef upper arm: sleek undersleeve neatly tucked inside a tailored short sleeve with a non-overlapping team cuff.
    loft(a,lower,[[-.212,.038,.040,s*.031,-.018],[-.166,.040,.042,s*.031,-.014],[-.096,.041,.043,s*.020],[-.046,.035,.038]],18);
    loft(a,cloth,[[-.107,.053,.057,s*.022],[-.102,.056,.060,s*.022],[-.034,.061,.064,s*.009],[.018,.058,.058,-s*.004],[.046,.044,.042,-s*.012],[.056,.018,.018,-s*.014]],24,
      (p,ang,j)=>{if(j>2){p[1]-=.018*j/5*(.5+.5*s*Math.sin(ang));p[0]-=s*.012*(j-2)/3}});
    // Clean non-overlapping rolled team-accent sleeve cuff (tucked underside prevents dark cap normals & z-fighting)
    loft(a,glove.accent,[[-.120,.046,.050,s*.023],[-.117,.059,.063,s*.023],[-.106,.058,.062,s*.022],[-.104,.052,.056,s*.022]],24);
    // Forearm with smooth rounded elbow cap so bent/crossed arms stay seamless
    loft(e,lower,[[-.138,.033,.034,-s*.019,.066],[-.118,.036,.038,-s*.016,.052],[-.078,.041,.042,-s*.007,.029],[-.016,.041,.042],[.024,.037,.039],[.040,.022,.024]],20);
    // Deliberate chef glove: stacked non-overlapping team stripe + dark cuff + sculpted arcade glove & thumb
    loft(e,glove.accent,[[-.147,.039,.039,-s*.021,.072],[-.136,.041,.041,-s*.019,.065],[-.133,.035,.036,-s*.018,.062]],20);
    loft(e,glove.cuff,[[-.162,.034,.033,-s*.024,.082],[-.158,.039,.038,-s*.023,.079],[-.146,.040,.040,-s*.021,.072]],20);
    loft(e,glove.body,[[-.222,.018,.015,-s*.030,.124],[-.208,.030,.025,-s*.030,.118],
      [-.188,.037,.028,-s*.028,.108],[-.168,.033,.026,-s*.025,.094],[-.156,.029,.026,-s*.023,.084]],18);
    oval(e,glove.body,-s*.048,-.188,.118,.015,.028,.015,-s*.40);
  }else{
    loft(a,longSleeve?cloth:lower,[[-.211,.038,.04,s*.031,-.018],[-.167,.042,.043,s*.032,-.014],[-.092,.044,.046,s*.019],[-.045,.036,.040]]);
    loft(a,cloth,[[-.12,.050,.056,s*.022],[-.108,.053,.057,s*.022],[-.037,.058,.063,s*.011],[.014,.053,.054],[.045,.036,.034], [.052,.013,.013]],24,
      (p,a,j)=>{if(j>2){p[1]-=(guest?.03:.022)*j/5*(.5+.5*s*Math.sin(a));p[0]-=s*.014*(j-2)/3}});
    loft(e,lower,[[-.164,.031,.03,-s*.024,.085],[-.139,.035,.036,-s*.019,.065],[-.087,.041,.042,-s*.008,.033],[-.02,.041,.042],[.025,.035,.037]]);
    // Taper into the heel of the palm and turn the knuckles forward.
    // Neither the elbow joint nor the carried-food attachment is changed.
    loft(e,skin,[[-.211,.015,.014,-s*.029,.116],[-.197,.025,.024,-s*.029,.111],
      [-.181,.031,.024,-s*.027,.104],[-.163,.026,.022,-s*.025,.091],[-.154,.024,.023,-s*.023,.083]],16);
    oval(e,skin,-s*.045,-.184,.118,.013,.024,.014,-s*.42);
  }
  sew(e);sew(a);return [a,e];
}

function apron(g,accent){
  // Fitted kitchen waist apron with distinct tailored linen tone, non-overlapping team-color hem border,
  // single-piece sculpted waist sash + side tie, and clean non-overlapping patch pocket.
  // Stacking hemTrim and linen end-to-end (no concentric inner skirt behind hemTrim) eliminates all
  // z-fighting and drape-collision dark specks along the hem and belt.
  const linen='#e9e6de',pocketCol='#f4f2eb',hemTrim=shadeOf(accent,-.05),tieShade=shadeOf(accent,-.12);
  const fold=(p,a)=>{
    const w=Math.max(0,Math.min(1,(.744-p[1])/(.744-.470)));
    p[1]+=w*(.014*Math.cos(a+.35)+.006*Math.sin(2*a));
    p[2]+=w*.0045*(1+Math.cos(3*a-.55));
    p[0]-=.006*w;
  };
  // Bottom team-color hem border (tucked underside cap keeps rim normals bright & clean; zero overlap with linen)
  loft(g,hemTrim,[[.466,.140,.101],[.472,.154,.113],[.498,.151,.111],[.502,.145,.106]],32,fold);
  // Tailored linen apron skirt stacked cleanly above the hem border up into the waist sash
  loft(g,linen,[[.498,.150,.110],[.504,.150,.110],[.604,.139,.105],[.708,.125,.098],[.716,.122,.096]],32,fold);
  // Single-piece structured team waist sash with cleanly tucked top/bottom bevels (zero overlap, zero dark specks)
  loft(g,accent,[[.704,.124,.098],[.711,.137,.109],[.745,.135,.107],[.753,.124,.099]],32);
  // Sculpted side knot & two neat hanging ribbon ties
  oval(g,accent,-.121,.728,.063,.028,.025,.022);
  cord(g,accent,[[-.119,.716,.069],[-.119,.672,.081],[-.129,.612,.082]],.011);
  cord(g,tieShade,[[-.117,.716,.071],[-.097,.680,.090],[-.100,.644,.090]],.009);
  // Sculpted right-front utility patch pocket + non-overlapping team-color top binding bar
  loft(g,pocketCol,[[.574,.026,.005,.060,.109],[.580,.036,.011,.060,.111],[.646,.036,.011,.058,.108],[.648,.030,.007,.058,.106]],16);
  loft(g,accent,[[.645,.031,.008,.058,.108],[.648,.037,.012,.058,.109],[.658,.037,.012,.057,.109],[.661,.029,.006,.057,.107]],16);
}
export function chefUniform(accent,wardrobe,hemEase=false){
  const torso=joint(null),white=wardrobe?.jacket??'#fcfbf7',skin='#e5a879';
  const placketCol=shadeOf(white,.02),seamCol='#b5b1a7',collarDark='#232733',trouserCol='#252935';
  // Tailored arcade chef jacket: broader confident shoulders, clean tapered waist, structured chest.
  loft(torso,white,[[.620,.128,.093],[.668,.126,.094],[.748,.120,.095],[.858,.137,.104,0,.005],
    [.962,.156,.106,0,.005],[1.018,.151,.098,0,.003],[1.050,.124,.082],[1.078,.076,.066]],28);
  // Subtle crisp double-breasted front overlap panel (cleanly frames the two button rows)
  loft(torso,placketCol,[[.744,.070,.012,.002,.087],[.858,.072,.012,.002,.101],[.962,.072,.012,.001,.103],[1.024,.054,.011,-.004,.090]],20);
  // Continuous vertical overlap seam OUTSIDE the right button column + diagonal crossover lapel to left collar
  cord(torso,seamCol,[[.073,.748,.090],[.077,.856,.103],[.076,.960,.105],[.036,1.018,.104],[-.006,1.042,.095],[-.040,1.058,.082]],.0038);
  cord(torso,accent,[[.077,.748,.088],[.081,.856,.101],[.080,.960,.103],[.040,1.019,.102],[-.002,1.043,.093],[-.036,1.060,.081]],.0024);
  // Two crisp, bold, evenly proud columns of 3 double-breasted chef buttons
  const btnZ=[.109,.116,.117];
  for(const s of [-1,1]){
    for(let i=0;i<3;i++)oval(torso,'#1e212b',s*.040,.794+i*.076,btnZ[i],.0125,.0125,.009);
  }
  apron(torso,accent);
  // Tailored mandarin collar + solid inner neck stand seating cleanly into the helmet seal (stacked, zero overlap)
  loft(torso,white,[[1.044,.095,.080],[1.072,.087,.074],[1.084,.082,.070]],28);
  loft(torso,collarDark,[[1.082,.084,.072],[1.096,.080,.069],[1.106,.075,.065],[1.136,.069,.062]],28,
    (p,a,j)=>{if(j===0)p[1]-=.012*Math.pow(Math.max(0,Math.cos(a)),3)});
  // Preserve the campaign dress code while the player's sash stays visible.
  if(wardrobe?.piece==='uniform_bib'){
    loft(torso,wardrobe.apron,[[.749,.102,.016,0,.097],[.787,.094,.017,0,.105],[.928,.077,.015,0,.106],[.947,.068,.014,0,.103]],20);
    for(const s of [-1,1])cord(torso,wardrobe.edging,[[s*.061,.944,.107],[s*.064,1.003,.103],[s*.069,1.047,.072]],.009);
  }else if(wardrobe?.piece==='uniform_towel'){
    loft(torso,wardrobe.edging,[[.512,.047,.017,-.092,.100],[.531,.05,.018,-.094,.099],[.729,.04,.014,-.085,.092]],16);
    cord(torso,wardrobe.apron,[[-.138,.55,.103],[-.097,.551,.119],[-.052,.553,.105]],.005);
  }else if(wardrobe?.piece==='uniform_kerchief'){
    cord(torso,wardrobe.edging,[[-.073,1.032,.084],[-.034,1.002,.115],[-.012,.994,.122],[.045,1.016,.107],[.074,1.040,.081]],.009);
  }
  sew(torso);
  torso.scale.set(.85,1,.88);
  // The first chef slot (same flag as hem clearance) wears crisp white-upper sneakers; others wear dark-upper sneakers.
  const shoe=hemEase?CHEF0_SHOE:'#252a38';
  const [legL,kneeL,trouserL]=leg(null,-1,true,trouserCol,shoe,false,accent),[legR,kneeR,trouserR]=leg(null,1,true,trouserCol,shoe,false,accent);
  drape(torso,[legL,legR],null,[.68,.78],hemEase);
  const glove={accent,cuff:'#2d3342',body:'#e5e8ef'};
  const [armL,elbowL]=arm(null,-1,1.014,skin,white,'#272b36',false,false,glove),[armR,elbowR]=arm(null,1,1.014,skin,white,'#272b36',false,false,glove);
  for(const [s,a,e] of [[-1,armL,elbowL],[1,armR,elbowR]]){
    a.position.x=s*.121;
    e.position.x*=.82;
    for(const jnt of [a,e])for(const part of jnt.children){
      if(part.isMesh)part.scale.set(.82,1,.86);
    }
  }
  return {torso,legL,legR,kneeL,kneeR,trouserL,trouserR,armL,armR,elbowL,elbowR};
}

export const HEAD_R=.205;
const CAP=1.42;

// Exact spherical-normal hat seating so every hat hugs the HEAD_R glass dome at any tilt with zero gap.
// Negative X tilt rolls the hat back along the upper crown so steep mobile cameras & dash leans keep portraits clear.
const HAT_SEAT={toque:.168,headband:.144,beret:.162,crown:.168,party:.170};
const _seatPos=new T.Vector3(),_seatEuler=new T.Euler(0,0,0,'YXZ');
export function seatHatOnDome(hat,id,tiltX=null,tiltZ=null){
  const ySeat=HAT_SEAT[id]??.168;
  const rx=tiltX??(id==='headband'?-.40:id==='toque'?-.16:-.14);
  const rz=tiltZ??(id==='headband'?-.14:id==='toque'?.14:.10);
  _seatEuler.set(rx,0,rz,'YXZ');
  _seatPos.set(0,ySeat,0).applyEuler(_seatEuler);
  hat.position.copy(_seatPos);
  hat.rotation.set(rx,0,rz,'YXZ');
}

export function serviceHat(id,accent){
  const h=joint(null);
  if(id==='headband'){
    // Snug chef bandana / hachimaki hugging the upper crown (y=0 sits at ySeat=.144, sphere chord r=.1459).
    const dark=shadeOf(accent,-.11),hi=shadeOf(accent,.08);
    // Low fitted cloth crown cap hugging the top curvature of the sphere (never floats, never blocks portrait!)
    loft(h,accent,[[.016,.134,.134],[.036,.112,.112],[.052,.079,.079],[.062,.038,.038],[.066,.004,.004]],32,
      (p,a,j)=>{if(j<3)p[1]+=.0025*Math.sin(3*a+.6)});
    // Rolled bandana wrap snugly hugging the upper crown
    loft(h,dark,[[-.010,.150,.150],[-.001,.157,.157],[.015,.152,.152],[.027,.140,.140]],36,
      (p,a)=>{p[1]+=.004*Math.sin(2*a+.4)});
    loft(h,hi,[[-.003,.155,.155],[.008,.158,.158],[.020,.149,.149]],36,
      (p,a)=>{p[1]+=.004*Math.sin(2*a+.4)});
    // Crisp front piping stitch along the brow
    cord(h,'#fffbf2',[[-.076,.007,.136],[0,.011,.158],[.076,.007,.136]],.0042);
    // Tight side knot & two jaunty cloth tails trailing cleanly outside the glass
    oval(h,accent,.155,.009,-.020,.036,.029,.031);
    for(let i=0;i<2;i++){
      const tail=loft(h,i?dark:accent,[[-.095,.005,.004,.042],[-.064,.024,.010,.034],[-.032,.028,.012,.018],[.008,.018,.011]],12);
      tail.position.set(.161,.007,-.016-i*.022);
      tail.rotation.z=.78+i*.52;tail.scale.set(1.06,1.32,1);
    }
  }else{
    // Tall classic pleated chef toque (y=0 sits at ySeat=.168, sphere chord r=.1175).
    loft(h,'#e9e2d4',[[-.006,.116,.113],[.006,.120,.117],[.054,.118,.115],[.064,.122,.119]],36);
    loft(h,accent,[[.000,.121,.118],[.014,.122,.119]],36);
    loft(h,'#fffdf7',[[.054,.116,.112],[.074,.136,.129],[.110,.154,.145],[.148,.149,.141],
      [.178,.130,.123],[.194,.095,.090],[.198,.048,.045],[.195,.003,.003]],80,
      (p,a,j)=>{
        const t=j/7, groove=(.5+.5*Math.cos(10*a+.7*t+.22*Math.sin(3*a)))**3;
        const k=1-[.03,.12,.18,.18,.15,.13,.07,0][j]*groove;
        p[0]=p[0]*k-.012*t;p[2]*=k;p[1]-=.009*groove*t+.005*t*Math.cos(a);
      });
  }
  sew(h);return h;
}
function shadeOf(hex,dl){
  const c=new T.Color(hex),k={};c.getHSL(k);c.setHSL(k.h,k.s,Math.max(0,Math.min(1,k.l+dl)));return '#'+c.getHexString();
}

// Shared orthographic-UV spherical portrait cap so the profile photo fills the bubble cleanly
// in both kitchen and lobby/results views without warping.
export function createPortraitCap(faceMat){
  const R=HEAD_R*.915,p=[0,0,R],uv=[.5,.5],tri=[],rings=12,n=56;
  for(let j=1;j<=rings;j++)for(let i=0;i<n;i++){
    const a=tau*i/n,th=CAP*j/rings,s=Math.sin(th),k=s/Math.sin(CAP);
    p.push(R*s*Math.cos(a),R*s*Math.sin(a),R*Math.cos(th));uv.push(.5+k*.5*Math.cos(a),.5+k*.5*Math.sin(a));
    const at=1+(j-1)*n+i,next=1+(j-1)*n+(i+1)%n;
    if(j===1)tri.push(0,at,next);else tri.push(at-n,at,next,at-n,next,next-n);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(tri);geo.computeVertexNormals();
  const disk=mesh(new T.Group(),geo,faceMat);disk.castShadow=false;
  return disk;
}

// Unified glossy glass-bubble shell (studio-graded interior backing + clear fresnel/crescent-gleam dome
// + seated satin-metal & team-accent collar). Shared by kitchen and LobbyStage3D for full consistency.
export function createBubbleShell(parent,accent){
  const accentCol=new T.Color(accent||'#e6493a');
  // Opaque BackSide studio interior: sits strictly behind the front portrait cap so cutout and photo
  // portraits pop cleanly on both bright diner floors and dark sushi/lobby backdrops.
  const backing=mesh(parent,new T.SphereGeometry(HEAD_R*.965,32,22),new T.ShaderMaterial({
    side:T.BackSide,transparent:false,depthWrite:true,
    uniforms:{uAccent:{value:accentCol}},
    vertexShader:`varying vec3 vPos;void main(){vPos=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 uAccent;varying vec3 vPos;void main(){
      float t=clamp(vPos.y*.5+.5,0.,1.);
      vec3 bot=mix(vec3(.09,.13,.22),uAccent,.16);
      vec3 top=vec3(.17,.26,.40);
      gl_FragColor=vec4(mix(bot,top,smoothstep(.12,.88,t)),1.);}`,
  }));
  backing.castShadow=false;

  // Seated neck collar: brushed satin inner ring + sleek team-accent seal meeting the mandarin collar cleanly.
  const collar=joint(parent);
  const flange=mesh(collar,new T.CylinderGeometry(.086,.092,.016,28),std('#dce4ee',.28,.45));
  flange.position.y=-.184;flange.castShadow=false;
  const seal=mesh(collar,new T.TorusGeometry(.092,.014,10,28),std(accent||'#e6493a',.34,.18));
  seal.rotation.x=Math.PI/2;seal.position.y=-.186;seal.castShadow=false;
  sew(collar);

  // Single-draw-call glossy glass dome: crystal-clear center over portrait, luminous fresnel rim,
  // and a sleek curved crescent gleam along the upper-left glass shoulder (never obscures eyes/face).
  const glass=mesh(parent,new T.SphereGeometry(HEAD_R,40,28),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{uAccent:{value:accentCol}},
    vertexShader:`varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform vec3 uAccent;varying vec3 n,v;void main(){vec3 N=normalize(n),V=normalize(v);
      float ndv=clamp(dot(N,V),0.,1.);
      float f=1.-ndv;
      float rim=smoothstep(.58,.92,f);
      float edgeLine=smoothstep(.85,.98,f)*.42;
      float band=smoothstep(.34,.64,f)*(1.-rim)*.18;
      // Curved upper-left crescent gleam hugging the outer glass shoulder (clear of eyes/face, clearly legible)
      float front=step(.05,N.z);
      float ang=atan(N.y,-N.x);
      float crescent=front*smoothstep(.40,.64,ang)*(1.-smoothstep(1.04,1.28,ang))
        *(1.-smoothstep(.024,.074,abs(N.z-.55)));
      float spark=front*smoothstep(.16,.24,ang)*(1.-smoothstep(.28,.36,ang))
        *(1.-smoothstep(.018,.048,abs(N.z-.52)))*.88;
      // Soft lower-right team-tinted internal bounce arc
      float ang2=atan(-N.y,N.x);
      float bounceArc=front*smoothstep(.35,.70,ang2)*(1.-smoothstep(1.05,1.38,ang2))
        *(1.-smoothstep(.045,.13,abs(N.z-.46)))*.30;
      vec3 rimCol=mix(vec3(.72,.90,1.),vec3(.97,.99,1.),rim);
      vec3 bounce=mix(vec3(.92,.96,1.),uAccent,.36);
      vec3 col=mix(vec3(.42,.56,.74),rimCol,smoothstep(.36,.84,f));
      col=mix(col,vec3(.22,.32,.46),edgeLine);
      col=mix(col,bounce,bounceArc);
      float hi=clamp(crescent*.94+spark,0.,1.);
      col=mix(col,vec3(1.,.996,.985),hi);
      float alpha=max(max(rim*.88,band),clamp(crescent*.84+spark*.86+bounceArc,0.,.95));
      gl_FragColor=vec4(col,alpha);}`,
  }));
  glass.castShadow=false;
  glass.renderOrder=3;
  return {backing,collar,glass};
}

// The head is a clear glass ball. The player's picture sits just inside it and fills it;
// the glass shows as a crisp glossy shell with studio highlights and a seated team collar.
export function helmet(faceMat,accent,hat,id){
  const head=joint(null,0,1.285,.001),portrait=joint(head);
  head.rotation.order='YXZ';
  const port=joint(portrait);port.rotation.x=-.45;
  const disk=createPortraitCap(faceMat);
  port.add(disk);
  createBubbleShell(portrait,accent);
  seatHatOnDome(hat,id);
  head.add(hat);return {head,portrait,port,hat};
}

const guests=[
  ['bob','dress','#723b28','#ed8c9c','#9b364d','#cb865e',.94],
  ['wave','tee','#dd942d','#0eaf9d','#a44365','#e8b592',1.01],
  ['cap','jacket','#413140','#4a75bd','#f5b74f','#ad6b4c',1.0],
  ['bun','hoodie','#49302d','#f5a838','#ffc7a0','#bc805e',.95],
  ['pony','jacket','#af6135','#7860b8','#bedfe7','#e8af88',1.02],
  ['afro','tee','#423139','#d65c46','#f8bc51','#ad704b',.97],
];
export function marketGuest(index,vip,art,serviceLean=false){
  const [style,outfit,hairColor,main,detail,skin,height]=guests[index%guests.length];
  const [cloth,trim]=vip?['#e3a846','#fff1ae']:art?.buyers?.[index%art.buyers.length]??[main,detail];
  const body=joint(null);body.scale.setScalar(height);
  const lead=index%2?1:-1;
  const torso=joint(body,lead*.016),pants=outfit==='dress'?'#524158':index%2?'#3d4761':'#2b414c';
  const dress=outfit==='dress',hoodie=outfit==='hoodie',jacket=outfit==='jacket';
  loft(torso,cloth,[[dress?.427:.57,dress?.165:.13,dress?.124:.09],[dress?.46:.594,dress?.17:.136,dress?.12:.098],
    [.694,hoodie?.142:.111,.089],[.826,.13,.095],[.909,.139,.092,0,-.009],
    [.947,.149,.083,0,-.024],[.978,.126,.079,0,-.014],
    [1.011,.093,.070],[1.059,.065,.057,lead*.010,.005]],24,
    (p,a,j)=>{if(j>=4&&j<=6)p[1]+=lead*.015*Math.sin(a)});
  // The jersey turns up under the jaw, instead of ending on a bare neck pin.
  loft(torso,cloth,[[1.057,.066,.058,lead*.010,.005],[1.102,.057,.052,lead*.020,.011],
    [1.135,.047,.044,lead*.028,.012]]);
  if(hoodie){
    oval(torso,cloth,0,.965,-.047,.115,.073,.096);
    for(const s of [-1,1])cord(torso,ivory,[[s*.048,.98,.068],[s*.041,.938,.093],[s*.046,.873,.099]],.006);
    oval(torso,trim,0,.655,.081,.083,.036,.018);
  }else if(jacket){
    loft(torso,trim,[[.572,.134,.093],[.595,.137,.098]]);
    cord(torso,ivory,[[0,.598,.094],[0,.763,.094],[0,.903,.098],[0,.978,.065]],.006);
    oval(torso,trim,-.071,.884,.078,.03,.032,.009);
  }else{
    loft(torso,trim,[[1.052,.069,.060,lead*.008,.005],[1.060,.068,.059,lead*.010,.005],
      [1.068,.064,.056,lead*.012,.007]]);
    if(dress)loft(torso,trim,[[.678,.122,.093],[.705,.117,.091]]);
    else { // Printed sun, simple enough to read on the service line.
      oval(torso,trim,-.035,.846,.092,.043,.042,.011);
      cord(torso,ivory,[[-.098,.803,.068],[-.036,.812,.095],[.03,.805,.092],[.083,.822,.076]],.009);
    }
  }
  sew(torso);
  const [legL,kneeL]=leg(body,-1,false,dress?skin:pants,jacket?trim:ink,dress),[legR,kneeR]=leg(body,1,false,dress?skin:pants,jacket?trim:ink,dress);
  const [armL,foreL]=arm(body,-1,.946,skin,cloth,hoodie||jacket?cloth:skin,jacket||hoodie,true);
  const [armR,foreR]=arm(body,1,.946,skin,cloth,hoodie||jacket?cloth:skin,jacket||hoodie,true);
  // Let the sloping neckline run into the underside of the jaw. The shirt
  // and both sleeve caps meet in torso space; do not approximate its twist
  // with independent offsets in the body frame.
  torso.rotation.z=lead*.255;torso.rotation.y=lead*.42;
  torso.position.set(lead*.186,0,-.059);torso.updateMatrix();
  for(const [s,a] of [[-1,armL],[1,armR]]){
    a.scale.set(.81,1,.83);
    // Move only the socket: gesture rotations remain in their old frame.
    a.position.set(s*.148,.961+s*lead*.015,-.045).applyMatrix4(torso.matrix);
  }
  for(const leg of [legL,legR])leg.scale.set(.85,1,.87);
  drape(torso,[legL,legR],null,dress?[.6,.76]:[.66,.80]);
  const head=face(body,skin,hairColor,style,trim);
  head.position.set(-lead*.046,1.214,.025);head.scale.set(.96,1.015,.96);
  head.rotation.set(-.24,lead*.18,-lead*.047,'YXZ');
  // Articulate the shirt, neck and both sleeve sockets together, at the hip.
  // The legs, floor contact, root transform and the r19 socket fit stay put.
  const hips=serviceLean ? joint(body,0,.58,0) : null;
  if(hips) for(const piece of [torso,head,armL,armR]){
    piece.position.y-=hips.position.y;
    hips.add(piece);
  }
  return {body,head,legL,legR,kneeL,kneeR,armL,armR,foreL,foreR,hips};
}
