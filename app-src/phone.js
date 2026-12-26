/* one-thumb layout: moves the existing controls; their behaviour stays the same */
(() => { 'use strict'; const mk = (t, id, h) => { const e = document.createElement(t); e.id = id; if (h) e.innerHTML = h; return e; };
  const menu = $('#menu'), panel = $('#panel'), row = mk('div', 'toolRow');
  menu.prepend($('#mTime')); const go1 = mk('button', 'mGo', 'Trade'); menu.appendChild(go1);
  for (const id of ['mStyle', 'lockBtn', 'ttSave', 'ttLink']) { const b = $('#' + id); if (b) row.appendChild(b); }
  panel.prepend(row); panel.prepend($('#favs'));
  row.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'lockBtn') setLock(!S.lock); else if (b.dataset.m) openPanel(b.dataset.m); });
  go1.addEventListener('click', (e) => { e.stopPropagation(); if (panelName) closePanel(); if (!isLive()) { toast('Waiting for live prices'); return; } window.ttNew('long'); });
  const rf = renderFavs; renderFavs = function () { rf(); $('#favs').hidden = !FAV.length || !(panelName === 'time' || panelName === 'draw'); };
  const old = window.syncMenu; window.syncMenu = function () { old(); $('#mDraw').textContent = $('#mDraw').textContent === 'Draw' ? 'Draw' : $('#mDraw').textContent; $('#mSmart').textContent = 'Tools'; $('#mTime').textContent = S.tf + ' ▾'; row.hidden = !(panelName === 'smart' || panelName === 'style');  const s = $('#ttSave'), l = $('#ttLink'); if (s) s.textContent = '💾 Save'; if (l) l.textContent = '🔗 Link'; $('#lockBtn').textContent = S.lock ? '🔒 On' : '🔓 Lock'; };
  setInterval(() => { const l = $('#ttLink'); if (l && l.textContent !== '🔗 Link') l.textContent = '🔗 Link'; const t = $('#mTime'), w = S.tf + ' ▾'; if (t.textContent !== w) t.textContent = w; }, 400);
  $('#v-chart').appendChild($('#ttBar')); $('#v-script').appendChild($('#bk')); $('#bk').classList.add('v-end');
  let was = ''; setInterval(() => { const n = $('#ttBar').hidden + '|' + $('#ttBar').offsetHeight + '|' + $('.stage').offsetHeight; if (n !== was) { was = n; resize(); dirty = true; } }, 150);
  const sv = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`, ic = { chart: sv('<path d="M7 4v3m0 8v4M17 5v4m0 7v3"/><rect x="4.5" y="7" width="5" height="8" rx="1.2"/><rect x="14.5" y="9" width="5" height="7" rx="1.2"/>'), watch: sv('<path d="m12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8L7 19l1.1-5.5L4 9.700 9.600 9z"/>'), alerts: sv('<path d="M8 19V5M4.500 8.500 8 5l3.500 3.500M16 5v14m-3.500-3.500L16 19l3.500-3.500"/>'), strat: sv('<path d="M9.500 4h5M10.500 4v5.500L5.500 18a1.500 1.500 0 0 0 1.300 2h10.400a1.500 1.500 0 0 0 1.300-2l-5-8.500V4M8 14.500h8"/>'), script: sv('<path d="M4.500 7h15M4.500 12h15M4.500 17h15"/>') }, nm = { chart: 'Chart', watch: 'Watch', alerts: 'Trade', strat: 'Strategies', script: 'More' };
  $('.tabs').innerHTML = ['chart', 'watch', 'alerts', 'strat', 'script'].map((k) => `<button data-go="${k}" class="${S.tab === k ? 'on' : ''}"><i>${ic[k]}</i><span>${nm[k]}</span></button>`).join('');
  $('.brand').appendChild($('#src'));
  /* text size = a compact base × the phone's own text size × your choice in More */
  const root = document.documentElement, pr = mk('div', 'fsProbe'), ios = window.CSS && CSS.supports('-webkit-touch-callout', 'none'); pr.style.cssText = 'position:absolute;visibility:hidden;height:0;width:calc(100px*env(preferred-text-scale,99))'; if (ios) pr.style.font = '-apple-system-body'; document.body.appendChild(pr);
  const phoneScale = () => { if (ios) return parseFloat(getComputedStyle(pr).fontSize) / 17 || 1; const w = parseFloat(getComputedStyle(pr).width) / 100; if (w > 50) return 0; return w || 1; };
  let fsWas = ''; function textSize() { const ph = phoneScale(), us = +store.get('tk.us', 1) || 1, fs = Math.min(1.5, Math.max(0.17, 0.87 * (ph || 1) * us)).toFixed(3); root.style.webkitTextSizeAdjust = root.style.textSizeAdjust = ph ? '100%' : 'auto'; const el = $('#fsNow'); if (el) el.textContent = Math.round(us * 100) + '%'; if (fs === fsWas) return; fsWas = fs; root.style.setProperty('--fs', fs); setTimeout(() => { resize(); dirty = true; }, 60); }
  const ts = mk('div', 'fsRow', '<span>Text size</span><button data-fs="-1" aria-label="Smaller text">A−</button><b id="fsNow"></b><button data-fs="1" aria-label="Bigger text">A+</button>'); $('#bk').before(ts);
  ts.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; store.set('tk.us', Math.min(1.5, Math.max(0.2, +((+store.get('tk.us', 1) || 1) + 0.1 * b.dataset.fs).toFixed(1)))); textSize(); });
  /* window size = zoom of the windows that open above the buttons (time, Draw, Tools, Trade); the buttons themselves stay big enough to tap */
  const winSize = () => { const w = Math.min(1.5, Math.max(0.2, +store.get('tk.ws', 1) || 1)); root.style.setProperty('--ws', w); root.style.setProperty('--wb', Math.min(1.25, Math.max(0.7, w))); $('#wsNow').textContent = Math.round(w * 100) + '%'; setTimeout(() => { resize(); dirty = true; }, 60); };
  const wr = mk('div', 'wsRow', '<span>Window size</span><button data-ws="-1" aria-label="Smaller windows">−</button><b id="wsNow"></b><button data-ws="1" aria-label="Bigger windows">+</button>'); ts.before(wr); wr.classList.add('szRow'); ts.classList.add('szRow');
  wr.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; store.set('tk.ws', Math.min(1.5, Math.max(0.2, +((+store.get('tk.ws', 1) || 1) + 0.1 * b.dataset.ws).toFixed(1)))); winSize(); });
  $('#v-script').appendChild(mk('p', 'rights', '© 2026 TraderGze. All rights reserved.'));
  winSize(); textSize(); setInterval(textSize, 2000); document.addEventListener('visibilitychange', textSize);
  { const n = mk('p', 'favTip', 'Hold a button to add or remove a favourite ★'); n.className = 'mut'; $('#tfs').after(n); $('#tools').after(n.cloneNode(true)); }
  syncMenu(); resize(); dirty = true;
})();
