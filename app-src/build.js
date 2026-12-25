// builds docs/index.html (one file) from ../tradergze-server.js (terminal page, paper account, Hyperliquid signing and orders) + local.js + crowd.js
const fs = require('fs'), path = require('path'), R = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8'), S = R('../tradergze-server.js');
const cut = (a, b, from = 0) => { const i = S.indexOf(a, from); if (i < 0) throw new Error('missing: ' + a); const j = S.indexOf(b, i); if (j < 0) throw new Error('missing end: ' + b); return S.slice(i, j); };
let i = S.indexOf('const TERMINAL_HTML = '), h = JSON.parse(S.slice(i + 22, S.indexOf('\n', i)).replace(/;\s*$/, ''));
const rep = (a, b, n = 1) => { const c = h.split(a).length - 1; if (c !== n) throw new Error(`${c}x (want ${n}): ${a.slice(0, 90)}`); h = h.split(a).join(b); };
// --- the server's modules
let sign = cut('const H = (function () { const module = { exports: {} };', 'module.exports = function hltrader').trim(); { const a = "const crypto = typeof require === 'function' ? require('crypto') : null;"; if (!sign.includes(a)) throw new Error('crypto line'); sign = sign.replace(a, 'const crypto = nodeCrypto;'); }
let hlt = cut('module.exports = function hltrader', '\nreturn module.exports; })();').replace('module.exports = function hltrader', 'const HLT = function hltrader');
let paper = cut('const PP_MK = ["BTC", "GOLD"]', 'function lab3View()'); paper = paper.replace(/async function ppLoop\(\).*\n/, '').replace('if (A.alerts) for (const mk of PP_MK)', 'if (false) for (const mk of PP_MK)').replace(/Date\.now\(\) \/ 1000/g, 'ppNowMs() / 1000');
if (/process\.env|labMids/.test(paper)) throw new Error('server code left in the paper part');
const local = R('local.js').replace('/*@@HL@@*/', () => sign + '\n' + hlt).replace('/*@@PAPER@@*/', () => paper);
// --- the page
rep(h.match(/<link rel="stylesheet" href="https:\/\/fonts[^>]*>/)[0], `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src 'self' data: blob:; manifest-src 'self'; worker-src 'self'; connect-src 'self' https://api.hyperliquid.xyz wss://api.hyperliquid.xyz https://api.binance.com https://data-api.binance.vision https://api-gcp.binance.com https://api1.binance.com wss://stream.binance.com:9443; base-uri 'none'; form-action 'none'">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black"><meta name="apple-mobile-web-app-title" content="TraderGze"><link rel="manifest" href="manifest.json"><link rel="apple-touch-icon" href="icon.png"><link rel="icon" href="icon.png">
<style>#cover{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;background:var(--bg);color:var(--mute);z-index:4;padding:20px}#cover[hidden]{display:none}#cover b{color:var(--fg);font-size:16px}#cover br{display:none}.nolive .px{visibility:hidden}#alw .tt-row .btn{white-space:nowrap;font-size:12.5px;padding-left:4px;padding-right:4px}</style>`);
{ const k = h.indexOf('<script>/* capture') >= 0 ? h.indexOf('<script>/* capture') : h.indexOf('<script>\n/* capture'); if (k < 0) throw new Error('first script'); const f = h.indexOf('<script'); h = h.slice(0, f) + '<script>(function () {' + local + '\nObject.assign(window, { HLK, NET, PPX, ppGet, ppPut, ppFresh, notify, fpRes, LS_OK, TG: { H, HLT, kvGet, kvSet, ppRun, ppAct, getHL: () => HL } });\n})();</script>\n' + h.slice(f); }
{ const k = h.lastIndexOf('</body>'); const t = '<script>(function () {\'use strict\';' + R('crowd.js') + '\nObject.assign(window, { drawCrowd, CR, crRead });\n})();</script>\n'; h = k > 0 ? h.slice(0, k) + t + h.slice(k) : h + t; }
rep("k.indexOf('tk.')===0", "/^(tk\\.|tt\\.|pz:|kv\\.paperA)/.test(k)");
rep(' simTick(){\n const now=Date.now();', ' simTick(){\n return;const now=Date.now();');
rep('else if(!drawVolStyle())drawCandles();', 'else if(!drawVolStyle())drawCandles();if(SMART.crowd&&window.drawCrowd)drawCrowd();');
rep('pzones:false,', "pzones:false,crowd:true,crWin:7,crMode:'day',crStyle:'people',");
rep("+tg('ladder','Flow ladder')+'</div>'", `+tg('ladder','Flow ladder')+tg('crowd',"Who's stuck")+'</div>'+(SMART.crowd?'<div class="srow"><label>Crowd of the last</label><select id="sm_crw">'+[[1,'1 day'],[3,'3 days'],[7,'7 days'],[14,'14 days']].map(([v,t])=>'<option value="'+v+'"'+(+SMART.crWin===v?' selected':'')+'>'+t+'</option>').join('')+'</select><label>Levels</label><select id="sm_crm">'+[['day','fixed for the day'],['live','updated every hour']].map(([v,t])=>'<option value="'+v+'"'+(SMART.crMode===v?' selected':'')+'>'+t+'</option>').join('')+'</select><label>Look</label><select id="sm_crs">'+[['people','people'],['bars','bars']].map(([v,t])=>'<option value="'+v+'"'+(SMART.crStyle===v?' selected':'')+'>'+t+'</option>').join('')+'</select></div>':'')`);
rep("sm_eh:['edHide',0],", "sm_eh:['edHide',0],sm_crw:['crWin',1],sm_crm:['crMode',0],sm_crs:['crStyle',0],");
rep("if(k==='krow'||k==='ceff'||k==='ceff2')buildSmart();", "if(k==='krow'||k==='ceff'||k==='ceff2'||k==='crowd')buildSmart();");
rep("SYMS.filter(s=>s[4]===cat).map(s=>{const B=BASE[s[0]],last", "SYMS.filter(s=>s[4]===cat&&LS[s[0]]).map(s=>{const B=BASE[s[0]],last");
rep("Saved: your Smart tools and box sizes are your default now (every device)", 'Saved on this device');
rep(":'Simulated data';", ":'Not connected';"); rep('so prices are simulated.', 'so no prices are shown.');
rep('<span class="badge" id="src">Simulated</span>', '<span class="badge" id="src">Connecting</span>');
rep(':`<button class="fpRep" data-fp="replay">⏪ Replay</button>`', ':``');
// your own Delta Profile stays in the Indicators list, switched off on a new phone
{ const m = h.match(/<script id="tk-embed"[^>]*>([\s\S]*?)<\/script>/); if (!m) throw new Error('embed'); const d = JSON.parse(m[1]); const x = JSON.parse(d.data['tk.inds'] || '[]'); x.forEach((i) => { i.on = false; }); d.data['tk.inds'] = JSON.stringify(x); h = h.replace(m[1], () => JSON.stringify(d).replace(/</g, '\\u003c')); }
// zones as a function of any candles (the alerts use the chart's own rules)
{ const a = h.indexOf('function pZones(){'), b = h.indexOf('function drawPZones(){'); let z = h.slice(a, b); z = z.replace('function pZones(){const N=nB();', "const PZA={};function pZones(){return pZonesOf(C,S,TF)}\nfunction pZonesOf(C,S,TF){const PZC=PZA[S.sym+'|'+TF]=PZA[S.sym+'|'+TF]||{},N=C.length;").replace(/pZones\.(k|v|mem)/g, 'PZC.$1'); h = h.slice(0, a) + z + h.slice(b); }
rep("(mk?'1-second: '+src.sec", "(mk?(FPS.fr||'1-second')+': '+src.sec"); rep('FPS.busy=true;FPS.st=\'loading\';', "FPS.busy=true;FPS.fr=fpRes(mk,from,to);FPS.st='loading';");
rep(`'<div id="ttConn"></div>' +`, `'<div id="ttConn"></div><div id="hlBox"></div>' +`);
rep("    const s = ST || {}, a = s.account, modeBar", "    HLK.render(PAPER()); const s = ST || {}, a = s.account, modeBar");
rep("'\\n\\nSend to Hyperliquid?')", "((T.be || (T.pr && T.pp)) ? '\\n\\nBreak-even and part profit only work while this app is open. The stop always works.' : '') + '\\n\\nSend REAL money to Hyperliquid?')");
fs.mkdirSync(path.join(__dirname, '../docs'), { recursive: true }); fs.writeFileSync(path.join(__dirname, '../docs/index.html'), h); fs.copyFileSync(path.join(__dirname, 'sw.js'), path.join(__dirname, '../docs/sw.js'));
fs.writeFileSync(path.join(__dirname, '../docs/manifest.json'), JSON.stringify({ name: 'TraderGze', short_name: 'TraderGze', start_url: './', display: 'standalone', background_color: '#0d1014', theme_color: '#0d1014', icons: [{ src: 'icon.png', sizes: '512x512', type: 'image/png' }] }));
fs.copyFileSync(path.join(__dirname, 'icon.png'), path.join(__dirname, '../docs/icon.png'));
let n = 0; for (const m of h.matchAll(/<script>([\s\S]*?)<\/script>/g)) { try { new Function(m[1]); n++; } catch (e) { console.log('script', n, e.message); process.exit(1); } } console.log('index.html', (h.length / 1024).toFixed(0), 'KB,', n, 'scripts ok');
