/* TraderGze without a server. This part replaces it inside the page:
 * storage (this phone), the paper account, Hyperliquid (signed on this phone), order-flow footprints from Binance, saved candles. */
'use strict';
const LS_OK = (() => { try { localStorage.setItem('kv.t', '1'); localStorage.removeItem('kv.t'); return true; } catch (e) { return false; } })();
const MEMKV = {};
const kvGet = (k, d = null) => { if (k in MEMKV) return JSON.parse(MEMKV[k]); try { const v = localStorage.getItem('kv.' + k); return v == null ? d : JSON.parse(v) ?? d; } catch (e) { return d; } };
const kvSet = (k, v) => { const s = JSON.stringify(v); try { localStorage.setItem('kv.' + k, s); delete MEMKV[k]; } catch (e) { MEMKV[k] = s; } };
const log = (...a) => console.log(...a);
const realFetch = window.fetch.bind(window);

/* ---- just enough of Node's Buffer and sha256 for the signing code */
class Buffer extends Uint8Array {
  static alloc(n, f = 0) { return new Buffer(n).fill(f); }
  static from(v, enc) {
    if (typeof v === 'string') { if (enc === 'hex') { const s = v.length % 2 ? v.slice(0, -1) : v, b = new Buffer(s.length / 2); for (let i = 0; i < b.length; i++) b[i] = parseInt(s.substr(i * 2, 2), 16); return b; } const t = new TextEncoder().encode(v), b = new Buffer(t.length); b.set(t); return b; }
    const b = new Buffer(v.length); b.set(v); return b; }
  static concat(xs) { const b = new Buffer(xs.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of xs) { b.set(x, o); o += x.length; } return b; }
  static isBuffer(x) { return x instanceof Buffer; }
  get dv() { return new DataView(this.buffer, this.byteOffset, this.byteLength); }
  toString(enc) { return enc === 'hex' ? Array.from(this, (x) => x.toString(16).padStart(2, '0')).join('') : new TextDecoder().decode(this); }
  readBigUInt64LE(o) { return this.dv.getBigUint64(o, true); } writeBigUInt64LE(v, o = 0) { this.dv.setBigUint64(o, v, true); } writeBigUInt64BE(v, o = 0) { this.dv.setBigUint64(o, v); } writeBigInt64BE(v, o = 0) { this.dv.setBigInt64(o, v); }
  writeUInt16BE(v, o = 0) { this.dv.setUint16(o, v); } writeUInt32BE(v, o = 0) { this.dv.setUint32(o, v); } writeInt8(v, o = 0) { this.dv.setInt8(o, v); } writeInt16BE(v, o = 0) { this.dv.setInt16(o, v); } writeInt32BE(v, o = 0) { this.dv.setInt32(o, v); } writeDoubleBE(v, o = 0) { this.dv.setFloat64(o, v); }
}
const nodeCrypto = (() => {
  const K = new Uint32Array(64), H0 = new Uint32Array(8); { let n = 2, i = 0; const fr = (x) => ((x - Math.floor(x)) * 4294967296) >>> 0; while (i < 64) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (p) { if (i < 8) H0[i] = fr(Math.sqrt(n)); K[i++] = fr(Math.cbrt(n)); } n++; } }
  const sha = (m) => { const L = m.length, N = ((L + 8) >> 6) + 1, b = new Uint8Array(N * 64); b.set(m); b[L] = 128; new DataView(b.buffer).setUint32(N * 64 - 4, L * 8); const dv = new DataView(b.buffer), h = H0.slice(), w = new Uint32Array(64), r = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < b.length; o += 64) { for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4); for (let i = 16; i < 64; i++) { const a = w[i - 15], c = w[i - 2]; w[i] = w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] + (r(c, 17) ^ r(c, 19) ^ (c >>> 10)); }
      let [A, B, C, D, E, F, G, X] = h; for (let i = 0; i < 64; i++) { const t = (X + (r(E, 6) ^ r(E, 11) ^ r(E, 25)) + ((E & F) ^ (~E & G)) + K[i] + w[i]) | 0, u = ((r(A, 2) ^ r(A, 13) ^ r(A, 22)) + ((A & B) ^ (A & C) ^ (B & C))) | 0; X = G; G = F; F = E; E = (D + t) | 0; D = C; C = B; B = A; A = (t + u) | 0; }
      [A, B, C, D, E, F, G, X].forEach((v, i) => { h[i] += v; }); }
    const out = Buffer.alloc(32); h.forEach((v, i) => out.writeUInt32BE(v, i * 4)); return out; };
  return { createHmac: (_, key) => { let k = key.length > 64 ? sha(key) : key; const pad = (x) => { const p = Buffer.alloc(64, x); for (let i = 0; i < k.length; i++) p[i] ^= k[i]; return p; }, parts = [pad(0x36)]; const o = { update(d) { parts.push(d); return o; }, digest: () => sha(Buffer.concat([pad(0x5c), sha(Buffer.concat(parts))])) }; return o; }, sha };
})();

