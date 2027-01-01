/* In the mazes there is only ever one of them. It starts a long way off, the lights go when it is close, it screams before it runs, and if you get out of its sight it loses you.
   When it is done with you, or you with it, it is quiet for a while, and the next one is somebody else. The host decides all of it. */
'use strict';
{ const O1 = N.one9 = {tok:0, rest:0, born:0, was:0, last:'', fin:0, log:[], near:() => { let n = 99; MON.rig.forEach(r => { n = Math.min(n, r.near); }); return n; }}, deep = () => clamp((STG.n - 1)/48, 0, 1), out = m => m.st !== 'hide';
/* somewhere you would have to walk to, not just the other side of the wall */ const spot = () => { const P = all().map(posOf).filter(Boolean); if (!P.length) return null; const q = one(P); NAV.build(); const D = NAV.flood(NAV.near(q.x, q.z)), L = []; SPOTS.forEach(s => { const k = NAV.at(s[0], s[1]), l = k >= 0 && D[k] >= 0 ? D[k]*.4 : -1; if (l > 15 && l < 46 && P.every(p => Math.hypot(p.x - s[0], p.z - s[1]) > 7)) L.push(s); }); const F = L.filter(s => !anyLooks(V3(s[0], 1.3, s[1]))); return F.length ? one(F) : null; };
/* how most of them go about it */ const stalk = (m, dt, P) => { const t = now(), n = P[0], hard = MON.hard(); if (!n){ goHide(m, 20, 40); return; } const v = P.find(q => q.id === m.tg) || n, sees = v.d < 12 && !wallM(m, v), fin = O1.fin;
  switch (m.st){ case 'idle': if (m.t < 0){ m.tg = n.id; mset(m, 'wander', 60); } return;
    case 'wander': if (sees){ mset(m, 'alert', 1.5); return; } if (m.t < 0 && !eyeOn(m, .3, 20)){ goHide(m, 20, 40); return; } if (goM(m, v.p.x, v.p.z, fin ? 2.5 : 1.35 + .5*deep(), dt) === null) goHide(m, 5, 9); return;
    case 'alert': turnTo(m, v.p.x, v.p.z, Math.min(1, dt*6)); if (m.t < 0){ m.ls = t; m.h0 = t; mset(m, 'hunt', 30); } return;
    case 'hunt': if (sees){ m.ls = t; m.gx2 = v.p.x; m.gz2 = v.p.z; } if (v.d < .9 && sees){ catchM(m, v); return; } if (t - m.ls > (fin ? 7 : 2.6) || t - m.h0 > (fin ? 40 : 13)){ mset(m, 'sniff', 2.2); return; } goM(m, t - m.ls < 1.2 ? v.p.x : m.gx2, t - m.ls < 1.2 ? v.p.z : m.gz2, (2.85 + .35*deep())*hard, dt); return;
    case 'sniff': turnTo(m, m.x + Math.sin(t*1.7), m.z + Math.cos(t*1.7), Math.min(1, dt*3)); if (sees && v.d < 4){ m.ls = t; mset(m, 'hunt', 30); return; } if (m.t < 0){ m.to = farSpot(m, 10, 50) || one(SPOTS); mset(m, 'flee', 9); } return;
    case 'flee': if (goM(m, m.to[0], m.to[1], 2.2, dt) !== false || m.t < 0 && !eyeOn(m, .3, 20)) goHide(m, 20, 40); return;
    default: mset(m, 'wander', 40); } };
['maw', 'root', 'hang', 'knot', 'long', 'lure', 'drown', 'choir'].forEach(k => { const o = BRAIN[k]; BRAIN[k] = Object.assign({}, o, {tick(m, dt, P){ STG.def.maze ? stalk(m, dt, P) : o && o.tick && o.tick(m, dt, P); }}); if (o && o.hear) BRAIN[k].hear = (...a) => { if (!STG.def.maze) o.hear(...a); }; });
const _h = MON.host; MON.host = dt => { const d = STG.def; if (!d || !d.maze){ _h(dt); return; } const t = now();
  if (O1.tok !== STG.tok){ Object.assign(O1, {tok:STG.tok, was:0, last:'', fin:0, c:MON.catches || 0, rest:t + rnd(.8, 1.2)*lerp(50, 24, deep())}); }
  /* nobody lets themselves in */ MON.L.forEach(m => { if (!out(m)) m.t = Math.max(m.t, 9); }); _h(dt); if (S.clr || !S.go) return;
  const c = MON.catches || 0; if (c !== O1.c){ O1.c = c; MON.L.forEach(m => { if (out(m)) goHide(m, 20, 40); }); O1.was = 0; O1.fin = 2; O1.rest = t + rnd(28, 42); return; }
  const L = MON.L.filter(out); if (L.length > 1){ const k = L.find(m => m === O1.cur) || L[0]; L.forEach(m => { if (m !== k) goHide(m, 20, 40); }); }
  if (EYE.fin && !O1.fin){ O1.fin = 1; if (!L.length) O1.rest = Math.min(O1.rest, t + 1.5); }
  if (L.length){ const m = O1.cur && out(O1.cur) ? O1.cur : L[0]; if (t - O1.born > 75 && !['hunt', 'alert'].includes(m.st) && !eyeOn(m, .3, 22)) goHide(m, 20, 40); return; }
  if (O1.was){ O1.was = 0; if (O1.fin === 1) O1.fin = 2; O1.rest = Math.max(O1.rest, t + rnd(20, 34)*lerp(1.15, .65, deep())); return; }
  if (t < O1.rest || t < MON.quiet || DIR.run || STL.on || HZ.on || MON.jr || !MON.L.length) return;
  const W9 = MON.L.filter(m => m.k !== O1.last), m = one(W9.length ? W9 : MON.L), s = spot(); if (!s){ O1.rest = t + 2; return; } m.x = s[0]; m.z = s[1]; m.yaw = rnd(0, 6.28); m.tg = null; m.plan = ''; m.to = null; mset(m, 'idle', rnd(.6, 1.6)); O1.cur = m; O1.last = m.k; O1.born = t; O1.was = 1; O1.log.push([Math.round(t), m.k]); }; }
