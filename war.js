// แท็บ (สงคราม): ธุรกิจจำเป็นที่ทนสงคราม (safe) และธุรกิจที่ได้ประโยชน์ (gain) พร้อมวิธีวัดจากราคาจริง
export const WAR = {
  start: '2026-02-28', // สหรัฐฯ และอิสราเอลเริ่มโจมตีอิหร่าน
  fight: '2026-04-03', // สัปดาห์สุดท้ายก่อนประกาศหยุดยิง 8 เม.ย. ใช้วัดผลของสงครามโดยตรง
  gain: .05, // ช่วงสู้รบต้องขึ้นอย่างน้อยเท่านี้ มากกว่าผลของเงินบาทที่อ่อนลงราว 3%
  zone: ['IL', 'SA', 'AE', 'QA', 'KW'], // ตลาดหุ้นในตะวันออกกลางที่อยู่ในหรือติดพื้นที่ขัดแย้ง
  low: -.15, // ลงจากราคาก่อนสงครามได้ไม่เกินนี้
};
export const WAR_TYPE = { safe: 'ทนสงคราม', gain: 'ได้ประโยชน์จากสงคราม', world: 'กระจายรายประเทศ' };
export const WAR_STOCK = { hosp: ['โรงพยาบาลและคลินิก', ['Hospital/Nursing Management', 'Medical/Nursing Services'], 'safe'],
  drug: ['ยาและไบโอเทค', ['Pharmaceuticals: Major', 'Pharmaceuticals: Generic', 'Pharmaceuticals: Other', 'Biotechnology'], 'safe'],
  food: ['อาหารและเครื่องดื่ม', ['Food: Major Diversified', 'Food: Meat/Fish/Dairy', 'Food: Specialty/Candy', 'Food Retail', 'Beverages: Non-Alcoholic', 'Agricultural Commodities/Milling'], 'safe'],
  oil: ['น้ำมันและก๊าซ', ['Integrated Oil', 'Oil & Gas Production', 'Oil Refining/Marketing', 'Oilfield Services/Equipment', 'Contract Drilling', 'Oil & Gas Pipelines'], 'gain'],
  coal: ['ถ่านหิน', ['Coal'], 'gain'], ship: ['เดินเรือ', ['Marine Shipping'], 'gain'], fert: ['ปุ๋ยและเคมีเกษตร', ['Chemicals: Agricultural'], 'gain'],
  def: ['อาวุธและการป้องกันประเทศ', ['Aerospace & Defense'], 'gain'] };
const byInd = new Map(Object.entries(WAR_STOCK).flatMap(([k, [, l]]) => l.map(i => [i, k])));
export const warStock = x => byInd.get(x.ind) || null;
export const WAR_FUND = { health: ['โรงพยาบาล ยา และสุขภาพ', , 'safe'], food: ['อาหารและเกษตร', , 'safe'], crude: ['น้ำมันดิบ', , 'gain'], energy: ['หุ้นพลังงาน', , 'gain'], def: ['อาวุธและการป้องกันประเทศ', , 'gain'], world: ['กองหุ้นประเทศต่าง ๆ', , 'world'] };
const notOil = /CLEAN|คลีน|GREEN|NEW ?ENE?R?GY|NEWENGY|ALTERNATIVE|NUC|NCLR|นิวเคลียร์|ยูเรเนียม|SENERGY|สมาร์ท เอนเนอร์จี|POWER|พาวเวอร์/i;
// กลุ่มที่เลือก: '' = ทั้งหมด, 'safe'/'gain' = ทั้งแบบ, อื่น ๆ = กลุ่มย่อย
export const warIn = (defs, g, sel) => !!g && (!sel || g === sel || defs[g][2] === sel);
// catName = ชื่อหมวด ใช้แยกกองหุ้นออกจากตราสารหนี้และกองผสม
export const warFund = (f, catName = '') => f.cat === 'LC00002635' || /HOSPITAL|โฮสพีทอล/i.test(f.code + f.name) ? 'health' : /AGRI|อะกริ/i.test(f.code + f.name) ? 'food'
  : f.cat === 'LC00002496' ? 'crude' : /DEFEN[SC]E|ดีเฟนส์/i.test(f.code + f.name) ? 'def'
  : f.cat === 'LC00002689' || (f.cat !== 'LC00003268' && /ENERGY|ENGY|เอ็นเนอร์จี|เอนเนอร์จี/i.test(f.code + f.name) && !notOil.test(f.code + ' ' + f.name)) ? 'energy' : /^หุ้น/.test(catName) ? 'world' : null;
// s = ราคารวมปันผลเรียงตามวัน คืนผลตอบแทนตั้งแต่ก่อนสงคราม และจุดต่ำสุดเทียบราคาก่อนสงคราม
export function warOf(s) {
  let i = -1; while (i + 1 < s.length && s[i + 1].d < WAR.start) i++;
  if (i < 0 || i === s.length - 1 || Date.parse(WAR.start) - Date.parse(s[i].d) > 14 * 864e5) return null;
  const v = s[i].v; let low = 0; for (let j = i + 1; j < s.length; j++) low = Math.min(low, s[j].v / v - 1);
  let e = i; while (e + 1 < s.length && s[e + 1].d <= WAR.fight) e++;
  return { warE: e > i ? s[e].v / v - 1 : null, war: s.at(-1).v / v - 1, warLow: low };
}
// กลุ่มได้ประโยชน์: ต้องขึ้นจริงช่วงสู้รบ
// กลุ่มทนสงคราม: ผ่านเมื่อราคาปัจจุบันไม่ต่ำกว่าก่อนสงคราม และระหว่างทางไม่ลงลึกเกินเกณฑ์
export const warPass = (m, type = 'safe') => type === 'gain' ? m?.warE != null && m.warE >= WAR.gain : m?.war != null && m.war >= 0 && m.warLow >= WAR.low;

// กระจายไม่ให้กองอยู่ไม่กี่ประเทศ: เลือกไม่เกิน cap กองต่อประเทศหลัก กองเดียวกันหลายชนิดหน่วยนับครั้งเดียว
// ลำดับ: ผ่านเกณฑ์ราคา > ธุรกิจทน/ได้ประโยชน์จากสงคราม > คะแนน ประเทศที่ผ่านไม่ถึง 2 กองเติมด้วยกองที่ไม่ผ่าน (ถ้าไม่ strict)
export function spreadPick(items, cap, strict) {
  const l = strict ? items.filter(x => x.pass) : items; if (!cap) return l;
  const by = new Map(), seen = new Set();
  for (const x of [...l].sort((a, b) => b.pass - a.pass || b.themed - a.themed || b.total - a.total)) {
    const a = by.get(x.p) || []; if (seen.has(x.base) || a.length >= cap || (!x.pass && a.length >= 2)) continue;
    seen.add(x.base); a.push(x); by.set(x.p, a);
  }
  return [...by.values()].flat();
}