/*@@HL@@*/

/* ---- messages: on the screen, and as a phone notification when you allowed it */
function notify(msg) { try { toast(msg); } catch (e) {} if (window.TGApp && TGApp.notify) { try { TGApp.notify(msg); } catch (e) {} return; } try { navigator.vibrate && navigator.vibrate(200); } catch (e) {}
  try { if (window.Notification && Notification.permission === 'granted') navigator.serviceWorker && navigator.serviceWorker.getRegistration().then((r) => (r ? r.showNotification('TraderGze', { body: msg, icon: 'icon.png' }) : new Notification('TraderGze', { body: msg }))).catch(() => {}); } catch (e) {} }
const askNote = () => { try { if (window.TGApp && TGApp.askNotify) return TGApp.askNotify(); if (window.Notification && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); } catch (e) {} };
const agentSay = notify;

/* ---- Hyperliquid: your API wallet key, encrypted on this phone with your password; decrypted only in memory while the app is open */
const MANUAL = 99999; let HL = null; const HLK = { unlocked: false, msg: '' };
const mkHL = (acct, key) => HLT({ env: { HL_ACCOUNT: acct || '', HL_API_KEY: key || '' }, kvGet, kvSet, log, fetchFn: (u, o) => realFetch(u, Object.assign({ signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined }, o)) });
HL = mkHL();
const b64 = { e: (u) => btoa(String.fromCharCode(...new Uint8Array(u))), d: (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)) };
async function pwKey(pw, salt) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
HLK.saved = () => kvGet('hlKey', null);
HLK.connect = async (acct, key, pw) => { askNote();
  acct = String(acct || '').trim().toLowerCase(); key = String(key || '').trim(); if (/^[0-9a-fA-F]{64}$/.test(key)) key = '0x' + key;
  if (!/^0x[0-9a-f]{40}$/.test(acct)) throw new Error('The account address must look like 0x… with 40 characters after it.');
  if (!/^0x[0-9a-fA-F]{64}$/.test(key)) throw new Error('The API wallet private key must be 0x… with 64 characters after it.');
  const me = H.address(key); if (me === acct) throw new Error('STOP: that is the private key of your MAIN wallet. Never enter it. Create an API wallet on Hyperliquid (More → API) and use its key.');
  if (window.crypto && crypto.subtle && String(pw || '').length < 8) throw new Error('Choose a password of at least 8 characters.');
  const role = await realFetch('https://api.hyperliquid.xyz/info', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'userRole', user: me }) }).then((r) => r.json()).catch(() => null);
  if (!role) throw new Error('Hyperliquid did not answer. Check your connection and try again.');
  if (role.role !== 'agent' || String((role.data || {}).user).toLowerCase() !== acct) throw new Error('Hyperliquid does not know this key as an API wallet of that account. Authorize it on Hyperliquid (More → API) first.');
  let kept = false; if (window.crypto && crypto.subtle && LS_OK) { const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await pwKey(pw, salt), new TextEncoder().encode(key)); kvSet('hlKey', { acct, salt: b64.e(salt), iv: b64.e(iv), ct: b64.e(ct) }); kept = true; }
  HL = mkHL(acct, key); HLK.unlocked = true; hlTick(true); return kept ? 'Connected. The key is saved on this phone, locked with your password.' : 'Connected for now. This browser cannot store the key safely, so you will enter it again next time.'; };
