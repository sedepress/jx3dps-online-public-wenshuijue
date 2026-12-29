require('./register.cjs')
const { performance } = require('perf_hooks')
async function run() {
  const data = await require('../../src/数据/数据工具/获取当前数据').初始化心法数据('问水诀')
  const base = require('../../src/角色/状态').创建默认角色状态()
  const { 秒伤计算 } = require('../../src/计算模块/计算函数')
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
  const rows = []
  for (let i = 0; i < 6; i++) {
    const equipment = {
      ...base.装备信息,
      装备基础属性: {
        ...base.装备信息.装备基础属性,
        基础攻击: base.装备信息.装备基础属性.基础攻击 + i,
      },
    }
    const start = performance.now()
    const r = 秒伤计算({ 更新装备信息: equipment, 是否郭氏计算: false })(
      () => {},
      () => ({ data: state }),
    )
    rows.push({ i, ms: performance.now() - start, dps: r.秒伤 })
  }
  console.log(
    JSON.stringify({ rows, averageMs: rows.slice(1).reduce((s, x) => s + x.ms, 0) / 5 }, null, 2),
  )
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
