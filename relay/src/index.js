// Ozvyrn multiplayer relay. Players connect only to Cloudflare; nobody sees anyone else's IP.
// One Durable Object per room keeps the sockets and forwards presence between players.
import { EmailMessage } from "cloudflare:email";
const MAX_PEERS = 40, MAX_MSG = 64000;
const ORIGINS = ['https://subject09.app', 'https://www.subject09.app', 'https://sirfxey-cell.github.io', 'http://localhost:8765'];

export default {
  // once an hour: read every pending idea (paged, text kept in KV metadata so no per-idea reads),
  // let the model curate them in batches and merge into one digest, then email it to the owner.
  async scheduled(event, env, ctx) {
    try {
      if (!env.IDEAS || !env.AI) return;
      const CAP = 3000, BATCH = 100, MODEL = '@cf/meta/llama-3.1-8b-instruct';
      let cursor, items = [];
      for (let p = 0; p < 4 && items.length < CAP; p++) {
        const r = await env.IDEAS.list({ prefix: 'idea:', limit: 1000, cursor });
        for (const k of r.keys) { const t = k.metadata && k.metadata.t; if (t) items.push({ name: k.name, t: String(t).slice(0, 400) }); if (items.length >= CAP) break; }
        if (r.list_complete || !r.cursor) break; cursor = r.cursor;
      }
      if (!items.length) return;
      const total = items.length;
      const run = async (sys, user, max) => { try { const r = await env.AI.run(MODEL, { messages: [{ role: 'system', content: sys }, { role: 'user', content: user }], max_tokens: max }); return (((r && (r.response || r.result)) || '') + '').trim(); } catch (e) { return ''; } };
      const SYS_MAP = 'You screen player-submitted ideas for a VR horror game called Ozvyrn. From the numbered batch, drop spam, abuse, gibberish and exact duplicates. Keep the useful or interesting ones and compress each kept idea to one short line. Output only a plain bullet list, no preamble. Never invent ideas.';
      const SYS_FINAL = 'You compile player-submitted ideas for a VR horror game called Ozvyrn into one email digest the developer can skim fast. Merge duplicates and near-duplicates, rank by how often and how strongly they come up. Output: a one-line summary of the batch, then the best ideas as short bullets grouped under Features, Content, Bugs, and Other (omit empty groups). Keep it tight. Never invent ideas that were not submitted.';
      let digest = '';
      if (total <= BATCH) {
        digest = await run(SYS_FINAL, 'Player ideas (' + total + '):\n' + items.map((k, i) => (i + 1) + '. ' + k.t).join('\n'), 1200);
      } else {
        const partials = [];
        for (let i = 0; i < items.length; i += BATCH) {
          const chunk = items.slice(i, i + BATCH);
          const s = await run(SYS_MAP, 'Batch of player ideas:\n' + chunk.map((k, j) => (j + 1) + '. ' + k.t).join('\n'), 600);
          if (s) partials.push(s);
        }
        const merged = partials.join('\n');
        digest = await run(SYS_FINAL, 'Pre-screened shortlists drawn from ' + total + ' player submissions this hour. Merge into one final digest:\n' + merged, 1300);
        if (!digest) digest = merged;
      }
      if (!digest) digest = 'Player ideas (' + total + '):\n' + items.slice(0, 150).map((k, i) => (i + 1) + '. ' + k.t).join('\n');
      let sent = false;
      try {
        const from = 'ideas@subject09.app', to = 'sirfxey@gmail.com';
        const subj = 'Ozvyrn \u2014 ' + total + ' player idea' + (total > 1 ? 's' : '') + ' (past hour)';
        const body = 'From: Ozvyrn Ideas <' + from + '>\r\nTo: ' + to + '\r\nSubject: ' + subj + '\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n' + digest.replace(/\r?\n/g, '\r\n') + '\r\n';
        await env.SEND_EMAIL.send(new EmailMessage(from, to, body));
        sent = true;
      } catch (e) { sent = false; }
      if (sent) ctx.waitUntil((async () => { for (const k of items) { try { await env.IDEAS.delete(k.name); } catch (e) {} } })());
    } catch (e) {}
  },
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('Origin') || '';
    if (url.pathname === '/ice') return ice(env, origin);
    if (url.pathname.startsWith('/r/')) {
      const ok = true; /* the game runs from many places (site, Quest app, desktop window, a local file); owner-only actions still need the owner code */
      const cors = { 'Access-Control-Allow-Origin': origin && origin !== 'null' ? origin : '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      if (url.pathname === '/r/idea' && req.method === 'POST') {
        let text = '';
        try { const b = await req.json(); text = (b && typeof b.text === 'string' ? b.text : '').replace(/\s+/g, ' ').trim().slice(0, 400); } catch (e) {}
        if (text.length >= 3 && env.IDEAS) { try { await env.IDEAS.put('idea:' + Date.now() + ':' + Math.random().toString(36).slice(2, 8), '1', { metadata: { t: text }, expirationTtl: 2592000 }); } catch (e) {} }
        return new Response('{"ok":1}', { headers: { ...cors, 'Content-Type': 'application/json' } });
      }
      if (!ok) return new Response('{}', { status: 403, headers: cors });
      const r = await env.ROOMS.get(env.ROOMS.idFromName('__reports__')).fetch(req);
      const h = new Headers(r.headers); for (const k in cors) h.set(k, cors[k]); return new Response(r.body, { status: r.status, headers: h });
    }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Ozvyrn relay', { status: 200 });
    const room = (url.searchParams.get('room') || 'lobby').slice(0, 64);
    return env.ROOMS.get(env.ROOMS.idFromName(room)).fetch(req);
  }
};

