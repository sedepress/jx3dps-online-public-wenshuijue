import { 试炼项链加成 } from './试炼特效'
import 获取当前数据 from '@/数据/数据工具/获取当前数据'
import { 获取计算目标信息 } from '@/计算模块/统一工具函数/工具函数'
import { 获取装备增益, 根据增益选项获取增益集合 } from '@/计算模块/统一工具函数/增益计算函数'
import { 计算增益加成后最终计算属性 } from '@/计算模块/统一工具函数/计算增益加成后最终计算属性'
import 根据装备信息获取基础属性, {
  精炼加成系数算法,
} from '@/功能模块/基础设置/属性录入/配装器/工具函数/根据装备信息获取基础属性'
import 装备特效数据 from '@/数据/装备/装备增益数据/装备特效数据'
import data from './standard-data.json'
import metadata from './native-data.json'
import 装备调整 from './装备调整20261119.json'
const presetData: {
  counts: number[][][]
  profiles: Record<string, number[]>
} = require('./cycle-profiles.json')

// 基础面板属性 47–54 行。1280 品精六、八级孔、无附魔，含轻剑自己的六级五彩石。
const lightBase = {
  体质: 871,
  身法: 404 + 38,
  破防等级: 0,
  武器伤害_最小值: 164,
  武器伤害_最大值: 273,
}
const lightSwords: Record<string, Record<string, number>> = {
  柳浪闻泉: {
    ...lightBase,
    基础攻击: 1227 + 38 + 208,
    会心等级: 0,
    会心效果等级: 0,
    破防等级: 706 + 38,
    无双等级: 831 + 104,
    加速等级: 52,
  },
  夜鸣: {
    ...lightBase,
    基础攻击: 1227 + 208,
    会心等级: 706 + 38,
    会心效果等级: 38,
    无双等级: 831 + 104,
    加速等级: 52,
  },
  名清: {
    ...lightBase,
    基础攻击: 1227 + 38 + 104,
    会心等级: 38 + 52,
    会心效果等级: 208,
    无双等级: 831,
    加速等级: 706,
  },
}

const round = (n: number, p = 10) => Math.round(n * 10 ** p) / 10 ** p
const secretSkill = (name: string) =>
  name.startsWith('云景') || name.startsWith('云飞')
    ? '云飞玉皇'
    : name.startsWith('听雷')
      ? '听雷'
      : name

/** Produce ordinary cycle rows and settled double-sword skill panels.
 * Damage is calculated only by the shared 循环秒伤计算 / 完整技能伤害 path.
 */
