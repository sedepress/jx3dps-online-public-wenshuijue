// Keep workbook comparisons tied to the original inputs when the website template changes.
const metadata = require('../../src/心法模块/心法/问水诀/native-data.json')
const equipmentUpdate = require('../../src/心法模块/心法/问水诀/装备调整20261119.json')
const { 创建默认角色状态 } = require('../../src/角色/状态')
const 获取当前数据 = require('../../src/数据/数据工具/获取当前数据').default
const 根据装备信息获取基础属性 =
  require('../../src/功能模块/基础设置/属性录入/配装器/工具函数/根据装备信息获取基础属性').default

function createReferenceState() {
  const data = 获取当前数据()
  const { 附魔 } = data
  // Historical fixtures use the original 965 light sword and the 1110 heavy sword pair.
  equipmentUpdate.固定轻剑基础无双 = 337
  equipmentUpdate.参考重剑基础无双 = 416
  data.装备数据.武器 = data.装备数据.武器.map((weapon) =>
    weapon.id === 47532
      ? {
          ...weapon,
          装备增益: weapon.装备增益.map((stat) =>
            stat.属性 === 'atStrainBase' ? { ...stat, 值: 416 } : stat,
          ),
        }
      : weapon,
  )
  data.装备增益数据 = {
    ...data.装备增益数据,
    大橙武特效: data.装备增益数据.大橙武特效.map((stat) => ({
      ...stat,
      值: { ...stat.值, 20: 125 },
    })),
  }
  const base = 创建默认角色状态()
  const 装备列表 = metadata.equipment.map(({ sourceEnchant, sourceAddress, ...item }) => ({
    ...item,
    附魔: 附魔.find(
      (x) =>
        x.附魔支持部位.includes(item.装备部位) &&
        x.附魔效果简写 === sourceEnchant.replace(/^(\d+)(.+)$/, '$2+$1'),
    )?.id,
  }))
  const 装备信息 = 根据装备信息获取基础属性({
    ...base.装备信息,
    装备列表,
    五彩石: '彩·急速·无双·锐刃(陆)',
    装备增益: { 大附魔_伤帽: 1, 大附魔_伤衣: 1, 大附魔_伤腰: 0, 大附魔_伤腕: 1, 大附魔_伤鞋: 1 },
  })
  const cycle = 获取当前数据().计算循环.find((x) => x.名称 === metadata.cycles[0].名称)
  return {
    ...base,
    装备信息,
    当前计算循环名称: cycle.名称,
    当前奇穴信息: cycle.奇穴,
    当前秘籍信息: cycle.秘籍,
  }
}

function useHistoricalCoefficients(data) {
  const prepareCurrent = data.准备计算
  data.准备计算 = (state, props) => {
    const prepared = prepareCurrent(state, props)
    for (const skill of prepared.技能数据映射.values()) {
      for (const variant of Object.values(skill.技能等级数据)) {
        if (!variant.真实伤害) variant.期望计算参数.技能增伤.非侠增伤 -= (215 - 184) / 1024
        if (skill.技能名称 === '玉山揽云') {
          variant.技能伤害系数 /= 1.9
          variant.期望计算参数.技能增伤.技能独立增伤 /= 1.2
        }
      }
    }
    return prepared
  }
}

module.exports = { createReferenceState, useHistoricalCoefficients }
