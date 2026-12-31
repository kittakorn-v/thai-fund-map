// ตลาดหุ้นที่ครอบคลุมและวิธีให้คะแนนหุ้น ใช้ร่วมกันทั้งเซิร์ฟเวอร์และหน้าเว็บ
// n = จำนวนบริษัทใหญ่สุดตามมูลค่าที่นำมาจัดอันดับ
export const MARKETS = `america US 500|thailand TH 200|japan JP 150|china CN 150|hongkong HK 150|india IN 150|korea KR 150|taiwan TW 150|uk GB 100|germany DE 100|france FR 100|canada CA 100|australia AU 100
|switzerland CH 60|italy IT 60|spain ES 60|netherlands NL 60|sweden SE 60|norway NO 60|denmark DK 60|finland FI 60|belgium BE 60|brazil BR 60|singapore SG 60|malaysia MY 60|indonesia ID 60|vietnam VN 60|philippines PH 60
|austria AT 30|portugal PT 30|ireland IE 16|poland PL 30|greece GR 30|czech CZ 20|hungary HU 20|romania RO 30|iceland IS 20|turkey TR 40|israel IL 40|ksa SA 40|uae AE 40|qatar QA 30|kuwait KW 30|egypt EG 30|rsa ZA 40|nigeria NG 30|morocco MA 30|kenya KE 30
|pakistan PK 30|bangladesh BD 30|srilanka LK 30|mexico MX 40|argentina AR 30|chile CL 30|colombia CO 20|peru PE 20|newzealand NZ 30`.replace(/\s*\|/g, '|').split('|').map(s => { const [tv, c, n] = s.trim().split(' '); return { tv, c, n: +n }; });

export const SECTORS = { 'Electronic Technology': 'เทคโนโลยีและอิเล็กทรอนิกส์', 'Technology Services': 'ซอฟต์แวร์และบริการเทคโนโลยี', Finance: 'การเงิน ธนาคาร และอสังหาฯ', 'Health Technology': 'ยาและเทคโนโลยีการแพทย์', 'Health Services': 'บริการสุขภาพ', 'Retail Trade': 'ค้าปลีก',
  'Consumer Non-Durables': 'สินค้าอุปโภคบริโภค', 'Consumer Durables': 'สินค้าคงทนและรถยนต์', 'Consumer Services': 'บริการผู้บริโภคและท่องเที่ยว', 'Energy Minerals': 'น้ำมันและพลังงาน', 'Non-Energy Minerals': 'โลหะและเหมืองแร่', 'Producer Manufacturing': 'อุตสาหกรรมการผลิต',
  'Process Industries': 'เคมี เกษตร และบรรจุภัณฑ์', Utilities: 'สาธารณูปโภค', Communications: 'สื่อสารโทรคมนาคม', Transportation: 'ขนส่ง', 'Industrial Services': 'บริการอุตสาหกรรมและรับเหมา', 'Commercial Services': 'บริการธุรกิจ', 'Distribution Services': 'จัดจำหน่าย', Miscellaneous: 'อื่น ๆ' };

// w = น้ำหนักหมวดที่แก้ได้, items = [ชื่อ, น้ำหนักในหมวด, ป้าย, 1 มากดี / -1 น้อยดี]
export const GROUPS = [
  { k: 'ret', n: 'ผลตอบแทนเทียบความเสี่ยง', w: 35, items: [['cagr', 10, 'CAGR', 1], ['sharpe', 10, 'Sharpe', 1], ['sortino', 5, 'Sortino', 1], ['mdd', 10, 'Max Drawdown', 1]] },
  { k: 'qual', n: 'คุณภาพธุรกิจ', w: 25, items: [['roe', 7, 'ROE', 1], ['roic', 6, 'ROIC', 1], ['om', 4, 'อัตรากำไรดำเนินงาน', 1], ['nm', 3, 'อัตรากำไรสุทธิ', 1], ['fcfm', 5, 'กระแสเงินสดอิสระต่อรายได้', 1]] },
  { k: 'grow', n: 'การเติบโต', w: 15, items: [['epsG', 6, 'EPS โต', 1], ['ebitdaG', 4, 'EBITDA โต', 1], ['revG', 5, 'รายได้โต', 1]] },
  { k: 'val', n: 'ความถูกแพง', w: 15, items: [['pe', 4, 'P/E', -1], ['peg', 3, 'PEG', -1], ['ev', 4, 'EV/EBITDA', -1], ['pfcf', 2, 'P/FCF', -1], ['pb', 2, 'P/BV', -1]] },
  { k: 'debt', n: 'ฐานะการเงิน', w: 10, items: [['de', 4, 'หนี้สินต่อทุน (D/E)', -1], ['nde', 4, 'หนี้สุทธิ/EBITDA', -1], ['cr', 2, 'Current Ratio', 1]] },
];
// pen = คะแนนรวมที่หักมากสุดเมื่อกราฟแย่ที่สุด
export const defaultWeights = () => ({ ...Object.fromEntries(GROUPS.map(g => [g.k, g.w])), pen: 20 });

