import * as THREE from 'three';
import { apiBasePath } from '../discord.js';

// ==================== PFP PORTRAIT TEXTURES (proxy + cache + fallback portraits) ====================
const AVATAR_PX = 256;
const SELF_RING_COLOR = '#22ff55';
const SPECIES_EMOJI = {
  raccoon: '🦝', fox: '🦊', cat: '🐱', dog: '🐶', bear: '🐻', bunny: '🐰', frog: '🐸', panda: '🐼',
};

const avatarTextureCache = new Map(); // avatarUrl -> Promise<THREE.CanvasTexture|null>
const avatarLoadedTextures = new Map(); // avatarUrl -> THREE.CanvasTexture (resolved, for instant swaps)
const fallbackTextureCache = new Map(); // fallback key -> THREE.CanvasTexture

function makeCanvas(w = AVATAR_PX, h = AVATAR_PX) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function canvasToTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function shadeHex(hex, amt) {
  const c = new THREE.Color(hex || '#e6493a');
  const hsl = {};
  c.getHSL(hsl);
  c.setHSL(hsl.h, Math.min(1, hsl.s * 1.05), Math.max(0, Math.min(1, hsl.l + amt)));
  return `#${c.getHexString()}`;
}

/** Subtle specular gloss + inner edge shade on top of an already-clipped circular portrait. */
function drawGloss(ctx) {
  const S = AVATAR_PX;
  ctx.save();
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
  ctx.clip();

  // Only a little shading where the picture curves away. The highlight belongs to the glass.
  ctx.globalCompositeOperation = 'source-atop';
  const edge = ctx.createRadialGradient(S / 2, S / 2, S * 0.4, S / 2, S / 2, S / 2);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, S, S);
  ctx.restore();
}

function drawPortraitFromImage(img) {
  const S = AVATAR_PX;
  const canvas = makeCanvas();
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#2b2f36';
  ctx.fillRect(0, 0, S, S);
  // object-fit: cover
  const iw = img.naturalWidth || img.width || S;
  const ih = img.naturalHeight || img.height || S;
  const scale = Math.max(S / iw, S / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (S - dw) / 2, (S - dh) / 2, dw, dh);
  ctx.restore();
  drawGloss(ctx);
  return canvas;
}

