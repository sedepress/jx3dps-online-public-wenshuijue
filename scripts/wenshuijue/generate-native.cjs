// Generate standard module metadata from the reference workbook, without editing it.
const { WorkbookEngine, model } = require('./verify.cjs')
const fs = require('fs')
const path = require('path')
const e = new WorkbookEngine(model)
const value = (sheet, a) => e.cell(sheet, a)
const rowAttributes = (r) =>
  Object.fromEntries(
    Object.entries({
      体质: 'E',
      身法: 'M',
      力道: 'P',
      基础攻击: 'S',
      会心等级: 'W',
      会心效果等级: 'Z',
      破防等级: 'AC',
      全能等级: 'AG',
      破招值: 'AH',
      无双等级: 'AK',
      加速等级: 'AP',
      武器伤害_最小值: 'AU',
      武器伤害_最大值: 'AV',
      基础气血上限: 'G',
      额外气血上限: 'J',
    }).map(([k, c]) => [k, value('基础面板属性', c + r)]),
  )
const source = model.cells.配装计算器
const attr = {
  体质: 'atVitalityBase',
  力道: 'atStrengthBase',
  身法: 'atAgilityBase',
  攻击: 'atPhysicsAttackPowerBase',
  会心: 'atPhysicsCriticalStrike',
  会效: 'atPhysicsCriticalDamagePowerBase',
  破防: 'atPhysicsOvercomeBase',
  破招: 'atSurplusValueBase',
  无双: 'atStrainBase',
  全能: 'atPVXAllRound',
  加速: 'atHasteBase',
}
const slots = [
  ['帽子', 'C2', 'C3', 'E4', ['C4', 'C5']],
  ['衣服', 'C7', 'C8', 'E9', ['C9', 'C10']],
  ['腰带', 'C12', 'C13', 'E14', ['C14', 'C15']],
  ['护腕', 'I2', 'I3', 'K4', ['I4', 'I5']],
  ['下装', 'I7', 'I8', 'K9', ['I9', 'I10']],
  ['鞋子', 'I12', 'I13', 'K14', ['I14', 'I15']],
  ['项链', 'C17', 'C18', 'E19', ['C19']],
  ['腰坠', 'C21', 'C22', 'E23', ['C23']],
  ['戒指', 'I17', 'I18', 'K19', []],
  ['戒指', 'I21', 'I22', 'K23', []],
  ['暗器', 'I25', 'I26', 'K27', ['I27']],
  ['武器', 'C26', 'C27', 'E28', ['C29', 'C31', 'C33']],
]
const equipment = slots.map(([slot, a, refine, enchant, gems], i) => {
  let r = 2
  while (model.cells.装备库['E' + r] !== source[a]) r++
  return {
    id: Number(model.cells.装备库['B' + r].split('_')[1]),
    装备部位: slot,
    装备部位索引: '_' + (i + 1),
    当前精炼等级: source[refine],
    镶嵌孔数组: gems.map((g) => ({
      镶嵌类型:
        attr[
          value('配装计算器', g.replace(/^[CI]/, g[0] === 'C' ? 'B' : 'H'))
            .replace(/^重剑:/, '')
            .slice(0, 2)
        ],
      镶嵌宝石等级: Number((source[g] || source['C' + (Number(g.slice(1)) - 1)]).slice(0, 1)),
    })),
    sourceAddress: a,
    sourceEnchant: source[enchant],
  }
})
const secretNames = {
  云飞: '云飞玉皇',
  夕照: '夕照雷峰',
  听雷: '听雷',
  风来: '风来吴山',
  平湖: '平湖断月',
  黄龙: '黄龙吐翠',
  鹤归: '鹤归孤山',
}
const secrets = Array.from({ length: 37 }, (_, i) => i + 3).map((r) => {
  const label = model.cells.技能数据库['N' + r]
  return {
    row: r,
    skill: secretNames[label.slice(0, 2)],
    label: selectedLabel(label),
    selected: model.cells.技能数据库['P' + r],
  }
})
function selectedLabel(s) {
  return s.slice(2) || s
}
const skills = []
for (let r = 3; r <= 80; r++) {
  const name = model.cells.技能数据库['B' + r]
  if (!name) continue
  skills.push({
    技能名称: name,
    基础伤害_基础值: value('技能数据库', 'E' + r) || 0,
    技能伤害系数: (value('技能数据库', 'I' + r) * 8992) / 100,
    武器伤害系数: value('技能数据库', 'J' + r) || 0,
    技能增益列表: [],
  })
}
for (const name of Object.values(secretNames)) {
  const s = skills.find((s) => s.技能名称 === name) || { 技能名称: name, 技能增益列表: [] }
  s.技能增益列表 = secrets
    .filter((x) => x.skill === name)
    .map((x) => ({ 增益名称: x.label, 增益所在位置: '秘籍', 增益类型: '全局启用', 增益集合: [] }))
  if (!skills.includes(s)) skills.push(s)
}
const talentAddresses = ['N12', 'N13', 'N14', 'N15', 'N16', 'N17', 'N18', 'N19', 'N20']
const cycles = Array.from({ length: 5 }, (_, i) => i + 30).map((r) => {
  const name = model.cells.技能数据库['AB' + r]
  const engine = new WorkbookEngine(model, { '配装计算器!N23': name })
  return {
    名称: name,
    标题: name,
    类型: '默认',
    提供者: '藏剑配装计算器苍生铸世测试版',
    备注: '按参考表期望伤害计算。配装器武器为重剑，轻剑沿用参考表的寻踪觅宝·玉岫剑及其镶嵌。',
    奇穴: talentAddresses.map((a) => engine.cell('配装计算器', a)),
    循环详情: [0, 1, 2, 3, 4].map((delay) => ({
      循环加速值范围: [0, 1000000],
      循环延迟要求: delay,
      战斗时间: 217,
      技能详情: [{ 技能名称: '云飞玉皇', 技能数量: 1 }],
    })),
  }
})
const supplements = {}
for (const id of [111629, 51458]) {
  let r = 2
  while (Number(String(model.cells.装备库['B' + r]).split('_')[1]) !== id) r++
  const c = model.cells.装备库,
    slot = c['A' + r]
  const item = {
    id,
    uid: id,
    装备名称: c['C' + r],
    所属门派: '通用',
    装备主属性: '身法',
    装备品级: c['D' + r],
    最大精炼等级: c['U' + r],
    装备类型: String(c['E' + r]).includes('精简') ? '副本精简' : '普通',
    装备增益: ['F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P']
      .map((col) => ({ 属性: attr[c[col + '1']], 值: c[col + r] || 0 }))
      .filter((x) => x.值 && x.属性),
    镶嵌孔数组: ['W', 'X', 'Y']
      .map((col) => c[col + r])
      .filter(Boolean)
      .map((x) => ({ 镶嵌类型: attr[x.slice(0, 2)] })),
  }
  ;(supplements[slot] ||= []).push(item)
}
fs.writeFileSync(
  path.resolve(__dirname, '../../src/心法模块/心法/问水诀/native-data.json'),
  JSON.stringify(
    {
      slots,
      equipment,
      supplements,
      secrets,
      skills,
      cycles,
      light: rowAttributes(2),
      heavy: rowAttributes(3),
      score: value('配装计算器', 'G19'),
    },
    null,
    2,
  ),
)
