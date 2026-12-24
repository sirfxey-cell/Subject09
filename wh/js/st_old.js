/* The four stages that live in the first building. The older rules (stage2.js) still run them; this says where each one starts, what is shut, and when you are out. */
'use strict';
const oldBegin = (step, o) => { Object.assign(S, {step}, o || {}); H2.o = {O:1}; H2.late = []; H2.ov = null; };
stage({n:1, old:1, name:'THE ABANDONED FACILITY', first:'The power is off. Three fuses are missing.', start:[0, 3.4, 0], rooms:['rec', 'hall', 'A', 'B', 'C', 'W', 'K'], pw:0, step:1, low:1, spots:0,
  mons:[{k:'stilt', at:[0, -31], wait:4, when:() => S.step > 3 && S.step < 6}, {k:'crab', wait:50, when:() => S.step < 4 && S.step > 1}],
  begin(){ S.pw = 0; S.step = 1; }, lock:i => i === 6 ? S.step < 6 : undefined, avail:i => i < 3,
  obj:() => { const fit = S.f.slice(0, 3).filter(x => x === 'k').length, two = count() > 1; return S.step < 2 || S.step === 4 ? (S.step === 4 ? 'Something took a fuse back. Follow the music box. ' : 'Find the 3 fuses. The breakers are at the end of the hall. ') + '(' + fit + ' of 3)' : S.step === 3 ? 'The power is on. Get to the painted door in reception.' : S.step === 6 ? 'The painted door is open. Get out.' : two ? 'Two levers, pulled together: breaker room and reception.' : 'Pull the breaker lever.'; },
  host(dt){ if (S.step === 0) S.step = 1; if (S.step === 3){ STG.st.t = (STG.st.t || 0) + dt; if (STG.st.t > 30 || STG.st.t > 6 && nearAny(4.5, 1.6, 2.6)) sabotage(); } if (S.step === 6 && anyIn('P')) N.stageDone(); },
  goal:() => S.step === 3 ? [4.6, 1, 1.6] : S.step === 6 ? [8.4, 1, 1.6] : undefined });
stage({n:2, old:1, name:'THE CHILDREN\u2019S AREA', first:'Put everything back in its place.', start:[7.4, 1.6, -1.57], rooms:['P', 'N', 'O', 'D'], step:10, fogC:[.022, .020, .020],
  mons:[{k:'crab', wait:45, when:() => S.step === 11}, {k:'usher', wait:26, near:4, when:() => S.step === 10}],
  begin(){ oldBegin(10); S.f = S.f.map((v, i) => i < 3 ? 'k' : 'h'); }, lock:i => i === 6 ? true : undefined, avail:i => i > 2 && i < 7,
  obj:() => S.step < 11 ? 'Three toys are in the wrong place. Look at the pictures in the cubbies. (' + toys() + ' of 3)' : S.step === 11 ? 'The door at the end of the hallway needs four numbers. Look for the red suns.' : 'The door is open. Get out.',
  host(){ if (S.step > 11 && anyIn('OC')) N.stageDone(); }, goal:() => S.step > 11 ? [10, 1, 20.6] : undefined });
stage({n:6, old:1, name:'THE OBSERVATION FACILITY', first:'Something in here only moves while you watch it.', start:[10, 20.2, -1.57], rooms:['D', 'OC', 'OB', 'Q', 'MC', 'MS', 'MM'], step:12,
  mons:[{k:'usher', wait:20, near:6}, {k:'sheet', wait:60, when:() => S.step > 13}],
  begin(){ oldBegin(12); S.f = S.f.map((v, i) => i < 6 ? 'k' : 'h'); S.d |= 1 << 11; }, lock:i => i === 10 ? true : undefined, avail:i => i > 6 && i < 10,
  obj:() => { switch (S.step){ case 12: return 'The cameras are dead. Two parts are missing from the box on the wall. (' + (HAVE(7) + HAVE(8)) + ' of 2)'; case 13: return (S.x.wr | 0) < 3 ? 'Go through the cameras. When you find somebody standing there, report it. (' + (S.x.wr | 0) + ' of 3)' : 'Look at camera 5.'; case 14: return 'The machine room is open. Find the missing coupler and fit it.'; case 15: return 'Open the choke, then run and pull the starter.'; default: return 'The big door is open. Get out.'; } },
  host(){ if (S.step > 15 && anyIn('R')) N.stageDone(); }, goal:() => S.step > 15 ? [31.5, 1, 20.3] : undefined });
stage({n:9, old:1, name:'THE DORMITORY', first:'It is too dark for the doors to open. There are three night lights.', start:[41.3, -49.7, 1.57], rooms:['L1', 'L2', 'La', 'Lb', 'LT', 'T'], step:19, fogC:[.016, .018, .026],
  mons:[{k:'sheet', wait:20, when:() => S.step === 19}, {k:'sheet', wait:32, when:() => S.step === 19}, {k:'crab', wait:16, when:() => S.step === 21}],
  begin(){ oldBegin(19); S.f = S.f.map(() => 'k'); }, lock:i => i === 19 ? true : undefined, avail:() => false,
  obj:() => S.step === 19 ? 'Find the night lights and turn them on. (' + bits(S.x.nl) + ' of 3)' : S.step === 20 ? 'Flashlight off. Stand still. It is counting.' : 'Another door is open. Follow the red suns and get out.',
  host(){ if (S.step === 21 && anyIn('LT') && nearAny(10, -50, 3) || anyIn('T')) N.stageDone(); }, goal:() => S.step === 20 ? null : S.step > 20 ? [9.2, 1, -50] : undefined });