function drawRobotChefPortrait(accent) {
  const S = AVATAR_PX;
  const canvas = makeCanvas();
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
  ctx.clip();

  const bg = ctx.createLinearGradient(0, 0, S, S);
  bg.addColorStop(0, shadeHex(accent || '#14a6a6', 0.18));
  bg.addColorStop(1, shadeHex(accent || '#14a6a6', -0.16));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // Antenna
  ctx.strokeStyle = '#cfd6e0';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(S / 2, 112);
  ctx.lineTo(S / 2, 84);
  ctx.stroke();
  ctx.fillStyle = '#ffd147';
  ctx.beginPath();
  ctx.arc(S / 2, 80, 11, 0, Math.PI * 2);
  ctx.fill();

  // Tiny toque on top
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(S / 2 - 26, 50, 22, 0, Math.PI * 2);
  ctx.arc(S / 2, 40, 26, 0, Math.PI * 2);
  ctx.arc(S / 2 + 26, 50, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(S / 2 - 34, 50, 68, 24);

  // Robot head
  ctx.fillStyle = '#e8edf3';
  ctx.strokeStyle = '#2b2f36';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(58, 108, 140, 104, 30);
  ctx.fill();
  ctx.stroke();

  // Visor
  ctx.fillStyle = '#20252d';
  ctx.beginPath();
  ctx.roundRect(74, 124, 108, 52, 20);
  ctx.fill();

  // Glowing eyes
  ctx.fillStyle = '#5ff2ff';
  ctx.shadowColor = '#5ff2ff';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(104, 150, 11, 0, Math.PI * 2);
  ctx.arc(152, 150, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Smile
  ctx.strokeStyle = '#2b2f36';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(S / 2, 184, 16, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Cheek bolts
  ctx.fillStyle = '#ff8fa3';
  ctx.beginPath();
  ctx.arc(76, 192, 7, 0, Math.PI * 2);
  ctx.arc(180, 192, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawGloss(ctx);
  return canvas;
}

function servicePortrait(name, accent) {
  // Illustrated profile photos for offline players. Backdrop, shoulders and
  // rim light remain visible in the crop, even at 24 pixels.
  const canvas=makeCanvas(),c=canvas.getContext('2d');
  const copper=(String(name||'A').codePointAt(0)&1)!==0;
  const hair=copper?'#783d2b':'#312536',shine=copper?'#c4774c':'#684252';
  const skin=copper?'#f1bf90':'#c88861',shadow=copper?'#ce8973':'#9c5f50';
  function path(col,d){c.fillStyle=col;c.fill(new Path2D(d))}
  function stroke(col,w,d){c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.stroke(new Path2D(d))}
  function oval(x,y,w,h,col,ang=0){c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,ang,0,Math.PI*2);c.fill()}
  // No backdrop: head, hair and shoulders are cut out and enlarged to fill the helmet.
  c.translate(128,140);c.scale(1.13,1.13);c.translate(-128,-128);
  path(hair,'M43 175 Q23 117 48 71 Q61 25 116 23 Q180 8 201 76 Q221 129 209 194 L190 227 Q173 206 158 231 Q99 250 45 217 Q56 193 43 175Z');
  path(accent,'M13 269 Q34 221 100 204 L157 193 Q214 190 248 269Z');
  path(shadow,'M102 174 L151 164 Q146 191 159 203 Q145 229 110 229 L95 210 Q105 202 102 174Z');
  path(skin,'M67 101 Q65 71 96 57 Q134 42 166 59 Q193 75 193 108 L187 153 Q180 175 155 190 Q138 201 124 196 Q91 192 79 166 Q62 146 67 101Z');
  path(shadow,'M66 119 Q75 153 88 159 Q100 183 131 190 Q151 194 168 182 Q151 204 125 197 Q96 194 80 168 Q60 151 63 123Z');
  oval(66,136,13,21,skin,-.33);
  path(shadow,'M150 117 Q149 136 158 146 Q154 151 144 150 L145 146Z');
  path(hair,copper?'M47 141 Q38 110 50 70 Q67 25 120 20 Q170 10 192 45 Q206 65 200 105 Q176 96 163 66 Q147 96 115 101 Q126 92 131 78 Q111 101 86 113 L73 141 L69 116Z':'M45 142 Q25 102 45 69 Q27 37 66 35 Q73 10 103 18 Q120 0 144 19 Q174 6 187 28 Q220 37 205 66 Q217 83 197 106 Q179 100 174 77 Q155 96 139 77 Q119 97 105 81 Q90 100 79 94 Q82 116 68 134 L67 115Z');
  if(copper){
    path(shine,'M63 83 Q69 36 126 28 Q158 21 172 36 Q127 28 102 66 Q115 43 130 38 Q96 46 63 83Z');
    stroke('#edb576',3,'M78 74 Q96 45 114 42');
  }else{
    stroke(shine,7,'M49 74 Q51 48 75 52 M78 42 Q92 23 111 34 M126 30 Q142 24 156 42 M169 39 Q188 31 194 54');
    stroke('#ddac77',5,'M61 149 C50 176 78 177 78 150');
  }
  for(const [x,y,k] of [[115,122,1],[173,117,.78]]){
    oval(x,y,12*k,6.7*k,'#fae6cd',-.09);oval(x+3*k,y,5.4*k,6.5*k,'#392e39');oval(x+4*k,y-2,1.7,1.7,'#fff3da');
    stroke(hair,3.2,`M${x-12*k} ${y} Q${x-2} ${y-12*k} ${x+12*k} ${y-2}`);
    stroke(hair,4.7,`M${x-13*k} ${y-14} Q${x} ${y-19} ${x+11*k} ${y-14}`);
  }
  if(copper){
    for(const [x,y,w] of [[115,124,21],[173,119,17]]){c.beginPath();c.ellipse(x,y,w,15,-.09,0,Math.PI*2);c.lineWidth=4;c.strokeStyle='#315358';c.stroke()}
    stroke('#315358',4,'M136 121 Q146 115 155 118 M94 122 L72 115');
  }
  path('#853f43','M129 167 Q141 169 158 161 Q152 178 139 176 Q133 175 129 167Z');
  path('#ffdfbe','M133 168 Q145 168 155 164 Q149 170 139 171Z');
  path('#fffae8','M90 203 Q100 214 116 222 L104 240 L77 213Z M152 201 L164 200 L147 228 L119 224Z');
  c.setTransform(1,0,0,1,0,0);drawGloss(c);return canvas;
}

function getFallbackTexture({ name, species, apronColor, isAI }) {
  const key = isAI
    ? `ai|${apronColor || ''}`
    : `pl|${species || ''}|${apronColor || ''}|${(String(name || '?').trim().match(/[\p{L}\p{N}]/u)?.[0] || '?').toUpperCase()}`;
  let tex = fallbackTextureCache.get(key);
  if (!tex) {
    tex = canvasToTexture(isAI ? drawRobotChefPortrait(apronColor) : servicePortrait(name, apronColor));
    fallbackTextureCache.set(key, tex);
  }
  return tex;
}

/** Maps a profile picture URL to a CORS-safe source (same-origin proxy for Discord CDN). */
export function resolveAvatarSource(url) {
  if (typeof url !== 'string' || !url) return null;
  if (url.startsWith('data:image/') || url.startsWith('blob:')) return url;
  if (/^https:\/\/cdn\.discordapp\.com\/(?:avatars|embed\/avatars)\//.test(url)) {
    return `${apiBasePath()}/api/avatar?url=${encodeURIComponent(url)}`;
  }
  return null; // Unknown hosts would taint WebGL; keep the stylized fallback.
}

/** Loads (once per URL) a circular 256x256 PFP CanvasTexture. Resolves null on failure. */
export function loadAvatarTexture(url) {
  if (avatarTextureCache.has(url)) return avatarTextureCache.get(url);
  const src = resolveAvatarSource(url);
  const promise = !src || typeof Image === 'undefined'
    ? Promise.resolve(null)
    : new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        img.referrerPolicy = 'no-referrer';
        img.onload = () => {
          try {
            const tex = canvasToTexture(drawPortraitFromImage(img));
            avatarLoadedTextures.set(url, tex);
            resolve(tex);
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = src;
      });
  avatarTextureCache.set(url, promise);
  return promise;
}

/** Returns the already-decoded texture for a URL (or null) so swaps are instant. */
export function getLoadedAvatarTexture(url) {
  return url ? avatarLoadedTextures.get(url) || null : null;
}

export { getFallbackTexture, SELF_RING_COLOR, makeCanvas };