const num = x => typeof x === 'number' && Number.isFinite(x);
const all = (...a) => a.every(num);
// คะแนนเทคนิค: [ชื่อ, คะแนนเต็ม, ฟังก์ชันคืน 0 ถึง 1 หรือ null ถ้าไม่มีข้อมูล, ค่าที่แสดง]
export const TECH = [
  ['ราคาเหนือเส้นเฉลี่ย 50 วัน', 10, x => all(x.px, x.s50) ? +(x.px > x.s50) : null, x => all(x.px, x.s50) ? { pct: x.px / x.s50 - 1 } : null],
  ['ราคาเหนือเส้นเฉลี่ย 200 วัน', 15, x => all(x.px, x.s200) ? +(x.px > x.s200) : null, x => all(x.px, x.s200) ? { pct: x.px / x.s200 - 1 } : null],
  ['เส้น 50 วันอยู่เหนือเส้น 200 วัน', 15, x => all(x.s50, x.s200) ? +(x.s50 > x.s200) : null, x => all(x.s50, x.s200) ? { pct: x.s50 / x.s200 - 1 } : null],
  ['MACD เหนือเส้นสัญญาณ', 10, x => all(x.macd, x.macs) ? +(x.macd > x.macs) : null, x => all(x.macd, x.macs) ? { text: x.macd > x.macs ? 'เหนือ' : 'ต่ำกว่า' } : null],
  ['RSI 14 วัน (50 ถึง 70 ดีที่สุด)', 10, x => !num(x.rsi) ? null : x.rsi >= 50 && x.rsi <= 70 ? 1 : x.rsi >= 40 && x.rsi <= 80 ? .5 : 0, x => num(x.rsi) ? { n: x.rsi } : null],
  ['ราคาเพิ่มขึ้นใน 3 เดือน', 8, x => num(x.q1) ? +(x.q1 > 0) : null, x => num(x.q1) ? { pct: x.q1 } : null],
  ['ราคาเพิ่มขึ้นใน 6 เดือน', 7, x => num(x.q2) ? +(x.q2 > 0) : null, x => num(x.q2) ? { pct: x.q2 } : null],
  ['ห่างจากจุดสูงสุด 52 สัปดาห์', 15, x => all(x.px, x.hi) && x.hi > 0 ? Math.max(0, Math.min(1, (x.px / x.hi - .6) / .3)) : null, x => all(x.px, x.hi) && x.hi > 0 ? { pct: Math.min(0, x.px / x.hi - 1) } : null],
  ['แนวโน้มมีแรง (ADX เกิน 20 และทิศขึ้น)', 10, x => !all(x.adx, x.dip, x.dim) ? null : x.adx < 20 ? .5 : +(x.dip > x.dim), x => all(x.adx, x.dip, x.dim) ? { n: x.adx, text: x.adx < 20 ? 'ไม่มีแนวโน้ม' : x.dip > x.dim ? 'ขึ้น' : 'ลง' } : null],
];
export function techScore(x) {
  let s = 0, w = 0; const parts = TECH.map(([, m, f]) => { const v = f(x); if (v == null) return null; s += v * m; w += m; return v * m; });
  return { total: w >= 60 ? s / w * 100 : null, parts };
}

