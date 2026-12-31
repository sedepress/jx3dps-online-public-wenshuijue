import type { 心法配置类型 } from '@/心法模块/interface'
import { 准备问水诀计算 } from './standard'
import metadata from './native-data.json'
import 参考附魔 from './参考附魔'
import { 表格增益 } from './表格增益'
import 开荒拉满 from './开荒拉满.json'
import 默认配装 from './默认配装.json'
import 装备调整 from './装备调整20261119.json'
import { 支持橙武循环 } from './循环支持'
import 技能系数 from './技能系数'

const 默认循环名称 = '叠锋意碧归循环'
const 默认秘籍 = Object.fromEntries(
  [...new Set(metadata.secrets.map((x) => x.skill))].map((skill) => [
    skill,
    metadata.secrets.filter((x) => x.skill === skill && x.selected).map((x) => x.label),
  ]),
)
const 奇穴数据 = Array.from({ length: 6 }, (_, i) => ({
  奇穴列表: [...new Set(metadata.cycles.map((x) => x.奇穴[i]))].map((name) => ({
    奇穴名称: name,
    奇穴图片: 'https://icon.jx3box.com/icon/13.png',
  })),
})).concat([
  {
    是否为混池: true,
    奇穴列表: [...new Set(metadata.cycles.flatMap((x) => x.奇穴.slice(6)))].map((name) => ({
      奇穴名称: name,
      奇穴图片: 'https://icon.jx3box.com/icon/13.png',
    })),
  },
] as any)

const 心法配置: 心法配置类型 = {
  名称: '问水诀',
  简写: 'wsj',
  所属门派: '藏剑',
  主属性: '身法',
  功法: '外功',
  模块负责人: '海葵',
  数据提供: '藏剑配装计算器苍生铸世测试版ver1.0(202611050015).xlsx',
  测试: '海葵',
  基础属性: { 基础攻击: 2535, 会心等级: 274 },
  主属性额外加成: { 面板攻击: 717 / 1024, 破防等级: 51 / 1024 },
  基础气血加成: 0,
  系统配置: {
    主题色: '#b79036',
    心法图标: 'https://img.jx3box.com/image/xf/10144.png',
    背景图: [],
    背景色渐变: 'linear-gradient(to right, rgba(0,0,0,0.6) 5%, rgba(183,144,54,0.25) 70%)',
  },
  默认数据: {
    配装: 默认配装,
    秘籍: 默认秘籍,
    一键附魔默认部位: {},
    增益快捷设置数据: [
      { 快捷名称: '清空增益', 阵眼: '', 小吃: [], 团队增益: [] },
      开荒拉满,
      表格增益('1.8'),
      表格增益('1.5'),
    ],
  },
  装备数据补充: { ...metadata.supplements, 武器: 装备调整.补充重剑 } as any,
  附魔数据补充: 参考附魔,
  技能系数,
  技能增益: { 通用增益: [] },
  计算循环: metadata.cycles
    .map((x) => ({
      ...x,
      秘籍: 默认秘籍,
      标记: 支持橙武循环(x.名称) ? '紫武/橙武' : '紫武',
      备注: `${支持橙武循环(x.名称) ? '按当前重剑自动区分紫武与大橙武手法。' : '参考表仅提供紫武手法。'}${x.备注}`,
    }))
    .sort((a, b) => Number(b.名称 === 默认循环名称) - Number(a.名称 === 默认循环名称)) as any,
  奇穴数据,
  准备计算: 准备问水诀计算,
  秒伤取整: '四舍五入',
  性能功能关闭数组: ['优化算法'],
}
export default 心法配置
