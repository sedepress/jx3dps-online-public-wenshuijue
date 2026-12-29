// Offline normalization only. The generated runtime data contains numeric
// skill coefficients/counts, no workbook formulas or spreadsheet interpreter.
const fs = require('fs'),
  path = require('path'),
  X = require('xlsx')
const root = path.resolve(__dirname, '../..'),
  dir = path.join(root, 'src/心法模块/心法/问水诀')
const model = require('./reference/workbook.json'),
  meta = require(path.join(dir, 'native-data.json'))
const manifest = require(path.join(root, 'outputs/wps-validation-20261106/manifest.json'))
const rows = []
const first = X.readFile(path.join(root, 'outputs/wps-validation-20261106', manifest.cases[0].file))
const source = first.Sheets['伤害与收益计算'],
  db = first.Sheets['技能数据库']
const groups = Object.fromEntries(
  Array.from({ length: 91 }, (_, i) => i + 10)
    .filter((r) => source['AX' + r]?.v)
    .map((r) => [source['AX' + r].v, source['AY' + r].v]),
)
for (let r = 10; r <= 299; r++) {
  const name = source['E' + r]?.v
  if (!name) continue
  rows.push({
    row: r,
    name,
    group: groups[name] || name,
    light: source['D' + r]?.v === '轻剑',
    buff: String(source['G' + r]?.v || ''),
    note: source['F' + r]?.v || '',
    fixed: source['H' + r]?.v || 0,
    attack: source['I' + r]?.v || 0,
    weapon: source['J' + r]?.v || 0,
    dynamicCrit: /MIN\(1/.test(source['AC' + r]?.f || ''),
  })
}
const profiles = manifest.cases.map((c) => {
  const w = X.readFile(path.join(root, 'outputs/wps-validation-20261106', c.file)),
    s = w.Sheets['伤害与收益计算'],
    t = w.Sheets['技能数计算']
  const duration = Math.max(...Object.entries(t).filter(([address,cell])=>/^A\d+$/.test(address)&&typeof cell.v==='number').map(([,cell])=>cell.v))
  return {
    name: c.cycle,
    orange: c.weapon === '橙武',
    duration,
    counts: rows.map((x) =>
      x.dynamicCrit
        ? s['F' + x.row]?.v ||
          Number(
            (s['AC' + x.row]?.v || 0) /
              Math.min(
                1,
                0.3 +
                  s[x.light ? 'Y2' : 'Y3'].v +
                  (x.buff.includes('莺鸣') ? 0.2 : 0) +
                  (x.buff.includes('叠1')
                    ? 0.1
                    : x.buff.includes('叠2')
                      ? 0.2
                      : x.buff.includes('叠3')
                        ? 0.3
                        : 0),
              ),
          )
        : s['AC' + x.row]?.v || 0,
    ),
    coefficients: rows.map((x) => [
      s['H' + x.row]?.v || 0,
      s['I' + x.row]?.v || 0,
      s['J' + x.row]?.v || 0,
    ]),
    skillBonuses: Object.fromEntries(
      Array.from({ length: 20 }, (_, i) => i + 3)
        .filter((r) => w.Sheets['技能数据库']['V' + r]?.v)
        .map((r) => [
          w.Sheets['技能数据库']['V' + r].v,
          ['W', 'X', 'Y'].map((col) => w.Sheets['技能数据库'][col + r]?.v || 0),
        ]),
    ),
    bonuses: rows.map((x) => [
      s['P' + x.row]?.v || 0,
      s['W' + x.row]?.v - s[x.light ? 'Y2' : 'Y3'].v || 0,
      s['X' + x.row]?.v - s[x.light ? 'AB2' : 'AB3'].v || 0,
    ]),
  }
})
const lightColumns = {
  体质: 'E',
  身法: 'M',
  力道: 'P',
  基础攻击: 'S',
  会心等级: 'W',
  会心效果等级: 'Z',
  破防等级: 'AC',
  全能等级: 'AG',
  破招值: 'AH',
  无双等级: 'AK',
  加速等级: 'AP',
  武器伤害_最小值: 'AU',
  武器伤害_最大值: 'AV',
  基础气血上限: 'G',
  额外气血上限: 'J',
}
const lightWeapon = Object.fromEntries(
  Object.entries(lightColumns).map(([k, c]) => [
    k,
    Array.from({ length: 5 }, (_, i) => first.Sheets['基础面板属性'][c + (47 + i)]?.v || 0).reduce(
      (a, b) => a + b,
      0,
    ),
  ]),
)
const secrets = meta.secrets.map((x) => ({
  ...x,
  crit: db['R' + x.row]?.v || 0,
  effect: db['S' + x.row]?.v || 0,
  damage: db['T' + x.row]?.v || 0,
}))
fs.writeFileSync(
  path.join(dir, 'standard-data.json'),
  JSON.stringify({ rows, profiles, lightWeapon, secrets }, null, 0),
)
console.log('Normalized', rows.length, 'skill variants and', profiles.length, 'native WPS profiles')
