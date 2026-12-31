'use strict';
/* Say something at a monster out loud and it hears you. Works off its own listener, so it hears you with voice chat off. Players are told so before they start, and MONSTER HEARS YOU in the settings turns it off.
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
  let said = 0; const heard = raw => { if (INS.on || E.on || !S.go || N.menuOn || STG.def && STG.def.calm || !may() || Me.frozen > .4 && !N.nest.on) return 0; const m = near9(), v = judge(raw, !!m && (m[3] < 17 || m[2] === 'hunt' || m[2] === 'alert')); if (v === 2){ INS.play(m ? m[0] : undefined, m ? m[1] : undefined); return 2; } if (v && now() > said){ said = now() + 6; /* it knows its name */ N.act('ins', 1); } return v; };

  /* ---------- the listener. It says so before you start, and there is a switch for it in the settings ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; INS.can = !!SR; /* phones, tablets and Safari play a sound out loud every time the listener starts, and it has to start again every few seconds. There it stays off unless somebody asks for it */ const UA = navigator.userAgent, DING = INS.ding = /Android|iPhone|iPad|iPod|Oculus|Quest/i.test(UA) || navigator.maxTouchPoints > 1 && /Mac/.test(UA) || /Safari/.test(UA) && !/Chrom(e|ium)|Edg/.test(UA), may = () => DING ? N.opt.hearding === true : N.opt.monhear !== false;
  INS.start = () => { if (INS.recOn || !SR || INS.on || E.on || !may()) return; let r; try { r = INS.rec = new SR(); } catch(e){ return; } r.lang = 'en-US'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 2; r.onresult = e => { if (!may()) return; try { for (let i = e.resultIndex; i < e.results.length; i++){ const R = e.results[i]; for (let j = 0; j < R.length; j++) heard(R[j].transcript); } } catch(x){} }; r.onerror = e => { if (e && (e.error === 'not-allowed' || e.error === 'service-not-allowed')) INS.blocked = 1; }; r.onend = () => { if (INS.rec === r) INS.recOn = false; }; try { r.start(); INS.recOn = true; INS.at = now(); } catch(e){ INS.recOn = false; } };
  INS.stop = () => { INS.recOn = false; const r = INS.rec; INS.rec = null; try { r && r.abort(); } catch(e){} };
  /* with both switches off nothing holds the microphone at all: the light on the machine goes out */
  const rest = () => { if (AU.muted && !may() && AU.stream){ AU.stream.getTracks().forEach(t => { try { t.stop(); } catch(e){} }); AU.stream = null; AU.an = null; AU.level = 0; try { N.room && N.room.voice.send(null); } catch(e){} } };
  const mu = N.mute; N.mute = () => { mu(); if (!AU.muted && !AU.stream && AU.on) AU.mic(N.room); rest(); if (AU.muted) N.say(SR && may() ? 'Microphone off. Nobody can hear you. It still can.' : 'Microphone off. Nothing can hear you.', 3); };
  const _set = N.settings; N.settings = () => { const L = _set(), i = L.findIndex(q => q[0] === 'MICROPHONE'); L.splice(i + 1, 0, ['MONSTER HEARS YOU', !SR ? 'NOT IN THIS BROWSER' : may() ? 'ON' : 'OFF', () => { { const on9 = !may(); if (DING){ N.opt.hearding = on9; if (on9) N.say('This browser makes a sound each time it listens. Turn this off again if it bothers you.', 6); } else N.opt.monhear = on9; } INS.blocked = 0; if (!may()) INS.stop(); rest(); }]); return L; };

  /* ---------- what it looks like to the others. It is over before anybody can say anything ---------- */
  const T9 = 1.25; INS.gone = id => { const b = bodies.get(id); if (!b || E.on) return; const s = Math.random(), root = b.B.root; let t = 0, fl = 0, hit = 0; const at = () => (bodies.get(id) || b).P; const hd = {k:'look', t:0, s:9, a:0, sp:16}, t0 = now(); HZ.head.set(id, hd);
    task(9, dt => { if (!bodies.has(id)) return true; t = now() - t0; const k = clamp(t/T9, 0, 1); if ((fl -= dt) < 0){ fl = N.opt.flash ? .22 : lerp(.12, .035, k); HZ.m.set(id, {a:lerp(.9, 5.5, k*k)*(N.opt.flash ? 1 : rnd(.75, 1.25)), s:Math.random() < .5 ? s : 1 - s, v:Math.random()*5 | 0}); hd.a = rnd(-1.5, 1.5)*k; } root.scale.set(1 + rnd(-.18, .18)*k, 1 + rnd(-.05, .30)*k, 1 + rnd(-.18, .18)*k); if (!hit){ hit = 1; const p = at(), o = {at:p, near:5, wet:.5, dur:T9, muffle:W.clear(Me.pos, p) ? 14000 : 1800}; AU.play('screech1', Object.assign({vol:1.3*N.loud(), rate:1.25, drive:6}, o)); AU.play('screech2', Object.assign({vol:1.2*N.loud(), rate:1.6, drive:7}, o)); AU.play('rarescream', Object.assign({vol:1.1*N.loud(), rate:1.5, drive:5}, o)); const d = p.distanceTo(Me.pos); if (d < 9){ N.buzz(0, 1, T9*1000); N.buzz(1, 1, T9*1000); } } return t >= T9; },
      () => { /* snap */ root.scale.set(1, 1, 1); HZ.head.delete(id); HZ.m.delete(id); HZ.gone.add(id); INS.lost.add(id); try { AU.dropVoice(id); } catch(e){} if (S.go){ const p = at(); AU.play('crack1', {at:p, vol:1, rate:.8, near:5, wet:.3}); AU.play('poweroff1', {at:p, vol:.6, rate:1.6, near:4, dur:.3}); } }); };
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
  const st = N.stageTick; N.stageTick = dt => { st(dt); INS.lost.forEach(id => { if (bodies.has(id)) HZ.gone.add(id); else { INS.lost.delete(id); HZ.gone.delete(id); } }); if (!SR || INS.blocked) return; if (S.go && !E.on && !INS.on && may()){ if (!INS.recOn && now() > (INS.at || 0) + 3) INS.start(); } else if (INS.recOn) INS.stop(); };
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
