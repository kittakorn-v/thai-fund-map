import { MISC, taxOf, baseName } from './classify.js?v=mybbhb3m';
// คัดกองแบบกระจาย: ตัดกองซ้ำ แล้ววนหยิบกองคะแนนสูงสุดที่เหลือของแต่ละหมวดทีละกองจนครบ
// เลือกเฉพาะกองครึ่งบนของหมวด (และไม่ต่ำกว่า min ถ้ากำหนด) จึงอาจได้น้อยกว่า n
// items = [{ f: กอง, total: คะแนน, key: กลุ่มกองที่ลงทุนซ้ำกัน (ไม่ใส่ก็ได้) }]
export function pickPlan(items, { n = 400, tax = 'gen', min = 0 } = {}) {
  const best = new Map();
  for (const x of items) {
    if (x.total == null || x.f.cat === MISC || (tax !== 'all' && taxOf(x.f) !== tax)) continue;
    const k = x.key ?? x.f.cat + '|' + (baseName(x.f) || x.f.id), o = best.get(k);
    if (!o || x.total > o.total) best.set(k, x);
  }
  const cats = new Map();
  for (const x of best.values()) cats.set(x.f.cat, [...(cats.get(x.f.cat) || []), x]);
  for (const l of cats.values()) l.sort((a, b) => b.total - a.total).forEach((x, i) => { x.rank = i + 1; x.of = l.length; });
  let eligible = 0;
  for (const [c, l] of cats) { const top = l.slice(0, Math.ceil(l.length / 2)).filter(x => x.total >= min); cats.set(c, top); eligible += top.length; }
  const out = [];
  for (let i = 0; out.length < n; i++) {
    const round = [...cats.values()].map(l => l[i]).filter(Boolean).sort((a, b) => b.total - a.total);
    if (!round.length) break;
    out.push(...round.slice(0, n - out.length));
  }
  return { list: out, eligible };
}
