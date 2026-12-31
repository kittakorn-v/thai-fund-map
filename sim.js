import { indexAt } from './metrics.js?v=mybf3f2k';
import { MISC, taxOf } from './classify.js?v=mybf3f2k';
import { WAR, WAR_STOCK, WAR_FUND, warStock, warPass } from './war.js?v=mybf3f2k';
export const SIM_KIND = { fund: 'fund', fundWar: 'fund', stock: 'stock', stockWar: 'stock' };
const BIG = 1e9; // หุ้นเล็กกว่านี้ (ดอลลาร์) ซื้อขายยาก ไม่นำมาจำลอง
// รายการให้เลือกของแต่ละโหมด เรียงตามความน่าเลือกแล้ว ใช้ร่วมกันทั้งหน้าเว็บและ build-share.js
export function simItems({ funds, stocks, scores, yields, war, fundOf, catName, warFund, place, key, rate }) {
  const F = funds.filter(x => fundOf(x.id)).map(x => {
    const f = fundOf(x.id), n = catName(f.cat), y = yields[x.id], g = warFund(f), r = rate(x.m);
    return { id: x.id, f, r, total: r.total, mdd: x.m.mdd, y: y?.y || 0, pays: y?.n || 0, y3: y?.y3 ?? null, base: key(f), g, pass: g && warPass({ ...x.m, ...war[x.id] }, WAR_FUND[g][2]), tags: { p: place(f), c: f.cat, low: /ตลาดเงิน|ตราสารหนี้|พันธบัตร/.test(n) ? 1 : null } };
  }).filter(x => x.total != null && x.mdd != null && x.f.cat !== MISC && taxOf(x.f) === 'gen' && x.y < .25);
  const K = stocks.map((x, i) => { const g = warStock(x), r = scores[i]; return { id: x.id, x: { ...x, r }, r, total: r.total, mdd: x.m?.mdd, y: x.dy > 0 ? x.dy : 0, base: x.id, g, pass: g && !WAR.zone.includes(x.c) && warPass(x.m, WAR_STOCK[g][2]), tags: { p: x.c, c: x.sec, g } }; })
    .filter(x => x.total != null && x.mdd != null && x.x.cap >= BIG && !x.x.weak && x.y < .25);
  const best = (a, b) => b.total - a.total;
  return { fund: F.sort(best), fundWar: F.filter(x => x.pass).sort((a, b) => (b.g !== 'world') - (a.g !== 'world') || best(a, b)), stock: K.sort(best), stockWar: K.filter(x => x.pass) };
}
export function simList(data, mode, n, div) {
  const c = Math.max(1, Math.round(n / 5)), caps = { fund: { p: c, c: 1, low: c }, fundWar: { p: c, c }, stock: { p: c, c }, stockWar: { p: c, g: c } };
  return pickSim(data[mode].filter(x => !div || x.y > 0), n, caps[mode]);
}
export const simYield = (list, kind) => ({ y: list.reduce((s, x) => s + x.y, 0) / list.length, y3: kind === 'fund' ? list.reduce((s, x) => s + (x.y3 ?? x.y), 0) / list.length : null });
// ลงเงินตามวันและสัดส่วนเดียวกับพอร์ตจริง buys = [{ d, w }] คืนจำนวนเท่าของเงินต้น ณ วันล่าสุด ซื้อก่อนมีข้อมูลให้เริ่มวันแรกที่มี (late)
export function replay(s, buys) {
  const total = buys.reduce((a, b) => a + b.w, 0); if (!(total > 0)) return null;
  const at = buys.map(b => { const i = indexAt(s, b.d), p = s[Math.max(i, 0)]; return { d: i < 0 ? p.d : b.d, w: b.w / total, g: s.at(-1).v / p.v }; });
  return { x: at.reduce((a, b) => a + b.w * b.g, 0), at, late: buys.some(b => b.d < s[0].d) };
}
// จำลองพอร์ต: เลือกตามลำดับที่ให้มา โดยไม่ให้กลุ่มใดเกินเพดาน และไม่เลือกของเดียวกันซ้ำ (base)
// items = [{ base, tags: { ชื่อกลุ่ม: ค่า } }] เรียงจากที่อยากได้ที่สุดมาแล้ว  caps = { ชื่อกลุ่ม: จำนวนสูงสุดต่อค่า }
export function pickSim(items, n, caps = {}) {
  const out = [], seen = new Set(), count = new Map();
  for (const x of items) {
    if (out.length >= n) break; if (seen.has(x.base)) continue;
    const ks = Object.keys(caps).filter(k => x.tags[k] != null).map(k => [k + '|' + x.tags[k], caps[k]]);
    if (ks.some(([k, c]) => (count.get(k) || 0) >= c)) continue;
    seen.add(x.base); for (const [k] of ks) count.set(k, (count.get(k) || 0) + 1); out.push(x);
  }
  return out;
}
// ช่วงที่ลดลงจากยอดสูงสุดมากที่สุดของมูลค่า s = [{ d, v }] back = วันที่กลับถึงยอดเดิม (null = ยังไม่กลับ)
export function worstFall(s) {
  let peak = s[0], w = { v: 0, from: null, to: null, back: null };
  for (const p of s) {
    if (p.v >= peak.v) { if (w.from === peak.d && !w.back) w.back = p.d; peak = p; }
    else if (p.v / peak.v - 1 < w.v) w = { v: p.v / peak.v - 1, from: peak.d, to: p.d, back: null };
  }
  return { ...w, now: s.at(-1).v / peak.v - 1 };
}
// กำไรสะสมสูงสุดเทียบวันแรกของ s และกำไรสะสมตอนนี้ d = วันที่ทำยอดสูงสุด
export function bestGain(s) { const p = s.reduce((a, b) => b.v > a.v ? b : a); return { v: p.v / s[0].v - 1, d: p.d, now: s.at(-1).v / s[0].v - 1 }; }
// ผลตอบแทนถ้าถือ 1 ปี ลองเริ่มทุกวันในอดีต lo/avg/hi = ต่ำสุด เฉลี่ย สูงสุด, p10-p90 = ช่วงที่พบ 80%, neg = สัดส่วนที่ขาดทุน, bins = [{ a, b, p }] การกระจาย
export function yearSpread(s) {
  const r = []; for (const p of s) { const i = indexAt(s, new Date(Date.parse(p.d) - 365 * 864e5).toISOString().slice(0, 10)); if (i >= 0) r.push(p.v / s[i].v - 1); }
  if (r.length < 100) return null; r.sort((a, b) => a - b);
  const at = q => r[Math.round(q * (r.length - 1))], lo = r[0], hi = r.at(-1), step = [.02, .05, .1, .2, .5, 1].find(x => (hi - lo) / x <= 14) || 2, bins = [];
  for (let k = Math.floor(lo / step + 1e-9); k * step <= hi; k++) bins.push({ a: k * step, b: (k + 1) * step, p: r.filter(x => Math.floor(x / step + 1e-9) === k).length / r.length });
  return { lo, hi, avg: r.reduce((a, b) => a + b, 0) / r.length, p10: at(.1), p90: at(.9), neg: r.filter(x => x < 0).length / r.length, bins };
}
// y = ปันผลต่อหน่วยรวม 12 เดือนล่าสุด หารด้วย NAV ล่าสุด, n = จำนวนงวด, y3 = ค่าเฉลี่ยของ 3 ปีล่าสุด เทียบ NAV ปลายปีนั้น (null = ประวัติไม่ถึง)
export function yieldOf(navs, divs) {
  const ago = k => new Date(Date.parse(navs.at(-1).d) - k * 365 * 864e5).toISOString().slice(0, 10);
  const year = k => { const end = navs.findLast(p => p.d <= ago(k)); if (!end || navs[0].d > ago(k + 1)) return null; const l = divs.filter(x => x.d > ago(k + 1) && x.d <= ago(k)); return { y: l.reduce((a, x) => a + x.v, 0) / end.v, n: l.length }; };
  const a = [0, 1, 2].map(year), last = navs.at(-1), l = divs.filter(x => x.d > ago(1) && x.d <= last.d);
  return { y: l.reduce((s, x) => s + x.v, 0) / last.v, n: l.length, y3: a.every(Boolean) ? a.reduce((s, x) => s + x.y, 0) / 3 : null };
}
