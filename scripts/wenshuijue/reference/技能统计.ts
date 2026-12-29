import { sourceWorkbook } from './calculation'

// AX: original skill name; AY: name shown by the workbook. For example, all
// three 云飞 damage segments contribute to a single 云飞玉皇 display count.
const 显示名称 = new Map<string, string>()
for (let row = 10; row <= 100; row++) {
  const cells = sourceWorkbook.cells['伤害与收益计算']
  const name = cells[`AX${row}`]
  const group = cells[`AY${row}`]
  if (typeof name === 'string' && typeof group === 'string') 显示名称.set(name, group)
}

export const 获取Excel统计名称 = (技能名称: string): string => 显示名称.get(技能名称) || 技能名称
