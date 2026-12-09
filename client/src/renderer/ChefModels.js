import * as THREE from 'three';
import { CHEF_SPECIES } from '@shared/constants.js';
import { createFoodMesh } from './FoodModels.js';
import { bakeGroup, std } from './RenderUtils.js';
import { chefUniform, helmet, serviceHat, retireFigure } from './HumanParts.js';
import { CAMPAIGN_ART } from './RestaurantArt.js';
import { blobShadow } from './RoomParts.js';
import {getFallbackTexture,getLoadedAvatarTexture,loadAvatarTexture,makeCanvas,SELF_RING_COLOR} from './AvatarTextures.js';
export {resolveAvatarSource,loadAvatarTexture} from './AvatarTextures.js';

export function setChefAvatar(chefObj,avatarUrl){
  const url=avatarUrl||null;
  if(chefObj.avatarUrl===url&&chefObj.faceMat.map)return;
  chefObj.avatarUrl=url;
  const loaded=getLoadedAvatarTexture(url);
  chefObj.faceMat.map=loaded||chefObj.fallbackTex;chefObj.faceMat.needsUpdate=true;
  if(url&&!loaded)loadAvatarTexture(url).then(tex=>{
    if(tex&&chefObj.avatarUrl===url){chefObj.faceMat.map=tex;chefObj.faceMat.needsUpdate=true}
  });
}
function createNameTagSprite(name,isSelf){
  const text=String(name||'Chef').slice(0,24),H=96,font='900 58px system-ui, -apple-system, "Segoe UI", sans-serif';
  const measure=makeCanvas(8,8).getContext('2d');measure.font=font;
  const W=Math.min(1024,Math.max(64,Math.ceil(measure.measureText(text).width)+32)),canvas=makeCanvas(W,H),ctx=canvas.getContext('2d');
  ctx.font=font;ctx.textAlign='left';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=14;
  ctx.strokeStyle='rgba(12, 14, 20, 0.92)';ctx.strokeText(text,14,H/2+3);
  ctx.fillStyle=isSelf?'#eafff0':'#ffffff';ctx.fillText(text,14,H/2+3);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));
  sprite.scale.set(.37*W/H,.37,1);sprite.center.set(0,.5);sprite.renderOrder=20;
  sprite.userData.nameText=text;sprite.userData.isSelf=isSelf;return sprite;
}
export function setChefNameTag(chefObj,name,isSelf){
  const text=String(name||'Chef').slice(0,24),cur=chefObj.nameTag;
  if(cur&&cur.userData.nameText===text&&cur.userData.isSelf===isSelf)return;
  if(cur){chefObj.root.remove(cur);cur.material.map?.dispose();cur.material.dispose()}
  chefObj.nameTag=createNameTagSprite(text,isSelf);chefObj.root.add(chefObj.nameTag);
}
export function updateChefNameTagPosition(chefObj,side=1){
  if(!chefObj.nameTag)return;
  const yaw=chefObj.root.rotation.y,scale=chefObj.bodyGroup.scale.y,d=side*.32*scale;
  chefObj.nameTag.center.x=side<0?1:0;
  chefObj.nameTag.position.set(d*Math.cos(yaw),.95*scale,d*Math.sin(yaw));
}
export function buildAnimalHead(speciesId){
  const sp=CHEF_SPECIES.find(s=>s.id===speciesId)||CHEF_SPECIES[0],head=new THREE.Group();
  head.add(new THREE.Mesh(new THREE.SphereGeometry(.25,16,14),std(sp.primary,.65)));return head;
}
function buildHat(id,accent){
  if(!['beret','party','crown'].includes(id))return serviceHat(id,accent);
  const g=new THREE.Group(),place=(geometry,mat,x,y,z)=>{
    const obj=new THREE.Mesh(geometry,mat);obj.position.set(x,y,z);g.add(obj);return obj;
  };
  if(id==='beret'){
    const cap=place(new THREE.SphereGeometry(.15,20,12),std('#bd3d58',.85),.023,.038,-.01);
    cap.scale.set(1.1,.37,.96);cap.rotation.z=-.18;
    place(new THREE.CylinderGeometry(.012,.015,.04,8),std('#89283f'),.039,.103,-.01);
  }else if(id==='party'){
    const cap=place(new THREE.ConeGeometry(.098,.23,18),std('#38bcd8'),0,.114,0);
    for (let i=0;i<3;i++){
      const ribbon=place(new THREE.TorusGeometry(.079-i*.019,.007,6,20),std('#ffd261'),0,.043+i*.045,0);
      ribbon.rotation.x=Math.PI/2;
    }
    place(new THREE.SphereGeometry(.027,12,8),std('#ffd261'),0,.231,0);
    cap.castShadow=true;
  }else{
    const gold=std('#ffd147',.27,.58);
    place(new THREE.CylinderGeometry(.118,.112,.071,20),gold,0,.036,0);
    for(let i=0;i<5;i++){
      const a=i*Math.PI*2/5;
      place(new THREE.ConeGeometry(.032,.078,4),gold,Math.cos(a)*.093,.097,Math.sin(a)*.093);
      place(new THREE.SphereGeometry(.013,8,6),std(i%2?'#e64b53':'#2bb8d3'),Math.cos(a)*.116,.039,Math.sin(a)*.116);
    }
  }
  bakeGroup(g,{castShadow:true});return g;
}
export function createChefModel(chefData,opts={}){
  const isSelf=Boolean(opts.isSelf),accent=chefData.apronColor||'#e6493a',root=new THREE.Group();
  const ringMat=new THREE.MeshBasicMaterial({color:accent,side:THREE.DoubleSide,transparent:true,opacity:.6,depthWrite:false,toneMapped:false});
  const ring=new THREE.Mesh(new THREE.RingGeometry(.34,.44,40),ringMat);
  ring.rotation.x=-Math.PI/2;ring.position.y=opts.compact?.054:.022;ring.renderOrder=1;root.add(ring);
  const glowMat=new THREE.MeshBasicMaterial({color:SELF_RING_COLOR,transparent:true,opacity:0,depthWrite:false,toneMapped:false});
  const glow=new THREE.Mesh(new THREE.CircleGeometry(.54,40),glowMat);
  glow.rotation.x=-Math.PI/2;glow.position.y=opts.compact?.05:.018;root.add(glow);

  const contact=blobShadow(1.5,1.1,.5);contact.position.set(0,(opts.compact?.054:.022)-.006,.06);root.add(contact);
  const bodyGroup=new THREE.Group(),figurePlane=new THREE.Group();
  root.add(figurePlane);figurePlane.add(bodyGroup);bodyGroup.scale.setScalar(opts.compact?2.42:1.72);
  const fallbackTex=getFallbackTexture({name:chefData.name,species:chefData.species,apronColor:accent,isAI:Boolean(chefData.isAI)});
  // Illustrated portraits are cut out, so the room shows through the glass round the hair.
  const faceMat=new THREE.MeshBasicMaterial({map:fallbackTex,toneMapped:false,alphaTest:.5});
  const id=chefData.hat||'toque',hat=buildHat(id,accent);
  const {head,portrait,port}=helmet(faceMat,accent,hat,id);
  // r26: the r25 hem clearance (knee-bulge capsule) is limited to the first chef slot (opts.hemEase).
  const rig=chefUniform(accent,CAMPAIGN_ART[opts.restaurantId]?.uniform,Boolean(opts.hemEase));
  const {legL,legR,armL,armR}=rig;
  bodyGroup.add(rig.torso,head,legL,legR,armL,armR);
  const elbows=[rig.elbowL,rig.elbowR],handAnchors=elbows.map((e,i)=>{
    const anchor=new THREE.Group();anchor.position.set(i?-.025:.025,-.193,.139);
    e.add(anchor);return anchor;
  });
  const obj={root,bodyGroup,figurePlane,head,legL,legR,footL:legL,footR:legR,armL,armR,ring,ringMat,glow,glowMat,faceMat,portrait,port,
    elbows,knees:[rig.kneeL,rig.kneeR],trousers:[rig.trouserL,rig.trouserR],fallbackTex,avatarUrl:undefined,nameTag:null,isSelf:null,
    handAnchors,animatedHands:true,restaurantId:opts.restaurantId,heldIds:[null,null],animPhase:Math.random()*Math.PI*2,
    species:chefData.species,hat:chefData.hat,hatMesh:hat,hatRest:hat.position.clone(),apronColor:chefData.apronColor,isAI:Boolean(chefData.isAI)};
  setChefSelf(obj,isSelf);setChefAvatar(obj,chefData.avatarUrl||null);setChefNameTag(obj,chefData.name,isSelf);
  updateChefNameTagPosition(obj);retireFigure(root);
  root.addEventListener('removed',()=>{obj.nameTag?.material.map?.dispose();obj.nameTag?.material.dispose()});
  return obj;
}
export function setChefSelf(chefObj,isSelf){
  const self=Boolean(isSelf);if(chefObj.isSelf===self)return;
  chefObj.isSelf=self;chefObj.ringMat.color.set(self?SELF_RING_COLOR:chefObj.apronColor||'#e6493a');
  chefObj.ringMat.opacity=self?.95:.6;chefObj.glowMat.opacity=self?.2:0;chefObj.glow.visible=self;
}
const _eye=new THREE.Vector3();
// The picture always looks straight into the lens, so the ball never shows its back.
export function updateChefHeadBillboard(chefObj,camera){
  chefObj.head.rotation.x=-.12;chefObj.head.rotation.y=-chefObj.root.rotation.y;
  if(!camera||!chefObj.port)return;
  chefObj.portrait.updateWorldMatrix(true,false);
  chefObj.portrait.worldToLocal(_eye.copy(camera.position)).normalize();
  chefObj.port.rotation.set(THREE.MathUtils.clamp(Math.atan2(-_eye.y,_eye.z),-.82,-.2),THREE.MathUtils.clamp(Math.asin(_eye.x),-.4,.4),0);
}
export function syncChefHeldMeshes(chefObj,hands){
  for(let i=0;i<2;i++){
    const nextId=hands[i]||null;
    if(chefObj.heldIds[i]===nextId)continue;
    chefObj.heldIds[i]=nextId;const anchor=chefObj.handAnchors[i];
    while(anchor.children.length)anchor.remove(anchor.children[0]);
    if(nextId){const mesh=createFoodMesh(nextId,chefObj.restaurantId);mesh.scale.setScalar(.8);anchor.add(mesh)}
  }
}
