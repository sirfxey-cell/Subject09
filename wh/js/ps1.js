/* Ozvyrn: old-console look. Everything is drawn by one small shader: snapped vertices, blurry little textures, light baked per lamp circuit, thick dark. */
'use strict';
const N = window.N = {};
N.isTouch = matchMedia('(pointer: coarse)').matches && !/OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
N.headset = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
N.opt = (() => { let o = {}; try { o = JSON.parse(localStorage.getItem('s09nOpt') || '{}'); } catch(e){} let nm = ''; try { nm = (localStorage.getItem('s09Name') || '').slice(0, 14); } catch(e){} return Object.assign({flash:matchMedia('(prefers-reduced-motion: reduce)').matches, turn:0, vol:.9, voice:1, look:1, lefty:false, name:nm}, o); })();
N.saveOpt = () => { try { localStorage.setItem('s09nOpt', JSON.stringify(N.opt)); } catch(e){} };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a)*t;
N.rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296; };

N.scene = new THREE.Scene(); N.cam = new THREE.PerspectiveCamera(78, innerWidth/innerHeight, .04, 60); N.rig = new THREE.Group(); N.rig.add(N.cam); N.scene.add(N.rig);
N.gl = new THREE.WebGLRenderer({antialias:false, powerPreference:'high-performance'}); N.gl.setClearColor(0x050606, 1); N.gl.xr.enabled = true; N.gl.sortObjects = true;
N.gl.xr.setFramebufferScaleFactor(.8); N.gl.domElement.id = 'view';
N.size = () => { const h = innerWidth < innerHeight ? 500 : 270, k = h/innerHeight; N.gl.setPixelRatio(1); N.gl.setSize(Math.round(innerWidth*k), h, false); N.cam.aspect = innerWidth/innerHeight; N.cam.fov = innerWidth < innerHeight ? 92 : 78; N.cam.updateProjectionMatrix(); };
addEventListener('resize', () => { if (!N.gl.xr.isPresenting) N.size(); });

/* shared by every material */
N.U = { snap:{value:new THREE.Vector2(200, 112)}, fogC:{value:new THREE.Color(.020, .024, .022)}, fogD:{value:new THREE.Vector2(1.5, 15)}, circA:{value:new THREE.Vector4()}, circB:{value:new THREE.Vector4()}, circC:{value:new THREE.Vector4()},
  tP:{value:[V3(), V3(), V3()]}, tD:{value:[V3(0, 0, -1), V3(0, 0, -1), V3(0, 0, -1)]}, tI:{value:V3()}, dith:{value:1}, time:{value:0}, mono:{value:0}, sad:{value:1}, lift:{value:1}, warp:{value:0}, reach:{value:11}, band:{value:-99} };
