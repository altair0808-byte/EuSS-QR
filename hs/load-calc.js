// Расчёт нагрузки: жители, площадь уборки, работники ГУ. Без обращения к сети и странице.
const LoadCalc = (() => {
  const num = v => v === null || v === undefined || v === '' ? null : Number(v), sum = (l, k) => l.reduce((a, x) => a + x[k], 0);
  const mean = (l, k) => { const a = l.filter(x => x[k] !== null); return a.length ? sum(a, k) / a.length : null; };
  const div = (a, b) => a === null || b === null || !(b > 0) ? null : a / b;
  // строки hs_load; last: последняя завершённая смена. Текущая смена ещё идёт, её стирка неполная и портит средние.
  const days = (rows, last) => rows.filter(r => r.day <= last).map(r => ({ day: r.day, res: num(r.residents), crew: num(r.workers), kg: num(r.kg), loads: num(r.loads), issues: num(r.issues), chem: num(r.chem_l) }));
  // places: [{ area, workers }]
  function totals(d, places) {
    const area = sum(places.map(p => ({ a: num(p.area) || 0 })), 'a') || null, fixed = sum(places.map(p => ({ w: num(p.workers) || 0 })), 'w') || null;
    const res = mean(d, 'res'), out = mean(d, 'crew'), crew = out === null ? fixed : out, w = d.filter(x => x.res > 0 && x.kg > 0);
    return { area, res, crew, crewFrom: out !== null ? 'days' : fixed !== null ? 'fixed' : null, fixed, resDays: d.filter(x => x.res !== null).length, crewDays: d.filter(x => x.crew !== null).length, days: d.length,
      areaPerCrew: div(area, crew), resPerCrew: div(res, crew), areaPerRes: div(area, res), kgPerRes: w.length ? sum(w, 'kg') / sum(w, 'res') : null, kg: mean(d.filter(x => x.kg > 0), 'kg'), chem: sum(d, 'chem'), chemPer1000: area && sum(d, 'chem') > 0 ? sum(d, 'chem') / area * 1000 : null };
  }
  // связь двух чисел по дням, где есть оба: коэффициент r, прямая y = a + b*x
  function relation(d, x, y) {
    const p = d.filter(r => r[x] !== null && r[y] !== null && !(y === 'kg' && r.kg === 0) && !(y === 'loads' && r.loads === 0)).map(r => ({ day: r.day, x: r[x], y: r[y] })), n = p.length;
    if (n < 2) return { n, p, r: null };
    const mx = sum(p, 'x') / n, my = sum(p, 'y') / n; let sxx = 0, syy = 0, sxy = 0;
    p.forEach(q => { sxx += (q.x - mx) ** 2; syy += (q.y - my) ** 2; sxy += (q.x - mx) * (q.y - my); });
    if (!sxx || !syy) return { n, p, r: null, mx, my };
    const b = sxy / sxx; return { n, p, r: sxy / Math.sqrt(sxx * syy), b, a: my - b * mx, mx, my };
  }
  const MIN = 14;   // меньше двух недель: вывод делать рано
  const strength = q => q.n < MIN ? 'few' : q.r === null ? 'flat' : Math.abs(q.r) < .3 ? 'none' : Math.abs(q.r) < .6 ? 'weak' : 'clear';
  // прогноз на другое число жителей и другую площадь
  const plan = (t, res, area, norm) => ({ kgDay: t.kgPerRes === null || !(res > 0) ? null : t.kgPerRes * res, crew: area > 0 && norm > 0 ? Math.ceil(area / norm - 1e-9) : null });
  return { days, totals, relation, strength, plan, MIN };
})();
if (typeof module !== 'undefined') module.exports = LoadCalc;
