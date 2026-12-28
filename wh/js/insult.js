'use strict';
/* Say something at a monster out loud and it hears you. Works off its own listener, not the mic-hears-you setting.
   A face comes up in front of you, a voice plays, everyone else stops and turns with that face planted on them,
   and when the voice ends the monster screams, runs you down, and the tab dies. */
(() => {
  const E = N.end, INS = N.ins = {on:0, recOn:false, rec:null, started:0};

  /* ---------- the face, up in front of you ---------- */
  let fEl = null;
  const faceEl = () => { if (!fEl){ fEl = document.createElement('div'); fEl.id = 'insface'; fEl.style.cssText = 'position:fixed;left:50%;top:31%;transform:translate(-50%,-50%) scale(.25);height:50vh;max-height:430px;width:auto;opacity:0;pointer-events:none;z-index:7;background:#000;box-shadow:0 0 16vmin 11vmin #000;transition:opacity .22s linear, transform .45s cubic-bezier(.18,.82,.25,1)'; const img = document.createElement('img'); img.src = 'wh/img/insult.png?v=1'; img.alt = ''; img.style.cssText = 'height:100%;width:auto;display:block;image-rendering:auto'; fEl.appendChild(img); (document.body || document.documentElement).appendChild(fEl); } return fEl; };
  const faceShow = v => { const e = faceEl(); if (v){ e.style.transition = 'opacity .22s linear, transform .45s cubic-bezier(.18,.82,.25,1)'; e.style.opacity = '1'; e.style.transform = 'translate(-50%,-50%) scale(1)'; } else { e.style.opacity = '0'; e.style.transform = 'translate(-50%,-50%) scale(.25)'; } };
  const faceRush = () => { const e = faceEl(); e.style.transition = 'transform .55s ease-in, opacity .55s linear'; e.style.transform = 'translate(-50%,-50%) scale(3.4)'; };

  /* low-quality red Arial "be quiet", lowercase, like the out-of-time screen */
  let qEl = null;
  const quietEl = () => { if (!qEl){ const c = document.createElement('canvas'), g = c.getContext('2d'), FNT = '13px Arial, Helvetica, "Liberation Sans", sans-serif'; g.font = FNT; const w = Math.max(16, Math.ceil(g.measureText('be quiet').width) + 4), h = 18; c.width = w; c.height = h; g.font = FNT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ff0c04'; g.fillText('be quiet', w / 2, h / 2 + 1); const d = g.getImageData(0, 0, w, h), cl = (x) => Math.max(0, Math.min(255, x)); for (let k = 0; k < d.data.length; k += 4){ const a = d.data[k + 3], q = Math.round(a / 64) * 64; d.data[k] = cl(225 + (Math.random() - .5) * 70); d.data[k + 1] = Math.random() * 22; d.data[k + 2] = Math.random() * 16; d.data[k + 3] = a ? cl(q + (Math.random() - .5) * 40) : 0; } g.putImageData(d, 0, 0); qEl = document.createElement('div'); qEl.id = 'insquiet'; qEl.style.cssText = 'position:fixed;left:50%;top:63%;transform:translate(-50%,-50%);opacity:0;pointer-events:none;z-index:8;transition:opacity .2s linear'; c.style.cssText = 'image-rendering:pixelated;display:block;width:' + (w * 9) + 'px;height:' + (h * 9) + 'px'; qEl.appendChild(c); (document.body || document.documentElement).appendChild(qEl); } return qEl; };
  const quietShow = v => { quietEl().style.opacity = v ? '1' : '0'; };

  /* ---------- is there a monster to even talk to, and where ---------- */
  const monNear = () => { const L = (N.mon && N.mon.L) || []; let best = null, bd = 1e9; for (const m of L){ if (!m || m.st === 'hide') continue; const d = Math.hypot(m.x - Me.pos.x, m.z - Me.pos.z); if (d < bd){ bd = d; best = m; } } return best && bd < 28 ? [best.x, best.z, best.st, bd] : null; };

  /* ---------- did they just say something to it ---------- */
  /* a scared yelp or a loose curse must NOT set it off. It only fires when the words themselves are aimed at the thing:
     either the monster is named, or the sentence is a second-person taunt that only makes sense said TO something chasing you.
     Between the naming words and the taunt patterns below this covers many hundreds of real phrasings. */
  const MONNOUN = /\b(monster|monsters|creature|creatures|demon|demons|beast|beasts|freak|freaks|ghost|ghosts|zombie|zombies|clown|clowns|siren|devil|devils|stilt|crab|sheet|maw|root|usher)\b/;
  const THINGREF = /\b(that|this|the|ugly|creepy|scary|gross|nasty|horrible|freaky|dumb|stupid|slow|big|tall|dirty|rotten|little) (thing|creature|freak|guy|fella|fuck|idiot|bastard|clown)\b/;
  const DIRECT = new RegExp([
    "\\b(you|u|ya|yer|your) ?('?re|r|are)? ?(so|too|really|very|super|such|a|one|mad|big|real)? ?(slow|ugly|stupid|dumb|weak|pathetic|gross|nasty|hideous|disgusting|lame|trash|garbage|worthless|clumsy|blind|dead|nothing|slowpoke|coward|chicken|scared|ridiculous|joke|loser|wimp|useless|harmless|terrible|awful|baby|washed|done|finished|basic|mid|bum|dumb ?ass|a ?bitch|suck|sucks)\\b",
    "\\b(can'?t|cannot|can ?not|wo'?nt|will never|could never|never (gonna|going to)|not (gonna|going to)|no way (you|u)|ya can'?t|you'?ll never|aint gonna|ain'?t) (catch|get|reach|touch|find|hurt|have|take|grab|see|hit|stop|caught|catching) (me|us)\\b",
    "\\b(come|c'?mon|come on|bring it|get|try|catch|come and|get over) (on|and)? ?(get|catch|at|over|here|for)? ?(me|us|it|some|here|closer|then)?\\b",
    "\\b(is that|that'?s) (all|it)\\b",
    "\\b(i'?m|im|i am|we'?re|were) (not )?(even )?(scared|afraid|frightened|worried|shook)\\b",
    "\\b(you|u) (do ?n'?t|cant|can'?t) scare (me|us)\\b",
    "\\b(leave|get) (me|us)? ?(alone|away)\\b",
    "\\b(stay|get|back|step) (back|away|off)\\b",
    "\\b(i|we) (see|know|found|hear|spot) (you|u|ya|where you)\\b",
    "\\b(nice try|too slow|missed me|you missed|try again|not even close|over here|right here|catch up|keep up|so slow|real slow|slow poke|whiff|get good|git gud|cope|L|ratio|skill issue)\\b",
    "\\b(fight me|square up|throw hands|one v one|one on one|lets go|let'?s go|come at me|catch these hands)\\b",
    "\\b(your|yer) (mom|momma|mother|face|breath|mama)\\b",
    "\\bha(ha)+ (you|u)? ?(cant|can'?t|slow|missed)?\\b"
  ].join("|"));
  const heard = raw => { if (INS.on || E.on || !S.go || Me.frozen > .4) return; const txt = ' ' + String(raw || '').toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ') + ' '; const mon = monNear(); if (!mon) return; const named = MONNOUN.test(txt) || THINGREF.test(txt), directed = DIRECT.test(txt), close = mon[3] < 11 || mon[2] === 'hunt' || mon[2] === 'alert'; if (named && mon[3] < 28) INS.play(mon[0], mon[1]); else if (directed && close) INS.play(mon[0], mon[1]); };

  /* ---------- the listener: its own mic tap, nothing to do with voice chat ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  INS.start = () => { if (INS.recOn || !SR || INS.on || E.on) return; let r; try { r = INS.rec = new SR(); } catch(e){ return; } r.lang = 'en-US'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 2; r.onresult = e => { try { for (let i = e.resultIndex; i < e.results.length; i++){ const R = e.results[i]; for (let j = 0; j < R.length; j++) heard(R[j].transcript); } } catch(x){} }; r.onerror = e => { if (e && (e.error === 'not-allowed' || e.error === 'service-not-allowed')) INS.blocked = 1; }; r.onend = () => { INS.recOn = false; if (!INS.blocked && S.go && !E.on && !INS.on) setTimeout(() => INS.start(), 900); }; try { r.start(); INS.recOn = true; } catch(e){ INS.recOn = false; } };
  INS.stop = () => { INS.recOn = false; try { INS.rec && INS.rec.stop(); } catch(e){} };

  /* ---------- it happens ---------- */
  INS.play = (mx, mz) => {
    if (INS.on || E.on || !S.go) return; INS.on = 1; INS.stop();
    try { if (N.menuOn) N.menu(false); } catch(e){}
    faceShow(1); quietShow(1); if (N.hz) N.hz.tags = 0; AU.duck(.4, .25);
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
    const boom = () => { try { E.kill(); } catch(e){ faceShow(0); quietShow(0); INS.on = 0; } };
    let fired = 0; const crash1 = () => { if (fired) return; fired = 1; boom(); };
    /* the world warps and comes apart under the jumpscare, then the tab dies */
    try { if (E && typeof E.rip === 'function'){ E.rip(1.6, crash1); setTimeout(crash1, 2800); } else setTimeout(crash1, 900); } catch(e){ setTimeout(crash1, 900); }
  };

  /* a freeze that does not depend on distort's private binding */
  const freezeId = id => { try { if (N.hz && !N.hz.f.has(id)) N.hz.f.set(id, {t:0, wait:0, tilt:(Math.random() - .5) * .2}); } catch(e){} };

  /* keep the listener alive while a round is on */
  const st = N.stageTick; N.stageTick = dt => { st(dt); if (!SR || INS.blocked) return; if (S.go && !E.on && !INS.on){ if (!INS.recOn) INS.start(); } else if (INS.recOn && (!S.go || E.on)) INS.stop(); };
  INS.testHeard = heard; /* for headless checks */

  /* ---------- the owner's troll menu: play any cutscene on a screen (a target's, or your own) ---------- */
  N.troll = name => {
    try {
      if (!S.go) return;
      const F = N.dir && N.dir.FX;
      if (name === 'end'){ if (!E.on) E.play([me(), 'troll', Math.random() * 1e6 | 0]); return; }
      if (name === 'bequiet'){ if (!INS.on && !E.on) INS.play(); return; }
      if (E.on || (N.hz && N.hz.on) || INS.on) return;
      if (name === 'incident'){ if (F && F.inc) F.inc({s:Math.random() * 1e6 | 0, p:2.4, d:16, a:['stay']}); return; }
      if (name === 'copycat'){ if (F && F.copycat) F.copycat(11); return; }
      if (name === 'inwall'){ if (F && F.inwall) F.inwall(); return; }
      if (name === 'blink'){ if (F && F.blink) F.blink(); return; }
    } catch(e){}
  };
  window.S09Troll = N.troll;

  /* ---------- green low-quality lowercase "claimed", shown once when the owner code is taken ---------- */
  let clEl = null;
  const claimedEl = () => { if (!clEl){ const c = document.createElement('canvas'), g = c.getContext('2d'), FNT = '13px Arial, Helvetica, "Liberation Sans", sans-serif'; g.font = FNT; const w = Math.max(16, Math.ceil(g.measureText('claimed').width) + 4), h = 18; c.width = w; c.height = h; g.font = FNT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#12ff3a'; g.fillText('claimed', w / 2, h / 2 + 1); const d = g.getImageData(0, 0, w, h), cl = x => Math.max(0, Math.min(255, x)); for (let k = 0; k < d.data.length; k += 4){ const a = d.data[k + 3], q = Math.round(a / 64) * 64; d.data[k] = cl(Math.random() * 30); d.data[k + 1] = cl(205 + (Math.random() - .5) * 70); d.data[k + 2] = cl(Math.random() * 34); d.data[k + 3] = a ? cl(q + (Math.random() - .5) * 40) : 0; } g.putImageData(d, 0, 0); clEl = document.createElement('div'); clEl.id = 'ownclaim'; clEl.style.cssText = 'position:fixed;left:50%;top:44%;transform:translate(-50%,-50%);opacity:0;pointer-events:none;z-index:9;transition:opacity .25s linear'; c.style.cssText = 'image-rendering:pixelated;display:block;width:' + (w * 9) + 'px;height:' + (h * 9) + 'px'; clEl.appendChild(c); (document.body || document.documentElement).appendChild(clEl); } return clEl; };
  N.claimed = () => { const e = claimedEl(); e.style.opacity = '1'; clearTimeout(N.claimed.t); N.claimed.t = setTimeout(() => { e.style.opacity = '0'; }, 2600); };
  window.S09OnOwner = N.claimed;
})();