HLK.unlock = async (pw) => { askNote(); const s = HLK.saved(); if (!s) throw new Error('No saved key.'); let key; try { key = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64.d(s.iv) }, await pwKey(pw, b64.d(s.salt)), b64.d(s.ct))); } catch (e) { throw new Error('Wrong password.'); } HL = mkHL(s.acct, key); HLK.unlocked = true; hlTick(true); return 'Unlocked.'; };
HLK.lock = () => { HL = mkHL(); HLK.unlocked = false; };
HLK.forget = () => { HLK.lock(); kvSet('hlKey', null); };
let hlBusy = false;
async function hlTick(force) { if (hlBusy || !HL.ready()) return; hlBusy = true; try { for (const { t, kind } of await HL.manage()) notify({ filled: `Filled: ${t.coin} ${t.side} at ${t.entry}`, closed: `Closed: ${t.coin} ${t.side} · ${t.pnl >= 0 ? '+' : ''}${t.pnl} USD`, breakeven: `${t.coin}: stop moved to break-even`, partial: `${t.coin}: part profit taken`, cancelled: `${t.coin}: order cancelled`, trail: `${t.coin}: stop trailed` }[kind] || kind); } catch (e) { log('hl', e.message); } finally { hlBusy = false; } }
const dailyStopHit = () => { const st = HL.state(); if (!st || !st.ok) return false; const day = new Date().toISOString().slice(0, 10), d = kvGet('hlDay', null); if (!d || d.day !== day) { kvSet('hlDay', { day, value: st.value }); return false; } return st.value < d.value * 0.8; };
const num = (v) => (Number.isFinite(+v) ? +v : 0);
const logIt = (x) => kvSet('deployLog', kvGet('deployLog', []).concat([Object.assign({ t: Math.floor(Date.now() / 1000), who: 'You' }, x)]).slice(-100));
const LIVE = {
  order: async (o) => { if (!HL.ready()) return { ok: false, message: 'Connect or unlock Hyperliquid in the Trade tab first.' }; if (!['long', 'short'].includes(o.side)) return { ok: false, message: 'Pick buy or sell.' }; const risk = num(o.risk); if (!(risk > 0 && risk <= 20)) return { ok: false, message: 'Risk must be between 0.1% and 20% of the account.' };
    if (!(num(o.sl) > 0)) return { ok: false, message: 'Set a stop loss (it sets the position size).' }; await HL.refresh(); if (dailyStopHit()) return { ok: false, message: 'Daily loss stop: the account is down more than 20% today.' };
    return HL.open({ owner: MANUAL, coin: String(o.coin || ''), side: o.side, kind: o.kind === 'limit' ? 'limit' : 'market', entry: num(o.entry), sl: num(o.sl), tp: num(o.tp), ref: num(o.ref), riskPct: risk, be: num(o.be), pr: num(o.pp) ? num(o.pr) : 0, pp: num(o.pr) ? Math.min(95, num(o.pp)) : 0 }); },
  modify: (o) => HL.modify({ coin: String(o.coin || ''), oid: o.oid, entry: num(o.entry), sl: num(o.sl), tp: num(o.tp), ref: num(o.ref), removeTp: !!o.removeTp }), cancel: (o) => HL.cancel({ coin: String(o.coin || ''), oid: o.oid }), close: (o) => HL.close({ coin: String(o.coin || ''), pct: num(o.pct) || 0 }) };
const liveHist = () => HL.trades().filter((x) => x.status === 'closed').slice(-300).reverse().map((x) => { const s = x.side === 'long' ? 1 : -1; return { coin: x.coin, side: x.side, t: x.t, tc: x.tc, entry: x.entry, exit: x.exit || (x.R != null && x.risk ? x.entry + s * x.R * x.risk : null), pnl: x.pnl, R: x.R, status: 'closed' }; });
const DP = { termState() { const st = HL.state() || {}, xs = HL.trades(), own = (c) => xs.find((x) => x.coin === c && (x.status === 'open' || x.status === 'pending')), trg = (c, k) => { const o = (st.orders || []).find((x) => x.coin === c && x.tpsl === k); return o ? o.trigger : 0; };
  return { ready: HL.ready(), why: HLK.saved() ? 'locked: enter your password below' : 'connect your Hyperliquid account below', connected: !!st.ok, mainnet: true, maxLev: HL.MAXLEV, error: st.error || null, account: st.ok ? { address: st.account, value: st.value, free: st.free, margin: st.margin } : null, settings: {},
    positions: (st.positions || []).map((p) => { const t = own(p.coin) || {}; return Object.assign({}, p, { owner: t.id ? 'you' : 'opened elsewhere', sl: trg(p.coin, 'sl'), tp: trg(p.coin, 'tp'), t: t.t || null, be: t.be || 0, pr: t.pr || 0, pp: t.pp || 0 }); }),
    orders: (st.orders || []).filter((x) => !x.reduceOnly).map((x) => Object.assign({}, x, { owner: own(x.coin) ? 'you' : 'opened elsewhere', sl: trg(x.coin, 'sl'), tp: trg(x.coin, 'tp') })), mids: Object.assign({}, PPM, st.mids || {}), log: kvGet('deployLog', []).slice(-40).reverse(), history: liveHist().slice(0, 60) }; } };

