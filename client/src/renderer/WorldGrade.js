import * as THREE from 'three';

// r27 world-space look (measured Showdown rooms). The screen grade used to be a textured quad fixed to the screen,
// so one world object got a different wash on every screen shape. Here the same grade texture is applied inside each
// material, looked up through a FROZEN camera: the room's desktop (16:9) camera, which depends only on the map. A
// world point therefore gets the same grade on a phone, a tablet and a desktop; only the framing differs. On a 16:9
// desktop the frozen camera is the real one, so the look there is the screen grade it replaces.
//
// The lookup runs after tone mapping and the output colour conversion, exactly like the quad's blend over the frame:
//   out = mix(colour, grade.rgb, grade.a)          (grade.rgb = the quad's colour x texture, in output space)
// For a transparent surface this is the same as grading what is behind it and the surface itself (the blend is
// linear), so glass and name tags match the old composite; additive light is dimmed by (1 - a) instead. Objects on
// the post-grade layer are drawn with the grade switched off (SceneManager.render), as before. No extra draw call:
// the quad is no longer drawn.
//
// The same frozen camera also stands in for the eye in the two view-dependent terms of the room's materials:
// the specular highlight direction and the fog depth. A highlight or the haze on a far wall would otherwise move
// with the screen shape. Light positions, shadows and the geometry itself are untouched.

export const worldGradeUniforms = {
  uWGMap: { value: null },
  uWGMat: { value: new THREE.Matrix4() },  // view space of the current camera -> the frozen camera's texture space
  uWGEye: { value: new THREE.Vector3() },  // the frozen camera's position, in the current camera's view space
  uWGColor: { value: new THREE.Color(1, 1, 1) },
  uWGOpacity: { value: 1 },
  uWGOn: { value: 0 },                     // the grade (room pass only)
  uWGView: { value: 0 },                   // the frozen eye for highlights and fog (both passes)
  uWGDebug: { value: 0 },                  // harness only: 1/2 = write the lookup coordinate instead of the colour
};

const PATCHED = Symbol('worldGrade');
const VERT_HEAD = 'uniform mat4 uWGMat;\nuniform float uWGView;\nvarying vec4 vWG;\n';
const VERT_TAIL = mv => `
  vWG = uWGMat * (${mv});
#ifdef USE_FOG
  if (uWGView > .5) vFogDepth = vWG.w;     // depth along the frozen camera's axis
#endif
`;
const FRAG_HEAD = 'uniform sampler2D uWGMap;\nuniform vec3 uWGColor;\nuniform vec3 uWGEye;\nuniform float uWGOpacity;\nuniform float uWGOn;\nuniform float uWGView;\nuniform float uWGDebug;\nvarying vec4 vWG;\n' +
  'vec3 wgOETF(vec3 c){return mix(c*12.92,pow(max(c,vec3(0.)),vec3(1./2.4))*1.055-.055,step(vec3(.0031308),c));}\n';
const FRAG_TAIL = `
  if (uWGOn > .5) {
    vec2 wgUv = vWG.w > 0. ? clamp(vWG.xy / vWG.w, 0., 1.) : vec2(.5, 0.);
    vec4 wgT = texture2D(uWGMap, wgUv);
    float wgA = clamp(wgT.a * uWGOpacity, 0., 1.);
#ifdef WG_ADDITIVE
    // Added light: the grade over (behind + this) dims this by (1 - a) and adds nothing of its own.
    gl_FragColor.rgb *= 1. - wgA;
#else
    gl_FragColor.rgb = mix(gl_FragColor.rgb, wgOETF(uWGColor * wgT.rgb), wgA);
#endif
    if (uWGDebug > .5) gl_FragColor = vec4(wgUv, uWGDebug > 1.5 ? 0. : 1., 1.);
  }
`;
// Lit materials: the direction to the eye comes from the frozen camera (the fragment sits at -vViewPosition).
const LIGHTS_BEGIN = THREE.ShaderChunk.lights_fragment_begin.replace('normalize( vViewPosition )',
  '( uWGView > .5 ? normalize( uWGEye + vViewPosition ) : normalize( vViewPosition ) )');

function lastBrace(src) { return src.lastIndexOf('}'); }

function inject(shader, additive) {
  Object.assign(shader.uniforms, worldGradeUniforms);
  const vs = shader.vertexShader, fs = shader.fragmentShader.replace('#include <lights_fragment_begin>', LIGHTS_BEGIN);
  // Built-in materials, sprites and points leave the view-space position in mvPosition (after skinning, morphs and
  // instancing). The few custom shaders here compute their own; they get it from position.
  const mv = /#include <project_vertex>|\bmvPosition\b/.test(vs) ? 'mvPosition' : 'modelViewMatrix * vec4(position, 1.0)';
  const v = lastBrace(vs), f = lastBrace(fs);
  shader.vertexShader = VERT_HEAD + vs.slice(0, v) + VERT_TAIL(mv) + vs.slice(v);
  shader.fragmentShader = (additive ? '#define WG_ADDITIVE\n' : '') + FRAG_HEAD + fs.slice(0, f) + FRAG_TAIL + fs.slice(f);
}

/** Adds the world look to a material (once). It is off unless uWGOn / uWGView are set, so a shared material is safe. */
export function patchWorldGrade(material) {
  if (!material || material[PATCHED] || material.isRawShaderMaterial) return;
  material[PATCHED] = true;
  const prevCompile = material.onBeforeCompile, prevKey = material.customProgramCacheKey;
  material.onBeforeCompile = function (shader, renderer) { prevCompile?.call(this, shader, renderer); inject(shader, this.blending === THREE.AdditiveBlending); };
  material.customProgramCacheKey = function () { return 'wg2|' + (this.blending === THREE.AdditiveBlending ? 'add|' : '') + prevKey.call(this); };
  material.needsUpdate = true;
}

/** Patches every material drawn under root (both passes), skipping `skip`. */
export function patchWorldGradeTree(root, skip) {
  root.traverse(o => {
    if (o === skip || !o.material) return;
    if (Array.isArray(o.material)) o.material.forEach(patchWorldGrade); else patchWorldGrade(o.material);
  });
}

const _m = new THREE.Matrix4();
// NDC -> the quad's texture space: the quad was 1.02x the frustum, so u = .5 + ndc.x * .5 / 1.02.
const TEX = new THREE.Matrix4().set(.5 / 1.02, 0, 0, .5, 0, .5 / 1.02, 0, .5, 0, 0, 1, 0, 0, 0, 0, 1);

/** Frame update: view space of `camera` -> texture space of the frozen camera `gradeCam`, and the frozen eye. */
export function updateWorldGrade(camera, gradeCam, quadMaterial) {
  const u = worldGradeUniforms;
  u.uWGMap.value = quadMaterial.map;
  u.uWGColor.value.copy(quadMaterial.color);
  u.uWGOpacity.value = quadMaterial.opacity;
  u.uWGMat.value.multiplyMatrices(TEX, gradeCam.projectionMatrix).multiply(_m.copy(gradeCam.matrixWorldInverse)).multiply(camera.matrixWorld);
  u.uWGEye.value.setFromMatrixPosition(gradeCam.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
}
