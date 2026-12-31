import { 心法配置类型 } from '@/心法模块/interface'
import { 阵眼数据类型 } from './interface'
import 外功阵眼数据 from './外功'
import 内功阵眼数据 from './内功'
import 天罗诡道阵眼数据 from './天罗诡道'

const 阵眼数据 = {
  外功: 外功阵眼数据,
  内功: 内功阵眼数据,
  天罗诡道: 天罗诡道阵眼数据,
}

// 过滤出自己本门派的阵眼睛
export const 获取当前心法阵眼 = (心法数据: 心法配置类型, 功法) => {
  const 本功法阵眼数据: 阵眼数据类型[] = 阵眼数据?.[功法] || []

  const available = 本功法阵眼数据.filter((阵眼) => {
    if (阵眼?.所属心法) {
      return 阵眼?.所属心法 === 心法数据?.名称
    }
    if (阵眼?.过滤心法) {
      return 阵眼?.过滤心法 !== 心法数据?.名称
    }
    return true
  })
  if (心法数据.名称 !== '问水诀') return available
  // 配装计算器凌雪阵第五层默认覆盖率 55%，保留其他心法的原值。
  return available.map((item) =>
    item.阵眼名称 !== '凌雪阵'
      ? item
      : {
          ...item,
          覆盖率: 55,
          增益集合: item.增益集合?.map((g) => (g.触发型增益 ? { ...g, 值: 102 * 0.55 } : g)),
        },
  )
}

export default 阵眼数据
