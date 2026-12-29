import 全部心法数据 from './静态数据/心法数据.json'

// Site visibility only. Other specializations' calculation data stays intact.
export const 站点简写映射: Record<string, string> = { wsj: '问水诀' }
const 心法数据 = { 问水诀: 全部心法数据.问水诀 } as typeof 全部心法数据
export default 心法数据
