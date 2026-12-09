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

function leg(parent,s,chef,pants,shoe,dress){
  const hip=chef?.609:.569,shin=hip*.47;
  const g=joint(parent,s*(chef?.070:.079),hip,s*(chef?.026:.014));
  const knee=joint(g,s*.008,-hip+shin,.011);
  // The top ring tucks in under the hip: it never shows below the hem, and a
  // full-width cap rolled through a coat or shirt side whenever the leg turned.
  const thigh=loft(g,pants,[[-hip+shin-.037,.046,.048,s*.008,.011],[-hip+shin+.033,.051,.052,s*.008,.011],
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
  // r28 chefs: the trousers taper to a narrow cuff above the shoe, and the shoe collar closes round it (no opening).
  loft(knee,pants,chef?[[-shin+.088,.029,.032,0,-.009],[-shin+.119,.033,.036,0,-.012],[-.136,.037,.040,0,-.008],[-.095,.045,.048,0,-.004],[-.055,.053,.054],[.025,.047,.049]]
    :[[-shin+.088,.036,.041,0,-.009],[-shin+.119,.041,.044,0,-.012],[-.136,.048,.052,0,-.008],[-.055,.053,.054],[.025,.047,.049]]);
  const foot=joint(knee,0,-shin,0);foot.rotation.y=s*.10;
  loft(foot,rubber,[[.005,.052,.114,0,.042],[.01,.062,.12,0,.041],[.032,.063,.124,0,.042],[.04,.059,.12,0,.042]]);
  loft(foot,shoe,chef?[[.035,.061,.119,0,.041],[.054,.062,.117,0,.043],[.074,.057,.095,0,.025],[.10,.048,.066,0,.005],[.126,.035,.039,0,-.011]]
    :[[.035,.061,.119,0,.041],[.054,.062,.117,0,.043],[.074,.057,.095,0,.025],[.10,.048,.066,0,.005],[.126,.045,.05,0,-.011]]);
  oval(foot,ivory,0,.054,.123,.054,.027,.045);
  if(chef)for(let k=0;k<3;k++)cord(foot,ivory,[[-.035,.094+k*.011,.077-k*.019],[0,.105+k*.01,.077-k*.019],[.034,.095+k*.011,.075-k*.019]],.0055);
  for(const side of [-1,1])cord(foot,rubber,[[side*.051,.078,-.016],[side*.055,.066,.024],[side*.058,.065,.057]],.006);
  if(dress)loft(foot,ivory,[[.108,.041,.045,0,-.009],[.149,.041,.046,0,-.009]]);
  sew(foot);sew(knee);if(!chef)sew(g);
  else {
    // Tailor the skins, not the joint transforms: ankles still level in
    // world space and the knee morphs keep their original local frame.
    thigh.scale.set(.82,1,.86);
    for(const part of knee.children)if(part.isMesh)part.scale.set(.80,1,.84);
    for(const part of foot.children)if(part.isMesh)part.scale.set(.77,.93,.85);
  }
  return [g,knee,thigh];
}

function arm(body,s,y,skin,cloth,lower,longSleeve,guest=false){
  const a=joint(body,s*.133,y-.016,-.004),e=joint(a,s*.031,-.192,-.018);
  loft(a,longSleeve?cloth:lower,[[-.211,.038,.04,s*.031,-.018],[-.167,.042,.043,s*.032,-.014],[-.092,.044,.046,s*.019],[-.045,.036,.040]]);
  loft(a,cloth,[[-.12,.050,.056,s*.022],[-.108,.053,.057,s*.022],[-.037,.058,.063,s*.011],[.014,.053,.054],[.045,.036,.034], [.052,.013,.013]],24,
    (p,a,j)=>{if(j>2){p[1]-=(guest?.03:.022)*j/5*(.5+.5*s*Math.sin(a));p[0]-=s*.014*(j-2)/3}});
  loft(e,lower,[[-.164,.031,.03,-s*.024,.085],[-.139,.035,.036,-s*.019,.065],[-.087,.041,.042,-s*.008,.033],[-.02,.041,.042],[.025,.035,.037]]);
  // Taper into the heel of the palm and turn the knuckles forward.
  // Neither the elbow joint nor the carried-food attachment is changed.
  loft(e,skin,[[-.211,.015,.014,-s*.029,.116],[-.197,.025,.024,-s*.029,.111],
    [-.181,.031,.024,-s*.027,.104],[-.163,.026,.022,-s*.025,.091],[-.154,.024,.023,-s*.023,.083]],16);
  oval(e,skin,-s*.045,-.184,.118,.013,.024,.014,-s*.42);
  sew(e);sew(a);return [a,e];
}

function apron(g,accent){
  // Partial wrap; the trailing corners dip, and two shallow cloth folds
  // react to key light rather than being painted lines on a cylinder. The folds
  // stand out from the cloth line instead of cutting in: a valley pressed into
  // the trouser leg and let it show through as dark specks.
  loft(g,'#f8f4e9',[[.464,.172,.119],[.48,.171,.119],[.606,.153,.117],[.721,.125,.099],[.745,.122,.095]],32,
    (p,a,j)=>{const w=(4-j)/4;p[1]+=w*(.022*Math.cos(a+.4)+.011*Math.sin(2*a));p[2]+=(j<3?.0065*w:0)*(1+Math.cos(3*a-.66));p[0]-=.012*w});
  // Turned hem: a rolled, slightly shaded edge that follows the dipping corners.
  loft(g,'#e2d9c6',[[.452,.171,.119],[.461,.179,.125],[.474,.178,.124],[.483,.172,.12]],32,
    (p,a)=>{p[1]+=.022*Math.cos(a+.4)+.011*Math.sin(2*a);p[2]+=.0065+.007*Math.cos(5*a)});
  loft(g,accent,[[.708,.131,.104],[.714,.134,.106],[.741,.132,.105],[.748,.127,.102]]);
  oval(g,accent,-.115,.726,.059,.029,.025,.022);
  cord(g,accent,[[-.113,.716,.065],[-.112,.675,.077],[-.124,.615,.078]],.011);
  cord(g,accent,[[-.113,.716,.068],[-.094,.682,.087],[-.096,.648,.087]],.009);
  cord(g,'#dcd4c5',[[.033,.658,.118],[.032,.602,.121],[.056,.59,.116],[.089,.606,.104],[.087,.656,.102]],.0037);
}
export function chefUniform(accent,wardrobe,hemEase=false){
  const torso=joint(null),white=wardrobe?.jacket??'#fffaf0',skin='#e5a879';
  loft(torso,white,[[.605,.132,.091],[.652,.135,.096],[.747,.119,.096],[.863,.128,.106],
    [.967,.148,.106],[1.021,.144,.099],[1.05,.12,.08],[1.076,.066,.061]]);
  // Jacket hem and a double-breasted front seam.
  loft(torso,'#e9e1d0',[[.597,.132,.092],[.606,.139,.098],[.62,.139,.098],[.63,.134,.094]]);
  cord(torso,'#c7c1b6',[[.031,.75,.097],[.044,.824,.107],[.045,.935,.103],[.010,1.023,.099]],.006);
  // Pressed overlap and piping follow the jacket, not an enlarged hem.
  cord(torso,'#f4eee0',[[.043,.751,.096],[.054,.834,.103],[.055,.934,.101],[.019,1.024,.096]],.004);
  apron(torso,accent);
  // A narrow jacket stand continues under the dome when the lobby pose
  // turns the torso away. It fills the joint, not the outside silhouette.
  loft(torso,white,[[1.045,.085,.067],[1.072,.073,.062],[1.114,.060,.054]]);
  loft(torso,ink,[[1.051,.092,.078],[1.066,.086,.073],[1.093,.065,.061]],28,
    (p,a,j)=>{if(j===0)p[1]-=.025*Math.pow(Math.max(0,Math.cos(a+.14)),3)});
  oval(torso,ink,-.009,1.028,.087,.016,.016,.012);
  loft(torso,ink,[[1.001,.003,.004,.007,.100],[1.010,.012,.008,.002,.099],[1.027,.012,.008,-.009,.088]],12);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++)oval(torso,ink,s*.045,.79+i*.073,.097+i*.001,.012,.012,.009);
  }
  cord(torso,'#aba9a6',[[.072,.751,.084],[.075,.849,.091],[.077,.939,.093],[.026,1.012,.092]],.0038);
  // Preserve the campaign dress code while the player's sash stays visible.
  if(wardrobe?.piece==='uniform_bib'){
    loft(torso,wardrobe.apron,[[.749,.102,.016,0,.088],[.787,.094,.017,0,.096],[.928,.077,.015,0,.096],[.947,.068,.014,0,.093]],20);
    for(const s of [-1,1])cord(torso,wardrobe.edging,[[s*.061,.944,.097],[s*.064,1.003,.094],[s*.069,1.047,.065]],.009);
  }else if(wardrobe?.piece==='uniform_towel'){
    loft(torso,wardrobe.edging,[[.512,.047,.017,-.092,.093],[.531,.05,.018,-.094,.092],[.729,.04,.014,-.085,.085]],16);
    cord(torso,wardrobe.apron,[[-.138,.55,.096],[-.097,.551,.112],[-.052,.553,.098]],.005);
  }else if(wardrobe?.piece==='uniform_kerchief'){
    cord(torso,wardrobe.edging,[[-.073,1.023,.081],[-.034,.993,.112],[-.012,.985,.12],[.045,1.008,.104],[.074,1.033,.077]],.009);
  }
  sew(torso);
  torso.scale.set(.82,1,.87);
  // r27: the first chef slot (the same flag as its hem clearance) wears white shoe uppers, as the reference's lead
  // chef does; every other figure keeps the dark pair.
  const shoe=hemEase?CHEF0_SHOE:ink;
  const [legL,kneeL,trouserL]=leg(null,-1,true,'#26262e',shoe),[legR,kneeR,trouserR]=leg(null,1,true,'#26262e',shoe);
  drape(torso,[legL,legR],null,[.68,.78],hemEase);
  const [armL,elbowL]=arm(null,-1,1.013,skin,white,ink,false),[armR,elbowR]=arm(null,1,1.013,skin,white,ink,false);
  for(const [s,a,e] of [[-1,armL,elbowL],[1,armR,elbowR]]){
    a.position.x=s*.115;a.position.y+=s*.009;
    e.position.x*=.79;
    for(const joint of [a,e])for(const part of joint.children){
      if(part.isMesh)part.scale.set(.79,1,.85);
    }
  }
  return {torso,legL,legR,kneeL,kneeR,trouserL,trouserR,armL,armR,elbowL,elbowR};
}

