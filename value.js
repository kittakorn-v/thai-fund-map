// ราคาประเมินและคะแนนธุรกิจที่เว็บนี้คำนวณเอง ใช้หลักที่ Jitta อธิบายต่อสาธารณะ (ราคาที่ซื้อทั้งบริษัทแล้วคืนทุนใน 10 ปี และคุณภาพจากงบราว 10 ปี)
// ไม่ใช่ค่า Jitta Line / Jitta Score จริง ซึ่งเป็นลิขสิทธิ์ของ Jitta และไม่เปิดเผยสูตร
// h = { rev, ni, fcf, debt } รายปีบัญชี ใหม่ไปเก่า สกุลเงินเดียวกับมูลค่าบริษัท
const mean = a => a.reduce((s, x) => s + x, 0) / a.length, clip = (x, a, b) => Math.min(b, Math.max(a, x));
const run = a => { const i = (a || []).findIndex(v => !Number.isFinite(v)); return i < 0 ? a || [] : a.slice(0, i); };
const part = (x, bad, good) => clip((x - bad) / (good - bad), 0, 1);
// เงินที่บริษัททำได้ต่อปี = เฉลี่ยกำไรสุทธิกับกระแสเงินสดอิสระ ธุรกิจการเงินใช้กำไรสุทธิ เพราะเงินสดของธนาคารคือวัตถุดิบ
export function cashOf(h, finance) {
  const ni = run(h?.ni), f = finance ? [] : run(h?.fcf);
  return ni.slice(0, f.length ? Math.min(ni.length, f.length) : undefined).map((v, i) => f.length ? (v + f[i]) / 2 : v);
}
// อัตราโตต่อปี เทียบค่าเฉลี่ยช่วงต้นกับช่วงท้ายของ 5 และ 10 ปี ลดผลของปีที่ผิดปกติ
export function growthOf(a) {
  const g = (x, y, n) => x > 0 && y > 0 ? (x / y) ** (1 / n) - 1 : null, r = [];
  if (a.length >= 5) r.push(g(mean(a.slice(0, 2)), mean(a.slice(3, 5)), 3));
  if (a.length >= 10) r.push(g(mean(a.slice(0, 3)), mean(a.slice(7, 10)), 7));
  const ok = r.filter(x => x != null); return ok.length ? mean(ok) : null;
}
// สัดส่วนปีที่ดีขึ้นจากปีก่อน
const steady = a => { const l = a.slice(0, 10); return l.length < 2 ? 0 : l.slice(0, -1).filter((v, i) => v > l[i + 1]).length / (l.length - 1); };
// มูลค่าทั้งบริษัท = เงินที่คาดว่าจะทำได้รวม 10 ปีข้างหน้า ถ้าไม่โตเลยจะเท่ากับ 10 เท่าของเงินต่อปี at = ถอยหลังกี่ปี
export function fairValue(h, finance, at = 0) {
  const a = cashOf(h, finance).slice(at, at + 10); if (a.length < 3) return null;
  const base = mean(a.slice(0, 3)); if (!(base > 0)) return null;
  let g = clip(growthOf(a) ?? 0, -.1, .2); if (g > 0) g *= steady(a); // โตไม่สม่ำเสมอให้เครดิตการโตน้อยลง
  let v = 0; for (let t = 1; t <= 10; t++) v += base * (1 + g) ** t;
  return v;
}
// คะแนนธุรกิจ 0 ถึง 10 [น้ำหนัก, คะแนน 0-1] ข้อที่ไม่มีข้อมูลไม่นับ
export function bizScore(h, { finance, roe } = {}) {
  const ni = run(h?.ni).slice(0, 10), rev = run(h?.rev).slice(0, 10), fcf = run(h?.fcf).slice(0, 10), cash = cashOf(h, finance), debt = h?.debt?.[0]; if (ni.length < 4 || rev.length < 4) return null;
  const n = Math.min(ni.length, rev.length), sales = rev.slice(0, n).reduce((a, b) => a + b, 0), base = mean(cash.slice(0, 3)), gr = growthOf(rev), gn = growthOf(ni), l = [];
  if (gr != null) l.push([1.5, part(gr, 0, .15)]);
  l.push([1.5, gn == null ? 0 : part(gn, 0, .15)], [2, mean([steady(ni), ni.filter(v => v > 0).length / ni.length, steady(rev)])]);
  if (sales > 0) l.push([1.5, part(ni.slice(0, n).reduce((a, b) => a + b, 0) / sales, 0, .2)]);
  if (Number.isFinite(roe)) l.push([1.5, part(roe, 0, .25)]);
  if (!finance) { if (Number.isFinite(debt)) l.push([1, base > 0 ? part(debt / base, 8, 1) : debt > 0 ? 0 : 1]); if (fcf.length >= 4) l.push([1, fcf.filter(v => v > 0).length / fcf.length]); }
  return 10 * l.reduce((s, [w, v]) => s + w * v, 0) / l.reduce((s, [w]) => s + w, 0);
}
// แทนงบปีล่าสุดด้วยงบ 12 เดือนล่าสุด t = { ni, fcf } สกุลเดียวกับ h คืน null เมื่อข้อมูลไม่ครบ ให้ใช้งบรายปีต่อไป
export function withTtm(h, t, finance) {
  const cash = !finance && run(h?.fcf).length > 0; if (!h?.ni?.length || !Number.isFinite(t?.ni) || (cash && !Number.isFinite(t.fcf))) return null;
  return { ...h, ni: [t.ni, ...h.ni.slice(1)], fcf: cash ? [t.fcf, ...h.fcf.slice(1)] : h.fcf };
}
// ราคาประเมินต่อหุ้นย้อนหลัง [{ d, v }] เก่าไปใหม่ เริ่มใช้หลังปิดปีบัญชี 90 วันตามที่งบมักประกาศ k = ตัวแปลงมูลค่าบริษัทเป็นราคาต่อหุ้น last = { h, end } งบ 12 เดือนล่าสุด เริ่มใช้หลังปิดงวด 60 วัน
export function fairHistory(h, finance, k, end, now = Date.now(), last = null) {
  const out = []; if (!(k > 0) || !end) return out;
  for (let i = 0; i < 8; i++) { const v = fairValue(h, finance, i), t = new Date(end * 1000); t.setUTCFullYear(t.getUTCFullYear() - i); t.setUTCDate(t.getUTCDate() + 90); if (+t <= now || !i) out.unshift({ d: new Date(Math.min(+t, now)).toISOString().slice(0, 10), v: v == null ? null : v * k }); }
  if (last) { const v = fairValue(last.h, finance), d = new Date(Math.min((last.end + 60 * 86400) * 1000, now)).toISOString().slice(0, 10); while (out.length && out.at(-1).d >= d) out.pop(); out.push({ d, v: v == null ? null : v * k }); }
  return out;
}
// ลากเส้นโค้งเรียบผ่านค่ารายปีของ fairHistory ใช้วาดกราฟเท่านั้น ไม่แกว่งเกินค่าของจุดหัวท้าย ปีที่ประเมินไม่ได้เว้นว่าง หลังจุดสุดท้ายคงค่าเดิม
export function smoothAt(pts) {
  const t = pts.map(p => Date.parse(p.d)), v = pts.map(p => p.v), n = v.length;
  const s = v.map((y, i) => i < n - 1 && y != null && v[i + 1] != null ? (v[i + 1] - y) / (t[i + 1] - t[i]) : null);
  const m = v.map((_, i) => { const a = s[i - 1], b = s[i]; return i === n - 1 ? 0 : a == null ? b ?? 0 : b == null ? a : a * b <= 0 ? 0 : 2 * a * b / (a + b); });
  return d => {
    const x = Date.parse(d), i = t.findLastIndex(z => z <= x); if (i < 0 || v[i] == null) return null;
    if (s[i] == null) return v[i];
    const h = t[i + 1] - t[i], u = (x - t[i]) / h, w = 1 - u;
    return v[i] * (1 + 2 * u) * w * w + m[i] * h * u * w * w + v[i + 1] * u * u * (3 - 2 * u) - m[i + 1] * h * u * u * w;
  };
}
// คะแนน 5 ด้าน 0 ถึง 100 คิดเอง ชื่อด้านตามแนวเดียวกับ Jitta Factors แต่ไม่ใช่ค่าจริงของ Jitta
export const FACTORS = [
  ['Growth Opportunity', 'โอกาสเติบโต', 'รายได้ กำไร และเงินสดโตแค่ไหนใน 5 ถึง 10 ปี และโตสม่ำเสมอหรือไม่'],
  ['Recent Business Performance', 'ผลงานล่าสุด', 'รายได้ EBITDA และ EPS 12 เดือนล่าสุดเทียบปีก่อน'],
  ['Financial Strength', 'ความแข็งแรงทางการเงิน', 'หนี้เทียบเงินที่ทำได้ต่อปี หนี้ต่อทุน สภาพคล่อง และปีที่เงินสดเป็นบวก ธุรกิจการเงินดูเฉพาะปีที่มีกำไร'],
  ['Return to Shareholders', 'ผลตอบแทนถึงผู้ถือหุ้น', 'อัตราปันผลและสัดส่วนกำไรที่จ่าย ไม่รวมการซื้อหุ้นคืน จึงอาจต่ำเกินจริงในหุ้นที่เน้นซื้อคืน'],
  ['Competitive Advantage', 'ความได้เปรียบในการแข่งขัน', 'ROE, ROIC, อัตรากำไร และความนิ่งของอัตรากำไรย้อนหลัง'],
];
// คืน [คะแนน 5 ด้านตามลำดับ FACTORS] null = ข้อมูลไม่ถึงครึ่งของด้านนั้น
export function factorsOf(h, x, finance) {
  const ni = run(h?.ni).slice(0, 10), rev = run(h?.rev).slice(0, 10), fcf = run(h?.fcf).slice(0, 10), cash = cashOf(h, finance).slice(0, 10), ok = Number.isFinite, debt = h?.debt?.[0];
  const on = (v, bad, good) => ok(v) ? part(v, bad, good) : null, long = ni.length >= 5 && rev.length >= 5, base = cash.length >= 3 ? mean(cash.slice(0, 3)) : null;
  const grow = a => long && a.length >= 5 ? part(growthOf(a) ?? 0, 0, .15) : null, plus = a => a.length >= 3 ? a.filter(v => v > 0).length / a.length : null;
  const nm = ni.slice(0, Math.min(ni.length, rev.length)).map((v, i) => v / rev[i]).filter(ok), avg = nm.length >= 4 ? mean(nm) : null, sd = avg == null ? null : Math.sqrt(mean(nm.map(v => (v - avg) ** 2)));
  const pay = ok(x.dy) && x.cap > 0 && x.ni > 0 ? x.dy * x.cap / x.ni : null, dy = ok(x.dy) ? x.dy : ok(x.px) && ni.length ? 0 : null; // ต้นทางเว้นว่างเมื่อไม่จ่ายปันผล
  const all = [
    [[3, grow(rev)], [3, grow(ni)], [2, grow(cash)], [2, long ? mean([steady(rev), steady(ni)]) : null]],
    x.weak ? [[1, null]] : [[3, on(x.revG, -.1, .2)], [3, on(x.epsG, -.2, .3)], [2, on(x.ebitdaG, -.15, .25)]],
    finance ? [[1, plus(ni)]] : [[3, !ok(debt) || base == null ? null : debt <= 0 ? 1 : base > 0 ? part(debt / base, 8, 1) : 0], [2, ok(x.de) ? x.de < 0 ? 0 : part(x.de, 2, .2) : null], [2, on(x.cr, .7, 2)], [2, plus(fcf)]],
    [[6, dy == null ? null : part(dy, 0, .05)], [4, dy === 0 ? 0 : pay == null ? (ok(x.ni) && x.ni <= 0 ? 0 : null) : pay > 1 ? part(pay, 1.5, 1) : part(pay, 0, .6)]],
    [[3, on(x.roe, 0, .25)], [2, finance ? null : on(x.roic, 0, .2)], [2, on(avg, 0, .2)], [1, finance ? null : on(x.gm, .1, .6)], [2, avg == null ? null : avg > 0 ? part(sd / avg, 1, .1) : 0]],
  ];
  return all.map((l, i) => { const have = l.filter(p => p[1] != null), w = have.reduce((s, p) => s + p[0], 0), need = l.reduce((s, p) => s + p[0], 0) * (finance && i === 4 ? .4 : .5); return w && w >= need ? Math.round(100 * have.reduce((s, p) => s + p[0] * p[1], 0) / w) : null; });
}
// สูตรของ Benjamin Graham: ราคา = รากที่สองของ (22.5 x กำไรต่อหุ้น x มูลค่าทางบัญชีต่อหุ้น) ใช้ P/E และ P/B จึงได้สกุลเดียวกับราคา ขาดทุนหรือทุนติดลบใช้ไม่ได้
export const grahamOf = x => x.px > 0 && x.pe > 0 && x.pb > 0 && !(x.eps <= 0) ? x.px * Math.sqrt(22.5 / (x.pe * x.pb)) : null;
// เส้น Graham ย้อนหลัง [{ d, v }] eqs = [{ d, ni, eq, cur }] กำไรและส่วนของผู้ถือหุ้นรายปี มูลค่าทางบัญชีต่อหุ้น = EPS x (ส่วนของผู้ถือหุ้น / กำไร) จึงไม่ขึ้นกับสกุลเงินและการแตกพาร์
// x = { heps, hni, fyEnd, fy, cur } heps, hni ใหม่ไปเก่า unit = จำนวนหน่วยราคาต่อ 1 หน่วยเงินของ EPS last = ค่าปัจจุบันจากงบล่าสุด
export function grahamHistory(x, eqs, unit, last, now = Date.now()) {
  const out = [], day = 864e5; if (!x.fyEnd || !eqs?.length) return out;
  for (const e of [...eqs].sort((a, b) => a.d < b.d ? -1 : 1)) {
    const t = Date.parse(e.d), i = Math.round((x.fyEnd * 1000 - t) / (365.25 * day)), end = new Date(x.fyEnd * 1000); if (i < 0) continue;
    end.setUTCFullYear(end.getUTCFullYear() - i); if (Math.abs(end - t) > 45 * day || t + 90 * day > now) continue;
    const eps = x.heps?.[i], ni = x.hni?.[i]; if (!Number.isFinite(eps) || !Number.isFinite(e.ni) || !Number.isFinite(e.eq)) continue;
    if (e.cur === x.cur && ni && !(e.ni / ni > .75 && e.ni / ni < 1.33)) continue; // สองแหล่งไม่ตรงกัน ไม่ใช้
    const v = eps > 0 && e.ni > 0 && e.eq > 0 ? eps * unit * Math.sqrt(22.5 * e.eq / e.ni) : null; if (last > 0 && v > 20 * last) continue; // มักมาจากรวมพาร์หรือควบรวมที่ต้นทางไม่ปรับย้อนหลัง
    out.push({ d: new Date(t + 90 * day).toISOString().slice(0, 10), v });
  }
  if (!out.length) return out;
  const d = new Date(Math.min((x.fy - x.fyEnd > 45 * 86400 ? x.fy + 60 * 86400 : x.fyEnd + 90 * 86400) * 1000, now)).toISOString().slice(0, 10); while (out.length && out.at(-1).d >= d) out.pop();
  out.push({ d, v: last }); return out;
}
