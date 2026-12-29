require('./register.cjs')
const assert = require('assert/strict')
async function run() {
  const data=await require('../../src/数据/数据工具/获取当前数据').初始化心法数据('问水诀')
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
  let calculations = 0
  const dispatch = (action) => {
    if (typeof action !== 'function') return action
    const result = action(dispatch, () => ({ data: state }))
    if (result && typeof result.秒伤 === 'number') calculations++
    return result
  }
  const {
    计算候选收益,
  } = require('../../src/功能模块/基础设置/属性录入/配装器/工具函数/计算候选收益')
  const recalc=require('../../src/功能模块/基础设置/属性录入/配装器/工具函数/根据装备信息获取基础属性').default
  const candidates = data.装备数据.帽子.filter(x=>x.id!==base.装备信息.装备列表[0].id).slice(0,20).map(item=>({
    id: String(item.id),
    装备信息: recalc({
      ...base.装备信息,
      装备列表:base.装备信息.装备列表.map(x=>x.装备部位==='帽子'?{...x,id:item.id}:x),
    }),
  }))
  assert.deepEqual(
    await 计算候选收益({
      当前装备信息: base.装备信息,
      候选装备信息列表: candidates,
      dispatch,
      已取消: () => true,
    }),
    [],
  )
  assert.equal(calculations, 0)
  const partial = await 计算候选收益({
    当前装备信息: base.装备信息,
    候选装备信息列表: candidates,
    dispatch,
    已取消: () => calculations >= 2,
  })
  assert.equal(calculations, 2) // baseline + one candidate, remaining 19 never run
  assert.equal(partial.length, 1)
  console.log(
    'Canceled comparisons stop before work or after the current candidate; 19 stale candidates skipped',
  )
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
