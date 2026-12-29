// The ver1.5 workbook retains the ver1.4 head, shoe and pouch changes.
require('./register.cjs')
const assert = require('assert/strict')
const X = require('xlsx')
const book = X.readFile('藏剑配装计算器苍生铸世测试版ver1.5(202611191930).xlsx')
const effects = require('../../src/数据/装备/装备增益数据/装备特效数据').default
const recalc = require('../../src/功能模块/基础设置/属性录入/配装器/工具函数/根据装备信息获取基础属性').default
const { 秒伤计算 } = require('../../src/计算模块/计算函数')

async function run() {
  const data = await require('../../src/数据/数据工具/获取当前数据').初始化心法数据('问水诀')
  const base = require('./reference-state.cjs').createReferenceState()
  const gear = (slot, id, gains = base.装备信息.装备增益) => recalc({
    ...base.装备信息,
    装备增益: gains,
    装备列表: base.装备信息.装备列表.map(x => x.装备部位 === slot ? { ...x, id } : x),
  })
  const result = equipment => 秒伤计算({ 是否郭氏计算: false })(() => {}, () => ({ data: {
    ...base, 装备信息: equipment, 当前输出计算目标名称: '54级木桩', 网络延迟: 1,
    增益启用: false, 增益数据: { 阵眼: '', 小吃: [], 团队增益: [] },
    自定义循环列表: [], 团队增益轴: {}, 特殊配置: {},
  } }))
  const library = book.Sheets.装备库
  // Check every 1280 head/shoe variant against the explicit 特效 marker in Excel.
  for (const slot of ['帽子', '鞋子']) {
    for (let r = 2; r <= 2036; r++) {
      if (library['A' + r]?.v !== slot || library['D' + r]?.v !== 1280 ||
          !/^无观(冠|鞋)/.test(library['C' + r]?.v)) continue
      const id = Number(library['B' + r].v.split('_')[1])
      const definition = data.装备数据[slot].find(x => x.id === id)
      assert.ok(definition, `missing ${slot} ${id}`)
      const special = library['E' + r].v.includes('特效')
      assert.equal(!!definition.装备特效, special)
      const clean = gear(slot, id)
      const stale = gear(slot, id, {
        ...base.装备信息.装备增益, 特效_38934: 10, 特效_38939: 10, 特效_38944: 10,
      })
      assert.deepEqual(stale.装备增益, clean.装备增益, `stale effect ${slot} ${id}`)
      assert.equal(result(stale).秒伤, result(clean).秒伤)
      const active = ['特效_38934', '特效_38939', '特效_38944'].filter(k => clean.装备增益[k])
      assert.equal(active.length, Number(special))
      if (special) assert.equal(clean.装备增益[definition.装备特效], 10)
      console.log(slot, id, special ? '特效正常' : '无额外特效', result(clean).秒伤)
    }
  }
  for (const [level, cell] of [[9, 'L104'], [10, 'L105'], [13, 'L107'], [14, 'L108']]) {
    const expected = book.Sheets.附魔库[cell].v
    assert.equal(effects.特效_38950.触发技能.技能[level].真实伤害, expected)
    assert.equal(effects.特效_38950.描述.数值.数值_1[level], expected)
  }
  for (const definition of data.装备数据.暗器.filter(x => x.装备名称 === '无观囊·外·荒' && [1195, 1280].includes(x.装备品级))) {
    const equipment = gear('暗器', definition.id)
    const actual = result(equipment)
    const damageRows = actual.计算结果技能列表.filter(x => x.统计名称 === '无观·荒')
    if (definition.装备特效 === '特效_38950') {
      const level = Number(definition.特效等级)
      assert.equal(equipment.装备增益.特效_38950, level)
      assert.equal(damageRows.length, 1)
      const row = damageRows[0]
      const expected = effects.特效_38950.触发技能.技能[level].真实伤害
      // 54级木桩对50级角色减伤20%；恒定伤害不吃非侠、会心和无双。
      assert.ok(Math.abs(row.技能总输出 / row.技能数量 - expected * 0.8) < 1e-7,
        JSON.stringify({ expected, row }))
      assert.ok(Math.abs(row.技能数量 - Math.floor(actual.秒伤计算时间 + 1) / (10 + 240 / 407)) < 1e-10)
    } else assert.equal(damageRows.length, 0)
    console.log('暗器', definition.id, definition.装备品级, definition.特效等级, actual.秒伤)
  }
  // Direct attribute input still supports explicitly selected effects.
  const manual = recalc({ ...base.装备信息, 装备列表: [], 装备增益: { 特效_38934: 10 } })
  assert.equal(manual.装备增益.特效_38934, 10)
}
run().catch(e => { console.error(e); process.exitCode = 1 })
