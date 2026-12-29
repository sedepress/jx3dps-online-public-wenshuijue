import type { 数据模块类型 } from '@/store/data'
import type { CurrentDpsFunctionProps } from '@/计算模块/计算函数'
import type { 当前计算结果类型 } from '@/@types/输出'
import type { 角色基础属性类型 } from '@/@types/角色'
import 获取当前数据 from '@/数据/数据工具/获取当前数据'
import { 获取计算目标信息 } from '@/计算模块/统一工具函数/工具函数'
import { 根据增益选项获取增益集合, 获取装备增益 } from '@/计算模块/统一工具函数/增益计算函数'
import { 计算增益加成后最终计算属性 } from '@/计算模块/统一工具函数/计算增益加成后最终计算属性'
import 根据装备信息获取基础属性 from '@/功能模块/基础设置/属性录入/配装器/工具函数/根据装备信息获取基础属性'
import { sourceWorkbook as book, WorkbookEngine } from './calculation'
import metadata from '../../../src/心法模块/心法/问水诀/native-data.json'
import { 获取Excel统计名称 } from './技能统计'
import { 支持橙武循环 } from '../../../src/心法模块/心法/问水诀/循环支持'

const fields: Record<string, string> = {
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
}
const talentCells = ['N12', 'N13', 'N14', 'N15', 'N16', 'N17', 'N18', 'N19', 'N20']
const reference = new WorkbookEngine(book)
const lightWeapon = Object.fromEntries(
  Object.entries(fields).map(([key, c]) => [
    key,
    reference
      .values(`${c}47:${c}51`, '基础面板属性')
      .reduce((s, v) => s + (typeof v === 'number' ? v : 0), 0),
  ]),
)
const empty = (): 当前计算结果类型 => ({ 总伤: 0, 秒伤: 0, 秒伤计算时间: 0, 计算结果技能列表: [] })
const cache = new Map<string, 当前计算结果类型>()
let previousCalculation: WorkbookEngine | undefined
const equipmentNames = new Map<string, string>()
for (let r = 2; r <= book.bounds['装备库'][0]; r++) {
  const source = book.cells['装备库']
  const id = String(source[`B${r}`] || '').split('_')[1]
  equipmentNames.set(`${source[`A${r}`]}:${id}`, source[`E${r}`])
}

