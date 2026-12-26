// Иконки категорий и позиций, фото позиций. Фото хранятся в базе (hs_photos) и запоминаются в браузере.
const ICONS = {
  box: ['Коробка', '<path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8"/>'],
  glove: ['Перчатка', '<path d="M8 21h8v-4l3-5a1.4 1.4 0 0 0-2.5-1.3L15 13V5.5a1.3 1.3 0 0 0-2.6 0V4.3a1.3 1.3 0 0 0-2.6 0v1.2a1.3 1.3 0 0 0-2.6 0V15l.8 2zM8 18h8M9.8 5.5V11M12.4 5.5V11"/>'],
  cloth: ['Тряпка', '<path d="M4 5c3-2 5 2 8 0s5-2 8 0v12c-3 2-5-2-8 0s-5 2-8 0zM8 9v5M12 9v5M16 9v5"/>'],
  sponge: ['Губка', '<rect x="3" y="7" width="18" height="11" rx="2.5"/><path d="M3 14h18M7.5 10.5h.01M12 11h.01M16.5 10h.01"/>'],
  mop: ['Швабра', '<path d="M12 3v10M7 13h10l1.5 4h-13zM7 17v4M10.3 17v4M13.7 17v4M17 17v4"/>'],
  brush: ['Щётка', '<path d="M10 3h4v8h-4zM6 11h12v4H6zM7 15v5M10.3 15v5M13.7 15v5M17 15v5"/>'],
  bucket: ['Ведро', '<path d="M4 9h16l-2 12H6zM4 9a8 6 0 0 1 16 0M7 14h10"/>'],
  bag: ['Мешок', '<path d="M9 3h6l-1.5 4c4 1.5 6 5 6 9 0 3-2 5-7.5 5s-7.5-2-7.5-5c0-4 2-7.5 6-9zM9 7h6"/>'],
  roll: ['Рулон', '<ellipse cx="9" cy="8" rx="5" ry="4"/><path d="M4 8v8c0 2.2 2.2 4 5 4s5-1.8 5-4V8M14 8h6v11h-6.5M9 8h.01"/>'],
  bottle: ['Бутылка', '<path d="M10 3h4v4l3 3v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9l3-3zM7 12h10M7 17h10"/>'],
  spray: ['Распылитель', '<path d="M8 11h7v8a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2zM9.5 11V8h4v3M8 8V4h7l1 2M8 6H5M20 4h.01M20 7h.01M19 10h.01"/>'],
  flask: ['Химия', '<path d="M9 3h6M10 3v6l-5.5 9a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9V3M7.5 14h9"/>'],
  can: ['Канистра', '<path d="M7 7h6V4h4v3l2 2v11a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V9zM8 10h5M9 14l6 4M15 14l-6 4"/>'],
  drop: ['Капля', '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9.5 15a2.5 2.5 0 0 0 2.5 2.5"/>'],
  soap: ['Мыло', '<rect x="3" y="11" width="18" height="9" rx="4"/><path d="M8 15.5h8"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="5" r="1.3"/>'],
  tablet: ['Таблетки', '<circle cx="8.5" cy="8.5" r="5"/><circle cx="16" cy="16" r="4.5"/><path d="M5 8.5h7M12.5 16h7"/>'],
  shirt: ['Одежда', '<path d="M8 4l-5 3 2 4 2-1v10h10V10l2 1 2-4-5-3a4 3 0 0 1-8 0z"/>'],
  apron: ['Фартук', '<path d="M8 3h8v6c1 1.5 3 2 3 2v10H5V11s2-.5 3-2zM8 3v4h8V3M9 14h6v4H9z"/>'],
  hanger: ['Вешалка', '<path d="M10 6a2 2 0 1 1 2 2v2l9 6a1.5 1.5 0 0 1-1 2.5H4A1.5 1.5 0 0 1 3 16l9-6"/>'],
  mask: ['Маска', '<path d="M6 8c4-2 8-2 12 0v6c-3 4-9 4-12 0zM6 9.5C2 8 2 14 6.5 14.5M18 9.5c4-1.5 4 4.5-.5 5M9 11h6M9 14h6"/>'],
  hairnet: ['Шапочка', '<path d="M4 15a8 9 0 0 1 16 0zM3 15h18v3H3zM8 14c0-4 1.5-6.5 4-8M16 14c0-4-1.5-6.5-4-8"/>'],
  cup: ['Стакан', '<path d="M6 4h12l-1.5 17h-9zM6.5 9h11"/>'],
  doc: ['Бланк', '<path d="M6 3h8l5 5v13H6zM14 3v5h5M9 12h7M9 16h7"/>'],
  filter: ['Фильтр', '<path d="M7 3h10v3H7zM6 6h12v13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM10 10v7M14 10v7"/>'],
  tool: ['Инструмент', '<path d="M14 6a4 4 0 0 1 5.5-3L16 6.5l1.5 1.5L21 4.5A4 4 0 0 1 16 10L7 19a2 2 0 0 1-3-3l9-9"/>'],
  bulb: ['Лампа', '<path d="M9 17c0-2-3-4-3-8a6 6 0 0 1 12 0c0 4-3 6-3 8zM9.5 20h5"/>'],
  boot: ['Обувь', '<path d="M7 3h6v10l6 3a2 2 0 0 1 1 2v3H7zM7 18h13M7 7h6"/>']
};
const iconSvg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(ICONS[k] || ICONS.box)[1]}</svg>`;
const iconOf = (i, cats) => i.icon || (cats.find(c => c.id === i.cat_id) || {}).icon || (i.kind === 'chem' ? 'flask' : 'box');
// картинка позиции: сразу иконка, фото подставится, когда загрузится
const pic = (i, cats) => `<span class="pic" data-ph="${i.photo_at ? i.id : ''}">${iconSvg(iconOf(i, cats))}</span>`;
const avatar = n => `<span class="pic av" aria-hidden="true">${esc(String(n).replace(/[^\p{L}\p{N}\s]|\(\d+\)/gu, '').trim().split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase())}</span>`;

const Photos = (() => {
  const mem = new Map(), CACHE = 'euss-hs-photos', key = i => 'photo/' + i.id + '?v=' + encodeURIComponent(i.photo_at);
  const paint = root => (root || document).querySelectorAll('.pic[data-ph]:not([data-ph=""])').forEach(e => {
    const s = mem.get(+e.dataset.ph); if (!s || e.querySelector('img')) return; const m = new Image(); m.alt = ''; m.src = s; e.replaceChildren(m); });
  async function load(items) {
    const want = items.filter(i => i.photo_at && !mem.has(i.id)); let c = null;
    try { c = window.caches ? await caches.open(CACHE) : null; } catch (e) {}
    const miss = [];
    await Promise.all(want.map(async i => { let r = null; try { r = c && await c.match(key(i)); } catch (e) {} if (r) mem.set(i.id, await r.text()); else miss.push(i); }));
    paint();
    for (let n = 0; n < miss.length; n += 20) {
      const part = miss.slice(n, n + 20), d = must(await sb.from('hs_photos').select('item_id,data').in('item_id', part.map(i => i.id)));
      for (const x of d) { mem.set(x.item_id, x.data); const i = part.find(y => y.id === x.item_id);
        try { if (c) { await c.delete('photo/' + i.id, { ignoreSearch: true }); await c.put(key(i), new Response(x.data)); } } catch (e) {} }
      paint();
    }
  }
  // снимок с телефона: квадрат 480 пикселей, обычно 20-60 КБ
  async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
      const m = new Image(); m.src = url; try { await m.decode(); } catch (e) { throw new Error('Этот файл не открывается как фото. Подойдут JPG и PNG.'); }
      const s = Math.min(m.naturalWidth, m.naturalHeight), k = Math.min(480, s), cv = document.createElement('canvas'); cv.width = cv.height = k;
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, k, k); g.drawImage(m, (m.naturalWidth - s) / 2, (m.naturalHeight - s) / 2, s, s, 0, 0, k, k);
      for (const ql of [.8, .6, .4]) { const d = cv.toDataURL('image/jpeg', ql); if (d.length < 290000) return d; }
      throw new Error('Фото слишком большое');
    } finally { URL.revokeObjectURL(url); }
  }
  return { load, paint, shrink, get: id => mem.get(id), forget: id => mem.delete(id) };
})();

// остаток: пусто = ещё не внесён, 0 = закончилось, не больше минимума = мало
const stockState = i => i.stock == null ? 'na' : i.stock <= 0 ? 'zero' : i.min_qty != null && i.stock <= i.min_qty ? 'low' : 'ok';
const STOCK = { na: 'Остаток не внесён', zero: 'Закончилось', low: 'Мало', ok: 'В наличии' };
const stockLine = i => { const s = stockState(i); return `<span class="st ${s}">${s === 'na' || s === 'zero' ? STOCK[s] : `На складе: <b>${Num.fmt(i.stock)}</b>${s === 'low' ? ' · мало' : ''}`}</span>`; };
const OPS = { in: 'Приход', count: 'Пересчёт', off: 'Списание' };
