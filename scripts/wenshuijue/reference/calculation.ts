import { WorkbookEngine, Model } from './engine'
// Skill display grouping is handled by 技能统计.ts; raw rows remain available
// here for formula validation and comparisons.
// Explicit schema avoids inferring 86,000 generated cell properties in TypeScript.
const workbook: Model & {
  source: string
  sha256: string
  validations: { range: string; formula: string }[]
} = require('./workbook.json')
export { WorkbookEngine }
export const sourceWorkbook = workbook

export function calculate(inputs: Record<string, any> = {}) {
  if (inputs['配装计算器!K30'] === '∞')
    throw Error('源表的无穷时长公式缺少“长时间循环比”定义，暂不支持。')
  const engine = new WorkbookEngine(workbook, inputs)
  try {
    engine.cell('技能数计算', 'AX1')
  } catch (error) {
    throw Error(`所选循环与当前加速、武器组合在参考表中没有对应手法。${(error as Error).message}`)
  }
  const dps = engine.cell('伤害与收益计算', 'AD8') as number
  if (!(dps > 0)) throw Error('当前设置无法得到有效 DPS，请检查配装和循环。')
  const skills: Record<string, { name: string; count: number; damage: number }> = {}
  for (let r = 10; r <= 299; r++) {
    const name = engine.cell('伤害与收益计算', `E${r}`)
    if (!name) continue
    const count = Number(engine.cell('伤害与收益计算', `AC${r}`))
    if (!count) continue
    const damage = Number(engine.cell('伤害与收益计算', `AB${r}`)) * count
    const item = skills[name] || { name, count: 0, damage: 0 }
    item.count += count
    item.damage += damage
    skills[name] = item
  }
  return {
    dps,
    total: engine.cell('伤害与收益计算', 'AD7') as number,
    duration: engine
      .values('A2:A515', '技能数计算')
      .reduce((m, v) => (typeof v === 'number' ? Math.max(m, v) : m), 0),
    skills: Object.values(skills).sort((a, b) => b.damage - a.damage),
    panels: [2, 3].map((r) =>
      Object.fromEntries(
        ['O', 'U', 'V', 'Y', 'AB', 'AF', 'AJ', 'AO', 'AR', 'AU', 'AV'].map((c) => [
          c,
          engine.cell('伤害与收益计算', `${c}${r}`),
        ]),
      ),
    ),
  }
}
