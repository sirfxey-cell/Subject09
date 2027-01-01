'use strict';
/* Say something at a monster out loud and it hears you. Works off its own listener, so it hears you with voice chat off. Players are told so before they start, and MONSTER HEARS YOU in the settings turns it off.
   A face comes up in front of you, a voice plays, everyone else stops and turns with that face planted on them,
   and when the voice ends the monster screams, runs you down, and the tab dies. */
(() => {
  const E = N.end, INS = N.ins = {on:0, recOn:false, rec:null, started:0};

  /* ---------- the face, up in front of you ---------- */
  let fEl = null; const RAT = 1.274;
  const faceEl = () => { if (!fEl){ fEl = document.createElement('div'); fEl.id = 'insface'; fEl.style.cssText = 'position:fixed;left:50%;top:31%;transform:translate(-50%,-50%) scale(.25);height:50vh;max-height:430px;width:auto;opacity:0;pointer-events:none;z-index:7;background:#000;box-shadow:0 0 16vmin 11vmin #000;transform-origin:60% 24%;transition:opacity .22s linear, transform .45s cubic-bezier(.18,.82,.25,1)'; const img = document.createElement('img'); img.src = 'wh/img/insult2.jpg?v=1'; img.alt = ''; img.style.cssText = 'height:100%;width:auto;display:block;image-rendering:auto'; fEl.appendChild(img); (document.body || document.documentElement).appendChild(fEl); } return fEl; };
  /* a page cannot be seen from inside a headset, so in there it hangs in the air in front of you, with the same words under it */
  let t9 = null; const pre9 = () => t9 || (t9 = new THREE.TextureLoader().load('wh/img/insult2.jpg?v=1', t => { try { N.gl.initTexture(t); } catch(e){} })); let f3 = null; const face3 = v => { if (!N.vr && v) return; if (!v){ if (f3){ N.scene.remove(f3.g); f3.T[1].dispose(); f3.L.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); f3 = null; } return; } if (f3) return; const mk = (geo, o, n) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial(Object.assign({transparent:true, opacity:0, depthTest:false, depthWrite:false, fog:false}, o))); m.renderOrder = n; m.frustumCulled = false; return m; }, T = [pre9(), new THREE.CanvasTexture(quietEl().firstChild)]; T[1].magFilter = THREE.NearestFilter; T[1].minFilter = THREE.LinearFilter; const L = [mk(new THREE.SphereGeometry(3, 16, 12), {color:0, side:THREE.BackSide}, 95), mk(new THREE.PlaneGeometry(.78, .78*RAT), {map:T[0]}, 96), mk(new THREE.PlaneGeometry(.62, .16), {map:T[1]}, 97)], g = new THREE.Group(); L.forEach(m => g.add(m)); L[2].position.y = -.46; N.scene.add(g); const o = f3 = {g, L, T, t:0, r:0, yaw:Me.yaw}; task(8, dt => { if (f3 !== o) return true; o.t += dt; if (o.go) o.r = Math.min(1, o.r + dt/.8); const k = Math.min(1, o.t/.22), a = Math.atan2(Math.sin(Me.yaw - o.yaw), Math.cos(Me.yaw - o.yaw)); o.yaw += a*Math.min(1, dt*9); g.position.copy(Me.pos); g.rotation.y = o.yaw; const z = -lerp(1.15, .34, o.r*o.r); L[1].position.z = z; L[2].position.z = z + .02; L[1].position.y = -.24*o.r*o.r; L[1].position.x = o.go && !N.opt.flash ? rnd(-.012, .012) : 0; L[0].material.opacity = k; L[1].material.opacity = k; L[2].material.opacity = k*(1 - o.r); return false; }); };
  const faceShow = v => { face3(v); const e = faceEl(); if (v){ e.style.transition = 'opacity .22s linear, transform .45s cubic-bezier(.18,.82,.25,1)'; e.style.opacity = '1'; e.style.transform = 'translate(-50%,-50%) scale(1)'; } else { e.style.opacity = '0'; e.style.transform = 'translate(-50%,-50%) scale(.25)'; } };
  const faceRush = () => { if (f3) f3.go = 1; const e = faceEl(); e.style.transition = 'transform .55s ease-in, opacity .55s linear'; e.style.transform = 'translate(-50%,-50%) scale(3.4)'; };

  /* low-quality red Arial "be quiet", lowercase, like the out-of-time screen */
  let qEl = null;
  const quietEl = () => { if (!qEl){ const c = document.createElement('canvas'), g = c.getContext('2d'), FNT = '13px Arial, Helvetica, "Liberation Sans", sans-serif'; g.font = FNT; const w = Math.max(16, Math.ceil(g.measureText('be quiet').width) + 4), h = 18; c.width = w; c.height = h; g.font = FNT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ff0c04'; g.fillText('be quiet', w / 2, h / 2 + 1); const d = g.getImageData(0, 0, w, h), cl = (x) => Math.max(0, Math.min(255, x)); for (let k = 0; k < d.data.length; k += 4){ const a = d.data[k + 3], q = Math.round(a / 64) * 64; d.data[k] = cl(225 + (Math.random() - .5) * 70); d.data[k + 1] = Math.random() * 22; d.data[k + 2] = Math.random() * 16; d.data[k + 3] = a ? cl(q + (Math.random() - .5) * 40) : 0; } g.putImageData(d, 0, 0); qEl = document.createElement('div'); qEl.id = 'insquiet'; qEl.style.cssText = 'position:fixed;left:50%;top:63%;transform:translate(-50%,-50%);opacity:0;pointer-events:none;z-index:8;transition:opacity .2s linear'; c.style.cssText = 'image-rendering:pixelated;display:block;width:' + (w * 9) + 'px;height:' + (h * 9) + 'px'; qEl.appendChild(c); (document.body || document.documentElement).appendChild(qEl); } return qEl; };
  const quietShow = v => { quietEl().style.opacity = v ? '1' : '0'; };

  /* ---------- is there a monster to even talk to, and where ---------- */
  const monNear = () => { let best = null, bd = 28; MON.rig.forEach(r => { const d = Math.hypot(r.x - Me.pos.x, r.z - Me.pos.z); if (d < bd){ bd = d; best = r; } }); return best && [best.x, best.z, best.st, bd]; }; /* what is drawn, not what the host thinks: it has to work for everybody */

  /* ---------- did they just say something about it ---------- */
  /* two answers. Talking about it at all (0 < n < 2): it heard its name, and it comes to see who said it. Running it down (2): that is the end of whoever said it.
     A scared yelp, a loose curse or a word to a friend is neither. The words have to be aimed at the thing */
  const w = L => '(?:' + L.trim().split(/\s+\|\s+/).join('|') + ')', A1 = "[a-z']+ ", ANY = n => '(?:' + A1 + '){0,' + n + '}?';
  /* names that can only be the one thing */ const NOUN = w(`monsters? | creatures? | demons? | beasts? | ghosts? | zombies? | ghouls? | goblins? | gremlins? | mutants? | anomal(?:y|ies) | entit(?:y|ies) | abominations? | skin ?walkers? | wendigos? | boogey ?man | bogey ?man | slender ?man | mannequins? | sirens?`);
  /* and names that are only it when it is close */ const LOOSE = w(`(?:that|this|the|you) (?:(?:ugly|creepy|scary|gross|nasty|freaky|big|tall|long|little|stupid|dumb|fucking|freaking|damn|old) )*(?:thing|neck|smile|dude|guy|creep|weirdo|driver|attendant|freak|killer|clown|devil|alien) | freak | mr monster`), WHO = w(`it | he | she | that thing | this thing | that guy | this guy | bro | buddy | homie`);
  /* everything you can call something. Most of it is not even swearing */
  const BAD0 = `ugly | ugliest | uglier | hideous | disgusting | repulsive | stupid | stupidest | dumb | dumbest | dumber | (?:a |an |the |such an? |one )?(?:[a-z']+ )?(?:idiot | moron | dummy | dunce | doofus | goofball | airhead | bonehead | blockhead | dimwit | clown | joke | loser | failure | reject | wimp | wuss | weakling | coward | crybaby | baby | bum | bozo | dork | nerd | goober | weirdo | creep | loner | npc | slowpoke | scaredy cat | sad excuse | sorry excuse | embarrassment | disappointment | mama'?s boy | bitch | bastard | asshole | dumb ?ass | jack ?ass | dick(?:head)? | prick | pussy | cunt | whore | slut | twat | wanker | tosser | motherfucker | shithead | fucker | douche(?:bag)? | son of a bitch | piece of (?:shit|crap|trash|garbage|junk)) | idiotic | moronic | brainless | mindless | clueless | goofy | clownish | laughable | embarrassing | pathetic | pitiful | weak | weakest | wimpy | cowardly | chicken | harmless | toothless | lame | lamest | corny | cringe | cringy | cringey | cheesy | mid | trash | garbage | rubbish | basic | bummy | crusty | musty | ashy | greasy | stinky | stinks | smelly | funky | fat | fatso | chunky | chubby | skinny | scrawny | bony | lanky | bald | balding | snaggle ?tooth(?:ed)? | bug ?eyed | wrinkly | saggy | moldy | slow | slowest | sluggish | clumsy | washed(?: up)? | overrated | sucks | freakish | lonely | unloved | bitchy | shitty | crappy | retarded | dog ?shit | bullshit | ass
    | (?:built|shaped) (?:like|wrong|weird|different) [a-z]* | looks? like (?:trash|garbage|crap|shit|ass|a (?:clown|joke|foot|thumb|potato|raisin|rat|toe|noodle|wet [a-z]+|dollar store [a-z]+|knock ?off)|my (?:ex|grandma|grandpa|uncle|aunt|teacher|mom|dad|sister|brother|foot|dog)|he just|it just|it needs|he needs|your (?:mom|mother))
    | (?:not|isn'?t|ain'?t|wasn'?t|aren'?t) (?:even |all |really )?(?:that )?(?:scary|smart|strong|tough|threatening|impressive|cool|all that|shit|nothing)
    | needs? (?:a |an |some |to get |to )?(?:bath|shower|dentist|mint|breath mint|haircut|tic tac|therapy|therapist|glow up|new face|job|hug|life|skin ?care|makeup|moisturizer|chapstick|braces|gym|brush [a-z ]*teeth)
    | (?:has|have|got) (?:no|zero|negative) (?:friends|life|drip|swag|aura|rizz|game|bitches|lips|chin|hairline|skills?|brain|brains) | skill issue | negative aura`;
  /* things only a living thing is called; a door can be any of these too, so not on the strength of "it" */ const THINGY = ` | useless | worthless | pointless | hopeless | boring | gross | nasty | silly | ridiculous | terrible | awful | horrible at [a-z ]+ | bad at [a-z ]+ | junk | rotten | dusty | rank | reeks | smells | dense`;
  const BADP = w(BAD0.replace(/\n/g, ' ')), BAD = w((BAD0 + THINGY).replace(/\n/g, ' '));
  const BE = " ?(?:'?s|is|was|are|were|looks?|be|been|got|has|smells?|sounds?|seems?|acts?|moves?|runs?|'?re)?", AD = " (?:(?:so|too|really|very|super|such|a|an|the|one|just|literally|actually|honestly|lowkey|highkey|kinda|kind of|pretty|hella|mad|big|real|extremely|always|legit|straight up|seriously|also|still|absolutely|totally|being|acting|looking|fucking|freaking|frickin|damn|goddamn|as hell) )*", YOU = w(`you | u | ya | you'?re | youre | ur | yer | y'?all`);
  const R9 = L => new RegExp(L.map(q => "(?:^|[^a-z'])(?:" + q + ")(?![a-z'])").join('|'));
  const NO1 = "(?:can'?t|cannot|can not|won'?t|will never|could never|couldn'?t|never gonna|never going to|not gonna|not going to|ain'?t gonna|ain'?t going to|'?ll never)", FAM = "(?:grandma|granny|grandmother|grandpa|mom|mother|sister|little sister|little brother|brother|baby|dog|cat|hamster|goldfish|teacher|ex|toddler|snail|turtle)";
  const TOYOU = R9([YOU + BE + AD + BAD, YOU + AD + "(?:suck|smell|stink|reek|look (?:bad|weird|busted|rough|terrible))", "(?:stupid|ugly|dumb|pathetic|lame|slow|weak) (?:ass |little |old |looking )*(?:freak|thing|creep|clown|loser|idiot)",
    /* it cannot do its job */ NO1 + " (?:even |ever )?(?:catch|get|hurt|beat|scare|kill|outrun|spook|handle|touch) (?:me|us|anybody|anyone|nobody|no one|a fly|a snail)", "(?:you|u|it|he|she|that) (?:doesn'?t|don'?t|didn'?t|can'?t|never) (?:even )?(?:scare|scared|spook|impress) (?:me|us|anybody|anyone|nobody)", "(?:couldn'?t|can'?t) (?:catch|scare|hurt|beat|win|fight) (?:a|an|his way|its way) [a-z]+",
    "(?:not|never|ain'?t|isn'?t|nobody'?s|nobody is|no one is) (?:even )?(?:one bit |at all |a little |that )?(?:scared|afraid|frightened|terrified|shook|impressed) (?:of|by) (?:you|u|it|him|her|that|this)", 
    /* what you would do to it */ "(?:i|we|i'?d|i'?ll|we'?ll|i'?m|imma|ima|gonna|could|would|let me|somebody|someone|let'?s) " + ANY(3) + "(?:beat|fight|kill|slap|punch|kick|smack|destroy|end|smoke|body|fold|wreck|stomp|drop|box|clap|cook|roast|humble|choke|bully|embarrass|dunk on|knock out|hate|despise|laugh at|spit on) (?:up |out )?(?:you|u|him|her|this guy|that guy|that freak|this freak)", "(?:i|we|i'?d|i'?ll|imma|ima|gonna|could|would|let'?s) " + ANY(3) + "(?:fight|slap|punch|smack|bully|roast|humble|beat up|fold|embarrass|choke|spit on|laugh at) (?:it|that thing|this thing)",
    "(?:beat|whoop|kick|whip) (?:your|its|his|her) (?:ass|butt|behind|face)", "(?:fight me|square up|throw hands|catch (?:these|my) hands|come at me|bring it on|one v one me|1v1 me|what (?:are )?you gonna do|do something about it|come (?:and )?get (?:me|some)|i dare you|try and catch me|try to catch me|catch me if you can)",
    /* its family, its face */ "(?:your|its|his|her) (?:(?:ugly|stupid|dumb|big|fat|crusty|busted) )?(?:breath|face|teeth|hair|hairline|feet|legs|arms|neck|head|eyes|skin|voice|scream|outfit|toes|forehead|barber|dentist) ?(?:'?s |is |are |looks? |looking |got )?(?:so |really |all |kinda )?(?:ugly|busted|crusty|stinks?|nasty|trash|gross|dumb|stupid|weak|weird|goofy|funny|cheap|broke|crooked|like (?:shit|trash|garbage|ass))", "(?:your|its|his) (?:ugly|stupid|dumb|fat|crusty|busted) (?:ass |little |old )?[a-z]+", "(?:yo|your|its|his) (?:mom|momma|mama|mother|mommy)",
    "(?:my|your|a) " + FAM + " " + ANY(3) + "(?:scarier|faster|uglier|tougher|stronger|smarter|meaner|hits harder)", "(?:seen|met|fought) (?:scarier|worse|tougher|uglier) [a-z]+", "(?:scarier|uglier|faster|smarter|better looking|tougher) than (?:you|it|him|her)",
    "(?:nobody|no one|everybody|everyone) (?:likes?|loves?|cares? about|hates?|laughs? at|invited) (?:you|u|him|her)", "(?:go home|go cry|get lost|get a life|get a job|go to hell|get bent|go back to (?:bed|sleep|hell))", "(?:shut up|shut it|zip it|pipe down|shut the (?:fuck|hell) up) (?:you|ugly|monster|thing|freak|loser|stupid|clown|creep)", "(?:big l|take the l|hold that l|ratio|cope|cry about it|get good|git gud|too slow|nice try|you missed|missed me|not even close|touch grass|do better|is that all you(?:'?ve)? got|that all you got|try harder)",
    "(?:fuck|screw|forget|eff|frick|damn|to hell with|down with) (?:you|u|him|her|this thing|that thing|this guy|that guy|this freak|that freak|off)", "(?:suck|bite|kiss|lick|eat) (?:my|deez|these)", "what a (?:stupid |dumb |sad |total )?(?:joke|clown|loser|freak|bum|dork|nerd|wimp|baby|disappointment|let ?down|failure|goober|idiot|bitch)|so bad at (?:your|its|his) job|(?:one|zero) (?:star|stars|out of ten)|you had one job|you'?re fired|bozo"]);
  const HATE = "(?:hate|despise|laugh(?:ing)? at|make fun of|making fun of|roast(?:ing)?|bully(?:ing)?|(?:not|isn'?t|ain'?t|never) (?:even )?(?:scared|afraid|frightened) of|clown(?:ing)? on|beat up|fight|slap|punch|kick|smack|fuck|screw|damn|forget|eff|cursed?(?: out)?)", about = T => [T + BE + AD + BAD, T + ' ' + ANY(3) + "(?:is|looks|was|are|smells|sounds|'s)" + AD + BAD, BADP + ' (?:ass |old |little |looking )*' + T, "worst (?:ass )?" + T, HATE + ' (?:the|this|that|these|those|you|a|your) ' + ANY(2) + T, HATE + ' ' + T, T + " " + ANY(1) + NO1 + " (?:even |ever )?(?:catch|scare|hurt|beat|fight|get|kill|touch) [a-z]+", T + " (?:doesn'?t|don'?t|didn'?t|never) (?:even )?(?:scared?|spook|impress) [a-z]+", "(?:scarier|uglier|faster|smarter|tougher) than (?:the|this|that) " + ANY(1) + T];
  const ABOUT = R9(about(NOUN)), NEAR = R9([...about(LOOSE), WHO + BE + AD + BADP, WHO + " " + NO1 + " (?:even |ever )?(?:catch|scare|hurt|beat|fight|get|touch) [a-z]+", WHO + " (?:doesn'?t|don'?t|didn'?t) (?:even )?scare [a-z]+"]);
  const NAMED = R9([NOUN, "(?:it|he|she|that thing)(?:'?s| is) (?:coming|chasing|following|hunting|right (?:there|behind|here)|behind|looking at|watching|listening)"]);
  /* 0 nothing, 1 they are talking about it, 2 they are running it down. how: it is close enough that "it" and "you" can only mean the one thing */
  const judge = INS.judge = (raw, how) => { const t = ' ' + String(raw || '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/([fsb])\*+(ck|ch|t)?/g, (m, a, z) => a === 'f' ? 'fuck' : a === 's' ? 'shit' : 'bitch').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ') + ' '; if (ABOUT.test(t)) return 2; if (how && (TOYOU.test(t) || NEAR.test(t))) return 2; return NAMED.test(t) ? 1 : 0; };
  /* some places have something in them that is not on the list of things that walk */ const near9 = () => { const m = monNear(), a = STG.def && STG.def.anom && STG.def.anom(); return a && (!m || a[3] < m[3]) ? a : m; };
  let said = 0; const heard = raw => { if (INS.on || E.on || !S.go || N.menuOn || STG.def && STG.def.calm || !may() || Me.frozen > .4) return 0; const m = near9(), v = judge(raw, !!m && (m[3] < 17 || m[2] === 'hunt' || m[2] === 'alert')); if (v === 2){ INS.play(m ? m[0] : undefined, m ? m[1] : undefined); return 2; } if (v && now() > said){ said = now() + 6; /* it knows its name */ N.act('ins', 1); } return v; };

  /* ---------- the listener. It says so before you start, and there is a switch for it in the settings ---------- */
  /* on a phone or a headset it is a lot to fetch, so there it waits to be asked */ const SMALL = N.headset || N.isTouch || /Android|iPhone|iPad|iPod|Oculus|Quest/i.test(navigator.userAgent), may = () => SMALL ? N.opt.hear9 === true : N.opt.monhear !== false, can = () => EAR.can() && !EAR.no; INS.can = EAR.can();
  INS.start = () => { if (INS.recOn || !can() || INS.on || E.on || !may() || !AU.on) return; INS.recOn = true; EAR.fn = heard; EAR.start().then(() => { if (!EAR.on()) INS.recOn = false; }); };
  INS.stop = () => { INS.recOn = false; EAR.stop(); };
  /* with both switches off nothing holds the microphone at all: the light on the machine goes out */
  const rest = () => { if (AU.muted && !may() && AU.stream){ AU.stream.getTracks().forEach(t => { try { t.stop(); } catch(e){} }); AU.stream = null; AU.an = null; AU.level = 0; try { N.room && N.room.voice.send(null); } catch(e){} } };
  const mu = N.mute; N.mute = () => { mu(); if (!AU.muted && !AU.stream && AU.on) AU.mic(N.room); rest(); if (AU.muted) N.say(can() && may() ? 'Microphone off. Nobody can hear you. It still can.' : 'Microphone off. Nothing can hear you.', 3); };
  const _set = N.settings; N.settings = () => { const L = _set(), i = L.findIndex(q => q[0] === 'MICROPHONE'); L.splice(i + 1, 0, ['MONSTER HEARS YOU', !EAR.can() ? 'NOT IN THIS BROWSER' : EAR.no ? 'NO MICROPHONE' : !may() ? 'OFF' : EAR.st === 'load' ? 'GETTING READY' : 'ON', () => { const on9 = !may(); if (SMALL){ N.opt.hear9 = on9; if (on9) N.say('It downloads about 45 MB, once. Then it can hear you.', 6); } else N.opt.monhear = on9; EAR.no = 0; INS.blocked = 0; if (!may()) INS.stop(); rest(); }]); return L; };

  /* ---------- what it looks like to the others. It is over before anybody can say anything ---------- */
  /* they stop, their arms come out, the face goes, and the sound comes out of them. When it is over there is nobody in it */
  const SC9 = 1.15, T9 = SC9 + .85; INS.tp = new Map(); INS.gone = id => { const b = bodies.get(id); if (!b || E.on || INS.tp.has(id)) return; const s = Math.random(), root = b.B.root, t0 = now(), P = b.P.clone(), yaw = b.B.yaw9 === undefined ? 0 : b.B.yaw9, o = {P, yaw, q:b.hq.clone(), k:0}; INS.tp.set(id, o); let t = 0, fl = 0; try { FX.realface && FX.realface(id, 99); } catch(e){} let h = null; try { AU.dropVoice(id); } catch(e){}
    task(12, dt => { if (!bodies.has(id)) return true; t = now() - t0; o.k = clamp((t - .05)/.25, 0, 1); const w = clamp(t/SC9, 0, 1), hot = t > SC9 ? 1 : 0; if ((fl -= dt) < 0){ fl = N.opt.flash ? .3 : hot ? .045 : lerp(.28, .09, w); HZ.m.set(id, {a:(hot ? 5.5 : lerp(1.1, 3.2, w*w))*(N.opt.flash ? 1 : rnd(.8, 1.2)), s:Math.random() < .5 ? s : 1 - s, v:Math.random()*5 | 0}); o.tw = (hot ? .5 : .12)*rnd(-1, 1); } if (hot && !o.h){ o.h = 1; h = AU.play('curse3', {at:P, vol:1.5*N.loud(), near:6, wet:.1}); if (P.distanceTo(Me.pos) < 9){ N.buzz(0, 1, 850); N.buzz(1, 1, 850); } } return t >= T9; },
      () => { INS.tp.delete(id); HZ.head.delete(id); HZ.m.delete(id); HZ.gone.add(id); INS.lost.add(id); h && h.stop && h.stop(.03); if (S.go) AU.play('poweroff1', {at:P, vol:.6, rate:1.6, near:4, dur:.3}); }); };
  /* arms straight out, looking at whoever is looking */ const hp9 = HZ.pose; HZ.pose = (id, b, hs, yaw, dt) => { b.B.yaw9 = yaw; const o = INS.tp.get(id); if (!o) return hp9(id, b, hs, yaw, dt); b.B.root.visible = true; const c = Math.cos(o.yaw), n = Math.sin(o.yaw), arm = s => { const d = .30 + .46*o.k, y = lerp(-.55, -.22, o.k); return V3(o.P.x + s*d*c, o.P.y + y, o.P.z - s*d*n); }; b.B.flat = true; b.B.hqs = [null, null]; b.B.dirs = [V3(-c, 0, n), V3(c, 0, -n)]; b.B.vel.set(0, 0, 0); b.B.last.copy(o.P); o.q.slerp(lookQ(o.P, Me.pos, o.tw || 0), Math.min(1, dt*10)); if (o.y0 === undefined) o.y0 = o.P.y; /* and it stands up properly, for once */ o.P.y = lerp(o.y0, 1.31, o.k); b.B.pose(o.P, o.q, [arm(-1), arm(1)], o.yaw, 0, dt); if (b.tm) b.tm.visible = false; return true; };
  INS.lost = new Set();
  const act9 = N.stageAct; N.stageAct = (who, k, x) => { if (k !== 'ins') return act9(who, k, x); if (x === 2){ emit('ins', '*', who); return true; } const p = posOf(who); if (p && now() > (INS.hr || 0)){ INS.hr = now() + 3; PR.hear('voice', p, .75, who); PR.hear('slam', p, .5, who); } return true; };
  const ev9 = N.stageEv; N.stageEv = (k, x) => { if (k === 'ins'){ if (typeof x === 'string' && x !== me()) INS.gone(x); return true; } return ev9(k, x); };

  /* ---------- it happens ---------- */
  INS.play = (mx, mz) => {
    if (INS.on || E.on || !S.go) return; INS.on = 1; INS.stop(); N.act('ins', 2);
    try { if (N.menuOn) N.menu(false); } catch(e){}
    faceShow(1); quietShow(1); if (N.hz) N.hz.tags = 0; AU.duck(.4, .25);
    /* everyone else stops, turns, and wears it */
    (typeof all === 'function' ? all() : []).forEach(id => { if (id === me() || !bodies.has(id)) return; freezeId(id); if (N.hz){ N.hz.head.set(id, {k:'look', t:0, s:999}); } try { FX.realface && FX.realface(id, 999); } catch(e){} });
    let done = 0; const fin = () => { if (done) return; done = 1; INS.finale(mx, mz); };
    /* nothing at all for a moment, and then not even a second of it */ try { AU.load('curse3'); } catch(e){}
    INS.to = setTimeout(fin, SC9*1000);
  };

  INS.finale = (mx, mz) => {
    clearTimeout(INS.to);
    try { AU.play('curse3', {vol:1.15 * N.loud(), top:1, wet:0}); } catch(e){}
    faceRush();
    const boom = () => { try { E.kill(); } catch(e){ faceShow(0); quietShow(0); INS.on = 0; } };
    let fired = 0; const crash1 = () => { if (fired) return; fired = 1; boom(); };
    /* the world warps and comes apart under the jumpscare, then the tab dies */
    try { if (E && typeof E.rip === 'function'){ E.rip(.82, crash1); setTimeout(crash1, 1250); } else setTimeout(crash1, 900); } catch(e){ setTimeout(crash1, 900); }
  };

  /* a freeze that does not depend on distort's private binding */
  const freezeId = id => { try { if (N.hz && !N.hz.f.has(id)) N.hz.f.set(id, {t:0, wait:0, tilt:(Math.random() - .5) * .2}); } catch(e){} };

  /* keep the listener alive while a round is on, and the face ready */
  const st = N.stageTick; N.stageTick = dt => { st(dt); if (!INS.pre){ INS.pre = 1; pre9(); faceEl(); AU.load('curse3'); } INS.lost.forEach(id => { if (bodies.has(id)) HZ.gone.add(id); else { INS.lost.delete(id); HZ.gone.delete(id); } }); if (!can()) return; if (S.go && !E.on && !INS.on && may()){ if (!INS.recOn && now() > (INS.at || 0) + 3 && (INS.at = now())) INS.start(); } else if (INS.recOn) INS.stop(); };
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
