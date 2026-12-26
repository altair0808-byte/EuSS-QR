// Тема сайта (светлая, серая, бежевая) и переключатель «Прачечная / Склад HS». Файл одинаковый в прачечной и в hs/.
// Подключается в <head>, чтобы страница сразу открывалась в выбранной теме. Выбирать тему могут только админы и суперадмин.
const Theme = (() => {
  const K = 'euss_theme', ALL = { light: ['Светлая', '#f4fafa', '#ffffff'], gray: ['Серая', '#d3d8dc', '#e9ecee'], beige: ['Бежевая', '#efe6d6', '#fcf7ed'] }, root = document.documentElement;
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} };
  let who = '';
  const css = document.createElement('style'); css.textContent = `
html[data-theme=gray]{--bg:#d3d8dc;--card:#e9ecee;--ink:#14272f;--fg:#14272f;--ln:#b3bdc3;--bd:#b3bdc3;--soft:#dde2e5;--tint:#c9dbdd;--sec:#c9dbdd;--mut:#41545d;--mf:#41545d;--ac:#006f7b;--pri:#006f7b;--ac-d:#006470;--bad:#c40014;--good:#005f3d}
html[data-theme=beige]{--bg:#efe6d6;--card:#fcf7ed;--ink:#33291c;--fg:#33291c;--ln:#d8c9af;--bd:#d8c9af;--soft:#f2e9d9;--tint:#e3e3d0;--sec:#e3e3d0;--mut:#655843;--mf:#655843;--ac:#00747f;--pri:#00747f;--ac-d:#006772;--bad:#c40014;--good:#005f3d}
html[data-home][data-theme=gray]{--mut:#dde2e5}html[data-home][data-theme=beige]{--mut:#f2e9d9}
.sw{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:.55rem;flex:none;min-height:2.6rem;padding:.2rem .75rem;border:1px solid var(--ln,var(--bd));border-radius:.5rem;background:var(--card);color:var(--ink,var(--fg));cursor:pointer;line-height:1.15}
.sw:hover{border-color:var(--ac,var(--pri))}.sw:focus-visible{outline:2px solid var(--ac,var(--pri));outline-offset:2px}.sw:disabled{opacity:.5}
.sw b{display:block;font-size:.95rem;font-weight:800;white-space:nowrap}.sw small{display:block;font-size:.7rem;font-weight:600;white-space:nowrap;opacity:.8}
.sw svg,.thb svg{width:1.15rem;height:1.15rem;flex:none}
.thb{display:grid!important;place-items:center;flex:none;width:2.5rem;height:2.5rem;min-height:0!important;padding:0!important;border:1px solid var(--ln,var(--bd));border-radius:.5rem;background:var(--card);color:inherit;cursor:pointer}
.thm{position:fixed;z-index:130;width:13rem;padding:.4rem;border:1px solid var(--ln,var(--bd));border-radius:.6rem;background:var(--card);color:var(--ink,var(--fg));box-shadow:0 12px 32px rgb(0 0 0/.2)}
.thm button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:.7rem;width:100%;min-height:2.75rem;padding:0 .6rem;border-radius:.4rem;font-size:.92rem;font-weight:600;cursor:pointer}
.thm button:hover{background:var(--tint,var(--sec))}.thm button:focus-visible{outline:2px solid var(--ac,var(--pri))}.thm i{width:1.6rem;height:1.6rem;border:1px solid #8a9aa1;border-radius:50%}.thm span{margin-left:auto}
@media(max-width:480px){.sw{padding:.2rem .55rem;gap:.35rem;min-height:2.25rem}.sw b{font-size:.85rem}.sw small{display:none}.thb{width:2.25rem;height:2.25rem}}
@media print{.sw,.thb,.thm{display:none!important}html[data-theme]{--bg:#fff!important;--card:#fff!important}}`;
  document.head.appendChild(css);
  function apply(t) {
    t = ALL[t] ? t : 'light'; if (t === 'light') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', t);
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'light' ? '#2aa3b5' : ALL[t][1];
  }
  const now = () => root.getAttribute('data-theme') || 'light';
  // админ вошёл: берём его тему; login одинаковый в прачечной и в HS
  function user(login) { who = String(login || '').split('@')[0].toLowerCase(); const t = get(K + ':' + who) || 'light'; put(K, t === 'light' ? null : t); apply(t); }
  // вышел или вошёл не админ: обычная светлая
  function reset(keep) { who = ''; if (!keep) put(K, null); apply('light'); }
  function set(t) { put(K, t === 'light' ? null : t); if (who) put(K + ':' + who, t === 'light' ? null : t); apply(t); }
  const button = '<button type="button" class="thb" aria-haspopup="menu" aria-label="Тема сайта" title="Тема сайта"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg></button>';
  function menu(b) {
    const old = document.querySelector('.thm'); if (old) { old.remove(); return; }
    const m = document.createElement('div'), r = b.getBoundingClientRect(); m.className = 'thm'; m.setAttribute('role', 'menu');
    m.innerHTML = Object.keys(ALL).map(k => `<button type="button" role="menuitemradio" aria-checked="${k === now()}" data-th="${k}"><i style="background:linear-gradient(90deg,${ALL[k][1]} 50%,${ALL[k][2]} 50%)"></i>${ALL[k][0]}<span>${k === now() ? '✓' : ''}</span></button>`).join('');
    m.style.top = r.bottom + 6 + 'px'; m.style.right = Math.max(8, innerWidth - r.right) + 'px'; document.body.appendChild(m); m.querySelector('[aria-checked=true]').focus();
    const off = e => { if (e.type === 'keydown' ? e.key === 'Escape' : !m.contains(e.target) && !b.contains(e.target)) { m.remove(); if (e.type === 'keydown') b.focus(); } if (!m.isConnected) ['pointerdown', 'keydown'].forEach(x => document.removeEventListener(x, off)); };
    ['pointerdown', 'keydown'].forEach(x => document.addEventListener(x, off));
    m.onclick = e => { const k = e.target.closest('[data-th]'); if (k) { set(k.dataset.th); m.remove(); b.focus(); } };
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.thb'); if (b) menu(b); });
  const site = (id, name, to) => `<button type="button" class="sw" id="${id}" title="${to}"><span><b>${name}</b><small>${to}</small></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4L3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7"/></svg></button>`;
  apply(get(K));
  return { user, reset, set, now, button, site };
})();
