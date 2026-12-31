// สูตรทั้งหมดอยู่ที่นี่ ใช้ร่วมกันทั้งเซิร์ฟเวอร์และหน้าเว็บ
// series = [{ d: 'YYYY-MM-DD', v: number }] เรียงจากเก่าไปใหม่
const DAY = 864e5;
export const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
export const stdev = a => {
  const m = mean(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
};
export const daysBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / DAY;
export const shiftYears = (d, n) => {
  const x = new Date(d + 'T00:00:00Z');
  x.setUTCFullYear(x.getUTCFullYear() + n);
  return x.toISOString().slice(0, 10);
};
// ตำแหน่งข้อมูลล่าสุดที่ไม่เกินวันที่ d (-1 ถ้าไม่มี)
export function indexAt(s, d) {
  let lo = 0, hi = s.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (s[m].d <= d) lo = m + 1; else hi = m; }
  return lo - 1;
}

// นำปันผลกลับไปลงทุนต่อ เพื่อให้กองจ่ายปันผลเทียบกับกองสะสมมูลค่าได้
export function totalReturn(navs, divs = []) {
  const byIdx = new Map();
  for (const x of divs) {
    const i = navs.findIndex(p => p.d >= x.d);
    if (i > 0) byIdx.set(i, (byIdx.get(i) || 0) + x.v);
  }
  let f = 1;
  return navs.map((p, i) => {
    if (byIdx.has(i)) f *= (p.v + byIdx.get(i)) / p.v;
    return { d: p.d, v: p.v * f };
  });
}

// ตัดช่วง N ปีล่าสุด คืน null ถ้าประวัติไม่ถึง
export function windowOf(s, years) {
  if (s.length < 2) return null;
  const start = shiftYears(s.at(-1).d, -years);
  let i = indexAt(s, start);
  if (i < 0) { if (daysBetween(start, s[0].d) > 10) return null; i = 0; }
  return s.slice(i);
}
export const cagr = s =>
  (s.at(-1).v / s[0].v) ** (365.25 / daysBetween(s[0].d, s.at(-1).d)) - 1;
export const returnsOf = s => s.slice(1).map((p, i) => p.v / s[i].v - 1);

export function drawdowns(s) {
  let peak = -Infinity;
  return s.map(p => { peak = Math.max(peak, p.v); return { d: p.d, v: p.v / peak - 1 }; });
}

// ค่าสิ้นเดือน เฉพาะเดือนที่จบแล้ว
export function monthEnds(s) {
  const m = new Map();
  for (const p of s) m.set(p.d.slice(0, 7), p.v);
  const last = s.at(-1).d;
  const next = new Date(last + 'T00:00:00Z');
  next.setUTCDate(next.getUTCDate() + 4); // เผื่อวันหยุดปลายเดือน
  if (next.toISOString().slice(0, 7) === last.slice(0, 7)) m.delete(last.slice(0, 7));
  return m;
}
const prevMonth = k => {
  const [y, m] = k.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
};
function monthlyReturns(s) {
  const e = monthEnds(s), out = new Map();
  for (const [k, v] of e) { const p = e.get(prevMonth(k)); if (p) out.set(k, v / p - 1); }
  return out;
}

export function relative(fund, bench, years, rf) {
  const a = monthlyReturns(fund), b = monthlyReturns(bench);
  const keys = [...a.keys()].filter(k => b.has(k)).sort().slice(-years * 12);
  if (keys.length < years * 12 - 2 || keys.length < 10) return null;
  const x = keys.map(k => b.get(k)), y = keys.map(k => a.get(k));
  const mx = mean(x), my = mean(y), rfm = rf / 12;
  let sxy = 0, sxx = 0, syy = 0;
  x.forEach((v, i) => { sxy += (v - mx) * (y[i] - my); sxx += (v - mx) ** 2; syy += (y[i] - my) ** 2; });
  if (!sxx || !syy) return null;
  const beta = sxy / sxx, diff = y.map((v, i) => v - x[i]);
  const te = stdev(diff) * Math.sqrt(12);
  const geo = a => a.reduce((p, r) => p * (1 + r), 1) ** (1 / a.length) - 1;
  const cap = test => {
    const ix = x.map((v, i) => i).filter(i => test(x[i]));
    return ix.length < 3 ? null : geo(ix.map(i => y[i])) / geo(ix.map(i => x[i]));
  };
  const up = cap(v => v > 0), down = cap(v => v < 0);
  return {
    beta, alpha: (my - rfm - beta * (mx - rfm)) * 12, r2: sxy ** 2 / (sxx * syy), te,
    ir: te > 1e-9 ? mean(diff) * 12 / te : null,
    treynor: Math.abs(beta) > 0.05 ? (my - rfm) * 12 / beta : null,
    upCapture: up, downCapture: down,
    captureRatio: up != null && down > 0 ? up / down : null,
  };
}

