require('./register.cjs')
const assert = require('assert/strict')
async function run() {
  const { 初始化心法数据 } = require('../../src/数据/数据工具/获取当前数据')
  const data = await 初始化心法数据('问水诀')
  const { 创建默认角色状态 } = require('../../src/角色/状态')
  const state = require('./reference-state.cjs').createReferenceState()
  const full = {
    ...state,
    当前输出计算目标名称: '54级木桩',
    网络延迟: 1,
    增益启用: false,
    增益数据: { 阵眼: '', 小吃: [], 团队增益: [] },
    自定义循环列表: [],
    团队增益轴: {},
    特殊配置: {},
  }
  const { 秒伤计算 } = require('../../src/计算模块/计算函数')
  const result = 秒伤计算({ 是否郭氏计算: false })(
    () => {},
    () => ({ data: full }),
  )
  console.log('Native calculation', result.秒伤, result.秒伤计算时间)
  assert.ok(Math.abs(result.秒伤 - 35407.46560740146) < 1e-8)
  const reference = require('./reference/calculation')
  // Preserve the original workbook; explicitly apply the November 12 balance change.
  const calculate = (inputs) => reference.calculate({ '属性常数!C27': 0.21, ...inputs })
  const checks = [
    ['zero delay', { 更新网络延迟: 0 }, calculate({ '配装计算器!K29': 0 }).dps],
    [
      '+1000 base attack',
      {
        更新装备信息: {
          ...state.装备信息,
          装备基础属性: {
            ...state.装备信息.装备基础属性,
            基础攻击: state.装备信息.装备基础属性.基础攻击 + 1000,
          },
        },
      },
      calculate({ '配装计算器!R31': 1000 }).dps,
    ],
    ['empty buffs', { 更新增益启用: true }, result.秒伤],
    [
      'clear secrets',
      { 更新秘籍信息: {} },
      calculate(
        Object.fromEntries(Array.from({ length: 37 }, (_, i) => [`技能数据库!P${i + 3}`, false])),
      ).dps,
    ],
  ]
  for (const cycle of data.计算循环)
    checks.push([
      cycle.名称,
      { 更新计算循环名称: cycle.名称, 更新奇穴数据: cycle.奇穴 },
      calculate({ '配装计算器!N23': cycle.名称 }).dps,
    ])
  for (const [name, props, want] of checks) {
    const got = 秒伤计算({ ...props, 是否郭氏计算: false })(
      () => {},
      () => ({ data: full }),
    )
    assert.ok(Math.abs(got.秒伤 - want) < 1e-8, `${name}: ${got.秒伤} != ${want}`)
    console.log(name, got.秒伤)
  }
  const total = result.计算结果技能列表.reduce((s, x) => s + x.技能总输出, 0)
  assert.ok(Math.abs(total - result.总伤) < 1e-7)
  const { 获取附魔显示名称 } = require('../../src/数据/附魔/查询')
  assert.equal(获取附魔显示名称(2000000000), '加速+39')
  await 初始化心法数据('傲血战意')
  assert.equal(获取附魔显示名称(2000000000), '')
  const other = 创建默认角色状态()
  const otherData = { ...full, ...other }
  const otherResult = 秒伤计算({})(
    () => {},
    () => ({ data: otherData }),
  )
  assert.ok(otherResult.秒伤 > 0)
  assert.equal(
    require('../../src/数据/数据工具/获取当前数据')
      .default()
      .装备数据.腰带.some((x) => x.id === 111629),
    false,
  )
  console.log('Other specialization keeps its native calculation and catalogue:', otherResult.秒伤)
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
