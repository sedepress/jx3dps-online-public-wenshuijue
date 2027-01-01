require('./register.cjs')
const assert = require('assert/strict'),
  fs = require('fs'),
  path = require('path')
async function run() {
  const dir = path.resolve(__dirname, '../../src/心法模块/心法/问水诀')
  for (const f of fs.readdirSync(dir).filter((x) => /\.(ts|json)$/.test(x)))
    assert.ok(
      !/WorkbookEngine|=COUNTIFS?\(/.test(fs.readFileSync(path.join(dir, f), 'utf8')),
      f + ' contains a spreadsheet evaluator',
    )
  const data = await require('../../src/数据/数据工具/获取当前数据').初始化心法数据('问水诀')
  assert.equal(data.秒伤计算, undefined, 'No custom total-DPS entry')
  const shared = require('../../src/计算模块/非郭氏计算/技能伤害公式')
  const original = shared.完整技能伤害
  let calls = 0
  shared.完整技能伤害 = (...args) => {
    calls++
    return original(...args)
  }
  const base = require('../../src/角色/状态').创建默认角色状态()
  const state = {
    ...base,
    当前输出计算目标名称: '54级木桩',
    网络延迟: 1,
    增益启用: false,
    增益数据: { 阵眼: '', 小吃: [], 团队增益: [] },
    自定义循环列表: [],
    团队增益轴: {},
    特殊配置: {},
  }
  const result = require('../../src/计算模块/计算函数').秒伤计算({ 是否郭氏计算: false })(
    () => {},
    () => ({ data: state }),
  )
  shared.完整技能伤害 = original
  assert.ok(calls > 0, 'Standard shared skill-damage formula must execute')
  assert.ok(Math.abs(result.秒伤 - 81790.48838845704) < 1e-8)
  console.log(
    'No runtime spreadsheet model; shared damage formula executed',
    calls,
    'times; DPS',
    result.秒伤,
  )
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