/** Standard calculator state → the reference workbook's finite-duration formulas. */
export function 问水诀秒伤计算(
  state: 数据模块类型,
  props: CurrentDpsFunctionProps,
): 当前计算结果类型 {
  const equipment = { ...state.装备信息, ...props.更新装备信息 }
  const cycle = props.更新计算循环名称 || state.当前计算循环名称 || metadata.cycles[0].名称
  const talents = props.更新奇穴数据 ?? state.当前奇穴信息
  const secrets = props.更新秘籍信息 ?? state.当前秘籍信息
  const enabled = props.更新增益启用 ?? state.增益启用
  const buffs = { ...state.增益数据, ...props.更新增益数据 }
  const delay = props.更新网络延迟 ?? state.网络延迟
  const cacheKey = JSON.stringify([
    equipment,
    cycle,
    talents,
    secrets,
    enabled,
    buffs,
    delay,
    state.当前输出计算目标名称,
    props.是否郭氏计算,
    props.更新计算时间,
  ])
  const previous = cache.get(cacheKey)
  if (previous) return previous
  if (!equipment.装备基础属性?.基础攻击 || !metadata.cycles.some((x) => x.名称 === cycle))
    return empty()
  const inputs: Record<string, any> = {
    '配装计算器!N23': cycle,
    '配装计算器!R3': '不计算增益',
    '配装计算器!K29': [0, 30, 60, 90, 120][delay] ?? 30,
    '伤害与收益计算!F5': 获取计算目标信息(state.当前输出计算目标名称).防御点数,
    '伤害与收益计算!F6': 获取计算目标信息(state.当前输出计算目标名称).等级,
  }
  if (props.更新计算时间) inputs['配装计算器!K30'] = `${props.更新计算时间}s`
  if (talents)
    talentCells.forEach((a, i) => {
      inputs[`配装计算器!${a}`] = talents[i] || ''
    })
  metadata.secrets.forEach((s) => {
    inputs[`技能数据库!P${s.row}`] = !!secrets?.[s.skill]?.includes(s.label)
  })
  metadata.slots.forEach((slot, i) => {
    const selected =
      equipment.装备列表?.find((x) => x.装备部位索引 === `_${i + 1}`) ||
      equipment.装备列表?.filter((x) => x.装备部位 === slot[0])[slot[1] === 'I21' ? 1 : 0]
    const sourceSlot = slot[0] === '武器' ? '重剑' : slot[0]
    inputs[`配装计算器!${slot[1]}`] = selected
      ? equipmentNames.get(`${sourceSlot}:${selected.id}`) || '无'
      : '无'
  })

  // The common equipment editor owns the heavy sword. Keep the reference light
  // sword explicit in cycle notes; armor/jewel/stat changes propagate to both.
  const raw = equipment.装备基础属性
  const weapon = equipment.装备列表?.find((x) => x.装备部位 === '武器')
  let light = { ...raw }
  if (weapon) {
    const without = 根据装备信息获取基础属性({
      ...equipment,
      装备列表: equipment.装备列表.filter((x) => x !== weapon),
    }).装备基础属性
    const withGear = 根据装备信息获取基础属性(equipment).装备基础属性
    Object.keys(fields).forEach((k) => {
      light[k] = (raw[k] || 0) - (withGear[k] || 0) + (without[k] || 0) + (lightWeapon[k] || 0)
    })
  } else {
    Object.keys(fields).forEach((k) => {
      light[k] = (raw[k] || 0) + (metadata.light[k] || 0) - (metadata.heavy[k] || 0)
    })
  }
  for (const [i, panel] of [light, raw].entries())
    for (const [key, c] of Object.entries(fields))
      inputs[`基础面板属性!${c}${i + 2}`] = panel[key] || 0
  // Native editor controls the equipment effects; do not retain reference-only
  // procs after a user removes or changes that equipment.
  const effects = equipment.装备增益 || {}
  const actualWeapon = 获取当前数据().装备数据?.武器?.find((x) => x.id === weapon?.id)
  const largeOrange = actualWeapon ? actualWeapon.装备特效 === '大橙武特效' : !!effects.大橙武特效
  const smallOrange = actualWeapon
    ? actualWeapon.装备特效 === '小橙武特效' || actualWeapon.装备特效 === '小橙武特效_会心'
    : !!effects.小橙武特效
  if (largeOrange && !支持橙武循环(cycle)) return empty()
  for (const [field, effect] of Object.entries({
    E5: '大附魔_伤帽',
    E10: '大附魔_伤衣',
    E15: '大附魔_伤腰',
    K5: '大附魔_伤腕',
    K15: '大附魔_伤鞋',
  }))
    inputs[`配装计算器!${field}`] = effects[effect]
      ? book.cells['配装计算器'][field] === '无'
        ? '定血尘石'
        : book.cells['配装计算器'][field]
      : '无'
  // The cycle selector and proc counts must agree on the equipped weapon.
  // AR11 otherwise falls back to a sheet name lookup that can miss native IDs.
  inputs['技能数计算!AR11'] = largeOrange ? 1 : 0
  inputs['技能数据库!O66'] = largeOrange ? 1 : 0
  inputs['技能数据库!O64'] = smallOrange ? 1 : 0
  if (actualWeapon) inputs['装备选择!BJ14'] = actualWeapon.装备品级
  inputs['技能数据库!O67'] = effects.套装技能 ? 1 : 0
  inputs['附魔库!Q107'] = 0 // wind stat bonus is supplied by the common effect data below

  const target = 获取计算目标信息(state.当前输出计算目标名称)
  // The workbook already includes its listed orange weapon's passive strain.
  // Applying the public weapon bonus again would count it twice.
  const equipmentForBonuses =
    largeOrange && String(inputs['配装计算器!C26']).includes('大橙武')
      ? { ...equipment, 装备增益: { ...effects, 大橙武特效: 0 } }
      : equipment
  const bonuses = 获取装备增益(equipmentForBonuses, []).concat(
    enabled ? 根据增益选项获取增益集合(buffs) : [],
  )
  // This preparatory engine observes incremental input overrides below, so its
  // ranges must stay live. The final engine receives fixed inputs and can memoize.
  const baseline = new WorkbookEngine(book, inputs, false)
  for (const [i, panel] of [light, raw].entries()) {
    const r = i + 7
    const final = 计算增益加成后最终计算属性({
      装备基础属性: panel,
      增益集合: bonuses,
      当前目标: target,
    })
    for (const [key, c] of Object.entries(fields))
      inputs[`额外属性!${c}${r}`] =
        baseline.cell('额外属性', `${c}${r}`) + (final.最终人物属性[key] || 0) - (panel[key] || 0)
    const modifiers: Record<string, number> = {
      F: final.气血加成.郭氏体质,
      H: final.气血加成.郭氏基础气血上限,
      K: final.气血加成.郭氏最终气血上限,
      N: final.郭氏身法,
      Q: final.郭氏力道,
      T: final.郭氏基础攻击,
      AD: final.郭氏破防等级,
      AL: final.郭氏无双,
      AW: final.郭氏武器伤害,
      AA: final.郭氏额外会效果值,
      AN: final.郭氏额外无双等级,
      X: final.额外会心率,
      BC: final.郭氏无视防御 + final.郭氏属性无视防御,
    }
    for (const [c, v] of Object.entries(modifiers))
      inputs[`额外属性!${c}${r}`] = baseline.cell('额外属性', `${c}${r}`) + v
    inputs[`额外属性!AZ${r}`] =
      baseline.cell('额外属性', `AZ${r}`) + (final.技能增伤.通用增伤 - 1) * 1024
    inputs[`额外属性!BA${r}`] =
      baseline.cell('额外属性', `BA${r}`) + (final.技能增伤.易伤增伤 - 1) * 1024
    inputs['伤害与收益计算!F5'] = final.计算目标.防御点数
  }
  const engine = previousCalculation
    ? previousCalculation.fork(inputs)
    : new WorkbookEngine(book, inputs)
  let total: number
  try {
    total = engine.cell('伤害与收益计算', 'AD7')
  } catch (error) {
    console.error('问水诀参考公式计算失败', error)
    return empty()
  }
  const duration = Math.max(
    ...engine.values('A2:A515', '技能数计算').map((v) => (typeof v === 'number' ? v : 0)),
  )
  if (!(duration > 0) || !Number.isFinite(total)) return empty()
  const skills: 当前计算结果类型['计算结果技能列表'] = []
  for (let r = 10; r <= 299; r++) {
    const count = Number(engine.cell('伤害与收益计算', `AC${r}`))
    const damage = Number(engine.cell('伤害与收益计算', `AB${r}`)) * count
    if (!count) continue
    const name = engine.cell('伤害与收益计算', `E${r}`)
    skills.push({
      技能名称: name,
      统计名称: 获取Excel统计名称(name),
      技能数量: count,
      技能总输出: damage,
      会心几率: engine.cell('伤害与收益计算', `W${r}`),
    })
  }
  const result = {
    总伤: total,
    秒伤: props.是否郭氏计算 === false ? total / duration : Math.round(total / duration),
    秒伤计算时间: duration,
    计算结果技能列表: skills,
  }
  previousCalculation = engine
  if (cache.size >= 32) cache.delete(cache.keys().next().value!)
  cache.set(cacheKey, result)
  return result
}
