/* one-thumb layout: moves the existing controls; their behaviour stays the same */
(() => { 'use strict'; const mk = (t, id, h) => { const e = document.createElement(t); e.id = id; if (h) e.innerHTML = h; return e; };
  const menu = $('#menu'), panel = $('#panel'), row = mk('div', 'toolRow');
  menu.prepend($('#mTime')); const go1 = mk('button', 'mGo', 'Trade'); menu.appendChild(go1);
  for (const id of ['mStyle', 'lockBtn', 'ttSave', 'ttLink']) { const b = $('#' + id); if (b) row.appendChild(b); }
  panel.prepend(row); panel.prepend($('#favs'));
  row.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'lockBtn') setLock(!S.lock); else if (b.dataset.m) openPanel(b.dataset.m); });
  go1.addEventListener('click', (e) => { e.stopPropagation(); if (panelName) closePanel(); if (!isLive()) { toast('Waiting for live prices'); return; } window.ttNew('long'); });
  const old = window.syncMenu; window.syncMenu = function () { old(); $('#mDraw').textContent = $('#mDraw').textContent === 'Draw' ? '✏️ Draw' : $('#mDraw').textContent; $('#mSmart').textContent = '⚙ Tools'; $('#mTime').textContent = S.tf + ' ▾'; row.hidden = !(panelName === 'smart' || panelName === 'style'); $('#favs').hidden = !FAV.length || panelName !== 'draw'; const s = $('#ttSave'), l = $('#ttLink'); if (s) s.textContent = '💾 Save'; if (l) l.textContent = '🔗 Link'; $('#lockBtn').textContent = S.lock ? '🔒 On' : '🔓 Lock'; };
  setInterval(() => { const l = $('#ttLink'); if (l && l.textContent !== '🔗 Link') l.textContent = '🔗 Link'; const t = $('#mTime'), w = S.tf + ' ▾'; if (t.textContent !== w) t.textContent = w; }, 400);
  $('#v-chart').appendChild($('#ttBar')); $('#v-script').appendChild($('#bk')); $('#bk').classList.add('v-end');
  let was = ''; setInterval(() => { const n = $('#ttBar').hidden + '|' + $('#ttBar').offsetHeight + '|' + $('.stage').offsetHeight; if (n !== was) { was = n; resize(); dirty = true; } }, 150);
  const ic = { chart: '📈', watch: '★', alerts: '⇅', strat: '🧪', script: '☰' }, nm = { chart: 'Chart', watch: 'Watch', alerts: 'Trade', strat: 'Strategies', script: 'More' };
  $('.tabs').innerHTML = ['chart', 'watch', 'alerts', 'strat', 'script'].map((k) => `<button data-go="${k}" class="${S.tab === k ? 'on' : ''}"><i>${ic[k]}</i>${nm[k]}</button>`).join('');
  syncMenu(); resize(); dirty = true;
})();
