require('./register.cjs')
const assert = require('assert/strict')
const {
  WorkbookEngine,
  sourceWorkbook: model,
} = require('./reference/calculation')
const cases = [
  {},
  { '配装计算器!R31': 1000 },
  { '配装计算器!R31': -500 },
  {},
  { '配装计算器!V32': 500 },
  { '配装计算器!N23': '叠锋意碧归循环' },
  { '配装计算器!C26': '京江北誓(1110大橙武)' },
  { '配装计算器!K29': 0 },
  {},
  { '配装计算器!R4': '自输入属性' },
  {},
]
let engine = new WorkbookEngine(model)
for (const inputs of cases) {
  engine = engine.fork(inputs)
  const fresh = new WorkbookEngine(model, inputs)
  const got = engine.cell('伤害与收益计算', 'AD8'),
    want = fresh.cell('伤害与收益计算', 'AD8')
  assert.equal(got, want, 'Incremental vs fresh: ' + JSON.stringify(inputs))
  for (let r = 10; r <= 299; r++)
    for (const c of ['AB', 'AC'])
      assert.equal(
        engine.cell('伤害与收益计算', c + r),
        fresh.cell('伤害与收益计算', c + r),
        `row ${r} ${c}`,
      )
}
// Changing a conditional branch or a cell consumed through a reused range
// must invalidate every consumer, including branches used two changes ago.
const tiny = {
  cells: { S: { A1: 1, A2: 2, B1: '=SUM(A1:A2)', B2: '=SUM(A1:A2)*2', C1: '=IF(A1=1,B1,B2)' } },
  bounds: { S: [2, 3] },
  names: {},
}
let small = new WorkbookEngine(tiny)
for (const input of [{}, { 'S!A2': 5 }, { 'S!A1': 2 }, { 'S!A2': 9 }, {}, { 'S!A1': 0 }]) {
  small = small.fork(input)
  const fresh = new WorkbookEngine(tiny, input)
  for (const c of ['B1', 'B2', 'C1']) assert.equal(small.cell('S', c), fresh.cell('S', c))
}
console.log(
  'Incremental values/counts match fresh calculation across 11 input transitions and branch/range invalidation',
)
