'use strict';
/* Say something at a monster out loud and it hears you. Works off its own listener, not the mic-hears-you setting.
   A face comes up in front of you, a voice plays, everyone else stops and turns with that face planted on them,
   and when the voice ends the monster screams, runs you down, and the tab dies. */
(() => {
  const E = N.end, INS = N.ins = {on:0, recOn:false, rec:null, started:0};

  /* ---------- the face, up in front of you ---------- */
  let fEl = null;
  const faceEl = () => { if (!fEl){ fEl = document.createElement('div'); fEl.id = 'insface'; fEl.style.cssText = 'position:fixed;left:50%;top:33%;transform:translate(-50%,-50%) scale(.25);width:54vmin;max-width:540px;opacity:0;pointer-events:none;z-index:7;background:#000;box-shadow:0 0 22vmin 14vmin #000;transition:opacity .22s linear, transform .45s cubic-bezier(.18,.82,.25,1)'; const img = document.createElement('img'); img.src = 'wh/img/insult.png?v=1'; img.alt = ''; img.style.cssText = 'width:100%;display:block;image-rendering:auto'; fEl.appendChild(img); (document.body || document.documentElement).appendChild(fEl); } return fEl; };
  const faceShow = v => { const e = faceEl(); if (v){ e.style.transition = 'opacity .22s linear, transform .45s cubic-bezier(.18,.82,.25,1)'; e.style.opacity = '1'; e.style.transform = 'translate(-50%,-50%) scale(1)'; } else { e.style.opacity = '0'; e.style.transform = 'translate(-50%,-50%) scale(.25)'; } };
  const faceRush = () => { const e = faceEl(); e.style.transition = 'transform .55s ease-in, opacity .55s linear'; e.style.transform = 'translate(-50%,-50%) scale(3.4)'; };

  /* ---------- is there a monster to even talk to, and where ---------- */
  const monNear = () => { const L = (N.mon && N.mon.L) || []; let best = null, bd = 1e9; for (const m of L){ if (!m || m.st === 'hide') continue; const d = Math.hypot(m.x - Me.pos.x, m.z - Me.pos.z); if (d < bd){ bd = d; best = m; } } return best && bd < 28 ? [best.x, best.z, best.st, bd] : null; };

  /* ---------- did they just say something to it ---------- */
  const MONW = /\b(monster|monsters|creature|creatures|demon|demons|beast|beasts|freak|freaks|ghost|ghosts|thing|things|zombie|zombies|clown|siren|stilt|crab|sheet|maw|root|usher)\b/;
  const CURSE = /(f+\s*u+\s*c+\s*k+|sh+i+t+|b+i+t+c+h|bastard|asshole|\bdick\b|\bcunt\b|motherf|screw you|\bpiss)/;
  const INSULT = /\b(slow|slowpoke|ugly|stupid|dumb|idiot|weak|pathetic|loser|trash|garbage|sucks?|lame|coward|scared|chicken|cant|can.?t|catch me|too slow|get me|die|dead|kill you|hate you|gross|nasty|disgusting|wimp|bum)\b/;
  const heard = raw => { if (INS.on || E.on || !S.go || Me.frozen > .4) return; const txt = ' ' + String(raw || '').toLowerCase().replace(/[^a-z' ]+/g, ' ') + ' '; const mon = monNear(); if (!mon) return; const strong = MONW.test(txt), curse = CURSE.test(txt), insult = INSULT.test(txt), close = mon[3] < 11 || mon[2] === 'hunt' || mon[2] === 'alert'; if (strong || ((curse || insult) && close) || (curse && mon[3] < 17)) INS.play(mon[0], mon[1]); };

  /* ---------- the listener: its own mic tap, nothing to do with voice chat ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  INS.start = () => { if (INS.recOn || !SR || INS.on || E.on) return; let r; try { r = INS.rec = new SR(); } catch(e){ return; } r.lang = 'en-US'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 2; r.onresult = e => { try { for (let i = e.resultIndex; i < e.results.length; i++){ const R = e.results[i]; for (let j = 0; j < R.length; j++) heard(R[j].transcript); } } catch(x){} }; r.onerror = e => { if (e && (e.error === 'not-allowed' || e.error === 'service-not-allowed')) INS.blocked = 1; }; r.onend = () => { INS.recOn = false; if (!INS.blocked && S.go && !E.on && !INS.on) setTimeout(() => INS.start(), 900); }; try { r.start(); INS.recOn = true; } catch(e){ INS.recOn = false; } };
  INS.stop = () => { INS.recOn = false; try { INS.rec && INS.rec.stop(); } catch(e){} };

  /* ---------- it happens ---------- */
  INS.play = (mx, mz) => {
    if (INS.on || E.on || !S.go) return; INS.on = 1; INS.stop();
    try { if (N.menuOn) N.menu(false); } catch(e){}
    faceShow(1); if (N.hz) N.hz.tags = 0; AU.duck(.4, .25);
    /* everyone else stops, turns, and wears it */
    (typeof all === 'function' ? all() : []).forEach(id => { if (id === me() || !bodies.has(id)) return; freezeId(id); if (N.hz){ N.hz.head.set(id, {k:'look', t:0, s:999}); } try { FX.realface && FX.realface(id, 999); } catch(e){} });
    let done = 0; const fin = () => { if (done) return; done = 1; INS.finale(mx, mz); };
    try { AU.play('insultvoice', {vol:1 * N.loud(), top:1, wet:.12, end:fin}); } catch(e){}
    INS.to = setTimeout(fin, 11600);
  };

  INS.finale = (mx, mz) => {
    clearTimeout(INS.to);
    const px = mx === undefined ? Me.pos.x - Math.sin(Me.yaw) * 6 : mx, pz = mz === undefined ? Me.pos.z - Math.cos(Me.yaw) * 6 : mz;
    try { AU.play('rarescream', {at:V3(px, 1.4, pz), vol:.95 * N.loud(), top:1, wet:.12, rate:.9, drive:5}); } catch(e){}
    try { if (typeof runStart === 'function') runStart([px, pz, me(), 9.4, Math.random() * 6 | 0, 0, 1]); } catch(e){}
    faceRush();
    setTimeout(() => { try { E.kill(); } catch(e){ faceShow(0); INS.on = 0; } }, 780);
  };

  /* a freeze that does not depend on distort's private binding */
  const freezeId = id => { try { if (N.hz && !N.hz.f.has(id)) N.hz.f.set(id, {t:0, wait:0, tilt:(Math.random() - .5) * .2}); } catch(e){} };

  /* keep the listener alive while a round is on */
  const st = N.stageTick; N.stageTick = dt => { st(dt); if (!SR || INS.blocked) return; if (S.go && !E.on && !INS.on){ if (!INS.recOn) INS.start(); } else if (INS.recOn && (!S.go || E.on)) INS.stop(); };
  INS.testHeard = heard; /* for headless checks */
})();
