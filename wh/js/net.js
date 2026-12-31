// Multiplayer through the Ozvyrn relay (Cloudflare). Players only ever connect to the relay,
// so nobody can see another player's IP address. Voice goes through Cloudflare's TURN relay only (relay candidates),
// so voice never reveals an address either.
(function(){
  var url = window.S09_RELAY_URL;
  if (!url) return;
  window.S09Net = { join: function(name){ return new Promise(function(resolve, reject){
    var ws = null, closedByMe = false, tries = 0, rtimer = null;
    var peers = new Map(), hs = new Set(), me = null, mine = {}, pend = null, timer = null, ping = null, done = false;
    /* a player who rejoins can leave their old connection behind for a while: hide copies of yourself, keep only the newest copy of anyone else, and drop anyone silent for 15 seconds (they left) */
    var lastAt = new Map();
    function list(){ var a = [], best = {}, now = performance.now();
      peers.forEach(function(p, id){ var t = lastAt.get(id) || 0; if (now - t > 15000) return; if (p && p.sp) return; var pid = p && typeof p.id === 'string' ? p.id : ''; if (pid && mine.id && pid === mine.id) return;
        if (pid){ var b = best[pid]; if (b && (lastAt.get(b.peer) || 0) >= t) return; if (b) a.splice(a.indexOf(b), 1); }
        var e = {peer:id, isMe:false, presence:p}; a.push(e); if (pid) best[pid] = e; });
      if (me) a.push({peer:me, isMe:true, presence:mine}); return a; }
    function fire(){ var l = list(); hs.forEach(function(h){ try { h({peers:l, joined:[], left:[], updated:[]}); } catch(e){} }); }
    function merge(t, patch){ Object.keys(patch).forEach(function(k){ if (patch[k] === null || patch[k] === undefined) delete t[k]; else t[k] = patch[k]; }); }
    var sent = {}, keyT = 0, POSE = ['p', 'a', 'b', 'r', 'hd'], bufs = new Map(), offs = new Map(), DELAY = 110;
    function flush(){ timer = null; if (!pend || ws.readyState !== 1) return; if (POSE.some(function(k){ return k in pend; })){ if (mine.p) pend.p = mine.p; pend.q = Math.round(performance.now()); } ws.send(JSON.stringify({t:'p', patch:pend})); pend = null; }
    // smooth movement: keep a short history of each player's pose and play it back slightly behind real time
    function addSample(id, patch){ if (!patch.p || typeof patch.q !== 'number') return; var b = bufs.get(id); if (!b){ b = []; bufs.set(id, b); }
      var pr = peers.get(id) || {}, now = performance.now(), d = now - patch.q, o = offs.get(id);
      offs.set(id, o === undefined || d < o ? d : o + Math.min(d - o, 0.5));
      if (b.length && patch.q <= b[b.length - 1].q) b.length = 0;
      b.push({q:patch.q, p:pr.p, a:pr.a || pr.p, b:pr.b || pr.p, r:+pr.r || 0, hd:pr.hd}); if (b.length > 24) b.shift(); }
    function lerpA(x, y, k){ if (!x || !y) return y || x; return [x[0] + (y[0] - x[0])*k, x[1] + (y[1] - x[1])*k, x[2] + (y[2] - x[2])*k]; }
    function lerpQ(x, y, k){ if (!Array.isArray(x) || !Array.isArray(y) || x.length !== 4 || y.length !== 4) return y || x; var d = x[0]*y[0] + x[1]*y[1] + x[2]*y[2] + x[3]*y[3], sg = d < 0 ? -1 : 1, o = [0, 1, 2, 3].map(function(i){ return x[i] + (sg*y[i] - x[i])*k; }), l = Math.hypot(o[0], o[1], o[2], o[3]) || 1; return o.map(function(v){ return v/l; }); }
    function pose(id){ var b = bufs.get(id), o = offs.get(id); if (!b || !b.length || o === undefined) return null;
      var t = performance.now() - o - DELAY, i = b.length - 1;
      if (t >= b[i].q){ var last = b[i], prev = b[i - 1]; if (!prev || t - last.q > 200) return last; var k = (t - prev.q)/Math.max(1, last.q - prev.q); k = Math.min(k, 1.5); return mix(prev, last, k); }
      while (i > 0 && b[i - 1].q > t) i--; if (i === 0) return b[0]; var A = b[i - 1], B = b[i]; return mix(A, B, (t - A.q)/Math.max(1, B.q - A.q)); }
    function mix(A, B, k){ var dr = B.r - A.r; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); return {p:lerpA(A.p, B.p, k), a:lerpA(A.a, B.a, k), b:lerpA(A.b, B.b, k), r:A.r + dr*k, hd:lerpQ(A.hd, B.hd, Math.min(1, k))}; }
    /* ---- voice: WebRTC forced through TURN (iceTransportPolicy 'relay'); signaling goes through the relay socket ---- */
    var iceUrl = url.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:').replace(/\/?(\?.*)?$/, '') + '/ice', ice = null, iceAt = 0;
    var local = null, pcs = new Map(), onStream = null, onGone = null, onLive = null;
    function getIce(){ if (ice && Date.now() - iceAt < 3*3600e3) return Promise.resolve(ice);
      return fetch(iceUrl).then(function(r){ return r.json(); }).then(function(d){ ice = (d && d.iceServers) || []; iceAt = Date.now(); return ice; }).catch(function(){ return []; }); }
    function sig(to, d){ if (ws.readyState === 1) ws.send(JSON.stringify({t:'sig', to:to, d:d})); }
    function relayOnly(c){ return !c || / typ relay /.test(c.candidate || ''); }
    function conn(id){ var e = pcs.get(id); if (e) return Promise.resolve(e);
      return getIce().then(function(servers){ if (!servers.length) return null; if (pcs.get(id)) return pcs.get(id);
        var pc = new RTCPeerConnection({iceServers:servers, iceTransportPolicy:'relay'});
        e = {pc:pc, polite:String(me) < String(id), making:false, ignore:false}; pcs.set(id, e);
        pc.onicecandidate = function(ev){ if (ev.candidate && relayOnly(ev.candidate)) sig(id, {cand:ev.candidate.toJSON()}); };
        pc.ontrack = function(ev){ if (onStream) onStream(ev.streams[0] || new MediaStream([ev.track]), id); };
        pc.onnegotiationneeded = function(){ e.making = true; pc.setLocalDescription().then(function(){ sig(id, {desc:pc.localDescription.toJSON()}); }).catch(function(){}).then(function(){ e.making = false; }); };
        pc.onconnectionstatechange = function(){ if (pc.connectionState === 'failed') try { pc.restartIce(); } catch(x){} };
        if (local) local.getAudioTracks().forEach(function(t){ pc.addTrack(t, local); });
        return e; }); }
    function onSig(from, d){ conn(from).then(function(e){ if (!e) return; var pc = e.pc;
      if (d.desc){ var collide = d.desc.type === 'offer' && (e.making || pc.signalingState !== 'stable'); e.ignore = !e.polite && collide; if (e.ignore) return;
        pc.setRemoteDescription(d.desc).then(function(){ if (d.desc.type === 'offer') return pc.setLocalDescription().then(function(){ sig(from, {desc:pc.localDescription.toJSON()}); }); }).catch(function(){}); }
      else if (d.cand && relayOnly(d.cand)) pc.addIceCandidate(d.cand).catch(function(){}); }); }
    function drop(id){ var e = pcs.get(id); if (e){ try { e.pc.close(); } catch(x){} pcs.delete(id); } if (onGone) onGone(id); }
    var voice = {
      send:function(stream){ if (local === stream) return; local = stream; peers.forEach(function(p, id){ if (p && p.sp) return; conn(id).then(function(e){ if (!e || !local) return;
        var tr = local.getAudioTracks()[0], snd = e.pc.getSenders().find(function(s){ return s.track && s.track.kind === 'audio'; });
        if (snd) snd.replaceTrack(tr); else e.pc.addTrack(tr, local); }); }); },
      onStream:function(h){ onStream = h; }, onGone:function(h){ onGone = h; } };
    var onceS = null, onceW = {};
    var room = { name:name, peers:list, voice:voice,
      // only changed fields are sent; every 4s everything is re-sent so late joiners and a restarted relay catch up
      presence:function(patch){ merge(mine, patch); var full = performance.now() - keyT > 4000; if (full){ keyT = performance.now(); patch = Object.assign({}, mine, patch); }
        Object.keys(patch).forEach(function(k){ var v = patch[k] === undefined ? null : patch[k], j = JSON.stringify(v); if (full || sent[k] !== j || (pend && k in pend)){ sent[k] = j; pend = pend || {}; pend[k] = v; } });
        if (pend && !timer) timer = setTimeout(flush, 66); return Promise.resolve(); },
      pose:pose,
      // things that may happen once per session: the server remembers. null means this server cannot say
      onceSeen:function(k){ return onceS ? onceS.indexOf(k) >= 0 : null; }, once:function(k){ if (!onceS || !ws || ws.readyState !== 1) return Promise.resolve(null); return new Promise(function(y){ var t = setTimeout(function(){ onceW[k] = null; y(null); }, 4000); onceW[k] = function(ok){ clearTimeout(t); onceW[k] = null; y(ok); }; ws.send(JSON.stringify({t:'once', k:k})); }); },
      live:{ sig:function(to, lv){ sig(to, {lv:lv}); }, on:function(h){ onLive = h; }, ice:function(){ return getIce(); }, me:function(){ return me; } },
      onPeers:function(h){ hs.add(h); return function(){ hs.delete(h); }; },
      leave:function(){ closedByMe = true; clearTimeout(rtimer); clearInterval(ping); pcs.forEach(function(e, id){ drop(id); }); try { ws.close(); } catch(e){} return Promise.resolve(); },
      send:function(obj){ try { if (ws && ws.readyState === 1){ ws.send(JSON.stringify(obj)); return true; } } catch(e){} return false; } };
    function connect(){ ws = new WebSocket(url + (url.indexOf('?') < 0 ? '?' : '&') + 'room=' + encodeURIComponent(name));
    ws.onopen = function(){ tries = 0; ws.send(JSON.stringify({t:'join', room:name, prev:me || '', pid:typeof window.S09_PID === 'function' ? window.S09_PID() : '', ok:typeof window.S09_OKEY === 'function' ? window.S09_OKEY() : ''})); ping = setInterval(function(){ if (ws.readyState === 1) ws.send('{"t":"ping"}'); }, 25000); };
    ws.onmessage = function(ev){ var d; try { d = JSON.parse(ev.data); } catch(e){ return; }
      if (d.t === 'hello'){ me = d.id; onceS = Array.isArray(d.once) ? d.once : null; peers.clear(); d.peers.forEach(function(p){ peers.set(p.peer, p.presence || {}); lastAt.set(p.peer, performance.now()); }); var first = !done; done = true; if (first) resolve(room); fire(); keyT = -1e9; if (Object.keys(mine).length) room.presence(mine); }
      else if (d.t === 'join'){ peers.set(d.peer, {}); lastAt.set(d.peer, performance.now()); fire(); if (local) voice.send(local === null ? null : (function(x){ local = null; return x; })(local)); }
      else if (d.t === 'p'){ lastAt.set(d.peer, performance.now()); var p = peers.get(d.peer) || {}; merge(p, d.patch); peers.set(d.peer, p); addSample(d.peer, d.patch); var only = true; for (var k in d.patch) if (POSE.indexOf(k) < 0 && k !== 'q' && k !== 'hq' && k !== 'hf' && k !== 't') { only = false; break; } if (!only) fire(); }
      else if (d.t === 'left'){ if (onLive) try { onLive(d.peer, {bye:1}); } catch(x){} peers.delete(d.peer); lastAt.delete(d.peer); bufs.delete(d.peer); offs.delete(d.peer); drop(d.peer); fire(); }
      else if (d.t === 'sig' && d.from && d.d){ if (d.d.lv){ if (onLive) try { onLive(d.from, d.d.lv); } catch(x){} } else onSig(d.from, d.d); }
      else if (d.t === 'once'){ if (onceS && onceS.indexOf(d.k) < 0) onceS.push(d.k); if (onceW[d.k]) onceW[d.k](!!d.ok); }
      else if (d.t === 'own'){ var wasOwn = window.S09_IS_OWNER; window.S09_IS_OWNER = true; if (!wasOwn) try { if (window.S09OnOwner) window.S09OnOwner(); } catch(x){} }
      else if (d.t === 'nown'){ try { if (window.S09OnNotOwner) window.S09OnNotOwner(); } catch(x){} }
      else if (d.t === 'gmod'){ window.S09_IS_MOD = d.on === 1; try { if (window.S09OnMod) window.S09OnMod(!!d.on); } catch(x){} }
      else if (d.t === 'troll'){ try { if (window.S09Troll) window.S09Troll(d.cut); } catch(x){} }
      else if (d.t === 'banned'){ done = true; reject(new Error('banned')); try { if (window.S09OnBanned) window.S09OnBanned(d); } catch(x){} } };
    ws.onerror = function(){ if (!done) reject(new Error('relay')); };
    /* the server restarted or the connection dropped: come straight back with the same id, keep everyone on screen meanwhile */
    ws.onclose = function(ev){ clearInterval(ping); if (!done){ reject(new Error('relay')); return; } if (closedByMe || (ev && ev.code === 4003)){ peers.clear(); bufs.clear(); offs.clear(); fire(); return; }
      if (tries++ > 30){ peers.clear(); fire(); return; } clearTimeout(rtimer); rtimer = setTimeout(connect, Math.min(4000, 400 + tries*500)); };
    }
    connect();
    try { window.addEventListener('pagehide', function(){ closedByMe = true; try { ws.close(1000, 'bye'); } catch(e){} }); } catch(e){}
  }); } };
})();
