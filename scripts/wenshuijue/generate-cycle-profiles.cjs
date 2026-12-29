// Offline conversion to native preset cycle counts. Never imported by the app.
require('./register.cjs')
const fs = require('fs'),
  path = require('path')
const dir = path.resolve(__dirname, '../../src/心法模块/心法/问水诀')
const { WorkbookEngine, sourceWorkbook: model } = require('./reference/calculation')
const standard = require(path.join(dir, 'standard-data.json'))
const frame = (base, k) => Math.floor((base * 1024) / (1024 + Math.min(256, k)))
const light = new Map(),
  heavy = new Map()
for (let k = 0; k <= 256; k++) {
  const l = [Math.max(19, frame(24, k)), frame(21, k)].join(',')
  const h = [
    Math.max(19, frame(24, k)),
    Math.max(26, frame(33, k)),
    frame(20, k),
    frame(22, k),
  ].join(',')
  if (!light.has(l)) light.set(l, { k, min: k, max: k })
  else light.get(l).max = k
  if (!heavy.has(h)) heavy.set(h, { k, min: k, max: k })
  else heavy.get(h).max = k
}
const output = {}
let engine = new WorkbookEngine(model),
  n = 0
for (const base of standard.profiles) {
  for (let cast of [20, 22])
    for (const [lk, l] of light)
      for (const [hk, h] of heavy) {
        // Native heavy-sword haste never makes the reference light sword slower by
        // more than 64 scaled points; include a generous band around every boundary.
        if (h.max < l.min || h.min > l.max + 64) continue
        for (let delay = 0; delay < 5; delay++) {
          const input = {
            '配装计算器!N23': base.name,
            '配装计算器!C26': base.orange ? '京江北誓(1110大橙武)' : '冥关孤渡·烬铸重剑(1110破无)',
            '加速!F9': ((l.k + 0.001) * 10107.9) / 1024,
            '加速!F11': ((h.k + 0.001) * 10107.9) / 1024,
            '加速!G9': 0,
            '加速!G11': 0,
            '配装计算器!K29': [0, 30, 60, 90, 120][delay],
            '技能数据库!P11': cast === 22,
          }
          engine = engine.fork(input)
          try {
            engine.cell('技能数计算', 'AX1')
            const duration = Math.max(
              ...engine.values('A2:A515', '技能数计算').map((x) => (typeof x === 'number' ? x : 0)),
            )
            const counts = []
            for (let i = 0; i < standard.rows.length; i++) {
              const r = standard.rows[i]
              let count = engine.cell('伤害与收益计算', 'AC' + r.row)
              if (r.dynamicCrit) {
                const group = engine.cell('伤害与收益计算', 'F' + r.row)
                count = typeof group === 'number' ? group : base.counts[i]
              }
              if (count) counts.push([i, count])
            }
            const wind = engine.cell('技能数据库', 'Y14') / 1024
            output[[base.name, Number(base.orange), cast, lk, hk, delay].join('|')] = [
              duration,
              counts,
              wind,
            ]
            n++
          } catch (e) {
            if (!String(e.message).includes('#N/A MATCH')) throw e
          }
        }
      }
  console.log(base.name, base.orange ? 'orange' : 'purple', 'profiles', n)
}
fs.writeFileSync(path.join(dir, 'cycle-profiles.json'), JSON.stringify(output))
console.log(
  'Generated',
  n,
  'preset count distributions; bytes',
  fs.statSync(path.join(dir, 'cycle-profiles.json')).size,
)
require('./pack-cycle-profiles.cjs')()