/* ---- the paper account (the server's own code) */
let ppClock = null, PPM = {}; const ppNowMs = () => ppClock || Date.now();
const tickerCoins = () => ({ BTC: ['BTC'], GOLD: ['xyz:GOLD'] });
/*@@PAPER@@*/
const hlInfo = (b) => realFetch('https://api.hyperliquid.xyz/info', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b), signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined }).then((r) => { if (!r.ok) throw new Error('Hyperliquid ' + r.status); return r.json(); });
async function pullMids() { const [a, b] = await Promise.all([hlInfo({ type: 'allMids' }), hlInfo({ type: 'allMids', dex: 'xyz' })]); const m = {}; for (const r of [a, b]) for (const [k, v] of Object.entries(r)) if (k[0] !== '@') m[k] = +v; PPM = m; PPX.mids = { BTC: m.BTC, GOLD: m['xyz:GOLD'] }; PPX.at = Date.now(); }
/** What happened to the paper account while the app was closed: walk through the real candles, level by level, in time order. */
async function ppCatchUp() { const A = ppGet(), last = kvGet('paperAt', 0), now = Date.now(); if (!last || now - last < 90e3 || !(A.pos.length || A.orders.length)) return true;
  const mks = [...new Set(A.pos.concat(A.orders).map((x) => x.mk))], ev = [], gap = now - last, [iv, ms] = gap < 3.3 * 864e5 ? ['1m', 6e4] : gap < 16 * 864e5 ? ['5m', 3e5] : ['1h', 36e5];
  for (const mk of mks) { const r = await hlInfo({ type: 'candleSnapshot', req: { coin: ppCoinOf(mk), interval: iv, startTime: last - ms, endTime: now } }); for (const k of r) if (k.T > last) ev.push({ t: Math.max(k.t, last), T: Math.min(k.T, now), mk, o: +k.o, h: +k.h, l: +k.l, c: +k.c }); }
  ev.sort((a, b) => a.t - b.t); const n0 = A.hist.length, f0 = A.pos.length, live = Object.assign({}, PPX.mids), at = PPX.at; for (const k in PPX.mids) delete PPX.mids[k];
  const walk = (mk, to) => { for (let g = 0; g < 60; g++) { const a = PPX.mids[mk], up = to > a, B = ppGet(), lv = []; for (const x of B.pos) if (x.mk === mk) lv.push(x.sl, x.tp, x.be && x.r0 ? x.entry + x.side * x.be * x.r0 : 0, x.pr && x.r0 ? x.entry + x.side * x.pr * x.r0 : 0); for (const x of B.orders) if (x.mk === mk) lv.push(x.price);
      const nx = lv.filter((v) => v > 0 && (up ? v > a && v <= to : v < a && v >= to)).sort((p, q) => (up ? p - q : q - p))[0]; if (nx == null) break; PPX.mids[mk] = nx; ppTick(); } PPX.mids[mk] = to; ppTick(); };
  try { for (const e of ev) { ppClock = e.t; PPX.mids[e.mk] = e.o; ppTick(); const p = ppGet().pos.find((x) => x.mk === e.mk), lowFirst = p ? p.side > 0 : e.c >= e.o; walk(e.mk, lowFirst ? e.l : e.h); walk(e.mk, lowFirst ? e.h : e.l); ppClock = e.T; walk(e.mk, e.c); kvSet('paperAt', e.T); } } finally { ppClock = null; PPX.mids = live; PPX.at = at; }
  const B = ppGet(), c = B.hist.length - n0; if (c || B.pos.length !== f0) notify(`While the app was closed: ${c} paper trade${c === 1 ? '' : 's'} closed, ${B.pos.length} open now.`); return true; }
