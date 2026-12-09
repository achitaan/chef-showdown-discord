import * as THREE from 'three';
import { box, rbox, cyl, put, lathe, rod, ball, torus, paint } from './KitchenParts.js';
import { bakeGroup } from './RenderUtils.js';
import { cloneKitModel, tintPilotMaterials } from './PilotModels.js';
import { blobShadow } from './RoomParts.js';

// The first two sets are existing service rooms; the last two get their own architecture.
export const SHOWDOWN_ROOMS = {
  sd_burger: { restaurant: 'burger_diner', ref: 1 },
  sd_sushi: { restaurant: 'sushi_bar', ref: 5 },
  sd_happy: { restaurant: 'gelato_parlor', ref: 1, counter: ['#26595a', '#c7aba0'] },
  sd_waffle: { restaurant: 'waffle_bistro', ref: 1, counter: ['#476158', '#d7a363'] },
};

const prints = new Map();
function print(name, w, h, draw) {
  if (!prints.has(name)) {
    const c = document.createElement('canvas'); c.width=w; c.height=h;
    draw(c.getContext('2d'),w,h);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    prints.set(name,texture);
  }
  return prints.get(name);
}
function polygon(c,color,points) {
  c.fillStyle=color; c.beginPath(); points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y)); c.closePath(); c.fill();
}
function floors(lodge,inside) {
  return print(`floor-${lodge}-${inside}`,256,256,(c,w,h)=>{
    let seed=73;
    const rnd=()=>((seed=seed*48271%2147483647)/2147483647);
    if(lodge && !inside) {
      const timber=['#b38362','#bd9070','#aa795a','#b58867','#c19673'];
      for(let col=0;col<4;col++) {
        const x=col*64;
        c.fillStyle=timber[col];c.fillRect(x,0,64,256);
        for(let i=0;i<90;i++){
          const px=x+rnd()*63,py=rnd()*256;
          c.strokeStyle=i%3?'#72483631':'#ead3a83b';c.lineWidth=rnd()*1.7+.5;
          c.beginPath();c.moveTo(px,py);c.quadraticCurveTo(px+2,py+11,px,py+24);c.stroke();
        }
        c.fillStyle='#6c4e40';c.fillRect(x,0,2,h);c.fillRect(x,(col*77+20)%h,64,2);
      }
    } else {
      const base=inside?(lodge?'#c9c5b1':'#b9cdc3'):'#5e8b81', alt=inside?(lodge?'#d3d0bd':'#c3d5cb'):'#71988a';
      c.fillStyle=base;c.fillRect(0,0,w,h);c.fillStyle=alt;c.fillRect(0,0,128,128);c.fillRect(128,128,128,128);
      for(let i=0;i<700;i++){
        const x=rnd()*w,y=rnd()*h,r=rnd()*2+.65;
        polygon(c,i%2?'#fff4da41':'#294d4933',[[x,y],[x+r*1.8,y+r*.5],[x+r*.4,y+r*1.4]]);
      }
      for(const n of [0,128]) {c.fillStyle=inside?'#879992':'#c1a878';c.fillRect(n,0,1.5,h);c.fillRect(0,n,w,1.5);}
    }
  });
}
const landscape=()=>print('lodge-window',768,256,(c,w,h)=>{
  const sky=c.createLinearGradient(0,0,0,h); sky.addColorStop(0,'#5487ae');sky.addColorStop(1,'#efefd4');c.fillStyle=sky;c.fillRect(0,0,w,h);
  c.fillStyle='#fff5d7';c.beginPath();c.arc(543,54,23,0,2*Math.PI);c.fill();
  for(const [x,y,span] of [[70,94,180],[317,27,218],[512,79,185],[707,41,190]]) {
    polygon(c,'#7691a3',[[x-span,217],[x,y],[x+span,217]]);
    polygon(c,'#e7f5f3',[[x-span*.55,217-(217-y)*.45],[x,y],[x+span*.53,y+(217-y)*.53],[x+21,y+38],[x+5,y+61],[x-11,y+41]]);
  }
  polygon(c,'#dae8e3',[[0,173],[122,158],[256,197],[510,163],[687,177],[768,157],[768,h],[0,h]]);
  for(let i=0;i<36;i++){
    const x=(i*107)%w, y=181+(i*37)%48, size=18+(i*19)%49;
    for(let j=0;j<3;j++){const yy=y-size+j*size*.22,half=size*(.14+j*.055);
      polygon(c,i%3?'#436f72':'#69928d',[[x,yy],[x-half,yy+size*.53],[x+half,yy+size*.53]]);
      polygon(c,'#d5eeed',[[x,yy],[x-half*.7,yy+size*.34],[x+half*.33,yy+size*.18]]);
    }
  }
  for(let i=0;i<380;i++){c.fillStyle='#f5ffffaa';c.fillRect((i*71)%w,(i*i*29)%h,1+i%3,1+i%3);}
});
const label=(lodge)=>print(lodge?'chalet-lettering':'lounge-lettering',768,184,(c,w,h)=>{
  const bg=lodge?'#374e48':'#265052',ink=lodge?'#f1d3a0':'#fadb9d';
  c.fillStyle=bg;c.fillRect(0,0,w,h);c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(12,11,w-24,h-22);
  c.fillStyle=ink;c.textAlign='center';c.font='600 23px Georgia';c.fillText(lodge?'A L P I N E   K I T C H E N':'S O D A   •   C O F F E E   •   F I Z Z',w/2,57);
  c.font='bold 73px Georgia';c.fillText(lodge?'Waffle Lodge':'Happy Hour',w/2,138);
  for(const x of [57,w-57])polygon(c,ink,[[x,71],[x+10,91],[x,111],[x-10,91]]);
});
const poster=(lodge)=>print(lodge?'ski-poster':'soda-poster',192,288,(c,w,h)=>{
  c.fillStyle=lodge?'#d8d0aa':'#e8c998';c.fillRect(0,0,w,h);
  c.strokeStyle='#7b6a52';c.lineWidth=3;c.strokeRect(9,9,w-18,h-18);
  c.fillStyle=lodge?'#d09b65':'#d98c71';c.beginPath();c.arc(97,105,59,0,2*Math.PI);c.fill();
  if(lodge){
    polygon(c,'#678780',[[11,179],[67,89],[118,169],[148,121],[181,174],[181,199],[11,199]]);
    polygon(c,'#faf0d6',[[46,122],[67,89],[87,120],[71,112],[62,119],[59,113]]);
    polygon(c,'#435953',[[10,197],[85,144],[165,181],[182,164],[182,204],[10,204]]);
  }else{
    polygon(c,'#537a70',[[61,94],[133,94],[122,167],[102,179],[102,195],[124,199],[124,203],[73,203],[73,199],[91,195],[91,178],[71,166]]);
    c.strokeStyle='#805445';c.lineWidth=5;c.beginPath();c.moveTo(101,121);c.lineTo(119,56);c.lineTo(140,47);c.stroke();
    c.fillStyle='#f4df95';c.beginPath();c.arc(64,95,19,0,2*Math.PI);c.fill();
  }
  c.fillStyle='#354f48';c.textAlign='center';c.font='bold 25px Georgia';c.fillText(lodge?'NORTH PASS':'CITRUS FIZZ',w/2,241);
  c.font='13px Georgia';c.fillText(lodge?'WINTER TRAILS':'HOUSE SPECIAL',w/2,263);
});