export function 准备问水诀计算(state: any, props: any) {
  const equipment = { ...state.装备信息, ...props.更新装备信息 }
  const name = props.更新计算循环名称 || state.当前计算循环名称 || metadata.cycles[0].名称
  const talents = props.更新奇穴数据 ?? state.当前奇穴信息 ?? metadata.cycles[0].奇穴
  const secrets = props.更新秘籍信息 ?? state.当前秘籍信息 ?? {}
  const target = 获取计算目标信息(state.当前输出计算目标名称)
  const enabled = props.更新增益启用 ?? state.增益启用
  const buffs = { 团队增益: [], ...state.增益数据, ...props.更新增益数据 }
  const weapon = equipment.装备列表?.find((x) => x.装备部位 === '武器')
  const definition = 获取当前数据().装备数据?.武器?.find((x) => x.id === weapon?.id)
  const orange = definition
    ? definition.装备特效 === '大橙武特效'
    : !!equipment.装备增益?.大橙武特效
  const smallOrange = definition
    ? definition.装备特效 === '小橙武特效' || definition.装备特效 === '小橙武特效_会心'
    : !!equipment.装备增益?.小橙武特效
  const profile = data.profiles.find((x) => x.name === name && x.orange === orange)
  const base = {
    当前装备信息: equipment,
    当前目标: target,
    增益启用: enabled,
    增益数据: buffs,
    团队快照计算列表: [],
    奇穴数据: talents,
    心法名称: '问水诀',
    特殊配置: state.特殊配置,
  }
  if (!profile || !equipment.装备基础属性?.基础攻击)
    return { ...base, 技能数据映射: new Map(), 实际计算循环详情: undefined }
  const raw = equipment.装备基础属性
  let light = { ...raw }
  const presetSword =
    weapon &&
    (lightSwords[equipment.轻剑方案] ||
      (definition?.装备名称 === '铸山沉铁'
        ? lightSwords.柳浪闻泉
        : definition?.装备名称 === '夜鸣重剑'
          ? lightSwords.夜鸣
          : undefined))
  const lightWeapon = presetSword || {
    ...data.lightWeapon,
    无双等级: 精炼加成系数算法(装备调整.固定轻剑基础无双, 6),
  }
  if (weapon) {
    const without = 根据装备信息获取基础属性({
      ...equipment,
      五彩石: presetSword ? '' : equipment.五彩石,
      装备列表: equipment.装备列表.filter((x) => x !== weapon),
    }).装备基础属性
    const withGear = 根据装备信息获取基础属性(equipment).装备基础属性
    for (const key of Object.keys(lightWeapon))
      light[key] = (raw[key] || 0) - (withGear[key] || 0) + (without[key] || 0) + lightWeapon[key]
  } else {
    for (const key of Object.keys(lightWeapon))
      light[key] = (raw[key] || 0) + (metadata.light[key] || 0) - (metadata.heavy[key] || 0)
    // 纯属性录入仍用参考配装的双剑差值，将两把参考武器的无双更新到当前数值。
    light.无双等级 +=
      lightWeapon.无双等级 -
      data.lightWeapon.无双等级 -
      (精炼加成系数算法(装备调整.参考重剑基础无双, 6) - 精炼加成系数算法(416, 6))
  }
  const effects = equipment.装备增益 || {}
  const wind = 获取当前数据().装备增益数据.风特效腰坠?.[0]?.值?.[effects.风特效腰坠] || 0
  // 附魔库 Q94:Q98 以重剑的常驻属性判定，鞋子触发不能提前计入项链层数。
  const { 特效_38939, 特效_38944, ...常驻 } = effects
  const gains = 获取装备增益({ ...equipment, 装备增益: 常驻 }, ['风特效', '大附魔_伤腰']).concat(
    enabled ? 根据增益选项获取增益集合(buffs) : [],
  )
  const adaptive = 装备特效数据.特效_38934?.算法参数?.加成数值?.[effects.特效_38934] || 0
  const rate = (haste: number) =>
    Math.min(256, Math.floor((haste * 1024) / 10107.9) + (talents.includes('如风') ? 82 : 0))
  const frame = (base: number, k: number) => Math.floor((base * 1024) / (1024 + k))
  const stats = [light, raw].map((panel) =>
    计算增益加成后最终计算属性({ 装备基础属性: panel, 增益集合: gains, 当前目标: target }),
  )
  const heavy = stats[1].最终人物属性
  const crit =
    heavy.会心等级 +
    Math.floor((heavy.身法 + Math.floor((heavy.身法 * stats[1].郭氏身法) / 1024)) * 0.25)
  const pierce =
    heavy.破防等级 +
    Math.floor((heavy.力道 + Math.floor((heavy.力道 * stats[1].郭氏力道) / 1024)) * 0.06)
  const hatCrit = crit >= pierce ? adaptive : 0
  const hatPierce = pierce >= crit ? adaptive : 0
  const necklace = 试炼项链加成(
    pierce + hatPierce,
    crit + hatCrit,
    effects.特效_38946,
    effects.特效_38945,
  )
  // 鞋子触发值在通用数据中按 50% 常驻折算，问水诀附魔库 K92、K93 按 10/21 计算。
  const shoeCrit = ((装备特效数据.特效_38939?.常驻数值?.[0].值[特效_38939] || 0) * 20) / 21
  const shoePierce = ((装备特效数据.特效_38944?.常驻数值?.[0].值[特效_38944] || 0) * 20) / 21
  // 加速 P24 以重剑加速等级选持续时间，冷却额外加半个重剑公共调息。
  const haste = heavy.加速等级
  const durationFrames = haste >= 1452 ? 176 : haste >= 928 ? 160 : haste >= 445 ? 120 : 96
  const rangedPower = 装备特效数据.特效_46727?.加速增益?.加成数值?.[effects.特效_46727] || 0
  const rangedAttack =
    (rangedPower * durationFrames) / (320 + Math.max(19, frame(24, rate(haste))) / 2)
  const panels = stats.map((f) => {
    const p = f.最终人物属性
    p.会心等级 += hatCrit + shoeCrit
    p.破防等级 += hatPierce + shoePierce
    p.基础攻击 += necklace.攻击 + rangedAttack
    p.无双等级 += necklace.无双
    // 额外属性 147–148 行，按触发频率和 30 秒内置冷却计算覆盖率。
    if (effects.大附魔_伤腰)
      f.技能增伤.通用增伤 += (((10 * 0.3 + 51 * 0.7) / 1024) * 8) / (30 + 240 / (302 * 0.2))
    const agility = p.身法 + Math.floor((p.身法 * f.郭氏身法) / 1024)
    const strength = p.力道 + Math.floor((p.力道 * f.郭氏力道) / 1024)
    const attack = p.基础攻击 + Math.floor(strength * 0.19)
    const overcome = p.破防等级 + Math.floor(strength * 0.06)
    const strain =
      p.无双等级 + Math.floor((p.无双等级 * f.郭氏无双) / 1024) + Math.floor(p.全能等级 * 1.22)
    return {
      f,
      p,
      agility,
      attack,
      finalAttack:
        attack + Math.floor((agility * 717) / 1024) + Math.floor((attack * f.郭氏基础攻击) / 1024),
      critical: round((p.会心等级 + Math.floor(agility * 0.25)) / 9512.91 + f.额外会心率, 4),
      effect: round(
        1.75 +
          p.会心效果等级 / 3504.6 +
          ((talents.includes('岱宗') ? 246 : 0) + f.郭氏额外会效果值) / 1024,
      ),
      overcome:
        overcome +
        Math.floor((agility * 51) / 1024) +
        Math.floor((overcome * f.郭氏破防等级) / 1024),
      strain,
      strainRate: round(strain / 7045.83 + f.郭氏额外无双等级 / 1024),
      weapon:
        (p.武器伤害_最小值 +
          Math.floor((p.武器伤害_最小值 * f.郭氏武器伤害) / 1024) +
          p.武器伤害_最大值 +
          Math.floor((p.武器伤害_最大值 * f.郭氏武器伤害) / 1024)) /
        2,
    }
  })
  const kl = rate(panels[0].p.加速等级),
    kh = rate(panels[1].p.加速等级)
  const lk = [Math.max(19, frame(24, kl)), frame(21, kl)].join(',')
  const hk = [
    Math.max(19, frame(24, kh)),
    Math.max(26, frame(33, kh)),
    frame(20, kh),
    frame(22, kh),
  ].join(',')
  const delay = props.更新网络延迟 ?? state.网络延迟 ?? 1
  const cast = (secrets['夕照雷峰']?.length || 0) > 2 ? 22 : 20
  const preset =
    presetData.profiles[[data.profiles.indexOf(profile), cast, lk, hk, delay].join('|')]
  if (!preset) return { ...base, 技能数据映射: new Map(), 实际计算循环详情: undefined }
  const duration = preset[0]
  const 暗器触发 = 装备特效数据.特效_38950?.触发技能?.技能[equipment.装备增益?.特效_38950 || 0]
  const wrist = 装备特效数据.特效_40788?.触发技能?.技能[effects.特效_40788 || 0]
  // 巽、无修·荒均按每 240 秒 407 次命中、内置冷却 10 秒计算。
  const procCount = Math.floor(duration + 1) / (240 / 407 + 10)
  const 飘黄层数 =
    enabled && buffs.团队增益?.find((item) => item.增益名称 === '飘黄' && item.启用)?.层数
  // 技能数据库 E26、技能数计算 AN74。逐云含蕊每轮 12 次，首次在第 10 秒。
  const 飘黄伤害 =
    Math.max(18, Math.floor(0.0020416667 * (raw.装分 || 0) - 22.9166667)) * (飘黄层数 || 0)
  const counts = new Map<number, number>(presetData.counts[preset[1]] as [number, number][])
  const map = new Map<string, any>(),
    cycle: any[] = []
  for (let index = 0; index < data.rows.length; index++) {
    const row = data.rows[index],
      panel = panels[row.light ? 0 : 1],
      constant = row.buff === '恒定伤害'
    let count = counts.get(index) || 0
    if (row.row === 82)
      count = 飘黄伤害 ? 12 * (Math.floor((Math.floor(duration + 1) - 10) / 51.5) + 1) : 0
    if (row.row === 90) count = 暗器触发 ? procCount : 0
    if (row.row === 114) count = wrist ? procCount : 0
    const stack = row.buff.includes('叠3')
      ? 3
      : row.buff.includes('叠2')
        ? 2
        : row.buff.includes('叠1')
          ? 1
          : 0
    const ying = row.buff.includes('莺鸣'),
      fog = row.buff.includes('雾锁')
    if (row.dynamicCrit) count *= Math.min(1, 0.3 + panel.critical + (ying ? 0.2 : stack * 0.1))
    if (row.row === 81)
      count =
        Math.floor(duration + 1) /
        (1 / ((407 / 240) * (panels[1].critical + 0.13 + (0.2 * 23) / 51)) + 10)
    if (!count) continue
    const skill = secretSkill(row.name)
    const delta = data.secrets
      .filter((x) => x.skill === skill)
      .reduce(
        (s, x) => {
          const change = Number(!!secrets[skill]?.includes(x.label)) - Number(x.selected)
          s[0] += change * x.crit
          s[1] += change * x.effect
          s[2] += change * x.damage
          return s
        },
        [0, 0, 0],
      )
    const bonuses = profile.skillBonuses[row.name] || [0, 0, 0]
    let critical = Math.min(
      1,
      panel.critical +
        bonuses[0] +
        delta[0] +
        (ying ? 0.2 : 0) +
        (row.buff.includes('凤鸣') ? 0.15 : 0) +
        stack * 0.1,
    )
    if (smallOrange && row.name === '夕照雷峰') critical = Math.min(1, critical + 0.05)
    if (talents.includes('截锋') && row.name === '断潮' && (ying || stack)) critical = 1
    const effect = panel.effect + (bonuses[1] + delta[1]) / 1024 + stack * 0.25
    let increase = profile.bonuses[index][0] + delta[2] / 1024 + (panel.f.技能增伤.通用增伤 - 1)
    if (equipment.装备增益?.套装技能 && secretSkill(row.name) === '云飞玉皇') increase += 102 / 1024
    if (row.name === '风来吴山')
      increase = preset[2] + delta[2] / 1024 + (panel.f.技能增伤.通用增伤 - 1)
    const finalAttack =
      panel.finalAttack +
      Math.floor(
        (talents.includes('残雪') ? ((ying ? 1 : stack) * 154) / 1024 : 0) * panel.attack +
          (fog ? (205 / 1024) * panel.attack : 0),
      )
    const shield =
      panel.f.计算目标.防御点数 *
      (1 + panel.f.郭氏属性无视防御 / 1024) *
      (1 - (panel.f.郭氏无视防御 + (fog ? 461 : 0)) / 1024)
    const strainRate =
      panel.strainRate +
      (row.buff.includes('大莺鸣') ? Math.floor(panel.strain * 0.3) / 7045.83 : 0)
    let [fixed, coefficient, weaponCoefficient] = profile.coefficients[index]
    if (row.row === 82) fixed = 飘黄伤害
    if (row.row === 90) fixed = 暗器触发?.真实伤害 || 0
    if (row.name === '四季剑法') coefficient = (Math.max(26, frame(33, kh)) - 1) / (16 * 89.92)
    if (row.row === 114) fixed = wrist?.真实伤害 || 0
    if (row.name === '昆吾·弦刃')
      fixed = 装备特效数据.大附魔_伤腕?.触发技能?.技能[effects.大附魔_伤腕]?.真实伤害 || 0
    if (row.name === '刃凌')
      fixed = 装备特效数据.大附魔_伤鞋?.触发技能?.技能[effects.大附魔_伤鞋]?.真实伤害 || 0
    const damageMultiplier = row.name === '玉山揽云' ? 1.2 : 1
    const variant: any = {
      基础伤害_基础值: fixed,
      // 2026-11-12 技改：玉山揽云攻击系数提高 90%，固定伤害与武伤不变。
      技能伤害系数: Math.round(coefficient * 16 * 89.92) * (row.name === '玉山揽云' ? 1.9 : 1),
      武器伤害系数: weaponCoefficient,
      期望计算参数: {
        最终人物属性: {
          ...panel.p,
          全能等级: 0,
          面板攻击: finalAttack,
          武器伤害_最小值: panel.weapon,
          武器伤害_最大值: panel.weapon,
          破防等级: constant
            ? 0
            : panel.overcome +
              (row.buff.includes('风特效') ? wind * (1 + panel.f.郭氏破防等级 / 1024) : 0),
          无双等级: constant ? 0 : strainRate * 7045.83,
          会心等级: constant ? 0 : critical * 9512.91,
          会心效果等级: Math.max(0, Math.min(3, effect) - 1.75) * 3504.6,
        },
        当前目标: { ...target, 防御点数: constant ? 0 : shield },
        技能增伤: {
          ...panel.f.技能增伤,
          技能独立增伤: panel.f.技能增伤.技能独立增伤 * damageMultiplier,
          通用增伤: constant ? 1 : 1 + increase,
          // 2026-11-12 技改：非侠增伤由 18% 提高至 21%，按 1024 系数取整。
          非侠增伤: constant ? 1 : panel.f.技能增伤.非侠增伤 + 215 / 1024,
        },
        郭氏突破上限会心效果值: Math.max(0, effect - 3) * 1024,
      },
    }
    if (constant) {
      variant.真实伤害 = fixed
      variant.基础伤害_基础值 = 0
    }
    let baseSkill = map.get(row.name)
    if (!baseSkill) {
      baseSkill = { 技能名称: row.name, 统计名称: row.group, 技能增益列表: [], 技能等级数据: {} }
      map.set(row.name, baseSkill)
    }
    baseSkill.技能等级数据[row.row] = variant
    cycle.push({ 技能名称: row.name, 技能等级: row.row, 技能数量: count })
  }
  return {
    ...base,
    技能数据映射: map,
    实际计算循环详情: { 战斗时间: duration, 技能详情: cycle, 技能数量已结算: true },
  }
}