let ppBusy = false, ppCaught = false;
async function ppRun() { if (ppBusy) return; ppBusy = true; try { if (Date.now() - kvGet('paperAt', Date.now()) > 90e3) ppCaught = false; await pullMids(); if (window.IS_MAIN && !IS_MAIN()) { ppCaught = true; return; } if (!ppCaught) { await ppCatchUp(); ppCaught = true; } ppTick(); kvSet('paperAt', Date.now()); } catch (e) { NET.err = e.message; } finally { ppBusy = false; } }
const ppFresh = () => Date.now() - PPX.at < 20e3 && ppCaught, noPrice = { ok: false, message: 'No live price right now. Check your internet connection and try again.' };

/* ---- candles: the last ones of every chart are saved, so the app also opens without internet */
const NET = { cached: 0, err: '' };
const CDB = { db: null, open() { return this.db || (this.db = new Promise((ok, no) => { const r = indexedDB.open('tg-candles', 1); r.onupgradeneeded = () => r.result.createObjectStore('c'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })); },
  async get(k) { try { const d = await this.open(); return await new Promise((ok) => { const q = d.transaction('c').objectStore('c').get(k); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); }); } catch (e) { return null; } }, async put(k, v) { try { const d = await this.open(); d.transaction('c', 'readwrite').objectStore('c').put(v, k); } catch (e) {} } };
const candleKey = (u, o) => { try { if (/\/api\/v3\/klines/.test(u)) { const q = new URL(u).searchParams; return q.get('endTime') || q.get('startTime') || +q.get('limit') < 500 ? null : 'bn|' + q.get('symbol') + '|' + q.get('interval'); }
  if (/hyperliquid\.xyz\/info/.test(u) && o && /candleSnapshot/.test(o.body)) { const r = JSON.parse(o.body).req; return Date.now() - r.endTime > 6e4 || (r.endTime - r.startTime) / ({ m: 6e4, h: 36e5, d: 864e5, w: 6048e5, M: 2592e6 }[r.interval.slice(-1)] * parseInt(r.interval)) < 500 ? null : 'hl|' + r.coin + '|' + r.interval; } } catch (e) {} return null; };
const isCandle = (u, o) => /\/api\/v3\/klines/.test(u) || (/hyperliquid\.xyz\/info/.test(u) && o && /candleSnapshot/.test(o.body || ''));
const J = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { 'Content-Type': 'application/json' } });

/* ---- the footprint inside each candle: Binance 1-second candles for short spans, 1-minute for long ones; gold: Hyperliquid 1-minute (buy / sell estimated) */
const BN = ['https://data-api.binance.vision', 'https://api.binance.com', 'https://api-gcp.binance.com'];
const fpRes = (mk, from, to) => (mk === 'GOLD' ? '1-minute (buy/sell estimated)' : to - from <= 43200 ? '1-second' : '1-minute');
async function footprint(mk, from, to, tf, step) { to = Math.min(to, Math.floor(Date.now() / 1000)); if (!(step > 0) || to <= from) return { candles: {} }; let rows = [];
  if (mk === 'GOLD') rows = (await hlInfo({ type: 'candleSnapshot', req: { coin: 'xyz:GOLD', interval: '1m', startTime: from * 1000, endTime: to * 1000 } })).map((k) => { const h = +k.h, l = +k.l, v = +k.v, w = h > l ? 0.5 + (+k.c - +k.o) / (h - l) / 2 : 0.5; return [k.t / 1000, h, l, v, v * w]; });
  else { const sec = to - from <= 43200 ? 1 : 60, iv = sec === 1 ? '1s' : '1m', js = []; for (let a = from; a < to; a += 1000 * sec) js.push(a);
    const one = async (a) => { let er; for (const h of BN) { try { const r = await realFetch(`${h}/api/v3/klines?symbol=BTCUSDT&interval=${iv}&startTime=${a * 1000}&endTime=${Math.min(to, a + 1000 * sec) * 1000 - 1}&limit=1000`); if (r.ok) return (await r.json()).map((k) => [k[0] / 1000, +k[2], +k[3], +k[5], +k[9]]); er = new Error('Binance ' + r.status); if (r.status === 429 || r.status === 418) break; } catch (e) { er = e; } } throw er; };
    const out = new Array(js.length); let i = 0; await Promise.all(Array.from({ length: 5 }, async () => { while (i < js.length) { const k = i++; out[k] = await one(js[k]); } })); rows = out.flat(); }
  const M = {}; let cells = 0; for (const [t, h, l, v, bv] of rows) { if (!v) continue; const k = Math.floor(t / tf) * tf, a = Math.floor(l / step), b = Math.floor(h / step), n = b - a + 1; if (n > 1200 || (cells += n) > 4e6) return { candles: {}, err: 'row size too small for this market' }; const m = (M[k] = M[k] || {}); for (let q = a; q <= b; q++) { const e = (m[q] = m[q] || [0, 0]); e[0] += bv / n; e[1] += (v - bv) / n; } }
  return { candles: Object.fromEntries(Object.entries(M).map(([k, m]) => [k, Object.entries(m).map(([q, e]) => [+q, +e[0].toPrecision(5), +e[1].toPrecision(5)])])) }; }

