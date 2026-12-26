// Книги Excel раздела HS: анализ выдачи, ведомость склада, нагрузка. Единый вид, готово к печати на A4.
const HsExcel = (() => {
  const TEAL = '00808E', MON = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'], N = '#,##0.###';
  const local = t => new Date(Date.parse(t) + 5 * 36e5).toISOString(), at = t => ruDay(local(t)) + ' ' + ruTime(t), add = (a, b) => Num.clean(a + Number(b));
  function book(title) {
    const wb = new XlsxWriter.Workbook({ title, creator: 'EuSS HS', footer: 'EuSS HS' }), s = o => wb.style(o), b = 'thin';
    wb.S = {
      h: s({ font: { b: 1, sz: 16, color: TEAL } }), sub: s({ font: { color: '4F6F79' } }), sec: s({ font: { b: 1, sz: 12 } }),
      t: s({ font: { b: 1, color: 'FFFFFF' }, fill: TEAL, align: { h: 'center', v: 'center', wrap: 1 }, border: b }), g: s({ font: { b: 1 }, fill: 'D7F0EE', border: b }),
      c: s({ border: b, align: { h: 'left', v: 'center', wrap: 1, indent: 1 } }), n: s({ border: b, numFmt: N, align: { h: 'right', v: 'center', indent: 1 } }), nb: s({ font: { b: 1 }, border: b, numFmt: N, fill: 'F2F9F9', align: { h: 'right', v: 'center', indent: 1 } }), bold: s({ font: { b: 1 }, border: b }),
      low: s({ font: { b: 1, color: '8A4B00' }, fill: 'FFF4E5', border: b, align: { h: 'left', v: 'center', indent: 1 } }), zero: s({ font: { b: 1, color: 'C40014' }, fill: 'FFF1EF', border: b, align: { h: 'left', v: 'center', indent: 1 } }),
      kv: s({ font: { b: 1, sz: 18, color: TEAL }, fill: 'F2F9F9', align: { h: 'center' }, numFmt: N, border: b }), kn: s({ font: { sz: 9, color: '4F6F79' }, fill: 'F2F9F9', align: { h: 'center', v: 'center', wrap: 1 }, border: b })
    };
    return wb;
  }
  const head = (wb, ws, title, sub) => { ws.set(1, 1, title, wb.S.h); ws.height(1, 24); ws.set(2, 1, sub, wb.S.sub); };
  const row = (ws, r, l, st) => l.forEach((v, c) => ws.set(r, c + 1, v === undefined ? null : v, Array.isArray(st) ? st[c] : st));
  // разделы и позиции в том же порядке, что на сайте
  function groups(ref, keep) {
    const cats = ref.cats.slice().sort((a, b) => (a.kind < b.kind) - (a.kind > b.kind) || a.sort - b.sort || a.id - b.id), known = new Set(cats.map(c => c.id));
    return [...cats, { id: null, kind: 'inv', name: 'Без категории' }, { id: null, kind: 'chem', name: 'Без категории' }].map(c => ({ name: KIND[c.kind] + ': ' + c.name, items: ref.items.filter(i => i.kind === c.kind && (known.has(i.cat_id) ? i.cat_id : null) === c.id && keep(i)).sort((a, b) => a.sort - b.sort || a.id - b.id) })).filter(g => g.items.length);
  }

  // Остаток на начало и конец считаем назад от сегодняшнего: moves и issues нужны с начала периода по сегодня, вместе с отменёнными.
  function stockRows(items, moves, issues, a, b) {
    const m = new Map(items.map(i => [i.id, { i, inn: 0, out: 0, off: 0, cnt: 0, later: 0, free: 0 }]));
    const put = (id, day, k, q) => { const r = m.get(id); if (!r || day < a) return; if (day > b) r.later = add(r.later, k === 'out' || k === 'off' ? -q : q); else r[k] = add(r[k], q); };
    moves.forEach(x => { if (!x.cancelled_at) put(x.item_id, x.day, { in: 'inn', off: 'off', count: 'cnt' }[x.kind], x.kind === 'off' ? -x.qty : Number(x.qty)); });
    issues.forEach(x => {
      const r = m.get(x.item_id); if (!r) return;
      if (!x.stocked) { if (!x.cancelled_at && x.day >= a && x.day <= b) r.free = add(r.free, x.qty); return; }
      if (!x.cancelled_at) { put(x.item_id, x.day, 'out', Number(x.qty)); return; }
      // выдачу отменили уже после пересчёта: остаток не вернулся, разница относится к пересчёту
      const c = r.i.counted_at; if (c && Date.parse(c) >= Date.parse(x.created_at) && Date.parse(x.cancelled_at) > Date.parse(c)) put(x.item_id, x.day, 'cnt', -Number(x.qty));
    });
    m.forEach(r => { r.end = r.i.stock == null ? null : add(Number(r.i.stock), -r.later); r.start = r.end === null ? null : add(add(add(add(r.end, -r.inn), r.out), r.off), -r.cnt); });
    return m;
  }
  function stockSheet(wb, ref, moves, issues, a, b) {
    const m = stockRows(ref.items, moves, issues, a, b), S = wb.S, H = ['Позиция', 'Ед.', 'На начало', 'Приход', 'Выдано', 'Списано', 'Пересчёт (+/−)', 'На конец', 'Минимум', 'Состояние'];
    const ws = wb.addSheet('Ведомость склада', { tab: '4BBB9F', widths: [34, 8, 11, 11, 11, 11, 12, 11, 11, 18], freeze: { row: 4, col: 1 }, grid: false });
    head(wb, ws, 'Ведомость склада HS', ruDay(a) + '–' + ruDay(b) + '. На конец = начало + приход − выдано − списано ± пересчёт. «Выдано без учёта»: до того, как остаток внесли.'); row(ws, 4, [...H, 'Выдано без учёта'], S.t); ws.height(4, 32);
    let n = 5; groups(ref, i => { const r = m.get(i.id); return !i.archived || r.end || r.inn || r.out || r.free; }).forEach(g => { ws.set(n, 1, g.name, S.g); ws.fill(n, 1, n, 11, S.g); n++;
      g.items.forEach(i => { const r = m.get(i.id), st = r.end === null ? 'na' : r.end <= 0 ? 'zero' : i.min_qty != null && r.end <= i.min_qty ? 'low' : 'ok';
        row(ws, n, [i.name, i.unit, r.start, r.inn || null, r.out || null, r.off || null, r.cnt || null, r.end, i.min_qty == null ? null : Number(i.min_qty), { na: 'Остаток не внесён', zero: 'Закончилось', low: 'Мало', ok: 'В наличии' }[st], r.free || null], [S.c, S.c, S.n, S.n, S.n, S.n, S.n, S.nb, S.n, st === 'low' ? S.low : st === 'zero' ? S.zero : S.c, S.n]); n++; }); });
    return ws;
  }

  // как в недельном отчёте склада: позиция, остаток сейчас и сколько выдано по месяцам
  function monthSheet(wb, ref, issues, months, note) {
    const S = wb.S, cell = {}; issues.forEach(x => { const k = x.day.slice(0, 7); if (!x.cancelled_at && months.includes(k)) { (cell[x.item_id] = cell[x.item_id] || {})[k] = add(cell[x.item_id][k] || 0, x.qty); } });
    const ws = wb.addSheet('По месяцам', { tab: TEAL, widths: [34, 8, 12, 11, 11, ...months.map(() => 10)], freeze: { row: 4, col: 3 }, grid: false }), W = months.length + 5;
    head(wb, ws, 'Выдано по месяцам', note); row(ws, 4, ['Позиция', 'Ед.', 'На складе сейчас', 'Всего', 'В среднем за месяц', ...months.map(k => MON[+k.slice(5) - 1] + ' ' + k.slice(0, 4))], S.t); ws.height(4, 32);
    let n = 5; groups(ref, i => cell[i.id]).forEach(g => { ws.set(n, 1, g.name, S.g); ws.fill(n, 1, n, W, S.g); n++;
      g.items.forEach(i => { const c = cell[i.id], used = months.filter(k => k >= Object.keys(c).sort()[0]), tot = months.reduce((s, k) => add(s, c[k] || 0), 0); row(ws, n, [i.name, i.unit, i.stock == null ? null : Number(i.stock), tot, Number((tot / used.length).toFixed(2)), ...months.map(k => c[k] || null)], [S.c, S.c, S.n, S.nb, S.n, ...months.map(() => S.n)]); n++; }); });
  }

  // d: { ref, rows, issues, moves, from, to, filter, nm }; rows = выбранные выдачи, issues и moves = весь склад
  function report(d) {
    const { ref, rows, from, to } = d, per = ruDay(from) + '–' + ruDay(to), wb = book('EuSS HS: выдача ' + per), S = wb.S, sub = per + (d.filter ? '. Отбор: ' + d.filter : '');
    const item = id => ref.items.find(x => x.id === id) || { name: '–', unit: '' }, cnt = k => new Set(rows.map(x => x[k])).size;
    // сводка
    const ws = wb.addSheet('Сводка', { tab: TEAL, widths: [32, 13, 13, 3, 32, 13, 13], grid: false, landscape: false }); head(wb, ws, 'Выдача со склада HS', sub);
    [['Выдач', cnt('batch')], ['Разных позиций', cnt('item_id')], ['Получателей', cnt('recipient_id')], ['Объектов', cnt('place_id')]].forEach(([t, v], k) => { const c = [1, 2, 5, 6][k]; ws.set(4, c, v, S.kv); ws.set(5, c, t, S.kn); if (c === 2 || c === 6) { ws.merge(4, c, 4, c + 1); ws.merge(5, c, 5, c + 1); ws.set(4, c + 1, null, S.kv); ws.set(5, c + 1, null, S.kn); } }); ws.height(4, 28); ws.height(5, 18);
    const top = (r0, c0, title, h, key, f) => { const l = Stats.group(rows, key).sort((a, b) => b.times - a.times || b.lines - a.lines).slice(0, 15); ws.set(r0, c0, title, S.sec); h.forEach((t, k) => ws.set(r0 + 1, c0 + k, t, S.t)); l.forEach((g, i) => f(g).forEach((v, k) => ws.set(r0 + 2 + i, c0 + k, v, k === 0 ? S.c : S.n))); ws.bars(r0 + 2, c0 + 1, r0 + 1 + l.length, c0 + 1); return r0 + 2 + l.length; };
    const a1 = top(7, 1, 'Что выдают чаще', ['Позиция', 'Раз', 'Количество'], x => x.item_id, g => [item(g.key).name + ', ' + item(g.key).unit, g.times, g.qty]);
    const a2 = top(7, 5, 'Кому выдают', ['Получатель', 'Выдач', 'Позиций'], x => x.recipient_id, g => [d.nm('recipients', g.key), g.times, g.lines]), r2 = Math.max(a1, a2) + 1;
    top(r2, 1, 'На какие объекты', ['Объект', 'Выдач', 'Позиций'], x => x.place_id, g => [placeName(d.nm('places', g.key)), g.times, g.lines]);
    top(r2, 5, 'Кто выдавал', ['Сотрудник', 'Выдач', 'Позиций'], x => x.user_name, g => [g.key, g.times, g.lines]);
    // по месяцам: год до конца периода
    const y = +to.slice(0, 4), mo = +to.slice(5, 7), months = Array.from({ length: 12 }, (_, k) => new Date(Date.UTC(y, mo - 12 + k, 1)).toISOString().slice(0, 7)), has = new Set(d.issues.map(x => x.day.slice(0, 7))), f0 = months.findIndex(k => has.has(k));
    monthSheet(wb, ref, d.issues, f0 < 0 ? months.slice(-1) : months.slice(f0), 'До ' + ruDay(to) + ', весь склад' + (d.filter ? ' (отбор здесь не действует)' : ''));
    // сводные таблицы
    [['place', 'По объектам'], ['recipient', 'По получателям'], ['day', 'По дням']].forEach(([k, t]) => {
      const p = Pivot.build(rows, ref, k), W = p.head.length + 3, w = wb.addSheet(t, { widths: [34, 8, 11, ...p.head.map(() => k === 'recipient' ? 16 : 9)], freeze: { row: 4, col: 3 }, grid: false });
      head(wb, w, 'Выдача: ' + t.toLowerCase(), sub); row(w, 4, ['Позиция', 'Ед.', 'Всего', ...p.head.map(h => h.name)], S.t); w.height(4, k === 'recipient' ? 32 : 20);
      let n = 5; p.groups.forEach(g => { w.set(n, 1, KIND[g.kind] + ': ' + g.name, S.g); w.fill(n, 1, n, W, S.g); n++; g.items.forEach(i => { row(w, n, [i.name, i.unit, i.total, ...i.vals.map(v => v || null)], [S.c, S.c, S.nb, ...i.vals.map(() => S.n)]); n++; }); });
    });
    stockSheet(wb, ref, d.moves, d.issues, from, to);
    const H = ['Дата', 'Кому', 'Объект', 'Раздел', 'Категория', 'Позиция', 'Кол-во', 'Ед.', 'Выдал', 'Записано'], js = wb.addSheet('Журнал', { widths: [12, 28, 14, 13, 24, 30, 10, 8, 24, 17], freeze: { row: 1 }, filter: 'A1:J' + (rows.length + 1) }); row(js, 1, H, S.t);
    rows.slice().sort((a, b) => a.day.localeCompare(b.day) || a.id - b.id).forEach((x, n) => { const i = item(x.item_id); row(js, n + 2, [ruDay(x.day), d.nm('recipients', x.recipient_id), placeName(d.nm('places', x.place_id)), KIND[i.kind], (ref.cats.find(c => c.id === i.cat_id) || {}).name || '', i.name, Number(x.qty), i.unit, x.user_name, at(x.created_at)], [S.c, S.c, S.c, S.c, S.c, S.c, S.n, S.c, S.c, S.c]); });
    wb.download('HS-выдача-' + from + '_' + to + '.xlsx');
  }
  // только ведомость, со страницы «Склад»
  async function stock(from, to) {
    const [items, cats, moves, issues] = await Promise.all([fetchAll(() => sb.from('hs_items').select('*')), fetchAll(() => sb.from('hs_cats').select('*')), fetchAll(() => sb.from('hs_moves').select('*').gte('day', from)), fetchAll(() => sb.from('hs_issues').select('*').gte('day', from))]);
    const wb = book('EuSS HS: ведомость склада'); stockSheet(wb, { items, cats }, moves, issues, from, to); wb.download('HS-склад-' + from + '_' + to + '.xlsx');
  }
  // страница «Жители и площадь»
  function load({ days, T, places, norm, from, to }) {
    const wb = book('EuSS HS: нагрузка'), S = wb.S, per = ruDay(from) + '–' + ruDay(to), r = (v, n) => v === null ? null : Number(v.toFixed(n)), ws = wb.addSheet('Нагрузка', { tab: TEAL, widths: [44, 14, 10], grid: false, landscape: false });
    head(wb, ws, 'Жители, площадь и работники ГУ', per + ', средние за завершённые смены'); row(ws, 4, ['Показатель', 'Значение', 'Ед.'], S.t);
    [['Площадь на 1 работника ГУ', r(T.areaPerCrew, 1), 'м²'], ['Норма на 1 работника ГУ', norm, 'м²'], ['Жителей на 1 работника ГУ', r(T.resPerCrew, 1), 'чел.'], ['Площадь на 1 жителя', r(T.areaPerRes, 2), 'м²'], ['Стирка на жителя в день', r(T.kgPerRes, 3), 'кг'], ['Жителей в среднем', r(T.res, 0), 'чел.'], [T.crewFrom === 'fixed' ? 'Работников ГУ закреплено' : 'Работников ГУ в среднем', r(T.crew, 1), 'чел.'], ['Площадь уборки', T.area, 'м²'], ['Стирка в день', r(T.kg, 1), 'кг'], ['Химикаты HS на 1000 м² за период', r(T.chemPer1000, 2), 'л']].forEach((l, n) => row(ws, n + 5, l, [S.c, S.nb, S.c]));
    const w2 = wb.addSheet('По объектам', { widths: [24, 14, 14, 18, 18], freeze: { row: 1 } }); row(w2, 1, ['Объект', 'Площадь, м²', 'Работников ГУ', 'м² на 1 работника', 'К норме, %'], S.t);
    places.forEach((p, n) => { const v = p.area > 0 && p.workers > 0 ? p.area / p.workers : null; row(w2, n + 2, [placeName(p.name), p.area === null ? null : Number(p.area), p.workers === null ? null : Number(p.workers), r(v, 1), v && norm ? r(v / norm * 100, 0) : null], [S.c, S.n, S.n, S.nb, S.n]); }); w2.bars(2, 4, places.length + 1, 4);
    const w3 = wb.addSheet('По дням', { widths: [12, 11, 14, 12, 11, 16, 18, 18, 12, 16], freeze: { row: 1, col: 1 }, filter: 'A1:J' + (days.length + 1) }); row(w3, 1, ['Дата', 'Жителей', 'Работников ГУ', 'Стирка, кг', 'Стирок', 'Стирка на жителя, кг', 'м² на 1 работника', 'Жителей на работника', 'Выдач HS', 'Химикаты HS, л'], S.t); w3.height(1, 32);
    days.forEach((x, n) => row(w3, n + 2, [ruDay(x.day), x.res, x.crew, x.kg || null, x.loads || null, x.res > 0 && x.kg > 0 ? r(x.kg / x.res, 3) : null, T.area && x.crew > 0 ? r(T.area / x.crew, 1) : null, x.res !== null && x.crew > 0 ? r(x.res / x.crew, 1) : null, x.issues || null, x.chem || null], [S.c, ...Array(9).fill(S.n)]));
    wb.download('HS-нагрузка-' + from + '_' + to + '.xlsx');
  }
  return { report, stock, load, stockRows };
})();
