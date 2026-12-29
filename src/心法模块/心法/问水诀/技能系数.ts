import type { 技能基础数据模型 } from '@/@types/技能'
import { 属性类型 } from '@/@types/属性'
import data from './standard-data.json'
import metadata from './native-data.json'

const family = (name: string) =>
  name.startsWith('听雷')
    ? '听雷'
    : name.startsWith('云景') || name.startsWith('云飞')
      ? '云飞玉皇'
      : name

const 技能系数: 技能基础数据模型[] = metadata.skills.map((original) => {
  const index = data.rows.findIndex((row) => row.name === original.技能名称)
  const coefficients = index >= 0 ? data.profiles[0].coefficients[index] : undefined
  const skill = family(original.技能名称)
  const recipes = data.secrets
    .filter((x) => x.skill === skill)
    .map((recipe) => ({
      增益名称: recipe.label,
      增益所在位置: '秘籍' as const,
      增益类型: '全局启用' as const,
      增益集合: [
        { 属性: 属性类型.通用增伤, 值: recipe.damage / 1024 },
        { 属性: 属性类型.外功会心百分比, 值: recipe.crit },
        { 属性: 属性类型.郭氏外功会心效果等级, 值: recipe.effect },
      ].filter((x) => x.值 !== 0),
    }))
  return {
    ...original,
    ...(coefficients
      ? {
          基础伤害_基础值: coefficients[0],
          技能伤害系数:
            Math.round(coefficients[1] * 16 * 89.92) * (original.技能名称 === '玉山揽云' ? 1.9 : 1),
          武器伤害系数: coefficients[2],
        }
      : {}),
    秘籍依赖技能: skill,
    技能增益列表: [
      ...recipes,
      ...(original.技能名称 === '玉山揽云'
        ? [
            {
              增益名称: '玉山揽云伤害提高',
              增益所在位置: '技能' as const,
              增益类型: '全局启用' as const,
              增益启用: true,
              增益集合: [{ 属性: 属性类型.技能独立增伤, 值: 0.2 }],
            },
          ]
        : []),
    ],
  } as 技能基础数据模型
})
export default 技能系数
