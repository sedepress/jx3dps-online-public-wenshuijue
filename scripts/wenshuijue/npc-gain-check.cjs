require('./register.cjs')
const assert = require('assert/strict')
const path = require('path')
const X = require('xlsx')

async function run() {
  const data = await require('../../src/数据/数据工具/获取当前数据').初始化心法数据('问水诀')
  const base = require('./reference-state.cjs').createReferenceState()
  const recalc =
    require('../../src/功能模块/基础设置/属性录入/配装器/工具函数/根据装备信息获取基础属性').default
  const { 秒伤计算 } = require('../../src/计算模块/计算函数')
  const { calculate } = require('./reference/calculation')
  const dir = path.resolve(__dirname, '../../outputs/wps-validation-20261106')
  const manifest = require(path.join(dir, 'manifest.json'))
  for (const c of manifest.cases) {
    const equipment = recalc({
      ...base.装备信息,
      装备列表: base.装备信息.装备列表.map((x) =>
        x.装备部位 === '武器' ? { ...x, id: c.weapon === '紫武' ? 47532 : 47813 } : x,
      ),
    })
    const cycle = data.计算循环.find((x) => x.名称 === c.cycle)
    const state = {
      ...base,
      装备信息: equipment,
      当前计算循环名称: c.cycle,
      当前奇穴信息: cycle.奇穴,
      当前输出计算目标名称: '54级木桩',
      网络延迟: 1,
      增益启用: false,
      增益数据: { 阵眼: '', 小吃: [], 团队增益: [] },
      自定义循环列表: [],
      团队增益轴: {},
      特殊配置: {},
    }
    const result = 秒伤计算({ 是否郭氏计算: false })(
      () => {},
      () => ({ data: state }),
    )
    const weapon = X.readFile(path.join(dir, c.file)).Sheets['配装计算器'].C26.v
    const reference = calculate({
      '配装计算器!C26': weapon,
      '配装计算器!N23': c.cycle,
      '属性常数!C27': 0.21,
      '技能数据库!F66': 1026, // Original INT attack coefficient 540 * 1.9.
      ...Object.fromEntries(
        [83, 84, 113, 193, 237].flatMap((row) => [
          [`伤害与收益计算!H${row}`, 31 * 1.2],
          [`伤害与收益计算!I${row}`, (1026 / (16 * 89.92)) * 1.2],
          [`伤害与收益计算!J${row}`, 1.2],
        ]),
      ),
    })
    assert.ok(
      Math.abs(result.秒伤 - reference.dps) < 1e-8,
      `${c.weapon}: ${c.cycle}: ${result.秒伤} != ${reference.dps}`,
    )
    const gain = (result.秒伤 / c.expected_dps - 1) * 100
    if (c.weapon === '紫武') assert.ok(gain > 2.46 && gain < 2.48)
    console.log(c.weapon, c.cycle, result.秒伤, `+${gain.toFixed(4)}%`)
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
