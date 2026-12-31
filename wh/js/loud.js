/* The strip at the bottom: how loud you are, and how loud is too loud right now. It goes by the same numbers as the ears of what is in there with you:
   your steps, your hands and your microphone fill it, the mark is where something would hear that from where it is standing, and it moves as it does. */
'use strict';
(() => {
 const NONE = 9, carry = (n, d, w) => { const L = clamp(n, 0, .8); return L*Math.max(0, 1 - d/(8 + 24*L))*w; };
 /* the quietest you would have to be more than, for this one to notice */
 const least = (d, w, min, from) => { for (let n = from; n < 1.001; n += .02) if (carry(n, d, w) > min) return n; return NONE; };
 const near = r => { const d = Math.hypot(r.x - Me.pos.x, r.z - Me.pos.z), n = STG.def.n, q = S.q || {}; if (d > 27.2) return NONE; const w = W.clear(V3(r.x, 1.3, r.z), V3(Me.pos.x, 1.2, Me.pos.z)) ? 1 : .62, any = least(d, w, .045, .10);
  if (r.k === 'it'){
   if (r.st === 'hunt') return d < 16 ? .10 : any;
   if (n === 30 && !q.op) return d < 17 ? .15/(d < 3 ? 1.5 : d < 7 ? 1 : .55) : NONE;
   if (n === 29 && !q.op) return r.st === 'sniff' && d < 6 ? .16 : NONE;
   if (n === 25 && !q.op) return d < 4 ? .10 : d < 9 ? .30 : NONE;
   return d < 11 ? Math.min(any, IT.conf.thr) : any; }
  if (r.k === 'stilt') return d < 1.5 ? Math.min(any, .14) : any;
  if (r.k === 'maw') return least(d, w, .2, .42);
  if (r.k === 'knot') return r.st === 'sniff' && d < 2.6 && w === 1 ? .30 : NONE;
  if (r.k === 'choir') return r.st === 'idle' ? least(d, w, .10, .10) : NONE;
  return NONE; };
 const ear = N.ear = () => { if (N.nest.on) return N.nest.v ? NONE : N.nest.st === 1 ? .13 : .10; if (S.clr || STL.on || now() < MON.quiet || MON.imm[me()] > now()) return NONE; let t = NONE; MON.rig.forEach(r => { t = Math.min(t, near(r)); });
  if (STG.def.n === 23 && S.q && !S.q.op && Me.pos.z < -.3 && Me.pos.z > -26 && Math.abs(Me.pos.x - OX) < 6.2) t = Math.min(t, .16); return t; };
 const w = 104, h = 18, SEG = 25; let c = null, g = null, tex = null, mesh = null, key = '', nx = 0, thr = NONE, mark = 1.2, red = 0;
 const COL = {quiet:['#3fae4a', '#7fe08a'], loud:['#b8932e', '#e8c558'], heard:['#c4201a', '#ff5040']};
 const draw = (n, m, st) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(0, 0, w, h); N.px.text(g, st === 'heard' ? 'IT HEARS YOU' : st === 'loud' ? 'LOUD' : 'QUIET', w/2, 2, 1, COL[st][1], .5);
  for (let i = 0; i < SEG; i++){ g.fillStyle = i < n ? COL[st][0] : i >= m ? '#3a1210' : '#1d2a1c'; g.fillRect(2 + i*4, 11, 3, 5); } if (m < SEG){ g.fillStyle = '#e8e2c8'; g.fillRect(1 + m*4, 10, 1, 7); } };
 N.meter = dt => { const on = N.playing && S.go && !N.menuOn && !N.opt.nometer && !(STG.def && STG.def.calm) && !STL.on && !(N.shut && now() < N.shut);
  if (!c){ if (!on) return; c = document.createElement('canvas'); c.width = w; c.height = h; c.id = 'loud'; c.setAttribute('aria-hidden', 'true'); g = c.getContext('2d'); $('hud').prepend(c); }
  if (mesh) mesh.visible = on && N.vr; const flat = on && !N.vr; c.style.display = flat ? 'block' : 'none'; if (!on){ red = 0; return; }
  if ((nx -= dt) < 0){ nx = .14; thr = ear(); } const v = Me.noise, over = v > thr; if (over) red = .4; else red -= dt; mark += (Math.min(thr, 1.2) - mark)*Math.min(1, dt*6);
  const st = red > 0 ? 'heard' : v > .42 ? 'loud' : 'quiet', /* the quiet end is where it matters, so it gets the room */ n = Math.round(Math.sqrt(clamp(Math.max(v < .012 ? 0 : v, N.dread ? N.dread.mb : 0), 0, 1))*SEG), m = Math.min(SEG, Math.round(Math.sqrt(Math.max(0, mark))*SEG)); N.loudNow = {v, thr, st};
  if (flat){ const z = innerWidth < 700 ? 1.6 : clamp(Math.round(innerHeight/330), 2, 5) + (N.isTouch ? 0 : 1), s = [z, innerWidth, innerHeight].join(); if (c.dataset.s !== s){ c.dataset.s = s; c.style.cssText = 'display:block;position:absolute;left:50%;bottom:max(6px,env(safe-area-inset-bottom));width:' + w*z + 'px;height:' + h*z + 'px;margin-left:' + -w*z/2 + 'px;image-rendering:pixelated'; } }
  else { if (!mesh){ tex = new THREE.CanvasTexture(c); tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.NearestFilter; mesh = new THREE.Mesh(new THREE.PlaneGeometry(.33, .33*h/w), new THREE.MeshBasicMaterial({map:tex, transparent:true, depthTest:false, fog:false})); mesh.renderOrder = 98; mesh.frustumCulled = false; N.scene.add(mesh); key = ''; }
   const f = V3(0, -.32, -.8).applyQuaternion(Me.hq).add(Me.pos); mesh.position.lerp(f, mesh.position.distanceTo(f) > 1 ? 1 : Math.min(1, dt*10)); mesh.lookAt(Me.pos); }
  const k = [n, m, st].join(); if (k === key) return; key = k; draw(n, m, st); if (tex) tex.needsUpdate = true; };
 const _set = N.settings; N.settings = () => { const L = _set(), i = L.findIndex(q => q[0] === 'VOICE MAKES NOISE'); L.splice(i + 1, 0, ['NOISE METER', N.opt.nometer ? 'OFF' : 'ON', () => { N.opt.nometer = !N.opt.nometer; }]); return L; };
})();