// Short-lived TURN credentials for voice chat. Voice only ever flows through Cloudflare's TURN relay.
async function ice(env, origin) {
  const ok = true; /* the game runs from many places (site, Quest app, desktop window, a local file); owner-only actions still need the owner code */
  const h = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': origin && origin !== 'null' ? origin : '*', 'Vary': 'Origin' };
  if (!ok) return new Response('{}', { status: 403, headers: h });
  if (!env.TURN_KEY_ID || !env.TURN_TOKEN) return new Response('{"iceServers":[]}', { status: 503, headers: h });
  const r = await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/' + String(env.TURN_KEY_ID).trim() + '/credentials/generate-ice-servers', {
    method: 'POST', headers: { Authorization: 'Bearer ' + String(env.TURN_TOKEN).trim(), 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 21600 }) });
  if (!r.ok) return new Response(JSON.stringify({ iceServers: [] }), { status: 502, headers: h });
  const d = await r.json();
  // keep only relay (turn/turns) entries: no STUN, so a player's real address is never discovered or shared
  let servers = d.iceServers; if (!Array.isArray(servers)) servers = [servers];
  servers = servers.map(s => ({ ...s, urls: [].concat(s.urls || []).filter(u => /^turns?:/.test(u)) })).filter(s => s.urls.length);
  return new Response(JSON.stringify({ iceServers: servers }), { headers: h });
}

