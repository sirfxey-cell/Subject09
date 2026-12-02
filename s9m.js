/* Subject 09 creature models: one connected skinned mesh per creature, driven by bones */
(function(){
  const cache = {};
  function parse(buf){ const dv = new DataView(buf); const n = dv.getUint32(4, true); const hdr = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))); let o = 8 + n; const nv = hdr.nv, ni = hdr.ni;
    const pos = new Float32Array(buf, o, nv*3); o += nv*12; const nrm = new Int8Array(buf, o, nv*4); o += nv*4; const col = new Uint8Array(buf, o, nv*4); o += nv*4; const ji = new Uint8Array(buf, o, nv*4); o += nv*4; const jw = new Uint8Array(buf, o, nv*4); o += nv*4; const idx = new Uint32Array(buf, o, ni);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(ji), 4)); { const W = new Float32Array(nv*4); for (let i=0;i<nv;i++){ let t = 0; for (let k=0;k<4;k++) t += jw[i*4 + k]; t = t || 1; for (let k=0;k<4;k++) W[i*4 + k] = jw[i*4 + k]/t; } g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); } g.setIndex(new THREE.BufferAttribute(idx, 1)); { const fu = new Float32Array(nv); for (let i=0;i<nv;i++) fu[i] = col[i*4 + 3]/255; g.setAttribute('fur', new THREE.BufferAttribute(fu, 1)); } g.computeBoundingSphere(); g.boundingSphere.radius *= 1.6;
    return {hdr:hdr, geo:g}; }
  let noiseTex = null;
  function noise(){ if (noiseTex) return noiseTex; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256), d = im.data;
    const r = []; for (let i=0;i<64*64;i++) r.push(Math.random()); const v = (x, y) => r[((y & 63)*64) + (x & 63)];
    for (let y=0;y<256;y++) for (let x=0;x<256;x++){ let s = 0, a = .5, f = 1/16; for (let o=0;o<5;o++){ const fx = x*f, fy = y*f, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, sx = tx*tx*(3 - 2*tx), sy = ty*ty*(3 - 2*ty);
      const n = (v(ix, iy)*(1 - sx) + v(ix + 1, iy)*sx)*(1 - sy) + (v(ix, iy + 1)*(1 - sx) + v(ix + 1, iy + 1)*sx)*sy; s += a*(o < 2 ? 1 - Math.abs(n*2 - 1) : n); a *= .5; f *= 2; } const k = (y*256 + x)*4; d[k] = d[k + 1] = d[k + 2] = Math.min(255, s*255); d[k + 3] = 255; }
    g.putImageData(im, 0, 0); noiseTex = new THREE.CanvasTexture(c); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; return noiseTex; }
  function skinMat(o){ const m = new THREE.MeshStandardMaterial({vertexColors:true, roughness:(o && o.rough) || .5, metalness:.02, skinning:true}); const bs = o && o.bump != null ? o.bump : .02; if (bs > 0){ m.bumpMap = noise(); m.bumpScale = bs; }
    m.userData.hideHead = {value:0}; m.userData.headIdx = {value:new THREE.Vector2(-9, -9)};
    m.onBeforeCompile = sh => { sh.uniforms.triS = {value:(o && o.tri) || 7.0}; sh.uniforms.uHideHead = m.userData.hideHead; sh.uniforms.uHeadIdx = m.userData.headIdx;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uHeadIdx; varying float vHeadW;').replace('#include <skinbase_vertex>', '#include <skinbase_vertex>\nvHeadW = 0.0; for (int k=0;k<4;k++){ float bi = k == 0 ? skinIndex.x : k == 1 ? skinIndex.y : k == 2 ? skinIndex.z : skinIndex.w; float bw = k == 0 ? skinWeight.x : k == 1 ? skinWeight.y : k == 2 ? skinWeight.z : skinWeight.w; if (abs(bi - uHeadIdx.x) < .5 || abs(bi - uHeadIdx.y) < .5) vHeadW += bw; }');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHideHead; varying float vHeadW;').replace('#include <clipping_planes_fragment>', 'if (uHideHead > .5 && vHeadW > .5) discard;\n#include <clipping_planes_fragment>');
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTP; varying vec3 vTN;').replace('#include <skinning_vertex>', '#include <skinning_vertex>\nvTP = position; vTN = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <bumpmap_pars_fragment>', `uniform sampler2D bumpMap; uniform float bumpScale; uniform float triS; varying vec3 vTP; varying vec3 vTN;
float triH(){ vec3 w = abs(normalize(vTN)); w = pow(w, vec3(4.0)); w /= (w.x + w.y + w.z); vec3 p = vTP*triS;
  float a = texture2D(bumpMap, p.yz).r*w.x + texture2D(bumpMap, p.xz).r*w.y + texture2D(bumpMap, p.xy).r*w.z;
  float fw = length(fwidth(p)); return mix(.5, a, clamp(1.6 - fw*2.2, 0.0, 1.0)); }
vec2 dHdxy_fwd(){ float h = triH(); return bumpScale*vec2(dFdx(h), dFdy(h)); }
vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ){ vec3 vSigmaX = vec3( dFdx( surf_pos.x ), dFdx( surf_pos.y ), dFdx( surf_pos.z ) ); vec3 vSigmaY = vec3( dFdy( surf_pos.x ), dFdy( surf_pos.y ), dFdy( surf_pos.z ) ); vec3 vN = surf_norm; vec3 R1 = cross( vSigmaY, vN ); vec3 R2 = cross( vN, vSigmaX ); float fDet = dot( vSigmaX, R1 ) * faceDirection; vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 ); return normalize( abs( fDet ) * surf_norm - vGrad ); }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n#ifdef USE_BUMPMAP\nroughnessFactor = clamp(roughnessFactor - (triH() - .5)*.25, .12, 1.0);\n#endif'); };
    m.customProgramCacheKey = () => 's9skin' + (m.bumpMap ? 'b' : ''); return m; }
  function furMat(){ const m = skinMat({bump:.0016, tri:14, rough:.88}); m.userData.skinC = {value:new THREE.Color(0x3a3431)}; const prev = m.onBeforeCompile;
    m.onBeforeCompile = sh => { prev(sh); sh.uniforms.skinC = m.userData.skinC; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float fur; attribute float blood; varying float vFur; varying float vBld;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFur = fur; vBld = blood;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 skinC; varying float vFur; varying float vBld;').replace('#include <color_fragment>', 'diffuseColor.rgb = mix(vColor.rgb, diffuseColor.rgb*vColor.rgb, vFur);\nfloat bl = clamp(vBld, 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.19, .006, .01), bl*.94);\nfloat fl = clamp(vBld - 1.0, 0.0, 1.0); if (fl > 0.0){ float stp = .5 + .5*sin(dot(vTP, vec3(.15, 1.0, .35))*520.0 + sin(vTP.x*90.0 + vTP.z*70.0)*2.5); vec3 mus = mix(vec3(.28, .02, .03), vec3(.6, .08, .07), stp); float rim = smoothstep(0.0, .25, fl)*(1.0 - smoothstep(.25, .6, fl)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .62, .4), rim*.85); diffuseColor.rgb = mix(diffuseColor.rgb, mus, smoothstep(.35, .75, fl)); }')
        .replace('#include <roughnessmap_fragment>\n#ifdef USE_BUMPMAP', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .16, clamp(vBld, 0.0, 1.0));\n#ifdef USE_BUMPMAP'); };
    m.customProgramCacheKey = () => 's9fur'; return m; }
  window.S9M = { skinMat:skinMat, furMat:furMat,
    load(name, url){ if (!cache[name]) cache[name] = fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }).then(parse).then(a => { cache[name].v = a; return a; }); return cache[name]; },
    ready(name){ return cache[name] && cache[name].v; },
    geo(name){ const A = cache[name] && cache[name].v; return A ? A.geo : null; },
    make(name, mat){ const A = cache[name] && cache[name].v; if (!A) return null; const H = A.hdr, bones = H.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; return o; });
      H.bones.forEach((b, i) => { const p = b.p >= 0 ? H.bones[b.p].w : [0, 0, 0]; bones[i].position.set(b.w[0] - p[0], b.w[1] - p[1], b.w[2] - p[2]); if (b.p >= 0) bones[b.p].add(bones[i]); });
      const mesh = new THREE.SkinnedMesh(A.geo, mat); mesh.add(bones[0]); if (mat.userData && mat.userData.headIdx){ const hi = H.bones.findIndex(b => b.n === 'head'), ji = H.bones.findIndex(b => b.n === 'jaw'); mat.userData.headIdx.value.set(hi, ji); } mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones), mesh.matrixWorld); mesh.frustumCulled = false; const by = {}; bones.forEach(b => { by[b.name] = b; }); return {mesh:mesh, bones:by, hdr:H}; } };
})();
