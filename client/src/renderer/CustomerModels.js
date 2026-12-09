import * as THREE from 'three';
import { bakeGroup, std } from './RenderUtils.js';
import { marketGuest, retireFigure } from './HumanParts.js';
import { CAMPAIGN_ART } from './RestaurantArt.js';
import { blobShadow } from './RoomParts.js';

function guestIndex(id){
  if(Number.isInteger(id))return ((id-1)%6+6)%6;
  let h=2166136261;
  for(const c of String(id))h=Math.imul(h^c.charCodeAt(0),16777619);
  return (h>>>0)%6;
}
function buildVipCrown() {
  const material=std('#ffd147',.25,.6),crown=new THREE.Group();
  crown.add(new THREE.Mesh(new THREE.CylinderGeometry(.112,.104,.048,16),material));
  for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5,tip=new THREE.Mesh(new THREE.ConeGeometry(.032,.069,4),material);
    tip.position.set(Math.cos(a)*.091,.047,Math.sin(a)*.091);crown.add(tip);
  }
  bakeGroup(crown,{castShadow:true});return crown;
}
const buyerScale=compact=>compact?1.78:1.47;
export function customerTicketHeight(vip=false,compact=false){
  return (vip?1.76:1.62)*buyerScale(compact);
}
export function createCustomerModel(cust,restaurantId,compact=false,serviceLean=false){
  const rig=marketGuest(guestIndex(cust.id),Boolean(cust.vip),CAMPAIGN_ART[restaurantId],Boolean(serviceLean));
  const root=new THREE.Group();root.position.set(cust.x,0,cust.y);
  root.userData.customerId=cust.id;root.scale.setScalar(buyerScale(compact));root.add(rig.body);
  const contact=blobShadow(.82,.6,.5);contact.position.set(0,.014,.03);root.add(contact);
  if(cust.vip){const crown=buildVipCrown();crown.position.y=.221;rig.head.add(crown)}
  // Idle lean at the hip: `true` is the Sushi night pitch; an object sets the
  // pitch and a sway toward the buyer's leading side.
  const lean=serviceLean===true?{pitch:.40,roll:0}:serviceLean||null;
  const obj={root,...rig,lean,phase:Math.random()*Math.PI*2,id:cust.id,target:new THREE.Vector3(cust.x,0,cust.y),walking:false,walkPhase:0};
  poseCustomerArms(obj,'idle',0);retireFigure(root);return obj;
}
export function poseCustomerArms(cObj,mood,t){
  const p=cObj.phase;
  // Turn towards the service point without rotating the root used for walking
  // and ticket projections. Mirror the quieter pose on alternating buyers.
  const lead=guestIndex(cObj.id)%2?1:-1;
  if(cObj.hips){
    const idle=mood==='idle',lean=cObj.lean??{pitch:.40,roll:0};
    cObj.hips.rotation.x=idle?lean.pitch:0;
    cObj.hips.rotation.z=idle?(lean.absolute?lean.roll:lead*lean.roll):0;
  }
  cObj.legR.rotation.z=mood==='idle'?(lead>0?-.066:.24):0;
  cObj.legL.rotation.z=mood==='idle'?(lead<0?.066:-.24):0;
  cObj.kneeL.rotation.x=mood==='idle'&&lead>0?.49:0;
  cObj.kneeR.rotation.x=mood==='idle'&&lead<0?.49:0;
  if(mood!=='walk'){
    cObj.legL.rotation.x=mood==='idle'&&lead>0?-.42:0;
    cObj.legR.rotation.x=mood==='idle'&&lead<0?-.42:0;
  }
  if(mood==='walk'){
    const s=Math.sin(cObj.walkPhase||0);
    cObj.armL.rotation.set(s*.5,0,-.08);cObj.armR.rotation.set(-s*.5,0,.08);
    cObj.foreL.rotation.set(-.2,0,0);cObj.foreR.rotation.set(-.2,0,0);
  }else if(mood==='impatient'){
    cObj.armR.rotation.set(0,0,2.5+Math.sin(t*14+p)*.25);cObj.foreR.rotation.set(0,0,Math.sin(t*14+p)*.6);
    cObj.armL.rotation.set(0,0,-.7);cObj.foreL.rotation.set(0,0,1.6+Math.sin(t*10+p)*.1);
  }else if(mood==='excited'){
    const s=Math.sin(t*9+p);
    cObj.armR.rotation.set(-.3,0,2.2+s*.3);cObj.foreR.rotation.set(0,0,-.3);
    cObj.armL.rotation.set(-.3,0,-2.2-s*.3);cObj.foreL.rotation.set(0,0,.3);
  }else{
    const s=Math.sin(t*2+p)*.04;
    // Arms hang loose and clear of the body, so the forearms read as their own shapes.
    // One guest checks the line with a hand loosely at the waist; the
    // other keeps a hand closer to the chest. Do not spread the elbows.
    cObj.armR.rotation.set(lead>0?-.79:.17,lead*.27,(lead>0?.39:.12)+s);
    cObj.foreR.rotation.set(lead>0?-.71:-.14,-.29,lead>0?.32:.04);
    cObj.armL.rotation.set(lead>0?.17:-.76,-lead*.23,(lead<0?-.31:-.10)-s);
    cObj.foreL.rotation.set(lead>0?-.17:-1.45,.29,lead<0?.87:-.08);
  }
}
export function updateCustomerWalk(cObj,dt){
  if(!cObj.walking)return false;
  const pos=cObj.root.position,dx=cObj.target.x-pos.x,dz=cObj.target.z-pos.z,dist=Math.hypot(dx,dz);
  if(dist<.03){
    pos.x=cObj.target.x;pos.z=cObj.target.z;cObj.walking=false;cObj.root.rotation.y=0;
    cObj.legL.rotation.x=cObj.legR.rotation.x=0;return false;
  }
  const step=Math.min(dist,dt*(cObj.walkSpeed||2.6));pos.x+=dx/dist*step;pos.z+=dz/dist*step;
  let diff=Math.atan2(dx,dz)-cObj.root.rotation.y;
  while(diff>Math.PI)diff-=2*Math.PI;while(diff< -Math.PI)diff+=2*Math.PI;
  cObj.root.rotation.y+=diff*Math.min(1,dt*10);cObj.walkPhase+=dt*11;
  const s=Math.sin(cObj.walkPhase);cObj.legL.rotation.x=-s*.55;cObj.legR.rotation.x=s*.55;
  cObj.body.position.y=Math.abs(Math.cos(cObj.walkPhase))*.04;cObj.head.rotation.z=0;
  poseCustomerArms(cObj,'walk',0);return true;
}