/* ---- every /api/ request of the page is answered here */
async function local(u, o) { const x = new URL(u, 'http://x'), p = x.pathname, q = x.searchParams, body = o && o.body ? JSON.parse(o.body) : {}, post = o && o.method === 'POST';
  if (p === '/api/pterm/state') return Object.assign(ptermState(), { mids: Object.assign({}, PPM) });
  if (p === '/api/pterm/journal') return { trades: ppGet().hist.slice(0, 300).map((h) => ({ coin: ppCoinOf(h.mk), side: h.side > 0 ? 'long' : 'short', t: h.t, tc: h.tc, entry: h.entry, exit: h.exit, pnl: h.pnl, R: h.R })) };
  if (/^\/api\/pterm\//.test(p) && post) { const act = p.split('/').pop(); if (window.IS_MAIN && !IS_MAIN()) return { ok: false, message: 'The demo account runs on your main device. In More, tap "Make this the main device" to trade here.' }; return act !== 'cancel' && !ppFresh() ? noPrice : ptermAct(act, body); }
  if (p === '/api/paper' && post) { if (body.action === 'alerts' && body.on && window.Notification && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); return ppAct(body); }
  if (p === '/api/term/state') return DP.termState();
  if (p === '/api/term/journal') return { trades: liveHist() };
  if (p === '/api/term/sync') return post ? { ok: true } : { v: 0, items: {} };
  if (/^\/api\/term\//.test(p) && post) { const a = p.split('/').pop(), f = LIVE[a]; if (!f) return { ok: false, message: 'Unknown action.' }; let r; try { r = await f(body); } catch (e) { r = { ok: false, message: e.message }; } logIt({ type: a, agent: MANUAL, ticker: body.coin, side: body.side, ok: r.ok, message: r.message }); hlTick(true); return r; }
  if (p === '/api/fp') return footprint(q.get('mk'), +q.get('from'), +q.get('to'), +q.get('tf'), +q.get('step'));
  if (p === '/api/flow/hist') return { events: [], walls: [], whales: [], ps: 0 };
  return {}; }
window.fetch = async (u, o) => { const s = String(u && u.url ? u.url : u); if (s[0] === '/') { try { return J(await local(s, o)); } catch (e) { return J({ error: e.message }, 503); } }
  if (!isCandle(s, o)) return realFetch(u, o); const k = candleKey(s, o);
  const tryAll = async () => { const m = s.match(/^https:\/\/[^/]+(\/api\/v3\/klines.*)$/); if (!m) return realFetch(u, o); let er; for (const h of NET.host ? [NET.host, ...BN.filter((x) => x !== NET.host)] : BN) { try { const r = await realFetch(h + m[1], { signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined }); if (r.ok) { NET.host = h; return r; } er = new Error('Binance ' + r.status); } catch (e) { er = e; } } throw er; };
  try { const r = await tryAll(); if (r.ok) { if (k) r.clone().text().then((t) => CDB.put(k, { t: Date.now(), body: t })); if (NET.cached) { NET.cached = 0; setTimeout(() => { try { loadLive(); } catch (e) {} }, 300); } } return r; }
  catch (e) { const c = k && await CDB.get(k); if (c) { NET.cached = c.t; return new Response(c.body, { status: 200 }); } throw e; } };
try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {}); } catch (e) {}
setTimeout(ppRun, 50); setInterval(ppRun, 3000); setInterval(hlTick, 5000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { ppRun(); hlTick(); } });
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