const VS = `
uniform float warp, time; uniform vec2 snap; uniform vec4 circA, circB, circC; uniform vec3 amb;
attribute vec4 la, lb, lc; attribute vec3 col; varying vec2 vUv; varying vec3 vL, vW, vN, vC; varying float vZ;
#include <skinning_pars_vertex>
#ifdef FING
attribute vec4 fg; uniform vec3 fL, fR, wL, wR;
attribute float hw; uniform vec4 dis;
/* a face that is coming off its bones: the jaw runs, one side swells, the brow climbs */
vec3 melt(vec3 p){ float d = dis.x, s = dis.y, t = dis.z; vec3 c = vec3(0., 1.66, -.01), q = p - c; float j = smoothstep(.03, -.11, q.y), b = smoothstep(.02, .1, q.y); q.x *= 1. - .3*d*j*(1. - s); q.x += (s > .5 ? 1. : -1.)*max(0., q.x*(s > .5 ? 1. : -1.))*.55*d*(1. - b*.4); q.y -= j*d*(.10 + .17*s + .015*sin(t*.9 + s*9.)); q.y += b*d*.085*(1.1 - s); q.x += sin(q.y*17. + t*.6 + s*20.)*.02*d; q.z -= j*d*.045; return c + q; }
/* fingers bend like soft rubber: thumb (x), index (y), the back fingers (z) */
vec3 finger(vec3 p){ float S = fg.y; vec3 w = S > 0. ? wR : wL, c = S > 0. ? fR : fL, q = p - w; q.x *= S;
 if (fg.x > 2.5){ float a = c.x*fg.z*1.15; vec2 h = vec2(-.012, -.052), d = q.xz - h; float k = cos(a), s = sin(a); d = vec2(d.x*k + d.y*s, -d.x*s + d.y*k); q.xz = h + d; q.y -= .018*c.x*fg.z; }
 else if (fg.x > .5){ float cu = (fg.x < 1.5 ? c.y : c.z)*fg.w, s = max(0., -.118 - q.y); if (cu > .01 && s > 0.){ float R = 1./(cu*21.), th = min(s/R, 2.7), u = q.x - .012; q.x = .012 + (R + u)*cos(th) - R; q.y = -.118 - (R + u)*sin(th); } }
 q.x *= S; return q + w; }
#endif
void main(){ vUv = uv; vC = min(col, vec3(1.25)); vec3 objectNormal = normal; vec3 transformed = position;
#ifdef FING
 if (fg.x > .5) transformed = finger(transformed);
 if (hw > 0. && dis.x > 0.) transformed = mix(transformed, melt(transformed), hw);
#endif
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
#ifdef USE_INSTANCING
 mat4 mm = modelMatrix*instanceMatrix;
#else
 mat4 mm = modelMatrix;
#endif
 vec4 w = mm*vec4(transformed, 1.); if (warp > 0.){ float far = smoothstep(1.4, 7., distance(w.xyz, cameraPosition)); w.x += sin(w.y*2.1 + w.z*.55 + time*.45)*.2*warp*far; w.y += (sin(w.z*.8 + time*.38)*.13 + sin(w.x*1.3 - time*.3)*.06)*warp*far; } vW = w.xyz; vN = normalize(mat3(mm)*objectNormal); vec4 v = viewMatrix*w; vZ = -v.z; gl_Position = projectionMatrix*v;
#ifdef BAKED
 vec2 sn = snap*3.; /* walls and floors hold still; things that move may tremble */
#else
 vec2 sn = snap;
#endif
 if (gl_Position.w > .3) gl_Position.xy = floor(gl_Position.xy/gl_Position.w*sn + .5)/sn*gl_Position.w;
#ifdef BAKED
 float s = dot(la, circA) + dot(lb, circB) + dot(lc, circC); vL = col*(vec3(.030, .036, .036) + s*vec3(1., .93, .74));
#else
 vL = col*(amb*(.62 + .38*vN.y) + vec3(.012));
#endif
}`;
const FS = `
uniform sampler2D map; uniform vec3 fogC, tint, glow; uniform vec2 fogD; uniform vec3 tP[3], tD[3]; uniform vec3 tI; uniform float dith, fade, mono, sad, time, lift, reach, band;
varying vec2 vUv; varying vec3 vL, vW, vN, vC; varying float vZ;
float torch(vec3 P, vec3 D){ vec3 d = vW - P; float l = length(d); d /= l; float c = dot(d, D); float cone = smoothstep(.80, .97, c)*.85 + smoothstep(.975, .995, c)*.35; return cone*clamp(1. - l/reach, 0., 1.)*(.35 + .65*max(0., -dot(normalize(vN), d)))*min(1., 1.6/(l*.42 + .5)); }
void main(){ vec4 t = texture2D(map, vUv); if (t.a < .5) discard;
 vec3 T = vec3(1., .95, .80)*(torch(tP[0], tD[0])*tI.x + torch(tP[1], tD[1])*tI.y + torch(tP[2], tD[2])*tI.z);
 vec3 c = t.rgb*tint*(vL*(1. - .30*sad) + T*vC*mix(1., 3.3/(1. + 1.05*max(T.r, 0.)), sad)) + t.rgb*glow; c = mix(c, fogC, clamp((vZ - fogD.x)/(fogD.y - fogD.x), 0., 1.)*.96);
 float b = 0.; if (dith > .5){ vec2 p = mod(floor(gl_FragCoord.xy), 4.); float m = mod(p.x*2. + p.y*3. + p.x*p.y, 4.)/4.; b = (m - .4)/30.; }
 c = pow(max(c, 0.), vec3(.80)); if (mono > 0.){ float g = dot(c, vec3(.34, .5, .16)); g = smoothstep(.0, .82, g)*.84 + g*.12; c = mix(c, vec3(g), mono); }
 /* next to no light, no color, and whatever is lit is burnt white. The grain never stops moving */ if (sad > 0.){ float g = dot(c, vec3(.34, .5, .16)); g = smoothstep(.10, .74, g*lift); g = g*g*.45 + g*.57; float r = fract(sin(dot(floor(gl_FragCoord.xy/2.) + fract(time*7.3)*91., vec2(12.9898, 78.233)))*43758.5453) - .5; /* and now and then a bad line goes through it */ float bd = smoothstep(9., 0., abs(gl_FragCoord.y - band)); g = max(0., g + r*(.035 + .13*g + .5*bd) + .05*bd); c = mix(c, vec3(g, g*.995, g*.975), sad); }
 c = floor((c + b)*30. + .5)/30.; if (fade < 1. && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.99, 78.23)))*43758.5) > fade) discard; gl_FragColor = vec4(c, 1.); }`;
