// Сводная таблица выдач: строки = позиции, столбцы = объекты, получатели или дни. Без обращения к сети и странице.
const Pivot = (() => {
  const add = (a, b) => Number((a + b).toPrecision(12));   // без «хвоста» 0,1 + 0,2
  // rows: [{ item_id, place_id, recipient_id, day, qty }], ref: { items, places, recipients }, by: 'place' | 'recipient' | 'day'
  function build(rows, ref, by) {
    const key = r => by === 'day' ? r.day : by === 'place' ? r.place_id : r.recipient_id, cells = {}, tot = {}, cnt = {}, cols = new Set();
    rows.forEach(r => {
      const c = key(r); cols.add(c);
      (cells[r.item_id] = cells[r.item_id] || {})[c] = add(cells[r.item_id][c] || 0, Number(r.qty));
      tot[r.item_id] = add(tot[r.item_id] || 0, Number(r.qty)); cnt[r.item_id] = (cnt[r.item_id] || 0) + 1;
    });
    let head;
    if (by === 'day') head = [...cols].sort().map(d => ({ id: d, name: d.slice(8, 10) + '.' + d.slice(5, 7) }));
    else {
      const src = by === 'place' ? ref.places : ref.recipients;
      head = src.filter(x => cols.has(x.id)).slice().sort((a, b) => by === 'place' ? a.sort - b.sort || a.id - b.id : a.name.localeCompare(b.name, 'ru')).map(x => ({ id: x.id, name: x.name }));
    }
    const cats = (ref.cats || []).slice().sort((a, b) => (a.kind < b.kind) - (a.kind > b.kind) || a.sort - b.sort || a.id - b.id), known = new Set(cats.map(c => c.id));
    const list = [...cats, { id: null, kind: 'inv', name: 'Без категории' }, { id: null, kind: 'chem', name: 'Без категории' }];
    const groups = list.map(c => ({
      kind: c.kind, name: c.name, items: ref.items.filter(i => i.kind === c.kind && (known.has(i.cat_id) ? i.cat_id : null) === c.id && tot[i.id]).sort((a, b) => a.sort - b.sort || a.id - b.id)
        .map(i => ({ id: i.id, name: i.name, unit: i.unit, total: tot[i.id], times: cnt[i.id], vals: head.map(h => cells[i.id][h.id] || 0) }))
    })).filter(g => g.items.length);
    return { head, groups };
  }
  return { build };
})();
if (typeof module !== 'undefined') module.exports = Pivot;
