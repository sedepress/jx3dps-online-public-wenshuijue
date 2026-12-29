const fs = require('fs')
const ts = require('typescript')
const Module = require('module')
const path = require('path')
const root = path.resolve(__dirname, '../..')
const dir = path.join(__dirname, 'reference')
const compiled = ts.transpileModule(fs.readFileSync(path.join(dir, 'engine.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText
const mod = new Module(path.join(dir, 'engine.ts'), module)
mod._compile(compiled, path.join(dir, 'engine.ts'))
const { WorkbookEngine } = mod.exports
const model = JSON.parse(fs.readFileSync(path.join(dir, 'workbook.json')))
const source = path.join(root, model.source)
const crypto = require('crypto')
require('assert/strict').equal(
  crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex'),
  model.sha256,
  'Reference workbook changed; re-extract before validating',
)
const sourceBook = require('xlsx').readFile(source)
const expected = Object.fromEntries(
  Object.keys(model.cells).map((s) => [
    s,
    Object.fromEntries(
      Object.entries(sourceBook.Sheets[s])
        .filter(([a, c]) => !a.startsWith('!') && c.f)
        .map(([a, c]) => [a, c.v]),
    ),
  ]),
)
const engine = new WorkbookEngine(model)
const assert = require('assert/strict')
function close(got, want, label) {
  assert.ok(
    Number.isFinite(got) && Math.abs(got - want) <= 1e-8 * Math.max(1, Math.abs(want)),
    `${label}: ${got} != ${want}`,
  )
}
console.time('cross-validation')
let checks = 0
for (const s of [
  '属性常数',
  '装备选择',
  '基础面板属性',
  '额外属性',
  '加速',
  '技能数计算',
  '伤害与收益计算',
]) {
  for (const [a, v] of Object.entries(expected[s])) {
    if (typeof v !== 'number') continue
    // Exclude unrelated ranking and finite-difference diagnostics.
    if (s === '伤害与收益计算' && !/^([H-Z][0-9]+|A[ABC][0-9]+|AD[78])$/.test(a)) continue
    if (s === '技能数计算' && !/^(AN[0-9]+|A[0-9]+|AW1)$/.test(a)) continue
    close(engine.cell(s, a), v, `${s}!${a}`)
    checks++
  }
}
const baseline = expected['伤害与收益计算'].AD8
console.log(`${checks} cached Excel numeric cells agree; DPS = ${baseline}`)
// Independent damage equation, using Excel's original stage values as controls.
// Override only final attack or weapon damage; cycle and other factors are fixed.
const damage = expected['伤害与收益计算']
for (const [kind, delta] of [
  ['attack', 1000],
  ['weapon', 20],
  ['attack', -1000],
]) {
  const overrides = {}
  for (const r of [2, 3]) {
    if (kind === 'attack') overrides[`伤害与收益计算!V${r}`] = damage[`V${r}`] + delta
    else
      for (const c of ['AU', 'AV'])
        overrides[`伤害与收益计算!${c}${r}`] = damage[`${c}${r}`] + delta
  }
  let total = 0
  for (let r = 10; r <= 299; r++) {
    const count = damage[`AC${r}`] || 0
    if (!count) continue
    const saved = (a) => damage[a] ?? model.cells['伤害与收益计算'][a]
    const base = saved(`AB${r}`),
      raw = saved(`O${r}`)
    const coefficient = saved(`${kind === 'attack' ? 'I' : 'J'}${r}`)
    total += (raw ? base * (1 + (coefficient * delta) / raw) : base) * count
  }
  const expectedDps =
    total /
    Math.max(
      ...Object.entries(expected['技能数计算'])
        .filter(([a]) => /^A\d+$/.test(a))
        .map(([, v]) => (typeof v === 'number' ? v : 0)),
    )
  const actual = new WorkbookEngine(model, overrides).cell('伤害与收益计算', 'AD8')
  close(actual, expectedDps, `${kind} ${delta}`)
  console.log(`${kind} ${delta}: ${actual} (independent equation agrees)`)
}
console.timeEnd('cross-validation')
module.exports = { WorkbookEngine, model, expected }