export class Room {
  constructor(state, env) { this.state = state; this.env = env; this.pres = new Map(); }
  peers() { return this.state.getWebSockets(); }
  info(ws) { try { return ws.deserializeAttachment() || {}; } catch (e) { return {}; } }
  send(ws, obj) { try { ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj)); } catch (e) {} }
  broadcast(obj, except) { const s = JSON.stringify(obj); for (const ws of this.peers()) if (ws !== except && this.info(ws).joined) this.send(ws, s); }
  /* things that may happen once for everybody in a room, however many ask, whoever leaves and comes back. Kept in storage, so a restart does not forget them. A room that has stood empty for ten minutes is a new session */
  onceMap() { return this.onceP || (this.onceP = this.state.storage.get('once').then(o => o || {})); }
  async claim(k) { const o = await this.onceMap(); if (o[k]) return false; o[k] = Date.now(); await this.state.storage.put('once', o); return true; }
  async sessionStart(alone) { const o = await this.onceMap(); if (alone && o._empty && Date.now() - o._empty > 600000) { for (const k in o) delete o[k]; await this.state.storage.put('once', o); } else if (o._empty) { delete o._empty; await this.state.storage.put('once', o); } return Object.keys(o).filter(k => k[0] !== '_'); }
  async fetch(req) {
    if (new URL(req.url).pathname.startsWith('/r/')) return reports(this, req);
    if (this.peers().length >= MAX_PEERS) return new Response('room full', { status: 429 });
    const pair = new WebSocketPair(), [client, server] = Object.values(pair);
    const id = crypto.randomUUID().slice(0, 12);
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ id, joined: false });
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > MAX_MSG) return;
    let d; try { d = JSON.parse(msg); } catch (e) { return; }
    const me = this.info(ws);
    if (d.t === 'join' && !me.joined) {
      if (typeof d.pid === 'string' && d.pid) { try {
        const r = await this.env.ROOMS.get(this.env.ROOMS.idFromName('__reports__')).fetch('https://relay/r/banned?pid=' + encodeURIComponent(d.pid.slice(0, 40)));
        const b = await r.json(); if (b && b.until) { this.send(ws, { t: 'banned', until: b.until, why: b.why || '' }); try { ws.close(4003, 'banned'); } catch (e) {} return; } } catch (e) {} }
      /* coming back after a dropped connection or a server restart: keep the same id if nobody else has it */
      if (typeof d.prev === 'string' && /^[a-f0-9-]{6,16}$/.test(d.prev) && ![...this.peers()].some(o => o !== ws && this.info(o).id === d.prev)) { this.pres.delete(me.id); me.id = d.prev; }
      me.joined = true; me.pid = typeof d.pid === 'string' ? d.pid.slice(0, 40) : '';
      /* the owner look can only be switched on here: the code is checked on the server and the stamp (_o) is added by the server */
      me.own = 0; if (typeof d.ok === 'string' && d.ok.length > 2 && d.ok.length < 65) { try { const r = await this.env.ROOMS.get(this.env.ROOMS.idFromName('__reports__')).fetch('https://relay/r/own', { method: 'POST', body: JSON.stringify({ key: d.ok, pid: me.pid }) }); me.own = (await r.json()).ok === 1 ? 1 : 0; } catch (e) {} }
      me.code = me.own ? 1 : 0; // only a code-verified owner may hand the owner badge to others
      if (me.own) this.pres.set(me.id, Object.assign(this.pres.get(me.id) || {}, { _o: 1 }));
      ws.serializeAttachment(me);
      const peers = [];
      for (const o of this.peers()) { if (o === ws) continue; const i = this.info(o); if (i.joined) peers.push({ peer: i.id, presence: this.pres.get(i.id) || {} }); }
      const once = await this.sessionStart(!peers.length);
      this.send(ws, { t: 'hello', id: me.id, peers, once });
      this.broadcast({ t: 'join', peer: me.id }, ws);
      if (d.ok && !me.own) this.send(ws, { t: 'nown' });
      if (me.own) { this.send(ws, { t: 'own' }); this.broadcast({ t: 'p', peer: me.id, patch: { _o: 1 } }, ws); }
    } else if (d.t === 'p' && me.joined && d.patch && typeof d.patch === 'object') {
      // presence lives in memory (socket attachments are limited to 2 KB, which big updates overflowed)
      let pr = this.pres.get(me.id); if (!pr) { pr = {}; this.pres.set(me.id, pr); }
      for (const k of Object.keys(d.patch)) if (k[0] === '_') delete d.patch[k]; // names starting with _ belong to the server
      if (me.own) { pr._o = 1; d.patch._o = 1; }
      for (const k of Object.keys(d.patch)) { if (d.patch[k] === null) delete pr[k]; else pr[k] = d.patch[k]; }
      // forward the raw text: no re-encoding per message
      const out = '{"t":"p","peer":' + JSON.stringify(me.id) + ',"patch":' + JSON.stringify(d.patch) + '}';
      for (const o of this.peers()) if (o !== ws && this.info(o).joined) this.send(o, out);
    } else if (d.t === 'sig' && me.joined && typeof d.to === 'string' && d.d) {
      for (const o of this.peers()) { if (this.info(o).id === d.to) { this.send(o, { t: 'sig', from: me.id, d: d.d }); break; } }
    } else if (d.t === 'once' && me.joined && typeof d.k === 'string' && /^[a-z]{1,8}$/.test(d.k)) {
      const ok = await this.claim(d.k); this.send(ws, { t: 'once', k: d.k, ok }); if (ok) this.broadcast({ t: 'once', k: d.k, ok: false }, ws);
    } else if (d.t === 'grant' && me.joined && me.code && typeof d.id === 'string' && d.id !== me.id) {
      // the owner makes someone a moderator for this room: a _m stamp only the server can set (inbound _ keys are stripped)
      const on = d.on !== 0 && d.on !== false; const pr = this.pres.get(d.id) || {}; if (on) pr._m = 1; else delete pr._m; this.pres.set(d.id, pr);
      for (const o of this.peers()) { const i = this.info(o); if (i.id === d.id && i.joined) { this.send(o, { t: 'gmod', on: on ? 1 : 0 }); break; } }
      this.broadcast({ t: 'p', peer: d.id, patch: { _m: on ? 1 : 0 } });
    } else if (d.t === 'troll' && me.joined && me.code && typeof d.id === 'string' && typeof d.cut === 'string') {
      // the owner plays a chosen cutscene on one player's screen
      const cut = d.cut.slice(0, 24);
      for (const o of this.peers()) { const i = this.info(o); if (i.id === d.id && i.joined) { this.send(o, { t: 'troll', cut }); break; } }
    } else if (d.t === 'ping') this.send(ws, { t: 'pong' });
  }
  async webSocketClose(ws) { const me = this.info(ws); this.pres.delete(me.id); if (me.joined) this.broadcast({ t: 'left', peer: me.id }, ws); try { ws.close(); } catch (e) {} if (me.joined && ![...this.peers()].some(o => o !== ws && this.info(o).joined)) { const o = await this.onceMap(); if (Object.keys(o).length) { o._empty = Date.now(); await this.state.storage.put('once', o); } } }
  async webSocketError(ws) { return this.webSocketClose(ws); }
}

