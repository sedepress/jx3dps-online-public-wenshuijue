const assert = require('node:assert/strict')
require('./register.cjs')
;(async () => {
  const d = await require('../../src/数据/数据工具/获取当前数据').初始化心法数据('问水诀')
  const b = require('../../src/角色/状态').创建默认角色状态()

  const cases = [
    {
      轻剑方案: '夜鸣',
      expected: 67567,
      ids: [
        114857, 112348, 112252, 112502, 112520, 112284, 49998, 49919, 49948, 50016, 47983, 46665,
      ],
      enchants: [
        '攻击+72',
        '无双+22',
        '无双+22',
        '破防+72',
        '会心+72',
        '攻击+39',
        '',
        '',
        '身法+72',
        '攻击+90',
        '加速+90',
        '攻击+72',
      ],
    },
    {
      轻剑方案: '名清',
      expected: 64158,
      ids: [
        112787, 112348, 112461, 112489, 112521, 112284, 51434, 51368, 50016, 49938, 47969, 46665,
      ],
      enchants: [
        '攻击+72',
        '无双+22',
        '无双+22',
        '会心+72',
        '会心+72',
        '攻击+72',
        '',
        '',
        '身法+126',
        '身法+126',
        '加速+72',
        '攻击+72',
      ],
    },
  ]
  for (const { 轻剑方案, expected, ids, enchants } of cases) {
    const newer = 轻剑方案 === '名清'
    const 装备列表 = b.装备信息.装备列表.map((x, i) => {
      const t = d.装备数据[x.装备部位].find((y) => y.id === ids[i])
      const 附魔 = d.附魔.find(
        (y) => y.附魔支持部位.includes(x.装备部位) && y.附魔效果简写 === enchants[i],
      )?.id
      if (enchants[i]) assert.ok(附魔, enchants[i])
      return {
        ...x,
        id: t.id,
        当前精炼等级: newer && i === 7 ? 8 : 6,
        附魔,
        镶嵌孔数组: t.镶嵌孔数组?.map((y) => ({
          ...y,
          镶嵌宝石等级: newer && i !== 1 && i !== 11 ? 7 : 8,
        })),
      }
    })
    const e =
      require('../../src/功能模块/基础设置/属性录入/配装器/工具函数/根据装备信息获取基础属性').default(
        {
          ...b.装备信息,
          轻剑方案,
          装备列表,
          五彩石: '彩·急速·无双·锐刃(陆)',
          装备增益: {
            大附魔_伤帽: 2,
            大附魔_伤衣: 2,
            大附魔_伤腰: 2,
            大附魔_伤腕: newer ? 0 : 2,
            大附魔_伤鞋: 2,
          },
        },
      )
    const c = d.计算循环.find((x) => x.名称 === '叠锋意截锋2+2循环')
    const {
      装备信息转表单值,
    } = require('../../src/功能模块/基础设置/属性录入/配装器/工具函数/装备表单转换')
    const fromForm =
      require('../../src/功能模块/基础设置/属性录入/配装器/工具函数/根据表单选项获取装备信息').default
    const restored = fromForm(装备信息转表单值(e))
    assert.equal(restored.轻剑方案, 轻剑方案)
    assert.equal(restored.装备基础属性.装分, newer ? 23935 : 24345)
    const full = {
      ...b,
      装备信息: restored,
      当前计算循环名称: c.名称,
      当前奇穴信息: c.奇穴,
      当前秘籍信息: c.秘籍,
      当前输出计算目标名称: '54级木桩',
      网络延迟: 1,
      增益启用: false,
      自定义循环列表: [],
      团队增益轴: {},
      特殊配置: {},
    }
    const calculate = (changes = {}) =>
      require('../../src/计算模块/计算函数').秒伤计算({ 是否郭氏计算: false })(
        () => {},
        () => ({ data: { ...full, ...changes } }),
      )

    const r = calculate()
    const near = (actual, target) =>
      assert.ok(Math.abs(actual - target) < 1e-6, actual + ' != ' + target)
    near(r.秒伤, newer ? 64157.680118745164 : 67566.6573800571)
    // v1.8 的同一组增益套用两套配装，比较伤害与收益计算 AD8 的未取整值。
    const preset = d.默认数据.增益快捷设置数据.find((x) => x.快捷名称 === 'Excel v1.8')
    const enabled = { 增益启用: true, 增益数据: preset }
    const buffed = calculate(enabled)
    near(buffed.秒伤, newer ? 120625.78714616182 : 123768.27255522704)
    near(
      calculate({ 增益启用: true, 增益数据: { 阵眼: '凌雪阵', 团队增益: [], 小吃: [] } }).秒伤,
      newer ? 73591.48539891544 : 76389.82624411798,
    )
    const procs = buffed.计算结果技能列表.filter((x) =>
      ['逐云含蕊', '逐云寒蕊'].includes(x.技能名称),
    )
    assert.equal(procs.length, 1)
    assert.equal(procs[0].技能数量, 60)
    assert.ok(procs[0].技能总输出 > 0)
    near(calculate({ ...enabled, 增益启用: false }).秒伤, r.秒伤)
    if (!newer) {
      // v1.5 的额外属性 AK110 使用后来修正的每层 3 点无双。
      const old = d.默认数据.增益快捷设置数据.find((x) => x.快捷名称.startsWith('Excel v1.5'))
      near(calculate({ 增益启用: true, 增益数据: old }).秒伤, 104520.50286600014)
    }
    console.log(轻剑方案, 'v1.8 buffs', buffed.秒伤)
    const contribution = (name) =>
      r.计算结果技能列表
        .filter((row) => row.统计名称 === name)
        .reduce((sum, row) => sum + row.技能总输出, 0) / r.秒伤计算时间
    near(contribution('巽'), newer ? 0 : 3488.86786175)
    if (!newer) {
      near(calculate({ 装备信息: { ...restored, 轻剑方案: '自动' } }).秒伤, r.秒伤)
      near(contribution('昆吾·弦刃'), 997.60086506)
      near(contribution('刃凌'), 982.50257299)
    }
    for (const cycle of d.计算循环)
      for (const delay of [0, 1, 2, 3, 4]) {
        const result = calculate({
          当前计算循环名称: cycle.名称,
          当前奇穴信息: cycle.奇穴,
          网络延迟: delay,
        })
        assert.ok(result.秒伤 > 0, [轻剑方案, cycle.名称, delay].join(' '))
      }
    console.log(轻剑方案, r.秒伤, expected)
    assert.equal(Math.round(r.秒伤), expected)
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