export function serviceHat(id,accent){
  const h=joint(null);
  if(id==='headband'){
    // A tied bandana: rolled band round the crown, a low cloth dome, side knot and two tails.
    const dark=shadeOf(accent,-.09);
    loft(h,accent,[[.03,.128,.128],[.062,.112,.112],[.086,.074,.074],[.094,.03,.03],[.095,.003,.003]],28,
      (p,a,j)=>{p[1]+=.006*Math.sin(3*a+.8)*(j<3?1:0)});
    loft(h,dark,[[-.012,.139,.139],[-.004,.146,.146],[.02,.146,.146],[.04,.136,.136],[.047,.124,.124]],32,
      (p,a)=>{p[1]+=.008*Math.sin(2*a+.5)});
    oval(h,accent,.15,.016,-.03,.054,.04,.044);
    for(let i=0;i<2;i++){
      const tail=loft(h,i?dark:accent,[[-.1,.005,.004,.05],[-.07,.026,.011,.04],[-.036,.032,.013,.022],[.01,.02,.012]],12);
      tail.position.set(.154,.012,-.025-i*.024);
      tail.rotation.z=.72+i*.55;tail.scale.set(1.17,1.56,1);
    }
  }else{
    // A folded cuff supporting a gathered linen crown. Pleat valleys start
    // at the cuff, open at the shoulder, and turn inward across the top.
    loft(h,'#e4dccd',[[0,.092,.087],[.008,.1,.094],[.049,.099,.095],[.057,.104,.099]],36);
    loft(h,'#fffcf0',[[.049,.097,.092],[.064,.113,.104],[.093,.132,.12],[.127,.129,.119],
      [.149,.113,.105],[.159,.083,.078],[.159,.042,.039],[.154,.002,.002]],80,
      (p,a,j)=>{
        const t=j/7, groove=(.5+.5*Math.cos(10*a+.75*t+.24*Math.sin(3*a)))**3;
        const k=1-[.04,.13,.19,.19,.16,.14,.08,0][j]*groove;
        p[0]=p[0]*k-.013*t;p[2]*=k;p[1]-=.009*groove*t+.006*t*Math.cos(a);
      });
  }
  sew(h);return h;
}
function shadeOf(hex,dl){
  const c=new T.Color(hex),k={};c.getHSL(k);c.setHSL(k.h,k.s,Math.max(0,Math.min(1,k.l+dl)));return '#'+c.getHexString();
}