// ---------- Reports: players report others (with an optional video); the owner reviews them and picks a ban length ----------
const OWNER_HASH = 'db2b1fb12f02c5985990f705589a524acf12a315cff17779920fdd35cca12943';
const REASONS = ['Cheating or glitching', 'Harassment or bullying', 'Hate speech', 'Inappropriate behavior', 'Inappropriate name', 'Other'];
const ITEMS = { c500: { price: '1.99', coins: 500 }, c1500: { price: '4.99', coins: 1500 }, c4000: { price: '9.99', coins: 4000 }, vip: { price: '4.99', vip: 31 } };
const CHUNK = 1500000, MAX_VIDEO = 60000000, KEEP = 80, MAX_SB = 25000000, MAX_SK = 60000000;
const J = (o, st) => new Response(JSON.stringify(o), { status: st || 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
async function sha(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function isOwnerCode(st, code) {
  if (typeof code !== 'string' || code.length < 3 || code.length > 64) return false;
  const h = await sha(code + '|s09-reports'), saved = await st.get('okey'); if (saved && saved === h) return true; // a cache HIT is a fast yes; a stale cache must fall through, never a false no
  /* 100000 rounds is the most this server will do in one go; ask for more and it throws, and then nobody new can ever be let in. So: twice */
  const enc = new TextEncoder(), round = async (raw, salt) => crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100000 }, await crypto.subtle.importKey('raw', raw, 'PBKDF2', false, ['deriveBits']), 256);
  const bits = await round(await round(enc.encode(code), 'subject09-owner-v1'), 'subject09-owner-v2');
  const hex = [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join(''); if (hex !== OWNER_HASH) return false;
  await st.put('okey', h); return true;
}
async function isOwner(st, code, pid) {
  if (pid && await st.get('owner:' + pid)) return true; // a device that has been owner stays owner even after the code is changed
  if (await isOwnerCode(st, code)) { if (pid) { try { await st.put('owner:' + pid, 1); } catch (e) {} } return true; }
  return false;
}
async function subUntil(env, sub) { const r = await fetch('https://api.stripe.com/v1/subscriptions/' + encodeURIComponent(sub), { headers: { Authorization: 'Bearer ' + String(env.STRIPE_KEY).trim() } }); if (!r.ok) return 0; const s = await r.json();
  return s.status === 'active' || s.status === 'trialing' ? (s.current_period_end || (s.items && s.items.data && s.items.data[0] && s.items.data[0].current_period_end) || 0)*1000 + 864e5 : 0; }
const BANS_OFF = true; // no ban from reports; only the owner's BAN button. Old bans were cleared once.
async function banOf(st, pid) { if (!pid) return null; const b = await st.get('ban:' + pid); if (!b) return null; if (b.until !== -1 && b.until < Date.now()) { await st.delete('ban:' + pid); return null; } return b; }
async function dropVideo(st, r) { if (r && r.vid) { const ks = []; for (let i = 0; i < r.vid.n; i++) ks.push('vid:' + r.id + ':' + i); for (let i = 0; i < ks.length; i += 100) await st.delete(ks.slice(i, i + 100)); } }
async function reports(room, req) {
  const st = room.state.storage, url = new URL(req.url), path = url.pathname;
  if (BANS_OFF && !(await st.get('bansCleared2'))) { const bl = await st.list({ prefix: 'ban:' }); const ks = [...bl.keys()]; for (let i = 0; i < ks.length; i += 100) await st.delete(ks.slice(i, i + 100)); await st.put('bansCleared2', Date.now()); }
  if (path === '/r/own' && req.method === 'POST') { if (url.hostname !== 'relay') return J({ err: 'not found' }, 404); let d; try { d = await req.json(); } catch (e) { return J({}); } return J({ ok: (await isOwner(st, d.key, typeof d.pid === 'string' ? d.pid.slice(0, 40) : 0)) ? 1 : 0 }); }
  if (path === '/r/banned') { const b = await banOf(st, clip(url.searchParams.get('pid'), 40)); return J(b ? { until: b.until, why: b.why } : {}); }
  // ---------- purchases: Stripe checkout sessions are verified here (secret STRIPE_KEY lives only on the relay) ----------
  if (path === '/r/claim' && req.method === 'POST') {
    let d; try { d = await req.json(); } catch (e) { return J({ err: 'bad' }, 400); }
    const sid = clip(d.session, 120), pid = clip(d.pid, 40); if (!/^cs_[A-Za-z0-9_]+$/.test(sid) || !pid) return J({ err: 'bad' }, 400);
    if (!(room.env || {}).STRIPE_KEY) return J({ err: 'Purchases are not set up yet.' }, 503);
    if (await st.get('paid:' + sid)) return J({ err: 'Already claimed.' }, 409);
    const sr = await fetch('https://api.stripe.com/v1/checkout/sessions/' + sid, { headers: { Authorization: 'Bearer ' + String((room.env || {}).STRIPE_KEY).trim() } }); if (!sr.ok) return J({ err: 'Could not check that payment.' }, 502);
    const cs = await sr.json(); if (cs.status !== 'complete' || (cs.mode === 'payment' && cs.payment_status !== 'paid')) return J({ err: 'That payment is not finished.' }, 402);
    await st.put('paid:' + sid, { pid, at: Date.now() });
    if (cs.mode === 'subscription' && cs.subscription) { const until = await subUntil(room.env, cs.subscription); await st.put('vip:' + pid, { sub: cs.subscription, until, chk: Date.now() }); return J({ vip: until }); }
    const amt = +cs.amount_total || 0, table = { 199: 500, 499: 1500, 999: 4000, 1999: 9000 }; return J({ coins: table[amt] || Math.round(amt*2.6) });
  }
  if (path === '/r/vip') { const pid = clip(url.searchParams.get('pid'), 40), v = pid && await st.get('vip:' + pid); if (!v) return J({});
    if ((room.env || {}).STRIPE_KEY && v.sub && Date.now() - (v.chk || 0) > 6*3600e3) { try { v.until = await subUntil(room.env, v.sub); v.chk = Date.now(); await st.put('vip:' + pid, v); } catch (e) {} }
    return J({ until: v.until }); }
  // ---------- PayPal.Me orders: the player makes an order with a code, pays with that code in the note, the owner checks PayPal and gives it ----------
  if (path === '/r/order' && req.method === 'POST') {
    let d; try { d = await req.json(); } catch (e) { return J({ err: 'bad' }, 400); }
    const pid = clip(d.pid, 40), item = clip(d.item, 10); if (!pid || !ITEMS[item]) return J({ err: 'bad' }, 400);
    const rl = ((await st.get('orl:' + pid)) || []).filter(t => Date.now() - t < 3600e3); if (rl.length >= 8) return J({ err: 'Too many orders. Try again later.' }, 429); rl.push(Date.now()); await st.put('orl:' + pid, rl);
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ref = 'S09-' + Math.random().toString(36).slice(2, 8).toUpperCase();
    await st.put('ord:' + id, { id, ref, pid, name: clip(d.name, 20), item, at: Date.now(), st: 'open' });
    const all = await st.list({ prefix: 'ord:' }); if (all.size > 150) { const old = [...all.values()].sort((a, b) => a.at - b.at).slice(0, all.size - 150); for (const o of old) await st.delete('ord:' + o.id); }
    return J({ ok: 1, ref, price: ITEMS[item].price });
  }
  if (path === '/r/grants') { const pid = clip(url.searchParams.get('pid'), 40); if (!pid) return J({}); const g = (await st.get('gr:' + pid)) || []; if (g.length) await st.delete('gr:' + pid); return J({ grants: g }); }
  if (path === '/r/mods') { const m = (await st.get('mods')) || null; return J(m ? { n: m.n, p: m.p, at: m.at } : {}); }
  if (path === '/r/report' && req.method === 'POST') {
    let d; try { d = await req.json(); } catch (e) { return J({ err: 'bad' }, 400); }
    const pid = clip(d.pid, 40), tpid = clip(d.tpid, 40), reason = REASONS.includes(d.reason) ? d.reason : 'Other';
    if (!pid || !tpid || pid === tpid) return J({ err: 'bad' }, 400);
    const rl = (await st.get('rl:' + pid)) || []; const now = Date.now(), recent = rl.filter(t => now - t < 3600e3); if (recent.length >= 6) return J({ err: 'Too many reports. Try again later.' }, 429);
    recent.push(now); await st.put('rl:' + pid, recent);
    const id = now.toString(36) + Math.random().toString(36).slice(2, 6), code = Math.random().toString(36).slice(2, 8).toUpperCase(), tok = crypto.randomUUID();
    const r = { id, code, tok, at: now, pid, name: clip(d.name, 20), tpid, tname: clip(d.tname, 20), reason, note: clip(d.note, 200), room: clip(d.room, 30), vid: null, st: 'open' };
    await st.put('rep:' + id, r); await st.put('code:' + code, id);
    const all = await st.list({ prefix: 'rep:' }); if (all.size > KEEP) { const old = [...all.values()].sort((a, b) => a.at - b.at).slice(0, all.size - KEEP); for (const o of old) { await dropVideo(st, o); await st.delete(['rep:' + o.id, 'code:' + o.code]); } }
    return J({ ok: 1, code });
  }
  if (path === '/r/video' && req.method === 'POST') {
    const code = clip(url.searchParams.get('code'), 8).toUpperCase(), id = await st.get('code:' + code); const r = id && await st.get('rep:' + id);
    if (!r) return J({ err: 'That report code was not found.' }, 404); if (r.vid) return J({ err: 'This report already has a video.' }, 409);
    const len = +(req.headers.get('Content-Length') || 0); if (len > MAX_VIDEO) return J({ err: 'The video is too big (60 MB max). Trim it shorter.' }, 413);
    const buf = new Uint8Array(await req.arrayBuffer()); if (!buf.length || buf.length > MAX_VIDEO) return J({ err: 'The video is too big (60 MB max).' }, 413);
    let n = 0; for (let o = 0; o < buf.length; o += CHUNK) { await st.put('vid:' + id + ':' + n, buf.slice(o, o + CHUNK)); n++; }
    r.vid = { n, size: buf.length, type: clip(req.headers.get('Content-Type') || 'video/mp4', 40) }; await st.put('rep:' + id, r); return J({ ok: 1 });
  }
  if (path === '/r/v') {
    const r = await st.get('rep:' + clip(url.searchParams.get('id'), 20)); if (!r || !r.vid || url.searchParams.get('t') !== r.tok) return new Response('not found', { status: 404 });
    const keys = []; for (let i = 0; i < r.vid.n; i++) keys.push('vid:' + r.id + ':' + i); const out = new Uint8Array(r.vid.size); let o = 0;
    for (let i = 0; i < keys.length; i += 100) { const m = await st.get(keys.slice(i, i + 100)); for (const k of keys.slice(i, i + 100)) { const c = m.get(k); if (c) { out.set(new Uint8Array(c), o); o += c.byteLength; } } }
    const size = r.vid.size, rg = /bytes=(\d*)-(\d*)/.exec(req.headers.get('Range') || '');
    const h = { 'Content-Type': r.vid.type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=600' };
    if (rg) { const a = rg[1] ? +rg[1] : size - +rg[2], b = rg[1] && rg[2] ? Math.min(+rg[2], size - 1) : size - 1; if (a >= size) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
      return new Response(out.slice(a, b + 1), { status: 206, headers: { ...h, 'Content-Range': 'bytes ' + a + '-' + b + '/' + size, 'Content-Length': String(b - a + 1) } }); }
    return new Response(out, { headers: { ...h, 'Content-Length': String(size) } });
  }
  /* the owner's soundboard: clips uploaded from one device are there on every device the owner plays on */
  if (path === '/r/sb/up' && req.method === 'POST') {
    if (!(await isOwner(st, url.searchParams.get('key')))) return J({ err: 'Only the owner can do that.' }, 403);
    const len = +(req.headers.get('Content-Length') || 0); if (len > MAX_SB) return J({ err: 'That clip is too big (25 MB max).' }, 413);
    const buf = new Uint8Array(await req.arrayBuffer()); if (!buf.length || buf.length > MAX_SB) return J({ err: 'That clip is too big (25 MB max).' }, 413);
    const list = (await st.get('sbl')) || []; if (list.length >= 80) return J({ err: 'The soundboard is full (80 clips). Remove some first.' }, 409);
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); let n = 0; for (let o = 0; o < buf.length; o += CHUNK){ await st.put('sbc:' + id + ':' + n, buf.slice(o, o + CHUNK)); n++; }
    list.push({ id, n, size: buf.length, name: clip(url.searchParams.get('n'), 24), k: url.searchParams.get('k') === 'm' ? 'm' : 's', type: clip(req.headers.get('Content-Type') || 'audio/mpeg', 40), at: Date.now() }); await st.put('sbl', list); return J({ ok: 1, id });
  }
  if (path === '/r/sb/list' && req.method === 'POST') { let d; try { d = await req.json(); } catch (e) { return J({ err: 'bad' }, 400); } if (!(await isOwner(st, d.key))) return J({ err: 'Only the owner can do that.' }, 403); return J({ list: ((await st.get('sbl')) || []).map(c => ({ id: c.id, name: c.name, k: c.k, size: c.size })) }); }
  if (path === '/r/sb/del' && req.method === 'POST') { let d; try { d = await req.json(); } catch (e) { return J({ err: 'bad' }, 400); } if (!(await isOwner(st, d.key))) return J({ err: 'Only the owner can do that.' }, 403);
    const list = (await st.get('sbl')) || [], c = list.find(x => x.id === d.id); if (c){ const ks = []; for (let i = 0; i < c.n; i++) ks.push('sbc:' + c.id + ':' + i); for (let i = 0; i < ks.length; i += 100) await st.delete(ks.slice(i, i + 100)); await st.put('sbl', list.filter(x => x.id !== d.id)); } return J({ ok: 1 }); }
  /* the owner's skits (recorded rig + voice), saved here so they are on every device the owner plays on */
  if (path === '/r/sk/up' && req.method === 'POST') {
    if (!(await isOwner(st, url.searchParams.get('key')))) return J({ err: 'Only the owner can do that.' }, 403);
    const len = +(req.headers.get('Content-Length') || 0); if (len > MAX_SK) return J({ err: 'That skit is too big (60 MB max).' }, 413);
    const buf = new Uint8Array(await req.arrayBuffer()); if (!buf.length || buf.length > MAX_SK) return J({ err: 'That skit is too big (60 MB max).' }, 413);
    let list = (await st.get('skl')) || []; const cid = clip(url.searchParams.get('cid'), 20), old = list.find(x => x.cid === cid);
    if (old){ const ks = []; for (let i = 0; i < old.n; i++) ks.push('skc:' + old.id + ':' + i); for (let i = 0; i < ks.length; i += 100) await st.delete(ks.slice(i, i + 100)); list = list.filter(x => x !== old); }
    if (list.length >= 200) return J({ err: 'Too many saved skits (200). Delete some first.' }, 409);
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); let n = 0; for (let o = 0; o < buf.length; o += CHUNK){ await st.put('skc:' + id + ':' + n, buf.slice(o, o + CHUNK)); n++; }
    list.push({ id, cid, n, size: buf.length, name: clip(url.searchParams.get('n'), 30), at: Date.now() }); await st.put('skl', list); return J({ ok: 1, id });
  }
  if (path === '/r/sk/list' && req.method === 'POST') { let d; try { d = await req.json(); } catch (e) { return J({ err: 'bad' }, 400); } if (!(await isOwner(st, d.key))) return J({ err: 'Only the owner can do that.' }, 403); return J({ list: ((await st.get('skl')) || []).map(c => ({ id: c.id, cid: c.cid, name: c.name, size: c.size })) }); }
  if (path === '/r/sk/del' && req.method === 'POST') { let d; try { d = await req.json(); } catch (e) { return J({ err: 'bad' }, 400); } if (!(await isOwner(st, d.key))) return J({ err: 'Only the owner can do that.' }, 403);
    const list = (await st.get('skl')) || [], c = list.find(x => x.id === d.id || (d.cid && x.cid === d.cid)); if (c){ const ks = []; for (let i = 0; i < c.n; i++) ks.push('skc:' + c.id + ':' + i); for (let i = 0; i < ks.length; i += 100) await st.delete(ks.slice(i, i + 100)); await st.put('skl', list.filter(x => x !== c)); } return J({ ok: 1 }); }
  if (path === '/r/sk/f') { if (!(await isOwner(st, url.searchParams.get('key')))) return new Response('no', { status: 403 });
    const c = ((await st.get('skl')) || []).find(x => x.id === url.searchParams.get('id')); if (!c) return new Response('not found', { status: 404 });
    const ks = []; for (let i = 0; i < c.n; i++) ks.push('skc:' + c.id + ':' + i); const out = new Uint8Array(c.size); let o = 0;
    for (let i = 0; i < ks.length; i += 100){ const m = await st.get(ks.slice(i, i + 100)); for (const k of ks.slice(i, i + 100)){ const v = m.get(k); if (v){ out.set(new Uint8Array(v), o); o += v.byteLength; } } }
    return new Response(out, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Content-Length': String(c.size) } }); }
  if (path === '/r/sb/f') { if (!(await isOwner(st, url.searchParams.get('key')))) return new Response('no', { status: 403 });
    const c = ((await st.get('sbl')) || []).find(x => x.id === url.searchParams.get('id')); if (!c) return new Response('not found', { status: 404 });
    const ks = []; for (let i = 0; i < c.n; i++) ks.push('sbc:' + c.id + ':' + i); const out = new Uint8Array(c.size); let o = 0;
    for (let i = 0; i < ks.length; i += 100){ const m = await st.get(ks.slice(i, i + 100)); for (const k of ks.slice(i, i + 100)){ const v = m.get(k); if (v){ out.set(new Uint8Array(v), o); o += v.byteLength; } } }
    return new Response(out, { headers: { 'Content-Type': c.type, 'Content-Length': String(c.size), 'Cache-Control': 'private, max-age=3600' } }); }
  /* the banned list every mod sees, and mods unbanning: a mod is a player id the owner put on the mod list */
  if (path === '/r/bans') { const bl = await st.list({ prefix: 'ban:' }); const bans = []; for (const [k, b] of bl) { if (b.until !== -1 && b.until < Date.now()) continue; bans.push({ pid: k.slice(4), name: b.name || '', until: b.until, why: b.why || '', at: b.at || 0 }); } return J({ bans }); }
  if (path === '/r/modunban' && req.method === 'POST') { let d; try { d = await req.json(); } catch (e) { return J({ err: 'bad' }, 400); }
    const m = (await st.get('mods')) || { n: [], p: [] }, me = clip(d.me, 40); if (!me || !(m.p || []).includes(me)) return J({ err: 'Only mods and the owner can unban.' }, 403);
    const pid = clip(d.pid, 40), nm = clip(d.name, 20).toLowerCase().replace(/[^a-z]/g, ''), now = Date.now(), add = [];
    if (pid) { await st.delete('ban:' + pid); add.push('ub:' + pid + ':' + now); }
    if (nm) { const bl = await st.list({ prefix: 'ban:' }); for (const [k, b] of bl) if (String(b.name || '').toLowerCase().replace(/[^a-z]/g, '') === nm) { await st.delete(k); add.push('ub:' + k.slice(4) + ':' + now); } add.push('ubn:' + nm + ':' + now); }
    if (add.length) { m.p = add.concat(m.p || []).slice(0, 120); m.at = now; await st.put('mods', m); } return J({ ok: 1 }); }
  if (path === '/r/admin' && req.method === 'POST') {
    let d; try { d = await req.json(); } catch (e) { return J({ err: 'bad' }, 400); }
    if (!(await isOwner(st, d.key))) return J({ err: 'Only the owner can do that.' }, 403);
    if (d.op === 'list') { const all = await st.list({ prefix: 'rep:' }); const reps = [...all.values()].sort((a, b) => b.at - a.at).map(r => ({ id: r.id, at: r.at, name: r.name, pid: r.pid, tname: r.tname, tpid: r.tpid, reason: r.reason, note: r.note, room: r.room, st: r.st, ban: r.ban || 0, vid: r.vid ? '/r/v?id=' + r.id + '&t=' + r.tok : '' }));
      const bl = await st.list({ prefix: 'ban:' }); const bans = []; for (const [k, b] of bl) { if (b.until !== -1 && b.until < Date.now()) { await st.delete(k); continue; } bans.push({ pid: k.slice(4), ...b }); }
      return J({ reports: reps, bans }); }
    if (d.op === 'ban') { const pid = clip(d.pid, 40), ms = +d.ms; if (!pid || !(ms === -1 || ms > 0)) return J({ err: 'bad' }, 400);
      await st.put('ban:' + pid, { until: ms === -1 ? -1 : Date.now() + Math.min(ms, 3650 * 864e5), name: clip(d.name, 20), why: clip(d.why, 80), at: Date.now() });
      if (d.rid) { const r = await st.get('rep:' + clip(d.rid, 20)); if (r) { r.st = 'banned'; r.ban = ms; await st.put('rep:' + r.id, r); } } return J({ ok: 1 }); }
    if (d.op === 'setmods') { const n = (Array.isArray(d.n) ? d.n : []).map(x => clip(x, 20)).filter(Boolean).slice(0, 60), p = (Array.isArray(d.p) ? d.p : []).map(x => clip(x, 40)).filter(Boolean).slice(0, 120);
      await st.put('mods', { n, p, at: Date.now() }); return J({ ok: 1 }); }
    if (d.op === 'orders') { const all = await st.list({ prefix: 'ord:' }); return J({ orders: [...all.values()].sort((a, b) => (a.st === 'open' ? 0 : 1) - (b.st === 'open' ? 0 : 1) || b.at - a.at).slice(0, 60) }); }
    if (d.op === 'grant' || d.op === 'reject') { const o = await st.get('ord:' + clip(d.oid, 20)); if (!o) return J({ err: 'Order not found.' }, 404); if (o.st !== 'open') return J({ err: 'Already handled.' }, 409);
      o.st = d.op === 'grant' ? 'given' : 'rejected'; await st.put('ord:' + o.id, o);
      if (d.op === 'grant') { const it = ITEMS[o.item], g = (await st.get('gr:' + o.pid)) || []; g.push({ id: o.id, coins: it.coins || 0, vip: it.vip || 0, item: o.item }); await st.put('gr:' + o.pid, g);
        if (it.vip) { const v = (await st.get('vip:' + o.pid)) || {}; v.until = Math.max(v.until || 0, Date.now()) + it.vip*864e5; v.chk = Date.now(); await st.put('vip:' + o.pid, v); } }
      return J({ ok: 1 }); }
    if (d.op === 'unban') { await st.delete('ban:' + clip(d.pid, 40)); return J({ ok: 1 }); }
    if (d.op === 'dismiss') { const r = await st.get('rep:' + clip(d.rid, 20)); if (r) { r.st = 'dismissed'; await st.put('rep:' + r.id, r); } return J({ ok: 1 }); }
    if (d.op === 'delete') { const r = await st.get('rep:' + clip(d.rid, 20)); if (r) { await dropVideo(st, r); await st.delete(['rep:' + r.id, 'code:' + r.code]); } return J({ ok: 1 }); }
    return J({ err: 'bad op' }, 400);
  }
  return J({ err: 'not found' }, 404);
}
