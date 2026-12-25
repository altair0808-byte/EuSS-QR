// Графики и списки для анализа. Один цвет: сравнивается количество, а не разные ряды.
const Stats = (() => {
  const add = (a, b) => Num.clean(a + b), MON = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  // сгруппировать строки: раз (выдач), позиций, количество по единицам, последняя дата
  function group(rows, key) {
    const m = new Map();
    rows.forEach(r => { const k = key(r); let g = m.get(k); if (!g) m.set(k, g = { key: k, batches: new Set(), lines: 0, qty: 0, last: '' }); g.batches.add(r.batch); g.lines++; g.qty = add(g.qty, Number(r.qty)); if (r.day > g.last) g.last = r.day; });
    return [...m.values()].map(g => ({ ...g, times: g.batches.size }));
  }
  // все дни или месяцы от a до b, пустые тоже: провал в выдаче должен быть виден
  function series(rows, a, b, val) {
    const months = (Date.parse(b) - Date.parse(a)) / 864e5 > 62, cut = d => months ? d.slice(0, 7) : d, m = new Map();
    for (let d = a; d <= b; d = new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10)) m.set(cut(d), []);
    rows.forEach(r => { const l = m.get(cut(r.day)); if (l) l.push(r); });
    return { months, pts: [...m].map(([k, l]) => ({ k, name: months ? MON[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4) : k.slice(8, 10) + '.' + k.slice(5, 7), v: val(l) })) };
  }
  // el: контейнер; unit(v) возвращает подпись значения
  function columns(el, s, title, unit) {
    const max = Math.max(...s.pts.map(p => p.v), 0), top = s.pts.reduce((a, p) => p.v > a.v ? p : a, s.pts[0]);
    const def = max ? 'Больше всего: ' + top.name + ', ' + unit(top.v) : '';
    el.innerHTML = `<h3>${esc(title)}</h3><p class="cht" aria-live="polite">${esc(def)}</p><div class="ch">${s.pts.map((p, n) => `<button type="button" data-n="${n}" aria-label="${esc(p.name + ': ' + unit(p.v))}">${p.v ? `<i style="height:${Math.max(p.v / max * 100, 2)}%"></i>` : ''}</button>`).join('')}</div>
      <div class="chx"><span>${esc(s.pts[0].name)}</span>${s.pts.length > 2 ? `<span>${esc(s.pts[s.pts.length >> 1].name)}</span>` : ''}${s.pts.length > 1 ? `<span>${esc(s.pts[s.pts.length - 1].name)}</span>` : ''}</div>`;
    const t = el.querySelector('.cht'), on = e => { const b = e.target.closest('[data-n]'); if (b) { const p = s.pts[b.dataset.n]; t.textContent = p.name + ': ' + unit(p.v); } }, c = el.querySelector('.ch');
    c.onpointerover = c.onclick = on; c.onpointerleave = () => { t.textContent = def; };
    c.addEventListener('focusin', on);
  }
  // rows: [{ name, v, label, href, pic }], уже отсортированы
  function bars(el, title, rows, empty) {
    const max = Math.max(...rows.map(r => r.v), 0); let all = false;
    const draw = () => { const l = all ? rows : rows.slice(0, 8);
      el.innerHTML = `<h3>${esc(title)}</h3>` + (rows.length ? `<div class="bl">${l.map(r => `<${r.href ? `a href="${esc(r.href)}"` : 'div class="r"'}>${r.pic || '<span></span>'}<span class="nm">${esc(r.name)}</span><span class="v">${r.label}</span><span class="tr"><i style="width:${r.v / max * 100}%"></i></span></${r.href ? 'a' : 'div'}>`).join('')}</div>` + (rows.length > 8 ? `<button type="button" class="mini" style="margin-top:.5rem">${all ? 'Свернуть' : 'Показать все: ' + rows.length}</button>` : '') : `<p class="hint">${esc(empty || 'Нет данных')}</p>`);
      const b = el.querySelector('button.mini'); if (b) b.onclick = () => { all = !all; draw(); }; if (typeof Photos !== "undefined") Photos.paint(el); };
    draw();
  }
  const times = n => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? 'раз' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'раза' : 'раз');
  const plural = (n, a, b, c) => Num.fmt(n) + ' ' + (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
  return { group, series, columns, bars, times, plural };
})();
