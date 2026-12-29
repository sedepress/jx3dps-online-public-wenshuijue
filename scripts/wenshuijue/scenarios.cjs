const { WorkbookEngine, model } = require('./verify.cjs')
const assert = require('assert/strict')
const cases = [
  ['开启增益', { R3: '计算增益' }],
  ['自输入面板', { R4: '自输入属性' }],
  ['零延迟', { K29: 0 }],
  ['无镶嵌无精炼', { K32: '无', K33: '0' }],
  ['300秒', { K30: '300s' }],
  ['600秒', { K30: '600s' }],
  ['131级木桩', { K31: '131级木桩' }],
]
for (let r = 30; r <= 34; r++)
  cases.push([`循环 ${r}`, { N23: model.cells['技能数据库'][`AB${r}`] }])
for (const [name, changes] of cases) {
  const inputs = Object.fromEntries(Object.entries(changes).map(([a, v]) => [`配装计算器!${a}`, v]))
  const e = new WorkbookEngine(model, inputs)
  const dps = e.cell('伤害与收益计算', 'AD8')
  assert.ok(Number.isFinite(dps) && dps > 0, `${name}: ${dps}`)
  console.log(name, dps)
}
assert.throws(
  () =>
    new WorkbookEngine(model, { '配装计算器!N23': '晴雨映波循环' }).cell('伤害与收益计算', 'AD8'),
  /#N\/A MATCH/,
)
console.log('Source has no 晴雨映波 low-haste cycle: correctly rejects unavailable combination')
