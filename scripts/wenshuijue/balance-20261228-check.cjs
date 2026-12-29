require('./register.cjs')
const assert = require('node:assert/strict')
const { 初始化心法数据 } = require('../../src/数据/数据工具/获取当前数据')
const { 创建默认角色状态 } = require('../../src/角色/状态')
const { 秒伤计算 } = require('../../src/计算模块/计算函数')
const recalc =
  require('../../src/功能模块/基础设置/属性录入/配装器/工具函数/根据装备信息获取基础属性').default

const near = (actual, expected, message) =>
  assert.ok(Math.abs(actual - expected) < 1e-7, `${message}: ${actual} != ${expected}`)

async function run() {
  const data = await 初始化心法数据('问水诀')
  const prepareCurrent = data.准备计算
  const calculate = (state, beforePatch = false) => {
    data.准备计算 = (currentState, props) => {
      const prepared = prepareCurrent(currentState, props)
      const skill = prepared.技能数据映射.get('玉山揽云')
      for (const variant of Object.values(skill?.技能等级数据 || {})) {
        if (beforePatch) {
          variant.期望计算参数.技能增伤.技能独立增伤 /= 1.2
        } else {
          near(variant.基础伤害_基础值, 31, 'runtime fixed damage')
          near(variant.技能伤害系数, 1026, 'runtime attack coefficient')
          near(variant.武器伤害系数, 1, 'runtime weapon coefficient')
          near(variant.期望计算参数.技能增伤.技能独立增伤, 1.2, 'runtime damage multiplier')
        }
      }
      return prepared
    }
    try {
      return 秒伤计算({ 是否郭氏计算: false })(
        () => {},
        () => ({ data: state }),
      )
    } finally {
      data.准备计算 = prepareCurrent
    }
  }
  const records = []
  for (const scenario of ['当前默认配装', '历史参考配装']) {
    const base =
      scenario === '当前默认配装'
        ? 创建默认角色状态()
        : require('./reference-state.cjs').createReferenceState()
    const orangeWeaponId =
      scenario === '当前默认配装'
        ? base.装备信息.装备列表.find((item) => item.装备部位 === '武器').id
        : 47813
    for (const profile of require('../../src/心法模块/心法/问水诀/standard-data.json').profiles) {
      const equipment = recalc({
        ...base.装备信息,
        装备列表: base.装备信息.装备列表.map((item) =>
          item.装备部位 === '武器'
            ? { ...item, id: profile.orange ? orangeWeaponId : 47532 }
            : item,
        ),
      })
      const cycle = data.计算循环.find((item) => item.名称 === profile.name)
      const state = {
        ...base,
        装备信息: equipment,
        当前计算循环名称: cycle.名称,
        当前奇穴信息: cycle.奇穴,
        当前输出计算目标名称: '54级木桩',
        网络延迟: 1,
        增益启用: false,
        增益数据: { 阵眼: '', 小吃: [], 团队增益: [] },
        自定义循环列表: [],
        团队增益轴: {},
        特殊配置: {},
      }
      const before = calculate(state, true)
      const after = calculate(state)
      assert.equal(after.计算结果技能列表.length, before.计算结果技能列表.length)
      let previousExtraDamage = 0
      for (const [index, previous] of before.计算结果技能列表.entries()) {
        const current = after.计算结果技能列表[index]
        assert.equal(current.技能名称, previous.技能名称)
        assert.equal(current.技能等级, previous.技能等级)
        assert.equal(current.技能数量, previous.技能数量)
        const extraDamage = previous.技能名称 === '玉山揽云'
        near(
          current.技能总输出,
          previous.技能总输出 * (extraDamage ? 1.2 : 1),
          previous.技能名称,
        )
        if (extraDamage) previousExtraDamage += previous.技能总输出
      }
      assert.equal(previousExtraDamage > 0, profile.orange)
      near(after.总伤 - before.总伤, previousExtraDamage * 0.2, 'total damage increase')
      const previousShare = previousExtraDamage / before.总伤
      const totalGain = after.秒伤 / before.秒伤 - 1
      near(totalGain, previousShare * 0.2, 'total DPS increase')
      records.push({
        scenario,
        weapon: profile.orange ? '橙武' : '紫武',
        cycle: profile.name,
        before_dps: before.秒伤,
        after_dps: after.秒伤,
        previous_extra_damage_share_percent: previousShare * 100,
        total_gain_percent: totalGain * 100,
      })
    }
  }
  const catalogue = data.技能系数.find((skill) => skill.技能名称 === '玉山揽云')
  near(catalogue.基础伤害_基础值, 31, 'catalogue fixed damage')
  near(catalogue.技能伤害系数, 1026, 'catalogue attack coefficient')
  near(catalogue.武器伤害系数, 1, 'catalogue weapon coefficient')
  const damageGain = catalogue.技能增益列表.find((gain) => gain.增益名称 === '玉山揽云伤害提高')
  assert.equal(damageGain.增益启用, true)
  assert.equal(damageGain.增益类型, '全局启用')
  assert.deepEqual(damageGain.增益集合, [{ 属性: 'atSkillDamageCof', 值: 0.2 }])
  near(0.066 * 0.2 * 100, 1.32, '6.6% share gives 1.32% total gain')
  console.log(JSON.stringify({ date: '2026-12-28', status: 'passed', cases: records }, null, 2))
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
