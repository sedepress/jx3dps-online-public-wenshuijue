import type { 附魔数据类型 } from '@/@types/附魔'
import { 属性类型 } from '@/@types/属性'
import { 装备部位枚举 } from '@/@types/枚举'

// Workbook legacy enchants have no ID in the current public enchant catalogue.
// These local identifiers are scoped to this module and never replace game IDs.
const 参考附魔: 附魔数据类型[] = [
  装备部位枚举.帽子,
  装备部位枚举.鞋子,
  装备部位枚举.护腕,
  装备部位枚举.下装,
].map((slot, i) => ({
  id: 2000000000 + i,
  附魔名称: `参考表·${i < 2 ? '加速' : '会心'}39`,
  附魔效果简写: `${i < 2 ? '加速' : '会心'}+39`,
  附魔支持部位: [slot],
  增益集合: [{ 属性: i < 2 ? 属性类型.加速等级 : 属性类型.外功会心等级, 值: 39 }],
  附魔装分: 0,
  附魔类型: '蓝',
  附魔颜色: '蓝',
}))
export default 参考附魔
