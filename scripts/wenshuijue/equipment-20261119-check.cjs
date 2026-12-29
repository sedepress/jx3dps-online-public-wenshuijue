require('./register.cjs')
const assert = require('node:assert/strict')
const X = require('xlsx')
const { 初始化心法数据 } = require('../../src/数据/数据工具/获取当前数据')
const { 获取数据默认值 } = require('../../src/工具函数/init')
const { 秒伤计算 } = require('../../src/计算模块/计算函数')
const { 获取装备增益 } = require('../../src/计算模块/统一工具函数/增益计算函数')
const recalc =
  require('../../src/功能模块/基础设置/属性录入/配装器/工具函数/根据装备信息获取基础属性').default
const {
  获取装备特效展示信息,
} = require('../../src/功能模块/基础设置/属性录入/配装器/工具函数/获取装备特效展示信息')

const workbook = X.readFile('藏剑配装计算器苍生铸世测试版ver1.5(202611191930).xlsx')
const library = workbook.Sheets.装备库
const value = (sheet, cell) => sheet[cell]?.v
const strain = (stats) =>
  stats.filter((x) => x.属性 === 'atStrainBase').reduce((sum, x) => sum + x.值, 0)

async function run() {
  const data = await 初始化心法数据('问水诀')
  const base = 获取数据默认值()
  const rowFor = (item) => {
    for (let row = 2; row <= X.utils.decode_range(library['!ref']).e.r + 1; row++) {
      if (
        Number(
          value(library, 'B' + row)
            ?.split('_')
            .at(-1),
        ) === item.id &&
        value(library, 'C' + row) === item.装备名称 &&
        value(library, 'D' + row) === item.装备品级
      )
        return row
    }
  }
  const weapon = (id) => data.装备数据.武器.find((x) => x.id === id)
  const purple = [45912, 46008, 46494, 47532, 47918, 46722, 46800, 46761]
  for (const id of purple) {
    const item = weapon(id)
    const row = rowFor(item)
    assert.ok(row, item.装备名称)
    assert.equal(strain(item.装备增益), value(library, 'N' + row))
  }
  for (const id of [51350, 51356, 51362, 51368]) {
    const item = data.装备数据.腰坠.find((x) => x.id === id)
    const row = rowFor(item)
    assert.ok(row, item.装备名称)
    assert.equal(strain(item.装备增益), value(library, 'N' + row))
  }

  const equip = (id, previousGains = {}) =>
    recalc({
      ...base.装备信息,
      装备列表: [{ id, 装备部位: '武器', 当前精炼等级: 6, 镶嵌孔数组: [] }],
      五彩石: '',
      装备增益: previousGains,
    })
  const runDps = (装备信息) =>
    秒伤计算({ 是否郭氏计算: false })(
      () => {},
      () => ({ data: { ...base, 装备信息 } }),
    )
  const effects = workbook.Sheets.额外属性
  const tiers = [
    [
      '大橙武特效',
      [
        [45684, 146],
        [47747, 132],
        [47780, 133],
        [47813, 134],
        [47846, 135],
        [47879, 136],
      ],
    ],
    [
      '武器无双特效',
      [
        [45873, 131],
        [46227, 137],
        [46188, 137],
        [47659, 138],
        [47716, 139],
      ],
    ],
  ]
  for (const [key, pairs] of tiers) {
    for (const [id, row] of pairs) {
      const item = weapon(id)
      const expected = value(effects, 'AK' + row)
      const equipment = equip(id, { 大橙武特效: 22, 武器无双特效: 29 })
      assert.equal(equipment.装备增益[key], Number(item.特效等级))
      assert.equal(strain(获取装备增益(equipment, [])), expected, item.装备名称)
      assert.ok(
        获取装备特效展示信息(item.装备特效, item.装备品级, item.特效等级).includes(
          String(expected),
        ),
      )

      const result = runDps(equipment)
      const withoutEffect = runDps({ ...equipment, 装备增益: {} })
      assert.ok(result.秒伤 > withoutEffect.秒伤, item.装备名称)
      assert.equal(
        result.计算结果技能列表.some((x) => x.技能名称 === '玉山揽云'),
        key === '大橙武特效',
      )
    }
  }

  const ordinary = equip(45912, { 大橙武特效: 22, 武器无双特效: 29 })
  assert.equal(ordinary.装备增益.大橙武特效, undefined)
  assert.equal(ordinary.装备增益.武器无双特效, undefined)
  assert.equal(ordinary.装备基础属性.无双等级, Math.round(value(library, 'N551') * 1.075))
  const prepared = data.准备计算({ ...base, 装备信息: ordinary }, {})
  const light = Object.values(prepared.技能数据映射.get('听雷-轻').技能等级数据)[0]
  assert.ok(
    Math.abs(
      light.期望计算参数.最终人物属性.无双等级 - Math.round(value(library, 'N288') * 1.075),
    ) < 1e-5,
  )
  console.log(
    'Verified ver1.5 base stats, fixed light sword, all combat tiers, DPS and weapon switching',
  )
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