// The head is a clear glass ball. The player's picture sits just inside it and fills it;
// the glass only shows as a thin pale edge, a slim collar and one sharp highlight.
const HEAD_R=.205, CAP=1.44;
export function helmet(faceMat,accent,hat,id){
  const head=joint(null,0,1.285,.001),portrait=joint(head);
  head.rotation.order='YXZ';
  const port=joint(portrait);port.rotation.x=-.5;
  // Orthographic UVs: seen from the front the photo keeps its circular crop while it
  // rolls away with the ball in profile.
  const R=HEAD_R*.925,p=[0,0,R],uv=[.5,.5],tri=[],rings=12,n=56;
  for(let j=1;j<=rings;j++)for(let i=0;i<n;i++){
    const a=tau*i/n,th=CAP*j/rings,s=Math.sin(th),k=s/Math.sin(CAP);
    p.push(R*s*Math.cos(a),R*s*Math.sin(a),R*Math.cos(th));uv.push(.5+k*.5*Math.cos(a),.5+k*.5*Math.sin(a));
    const at=1+(j-1)*n+i,next=1+(j-1)*n+(i+1)%n;
    if(j===1)tri.push(0,at,next);else tri.push(at-n,at,next,at-n,next,next-n);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(tri);geo.computeVertexNormals();
  const disk=mesh(port,geo,faceMat);disk.castShadow=false;
  // Slim pale collar where the ball meets the jacket.
  const neck=mesh(portrait,new T.CylinderGeometry(.070,.078,.018,28),std('#eef2f6',.22,.35));neck.position.y=-.2;
  // The glass itself: clear in the middle, a thin pale line at the edge, one sharp highlight.
  const glass=mesh(portrait,new T.SphereGeometry(HEAD_R,40,28),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec3 n,v;void main(){vec3 N=normalize(n),V=normalize(v);
      float f=1.-max(dot(N,V),0.);
      // About two pixels of pale edge at play size, with a faint cool band just inside it so the
      // ball still has an outline on a pale floor. The middle stays perfectly clear.
      float edge=smoothstep(.55,.9,f);
      float band=smoothstep(.22,.55,f)*(1.-edge)*.36;
      float spec=smoothstep(.2,.5,pow(max(dot(reflect(-normalize(vec3(-.5,.72,.48)),N),V),0.),52.));
      vec3 col=mix(mix(vec3(.46,.56,.72),vec3(.95,.97,1.),edge),vec3(1.,.99,.96),spec);
      gl_FragColor=vec4(col,max(max(edge*.96,band),spec));}`,
  }));
  glass.renderOrder=3;
  if(id==='headband'){hat.position.set(.013,.143,-.033);hat.rotation.set(-.36,0,-.20);hat.scale.set(1.11,.96,1.09)}
  // A toque sits on the crown of the glass, not behind it.
  else{hat.position.set(id==='toque'?-.016:0,id==='toque'?.193:.186,id==='toque'?-.03:-.072);hat.rotation.z=id==='toque'?.16:.09;if(id==='toque')hat.rotation.x=-.12}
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