// ค่าที่ใช้เทียบ: null = ไม่มีข้อมูล (ไม่คิด), WORST = มีข้อมูลแต่แย่จนอัตราส่วนไม่มีความหมาย (ได้ 0)
const WORST = 'worst';
export function valueOf(x, k) {
  const v = x[k];
  if (['cagr', 'sharpe', 'sortino', 'mdd'].includes(k)) return num(x.m?.sharpe) && num(x.m[k]) ? x.m[k] : null;
  if (['epsG', 'ebitdaG', 'revG'].includes(k)) return x.weak || !num(v) ? null : v; // ค่าเงินทรุดแรงทำให้การเติบโตดูสูงเกินจริง
  if (k === 'pe') return num(x.eps) && x.eps <= 0 ? WORST : num(v) && v > 0 ? v : null;
  if (k === 'peg') return x.weak ? null : (num(x.eps) && x.eps <= 0) || (num(x.epsG) && x.epsG <= 0) ? WORST : num(v) && v > 0 && !(x.epsG > 1) ? v : null; // กำไรโตเกินเท่าตัวมักเป็นการฟื้นจากฐานต่ำ PEG จึงต่ำเกินจริง
  if (x.sec === 'Finance' && ['ev', 'pfcf', 'fcfm', 'de', 'nde', 'cr'].includes(k)) return null; // หนี้และเงินสดของธุรกิจการเงินคือวัตถุดิบ เทียบแบบบริษัททั่วไปไม่ได้
  if (k === 'ev') return num(x.ebitda) && x.ebitda <= 0 ? WORST : num(v) ? v : null;
  if (k === 'pfcf') return num(x.fcf) && x.fcf <= 0 ? WORST : num(v) && v > 0 ? v : null;
  if (k === 'nde') return !num(x.ebitda) || !num(x.nd) ? null : x.ebitda <= 0 ? (x.nd > 0 ? WORST : null) : x.nd / x.ebitda;
  if (k === 'pb' || k === 'de') return !num(v) ? null : v < 0 ? WORST : v; // ส่วนของผู้ถือหุ้นติดลบ
  return num(v) ? v : null;
}
// อันดับเปอร์เซ็นไทล์: ผลตอบแทนเทียบทุกบริษัท งบเทียบเฉพาะอุตสาหกรรมเดียวกัน
export function scoreStocks(rows, weights = defaultWeights()) {
  const pools = new Map(), key = (x, g, k) => (g === 'ret' ? '*' : x.sec) + '|' + k;
  for (const x of rows) if (!x.add) for (const g of GROUPS) for (const [k] of g.items) { const v = valueOf(x, k); if (num(v)) { const q = key(x, g.k, k); pools.has(q) ? pools.get(q).push(v) : pools.set(q, [v]); } }
  for (const a of pools.values()) a.sort((p, q) => p - q);
  const below = (a, v, eq) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < v || (eq && a[m] === v)) lo = m + 1; else hi = m; } return lo; };
  return rows.map(x => {
    const parts = {};
    for (const g of GROUPS) for (const [k, , , dir] of g.items) {
      const v = valueOf(x, k); if (v === null) continue;
      let p = 0;
      if (v !== WORST) { const a = pools.get(key(x, g.k, k)); if (a.length < 10) continue; p = (below(a, v) + below(a, v, true)) / 2 / a.length * 100; if (dir < 0) p = 100 - p; }
      parts[k] = p;
    }
    return totalOf(x, parts, weights);
  });
}
// รวมคะแนนรายตัวชี้วัด (parts) เป็นคะแนนรวมตามน้ำหนัก
export function totalOf(x, parts, weights = defaultWeights()) {
  let sum = 0, tw = 0, have = 0, all = 0; const groups = {};
  for (const g of GROUPS) {
    let s = 0, w = 0, iw = 0; const gw = Math.max(0, Number(weights[g.k]) || 0);
    for (const [k, kw] of g.items) { iw += kw; if (parts[k] == null) continue; s += parts[k] * kw; w += kw; }
    all += gw; have += gw * w / iw;
    // ไม่มีข้อมูลความเสี่ยง: ให้ค่ากลาง 50 ไม่เช่นนั้นจะได้เปรียบหุ้นที่ถูกวัดความเสี่ยงจริง
    if (!w && g.k === 'ret') { sum += 50 * gw; tw += gw; }
    if (w) { groups[g.k] = s / w; sum += groups[g.k] * gw; tw += gw; }
  }
  const coverage = all ? have / all : 0;
  // พื้นฐาน = ทุกหมวดงบ ไม่รวมผลตอบแทน, เทคนิคต่ำกว่า 50 หักจากคะแนนรวมตามสัดส่วน สูงกว่า 50 ไม่บวกเพิ่ม
  let fs = 0, fw = 0; for (const g of GROUPS) if (g.k !== 'ret' && groups[g.k] != null) { const gw = Math.max(0, Number(weights[g.k]) || 0); fs += groups[g.k] * gw; fw += gw; }
  const tech = techScore(x), base = coverage < .6 || !tw ? null : sum / tw;
  const cut = base == null || tech.total == null || tech.total >= 50 ? 0 : Math.min(base, (50 - tech.total) / 50 * Math.max(0, Number(weights.pen) || 0));
  return { total: base == null ? null : base - cut, base, cut, fund: base == null || !fw ? null : fs / fw, tech, coverage, groups, parts };
}