function mapped(group,texture,w,h,x,y,z,floor=false,repeatX=1,repeatY=1) {
  const g=new THREE.PlaneGeometry(w,h),uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*repeatX,uv.getY(i)*repeatY);
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:texture,roughness:.78}));
  put(m,x,y,z,floor?-Math.PI/2:0);m.receiveShadow=true;group.add(m);return m;
}

export function createShowdownRoom(mapKey,W,H) {
  const lodge=mapKey==='sd_waffle', group=new THREE.Group(),set=new THREE.Group(), C=W/2;
  group.name=lodge?'Waffle Lodge':'Happy Hour';group.add(set);
  const timber='#775644', dark=lodge?'#3d4541':'#264545', brass='#c49a62';
  const B=(x,y,z,w,h,d,c,r=.045)=>{const o=put(r?rbox(w,h,d,c,r,.62,1):box(w,h,d,c),x,y,z);set.add(o);return o;};
  const Y=(x,y,z,rt,rb,h,c,n=24)=>{const o=put(cyl(rt,rb,h,c,n),x,y,z);set.add(o);return o;};
  const badge=(tex,x,y,z,w,h)=>mapped(group,tex,w,h,x,y,z);
  const kit=(name,x,y,z,yaw,scale,tints)=>{
    const obj=cloneKitModel(name);if(!obj)return;
    tintPilotMaterials(obj,tints||{});put(obj,x,y,z,0,yaw);obj.scale.setScalar(scale);set.add(obj);
  };
  function shadow(x,z,w,d,strength=.33) {
    const s=blobShadow(w,d,strength,'#30231f');s.position.set(x,.031,z);group.add(s);
  }
  function carpet(x,z,w,d) {
    const base=lodge?'#9b4e42':'#476e6c',border=lodge?'#e3bf8e':'#b9a57d';
    B(x,.015,z,w,.022,d,base,.016);
    for(const side of [-1,1]){
      B(x+side*(w*.5-.12),.030,z,.055,.006,d-.16,border,0);
      B(x,.030,z+side*(d*.5-.14),w-.18,.006,.052,border,0);
      for(let k=-2;k<=2;k++){
        const o=B(x+k*w*.139,.032,z+side*(d*.5-.33),.13,.006,.13,border,0);o.rotation.y=.785;
      }
    }
  }
  mapped(group,floors(lodge,false),W+52,H+35,C,-.021,H/2+1,true,(W+52)/3.4,(H+35)/3.4);
  const kitchenFloor=mapped(group,floors(lodge,true),W,H,C,.003,H/2,true,W/1.55,H/1.55);
  carpet(C,H/2,2.15,3.45);
  const back=-4.45;
  B(C,2.05,back-.26,W+49,4.2,.43,lodge?timber:'#2e5754',0);
  if(lodge){
    for(let i=0;i<11;i++){
      const log=Y(C,.21+i*.395,back,.235,.235,W+46,['#926749','#a07452','#986d4f'][i%3],12);log.rotation.z=Math.PI/2;
    }
    // Stone chimney with a recessed firebox, an iron grate and split logs.
    const x=C-4.97;
    B(x,1.82,back+.19,2.8,3.64,.69,'#756b61');
    for(let j=0;j<7;j++) for(let k=0;k<3;k++){
      if(j<3&&k===1)continue;
      B(x+(k-1)*.89+(j%2)*.07,j*.455+.26,back+.56,.85,.43,.20,['#a29989','#918b80','#b2a18a'][(k+2*j)%3],.07);
    }
    B(x,.77,back+.66,1.58,1.49,.15,'#3c302c',.14);
    B(x,.12,back+.85,2.36,.24,.85,'#9b8972',.07);
    B(x,1.63,back+.59,3.13,.22,.67,'#674630',.06);
    for(const dx of [-.34,0,.32]){
      const f=lathe([[0,0],[.13,.02],[.20,.14],[.18,.29],[.11,.43],[.055,.56],[.016,.66],[0,.72]],paint('#ffab42',.62,0,'#ff681a',.48),12);
      put(f,x+dx,.30,back+.81,0,0,dx*.7);f.scale.y=dx===0?1.18:.85;set.add(f);
      const core=Y(x+dx,.50,back+.90,0,.115,.34,paint('#ffdb75',.6,0,'#ffac38',.8),8);core.rotation.z=-dx;
    }
    for(const dx of [-.32,.32]){const l=Y(x+dx,.37,back+.95,.11,.115,.73,timber,10);l.rotation.z=1.35;}
    // Glazed panorama with actual muntins and a snow-covered outer sill.
    const wx=C+2.43,wy=2.12,ww=6.3,wh=1.94;
    B(wx,wy,back+.18,ww+.33,wh+.33,.38,'#594738');
    badge(landscape(),wx,wy,back+.385,ww,wh);
    for(const dx of [-ww/2,-ww/6,ww/6,ww/2])B(wx+dx,wy,back+.42,.085,wh+.14,.12,'#e4cda7',.02);
    for(const dy of [-wh*.51,.13,wh*.51])B(wx,wy+dy,back+.44,ww+.16,.072,.12,'#e4cda7',.02);
    B(wx,wy-wh*.5-.09,back+.38,ww+.48,.14,.43,'#d9e7e6');
    badge(label(true),x,2.42,back+.69,2.65,.69);
    // Snowbank and firs beyond the eaves; visible especially in the steep portrait view.
    B(C,.045,back-8,W+48,.15,15.6,'#d6e6e8',.06);
    for(let i=0;i<14;i++){
      const tx=C-13+i*2.11, tz=back-2.55-(i*7%5)*.83, h=1.7+(i%4)*.26;
      Y(tx,.38,tz,.12,.15,.78,'#765944',9);
      for(let j=0;j<3;j++){
        const top=.76*h+j*.27*h,r=(.37-j*.045)*h;
        Y(tx,top-.31*h,tz,.018,r,.62*h,j%2?'#50776d':'#44685f',10);
        Y(tx,top-.205*h+.022,tz,.014,r*.72,.42*h,'#ecf3ee',10);
      }
    }
    // A pair of bent-tip skis and crossed poles left on a peg at the hearth.
    for(const [s,col] of [[-1,'#a55c4e'],[1,'#7d9486']]){
      const ski=new THREE.Group();put(ski,x-2.32+s*.13,.045,back+.43,0,0,s*.14);set.add(ski);
      ski.add(put(rbox(.14,1.88,.072,col,.036),0,.96,0),put(rbox(.137,.28,.086,col,.038),0,1.97,.053,.30),
        put(rbox(.124,.16,.105,'#473e39',.025),0,.80,.066),put(box(.136,.059,.010,'#e3c8a2'),0,1.65,.044));
    }
    const px=C+7.14;
    B(px,2.17,back+.26,1.36,1.86,.16,'#604b39');badge(poster(true),px,2.17,back+.346,1.20,1.7);
    for(let j=0;j<3;j++)for(let k=0;k<3-j;k++){
      const l=Y(px+(k-1+j*.5)*.43,.246+j*.35,back+.49,.215,.201,.72,['#816448','#8d7354'][k%2],12);l.rotation.x=Math.PI/2;
      const face=Y(l.position.x,l.position.y,back+.864,.163,.163,.025,'#c8a777',12);face.rotation.x=Math.PI/2;
    }
  } else {
    // Bottle niches have their own back panel, plinth, brass shelf lips and fluted dividers.
    const colors=['#be8050','#75aca0','#be716d','#d2ad5c','#839fb2','#98b57e'];
    for(let n=-2;n<=2;n++){
      const x=C+n*3.83;
      B(x,1.77,back+.08,3.65,2.72,.30,'#8c6952');
      B(x,1.85,back+.25,3.38,2.43,.10,'#233f40');
      for(let k=0;k<2;k++){
        const y=1.07+k*.92;
        B(x,y,back+.44,3.52,.108,.40,'#9d7957');B(x,y+.011,back+.67,3.54,.045,.035,brass,.01);
        if((n===0&&k===1)||(n===2&&k===1))continue;
        for(let i=0;i<7;i++){
          const xx=x+(i-3)*.445, mult=.55+((i*i+k*5+n+3)%5)*.165, z=back+.43;
          const bottle=lathe([[0,0],[.12,0],[.135,.055],[.13,.32],[.11,.39],[.057,.435],[.049,.58],[.059,.60],[.059,.633],[0,.633]],colors[(i+2*k+2*n+6)%6],14,.32);
          put(bottle,xx,y+.058,z);bottle.scale.y=mult;set.add(bottle);
          Y(xx,y+.058+.228*mult,z,.136,.136,.12*mult,'#ecdfbd',14);Y(xx,y+.058+.64*mult,z,.055,.055,.045,brass,12);
        }
      }
    }
    B(C+7.68,2.33,back+.48,1.13,1.54,.09,brass);badge(poster(false),C+7.68,2.33,back+.53,.99,1.40);
    B(C,3.46,back+.43,4.62,1.11,.27,'#bb955a');
    badge(label(false),C,3.46,back+.572,4.50,1.02);
    for(const x of [C-6.0,C+6.0]){
      B(x,2.9,back+.51,.12,1.52,.19,brass);
      set.add(put(lathe([[0,0],[.34,0],[.36,.035],[.21,.34],[.09,.39],[0,.39]],paint('#f9d195',.5,0,'#ffc87a',.25),22),x,2.39,back+.66));
    }
    // Palm leaves are pinched down the midrib, curved along their length
    // and individually fanned. Two planters mark the ends of the back bar.
    for(const sx of [C-8.7,C+9.2]){
      const z=back+1.34;
      Y(sx,.36,z,.34,.25,.68,'#a47560',20);Y(sx,.69,z,.36,.35,.082,brass,20);
      Y(sx,.73,z,.312,.312,.025,'#554338',20);
      for(let i=0;i<11;i++){
        const a=i*2.399,h=1.08+(i%3)*.22,reach=.43+(i%4)*.10;
        const vertices=[],ix=[];
        for(let n=0;n<8;n++){
          const t=n/7, d=reach*t*t, half=.109*Math.sin(Math.PI*t),y=.73+h*(1.64*t-.64*t*t);
          for(const side of [-1,0,1])vertices.push(sx+Math.sin(a)*d+Math.cos(a)*side*half,y+(side===0?.035*Math.sin(Math.PI*t):0),z+Math.cos(a)*d-Math.sin(a)*side*half);
          if(n<7)for(let k=0;k<2;k++){const j=3*n+k;ix.push(j,j+1,j+3,j+1,j+4,j+3);}
        }
        const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(ix);geo.computeVertexNormals();
        set.add(new THREE.Mesh(geo,paint(i%2?'#558267':'#78a17b',.66,0,null,1,THREE.DoubleSide)));
      }
    }
  }
  function table(x,z,angle,idx){
    shadow(x,z,3.45,3.9);carpet(x,z,3.62,3.63);
    if(lodge){
      kit('lowtable',x,.08,z,angle,1.09);
      for(const dz of [-1.20,1.20])for(const dx of [-.55,.55])kit('cushion',x+dx,.055,z+dz,0,1.06,{'cushion':'#57776b','cushion-dark':'#354e42'});
    } else {
      for(const dz of [-1.12,1.12]) kit('bench',x,.04,z+dz,dz>0?Math.PI:0,1.17,
        {seat:'#95606c','seat-light':'#b97f86','seat-deep':'#764b56',stripe:'#e5b68f'});
      kit('pedestal',x,.04,z,0,1);kit('tabletop',x,.74,z,Math.PI/2,1.05,{'table-top':'#aa8267','table-rim':'#c19c72'});
    }
    const y=lodge?.63:.893;
    // A narrow woven table runner, coffee saucers and handwritten menus
    // give each seating bay its own silhouette without competing with appliances.
    B(x,y+.012,z,lodge?.57:.43,.016,lodge?1.46:.96,lodge?'#8e5044':'#38645f',0);
    for(const sign of [-1,1])B(x+sign*(lodge?.218:.146),y+.023,z,.035,.006,lodge?1.44:.94,'#ddc398',0);
    Y(x,y+.025,z,.145,.18,.05,brass);
    Y(x,y+.18,z,.12,.14,.30,paint('#ffdea0',.5,0,'#ffc86a',.4));
    Y(x,y+.345,z,.147,.14,.03,brass);
    for(const dx of [-.64,.64]){
      Y(x+dx,y+.067,z+.11,.078,.062,.124,lodge?'#66897c':'#dac3a9',16);
      Y(x+dx,y+.135,z+.11,.065,.066,.009,'#624435',16);
      Y(x+dx,y+.018,z+.11,.138,.12,.020,'#fae8c9',18);
      set.add(put(torus(.04,.012,lodge?'#66897c':'#dac3a9'),x+dx+.075,y+.084,z+.11,Math.PI/2));
    }
    if(idx%2){
      B(x-.42,y+.16,z-.16,.32,.32,.042,dark,.025).rotation.x=-.12;
      for(let i=0;i<3;i++)B(x-.42,y+.21-i*.053,z-.13,.22-i*.036,.015,.009,'#d7bd91',0);
    }else{
      Y(x+.39,y+.04,z-.17,.16,.145,.042,'#efe4c9',16);
      for(let k=0;k<2;k++)B(x+.35+k*.07,y+.079,z-.17,.082,.053,.16,lodge?'#c5844b':'#d19784',.016);
    }
  }
  for(const x of [-3.50,W+3.50]){
    for(const [idx,z] of [.08,H*.59,H+2.4].entries())table(x,z,0,idx+(x<0?0:1));
    if(!lodge)for(const z of [1.76,3.47,H-.67]){
      const sx=x<0?-1.22:W+1.22;
      shadow(sx,z,.9,.88);kit('stool',sx,0,z,0,1.30,{stool:'#cf906d','stool-deep':'#956552'});
    }
  }
  bakeGroup(set,{receiveShadow:true});
  const lamps=lodge?[{x:C-4.97,y:.89,z:back+1.44,color:'#ff9e4d',power:12,distance:5},
    {x:C+2.5,y:2.6,z:back+.77,color:'#c2e6fb',power:8,distance:6}]:
    [-1,1].map(s=>({x:C+s*5.15,y:2.51,z:back+1.2,color:'#ffba70',power:13,distance:6}));
  // Print maps and the contact-shadow texture are cached and shared; the merged
  // room buffers, floor planes and their material wrappers belong to this room.
  const dispose=()=>group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
  return {group,kitchenFloor,doorPosition:{x:W+1.2,z:back+.92},palette:{bg:lodge?'#aac5cb':'#466261'},lamps,dispose};
}