N.mat = (map, o) => { o = o || {}; const u = {map:{value:map}, tint:{value:new THREE.Color(o.tint == null ? 0xffffff : o.tint)}, glow:{value:new THREE.Color(o.glow || 0)}, amb:{value:V3(0, 0, 0)}, fade:{value:1}}; if (o.fing){ u.dis = {value:new THREE.Vector4()}; u.fL = {value:V3()}; u.fR = {value:V3()}; u.wL = {value:o.fing[0]}; u.wR = {value:o.fing[1]}; } for (const k in N.U) u[k] = N.U[k];
  return new THREE.ShaderMaterial({vertexShader:VS, fragmentShader:FS, uniforms:u, defines:Object.assign({}, o.baked ? {BAKED:1} : {}, o.fing ? {FING:1} : {}), skinning:!!o.skin, side:o.two ? THREE.DoubleSide : THREE.FrontSide}); };

/* ---------- textures: small, dirty, never smoothed ---------- */
N.paint = (w, h, f, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); f(g, w, h); const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; if (rep !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const grime = (g, w, h, s, n, a) => { const r = N.rng(s); for (let i = 0; i < n; i++){ const d = r() < .7; g.fillStyle = 'rgba(' + (d ? '10,8,4' : '190,180,140') + ',' + (r()*a).toFixed(3) + ')'; const z = 1 + r()*r()*w*.2; g.fillRect(r()*w | 0, r()*h | 0, z | 0 || 1, z*(.5 + r()) | 0 || 1); } };
const drips = (g, w, h, s, n, col) => { const r = N.rng(s); for (let i = 0; i < n; i++){ const x = r()*w | 0, L = h*(.15 + r()*.8); for (let y = 0; y < L; y++){ g.fillStyle = 'rgba(' + col + ',' + (.3*(1 - y/L)).toFixed(3) + ')'; g.fillRect(x + (r() < .1 ? 1 : 0), y, 1 + (r() < .3), 1); } } };
N.T = {
  paper: N.paint(64, 64, (g, w, h) => { g.fillStyle = '#8b8468'; g.fillRect(0, 0, w, h); g.fillStyle = '#7b7760'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 6, h); g.fillStyle = '#6d5648'; for (let y = 4; y < h; y += 16) for (let x = 3; x < w; x += 16){ g.fillRect(x, y, 2, 2); g.fillRect(x - 1, y + 2, 4, 1); g.fillRect(x + 8, y + 8, 2, 2); } grime(g, w, h, 4, 160, .2); }),
  green: N.paint(64, 64, (g, w, h) => { g.fillStyle = '#7f8a78'; g.fillRect(0, 0, w, h); grime(g, w, h, 6, 180, .16); g.fillStyle = 'rgba(40,46,38,.45)'; g.fillRect(0, h - 20, w, 20); g.fillStyle = '#3c4238'; g.fillRect(0, h - 21, w, 2); }),
  mud: N.paint(64, 64, (g, w, h) => { g.fillStyle = '#6e6756'; g.fillRect(0, 0, w, h); grime(g, w, h, 9, 220, .25); drips(g, w, h, 5, 10, '30,20,8'); }),
  lino: N.paint(64, 64, (g, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++){ g.fillStyle = (i + j) & 1 ? '#5e5b4c' : '#757058'; g.fillRect(i*16, j*16, 16, 16); } grime(g, w, h, 2, 220, .22); g.fillStyle = 'rgba(0,0,0,.3)'; for (let i = 0; i < 64; i += 16){ g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); } }),
  carpet: N.paint(64, 64, (g, w, h) => { const r = N.rng(3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){ const k = 46 + r()*22 | 0; g.fillStyle = 'rgb(' + (k + 22) + ',' + (k - 4) + ',' + (k - 8) + ')'; g.fillRect(x, y, 1, 1); } g.fillStyle = 'rgba(150,120,70,.35)'; for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16){ g.fillRect(x + 6, y + 2, 4, 12); g.fillRect(x + 2, y + 6, 12, 4); } grime(g, w, h, 21, 70, .3); }),
  tile: N.paint(64, 64, (g, w, h) => { g.fillStyle = '#39413c'; g.fillRect(0, 0, w, h); const r = N.rng(8); for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8){ const k = 118 + r()*26 | 0; g.fillStyle = 'rgb(' + (k - 8) + ',' + (k + 4) + ',' + (k - 12) + ')'; g.fillRect(x, y, 7, 7); } drips(g, w, h, 12, 14, '50,34,10'); grime(g, w, h, 13, 60, .3); }),
  ceil: N.paint(32, 32, (g, w, h) => { g.fillStyle = '#6f6e63'; g.fillRect(0, 0, w, h); const r = N.rng(5); for (let i = 0; i < 130; i++){ g.fillStyle = 'rgba(20,20,16,.35)'; g.fillRect(r()*w | 0, r()*h | 0, 1, 1); } g.fillStyle = '#403f38'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h); g.fillStyle = 'rgba(80,54,20,.25)'; g.fillRect(17, 12, 11, 9); g.fillRect(14, 15, 16, 4); }),
  wood: N.paint(32, 32, (g, w, h) => { const r = N.rng(11); for (let y = 0; y < h; y++){ const k = 62 + r()*22 | 0; g.fillStyle = 'rgb(' + (k + 18) + ',' + k + ',' + (k - 24) + ')'; g.fillRect(0, y, w, 1); } g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, w, 1); g.fillRect(0, 16, w, 1); grime(g, w, h, 6, 30, .25); }),
  door: N.paint(32, 64, (g, w, h) => { g.fillStyle = '#5d4a35'; g.fillRect(0, 0, w, h); g.fillStyle = '#46372a'; g.fillRect(5, 6, 22, 22); g.fillRect(5, 34, 22, 24); g.fillStyle = '#6f5a40'; g.fillRect(6, 7, 21, 1); g.fillRect(6, 35, 21, 1); grime(g, w, h, 17, 80, .3); g.fillStyle = '#a89a62'; g.fillRect(27, 33, 3, 3); }, false),
  metal: N.paint(32, 32, (g, w, h) => { g.fillStyle = '#5b605e'; g.fillRect(0, 0, w, h); grime(g, w, h, 19, 120, .25); drips(g, w, h, 3, 6, '90,44,12'); }),
  cloth: N.paint(32, 32, (g, w, h) => { const r = N.rng(41); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){ const k = 120 + ((x ^ y) & 1)*16 + r()*20 | 0; g.fillStyle = 'rgb(' + k + ',' + (k - 6) + ',' + (k - 22) + ')'; g.fillRect(x, y, 1, 1); } grime(g, w, h, 23, 50, .3); }),
  plastic: N.paint(16, 16, (g, w, h) => { g.fillStyle = '#b8ae90'; g.fillRect(0, 0, w, h); grime(g, w, h, 31, 40, .25); }),
  flesh: N.paint(64, 64, (g, w, h) => { const r = N.rng(77); g.fillStyle = '#4a3a2c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++){ const x = r()*w, y = r()*h, s = 2 + r()*7; g.fillStyle = 'rgba(' + (90 + r()*60 | 0) + ',' + (54 + r()*36 | 0) + ',' + (48 + r()*20 | 0) + ',.5)'; g.beginPath(); g.ellipse(x, y, s, s*.6, r()*3, 0, 7); g.fill(); } g.strokeStyle = 'rgba(20,8,10,.6)'; for (let i = 0; i < 14; i++){ g.beginPath(); let x = r()*w, y = r()*h; g.moveTo(x, y); for (let k = 0; k < 5; k++){ x += (r() - .5)*18; y += r()*12; g.lineTo(x, y); } g.stroke(); } g.fillStyle = 'rgba(220,214,180,.55)'; for (let i = 0; i < 26; i++) g.fillRect(r()*w | 0, r()*h | 0, 2, 1); }),
  white: N.paint(4, 4, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); })
};
/* a picture or a line of text on a small canvas */
