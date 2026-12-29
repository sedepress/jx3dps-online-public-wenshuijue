# 问水诀

入口：`/dps/wsj`。复用公共页面、配装器、角色方案与结果图表。

## 公共计算路径

`计算函数.ts → 循环秒伤计算.ts → 完整技能伤害`。没有自定义总 DPS 入口；网页不包含 Excel 工作簿模型或公式解释器。

- `技能系数.ts`：标准技能基础系数及秘籍。
- `standard-data.json`：归一化技能变体、增益参数及九种基础循环。
- `cycle-profiles.json`：5130 种加速/延迟组合，去重为 849 组次数分布。按轻重剑加速帧、默认运功条件、延迟和武器类型选取。
- `standard.ts`：双剑面板与触发次数准备，随后交给公共伤害公式。会心触发次数及四季剑法系数随当前面板更新。

参考表使用期望精度，因此采用公共非郭氏期望伤害公式，显示 DPS 四舍五入。其他心法原有取整路径不变。公共武器槽编辑重剑，轻剑沿用参考表的寻踪觅宝·玉岫剑及镶嵌，循环备注已说明。“叠峰意截锋碧归循环”原表没有橙武手法，不回退套用紫武次数。

2026-11-12 技改：非侠增伤由 18% 提高至 21%，运行时系数由 `184/1024` 更新为 `215/1024`，恒定伤害不变。玉山揽云攻击系数提高 90%（540 → 1026），固定伤害与武器伤害不变。归一化数据保留原表系数，运行时及技能目录应用本次调整。参考配装紫武总 DPS 提升约 2.46%～2.48%，橙武总 DPS 提升约 5.54%～5.71%。`native-smoke.cjs` 显式使用 21% 非侠重算参考表；`npc-gain-check.cjs` 同时覆盖两项技改；`verify-wps.cjs` 还原两项系数验证历史 WPS 副本。

## 离线校验

2026-12-28 技改：稀世神兵特效期间，云飞玉皇附带的额外外功伤害（玉山揽云）整体提高 20%。在保留 11 月攻击系数调整的基础上，运行时和技能目录使用 `1.2` 技能独立倍率，覆盖固定伤害、攻击伤害与武器伤害，避免攻击系数再次取整；云飞玉皇本体、其他技能、循环次数与紫武不变。总 DPS 收益为技改前玉山揽云伤害占比乘以 `20%`，占比 `6.6%` 对应 `1.32%`。`balance-20261228-check.cjs` 对照当前默认配装与历史参考配装的九种武器/循环组合，逐技能验证范围和收益；旧 WPS 校验显式还原此次倍率。官方公告：`https://jx3.xoyo.com/index/index.html#/article-details?kid=1336019`，发布时间为 2026-12-28 08:50:00。

2026-11-17 装备更新对照 ver1.4(202611162345)：1195 品无观囊恒定伤害使用附魔库 `L104=31404`、`L105=36638`；1280 品维持 `L107=33638`、`L108=39244`。问水诀按原表 `技能数计算!AN82` 的期望触发间隔计算次数，再交由公共真实伤害公式结算等级减伤与易伤。装备列表重新计算时清除旧帽子、鞋子特效，由当前装备 ID 重新判定，保留纯属性录入的显式特效选择。运行 `node scripts/wenshuijue/equipment-20261116-check.cjs` 对照新版工作簿，覆盖两档暗器、头鞋全部 12 个变体及切换残留。

原工作簿为根目录 `藏剑配装计算器苍生铸世测试版ver1.0(202611050015).xlsx`，SHA-256：`eed703d562ea3641a8d5382da6ec5415e1d8aabe3db7e7bb70b58ee99406e656`。

工作簿模型和旧解释器已移至 `scripts/wenshuijue/reference/`，仅用于离线转换及验证，不作为网页依赖。

```sh
node scripts/wenshuijue/architecture-check.cjs
node scripts/wenshuijue/verify-wps.cjs
node scripts/wenshuijue/native-smoke.cjs
node scripts/wenshuijue/npc-gain-check.cjs
node scripts/wenshuijue/balance-20261228-check.cjs
WSJ_TEST_HASTE_DELTA=500 WSJ_TEST_DELAY=0 node scripts/wenshuijue/skill-counts.cjs
node scripts/wenshuijue/ui-smoke.cjs
node scripts/wenshuijue/benchmark.cjs
```

架构检查实际记录公共伤害公式的执行次数，防止接回自定义总 DPS 入口。WPS 对照读取原生应用重算保存的九个副本，检查当前公共引擎的 DPS、技能次数和四组橙紫武差值，误差小于 `1e-8`。[验证报告](../../../../outputs/wps-validation-20261106/验证报告.md)。

离线转换运行 `generate-standard.cjs`，再运行 `generate-cycle-profiles.cjs`；后者自动去重次数分布。数据包含技能系数及次数，不包含期望 DPS 答案。

同环境热重算约 0.7ms，首次约 2.7ms；旧解释器初版约 675ms，缓存版约 88ms。问水诀脚本约 1.1MB，gzip 约 68KB；不再使用专用延迟计算补丁。