export function analyze(series, { years = 3, rf = 0.015, bench = null } = {}) {
  const w = windowOf(series, years);
  const at = n => { const x = windowOf(series, n); return x ? cagr(x) : null; };
  const base = { cagr1: at(1), cagr3: at(3), cagr5: at(5), from: series[0]?.d, to: series.at(-1)?.d };
  if (!w || w.length < years * 10) return { ...base, short: true };
  const r = returnsOf(w), span = daysBetween(w[0].d, w.at(-1).d) / 365.25;
  const ppy = r.length / span; // จำนวนงวดจริงต่อปี รองรับกองที่ไม่ประกาศ NAV ทุกวัน
  const vol = stdev(r) * Math.sqrt(ppy), rfp = rf / ppy;
  const dsd = Math.sqrt(mean(r.map(x => Math.min(0, x - rfp) ** 2))) * Math.sqrt(ppy);
  const ex = (mean(r) - rfp) * ppy;
  const mdd = Math.min(...drawdowns(w).map(p => p.v));
  const sorted = [...r].sort((a, b) => a - b), n = Math.max(1, Math.ceil(sorted.length * 0.05));
  const mr = [...monthlyReturns(w).values()];
  const g = cagr(w);
  return {
    ...base, cagr: g, vol, sd: mr.length > 5 ? stdev(mr) * Math.sqrt(12) : null, dsd, mdd,
    sharpe: vol > 1e-9 ? ex / vol : null, sortino: dsd > 1e-9 ? ex / dsd : null,
    calmar: mdd < -1e-9 ? g / -mdd : null,
    var95: -sorted[n - 1], cvar95: -mean(sorted.slice(0, n)),
    jump: Math.max(...r.map(Math.abs)) > 0.2, // น่าจะเป็นข้อมูลผิดหรือแตกหน่วย
    ...(bench ? relative(series, bench, years, rf) : null),
  };
}

// พอร์ตจำลองตามสัดส่วน (ปรับสมดุลทุกวัน) บนช่วงวันที่ทุกกองมีข้อมูล
export function mixSeries(list) {
  const start = list.map(x => x.series[0].d).sort().at(-1);
  const dates = [...new Set(list.flatMap(x => x.series.map(p => p.d)))].filter(d => d >= start).sort();
  const total = list.reduce((s, x) => s + x.w, 0);
  const pos = list.map(() => 0);
  let prev = null, v = 100;
  return dates.map(d => {
    const now = list.map((x, i) => {
      while (pos[i] + 1 < x.series.length && x.series[pos[i] + 1].d <= d) pos[i]++;
      return x.series[pos[i]].v;
    });
    if (prev) v *= 1 + list.reduce((s, x, i) => s + (x.w / total) * (now[i] / prev[i] - 1), 0);
    prev = now;
    return { d, v };
  });
}

// ผลตอบแทนต่อปีแบบถ่วงเงินลงทุน; flows = [{ d, v }] ติดลบคือเงินที่จ่ายออกไป
export function xirr(flows) {
  if (!flows.some(f => f.v < 0) || !flows.some(f => f.v > 0)) return null;
  const t0 = flows.map(f => f.d).sort()[0];
  const npv = r => flows.reduce((s, f) => s + f.v / (1 + r) ** (daysBetween(t0, f.d) / 365.25), 0);
  let lo = -0.9999, hi = 100;
  if (npv(lo) * npv(hi) > 0) return null;
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (npv(lo) * npv(m) <= 0) hi = m; else lo = m; }
  return (lo + hi) / 2;
}

// เดินรายการซื้อขายของกองเดียว ต้นทุนแบบถัวเฉลี่ย
export function position(txs, divs = [], navs = []) {
  const ev = [
    ...txs.map(t => ({ ...t, o: 1 })),
    ...divs.map(x => ({ d: x.d, type: 'div', v: x.v, o: 0 })), // XD: คนซื้อวันนั้นไม่ได้ปันผล
  ].sort((a, b) => a.d.localeCompare(b.d) || a.o - b.o || (a.type === 'buy' ? -1 : 1));
  let units = 0, cost = 0, realized = 0, dividends = 0, oversold = false;
  const flows = [];
  for (const e of ev) {
    if (e.type === 'buy') { units += e.units; cost += e.units * e.nav; flows.push({ d: e.d, v: -e.units * e.nav }); }
    else if (e.type === 'sell') {
      if (e.units > units + 1e-6) { oversold = true; continue; }
      const c = cost * (e.units / units);
      realized += e.units * e.nav - c; cost -= c; units -= e.units;
      if (units < 1e-6) { units = 0; cost = 0; }
      flows.push({ d: e.d, v: e.units * e.nav });
    } else if (units > 0) { dividends += units * e.v; flows.push({ d: e.d, v: units * e.v }); }
  }
  const last = navs.at(-1), value = last ? units * last.v : 0;
  if (value > 0) flows.push({ d: last.d, v: value });
  return { units, cost, realized, dividends, oversold, flows, value,
    unrealized: value - cost, profit: value - cost + realized + dividends };
}
// กราฟหน้าเผยแพร่แบ่งเป็น 32 ไฟล์ เปิดกองเดียวจึงโหลดแค่ส่วนน้อย
export const chartShard = (id, n = 32) => [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 0) % n;
// EMA แบบวัน จากราคารายสัปดาห์ [{ d, v }]: เติมราคาวันทำการระหว่างจุดเป็นเส้นตรง (5 วันต่อสัปดาห์) ต้นทางลงวันที่เป็นต้นสัปดาห์แต่ราคาเป็นปลายสัปดาห์ จึงเลื่อน 4 วัน ยกเว้นจุดล่าสุดที่เป็นวันจริง เริ่มด้วยค่าเฉลี่ยของ n วันแรก ก่อนครบเป็น null
export function emaDays(s, n = 100) {
  if (!s.length) return [];
  const a = 2 / (n + 1), end = Date.parse(s.at(-1).d), at = s.map((p, i) => i === s.length - 1 ? end : Math.min(Date.parse(p.d) + 4 * 864e5, end - 864e5)); let e = null, sum = 0, c = 0;
  const add = v => { if (c < n) { sum += v; if (++c === n) e = sum / n; } else e += (v - e) * a; };
  return s.map((p, i) => {
    if (!i) add(p.v); else { const q = s[i - 1], k = Math.max(1, Math.round((at[i] - at[i - 1]) / 864e5 * 5 / 7)); for (let t = 1; t <= k; t++) add(q.v + (p.v - q.v) * t / k); }
    return e;
  });
}
