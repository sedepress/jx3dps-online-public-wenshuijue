require('./register.cjs')
const assert = require('assert/strict')
const { WorkbookEngine, sourceWorkbook } = require('./reference/calculation')
const { 获取技能统计数据 } = require('../../src/功能模块/计算结果/结果统计/util')
const hasteDelta = Number(process.env.WSJ_TEST_HASTE_DELTA || 0)
const delay = Number(process.env.WSJ_TEST_DELAY ?? 1)
const cached = require('xlsx').readFile(
  require('path').resolve(__dirname, '../../outputs/wps-validation-20261106/01-紫武.xlsx'),
).Sheets['伤害与收益计算']

async function run() {
  const { 初始化心法数据 } = require('../../src/数据/数据工具/获取当前数据')
  const data = await 初始化心法数据('问水诀')
  const { createReferenceState, useHistoricalCoefficients } = require('./reference-state.cjs')
  useHistoricalCoefficients(data)
  const base = createReferenceState()
  const recalc =
    require('../../src/功能模块/基础设置/属性录入/配装器/工具函数/根据装备信息获取基础属性').default
  const { 秒伤计算 } = require('../../src/计算模块/计算函数')
  for (const [kind, id, sourceName] of [
    ['紫武', 47532, '冥关孤渡·烬铸重剑(1110破无)'],
    ['橙武', 47813, '京江北誓(1110大橙武)'],
  ]) {
    const equipment = recalc({
      ...base.装备信息,
      装备列表: base.装备信息.装备列表.map((x) => (x.装备部位 === '武器' ? { ...x, id } : x)),
    })
    equipment.装备基础属性.加速等级 += hasteDelta
    for (const cycle of data.计算循环) {
      const state = {
        ...base,
        装备信息: equipment,
        当前计算循环名称: cycle.名称,
        当前奇穴信息: cycle.奇穴,
        当前输出计算目标名称: '54级木桩',
        网络延迟: delay,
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
      if (
        kind === '橙武' &&
        !require('../../src/心法模块/心法/问水诀/循环支持').支持橙武循环(cycle.名称)
      ) {
        const ref = new WorkbookEngine(sourceWorkbook, {
          '配装计算器!C26': sourceName,
          '配装计算器!N23': cycle.名称,
          '配装计算器!V32': hasteDelta,
          '配装计算器!K29': [0, 30, 60, 90, 120][delay],
        })
        assert.throws(() => ref.cell('技能数计算', 'AX1'), /#N\/A MATCH/)
        assert.equal(result.秒伤, 0)
        console.log('No orange profile in Excel:', cycle.名称)
        continue
      }
      assert.ok(result.秒伤 > 0, `${kind} ${cycle.名称}: missing result`)
      const chart = 获取技能统计数据(result, true)
      const ref = new WorkbookEngine(sourceWorkbook, {
        '配装计算器!C26': sourceName,
        '配装计算器!N23': cycle.名称,
        '配装计算器!V32': hasteDelta,
        '配装计算器!K29': [0, 30, 60, 90, 120][delay],
      })
      const expected = []
      for (let r = 10; r <= 100; r++) {
        const name = ref.cell('伤害与收益计算', 'BB' + r)
        if (!name) continue
        const share = ref.cell('伤害与收益计算', 'BC' + r)
        if (!(share > 0)) continue
        expected.push([name, ref.cell('伤害与收益计算', 'BE' + r)])
      }
      const got = new Map(chart.map((x) => [x.显示名称 || x.统计名称 || x.技能名称, x.技能数量]))
      if (
        kind === '紫武' &&
        cycle.名称 === base.当前计算循环名称 &&
        hasteDelta === 0 &&
        delay === 1
      ) {
        for (let r = 10; r <= 100; r++)
          if (cached['BC' + r]?.v > 0)
            assert.ok(
              Math.abs(got.get(cached['BB' + r].v) - cached['BE' + r].v) < 1e-8,
              'WPS cached skill count',
            )
        console.log('WPS display counts agree; 云飞玉皇 =', got.get('云飞玉皇'))
      }
      const referenceDps = ref.cell('伤害与收益计算', 'AD8')
      console.log(kind, cycle.名称, 'DPS', result.秒伤, referenceDps)
      if(Math.abs(result.秒伤-referenceDps)>1e-8) for(const row of result.计算结果技能列表){
        const n=Number(row.技能等级),want=ref.cell('伤害与收益计算','AB'+n)*ref.cell('伤害与收益计算','AC'+n)
        if(Math.abs(row.技能总输出-want)>1e-7) console.log('ROW DIFF',n,row.技能名称,row.技能数量,ref.cell('伤害与收益计算','AC'+n),row.技能总输出,want)
      }
      assert.ok(
        Math.abs(result.秒伤 - referenceDps) < 1e-8,
        `${kind} ${cycle.名称}: DPS differs from Excel`,
      )
      console.log('aligned skill groups', got.size)
      for (const [name, count] of expected)
        assert.ok(
          Math.abs((got.get(name) ?? NaN) - count) < 1e-8,
          `${kind} ${cycle.名称} ${name}: ${got.get(name)} != Excel ${count}`,
        )
      assert.equal(got.size, expected.length, `${kind} ${cycle.名称}: group count`)
      assert.ok(Math.abs(chart.reduce((s, x) => s + x.技能总输出, 0) - result.总伤) < 1e-6)
      if (kind === '紫武') assert.equal(got.has('玉山揽云'), false)
    }
  }
  console.log('Purple and orange Excel skill-count comparisons passed')
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
