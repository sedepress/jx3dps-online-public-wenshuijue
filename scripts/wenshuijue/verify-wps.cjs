// Read WPS-saved results, never write values or formulas into the workbooks.
require('./register.cjs')
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto'),
  assert = require('assert/strict'),
  X = require('xlsx')
const dir = path.resolve(__dirname, '../../outputs/wps-validation-20261106')
async function run() {
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json')))
  const { 初始化心法数据 } = require('../../src/数据/数据工具/获取当前数据')
  const data = await 初始化心法数据('问水诀')
  // These WPS-saved fixtures predate both November 12 balance changes.
  const { createReferenceState, useHistoricalCoefficients } = require('./reference-state.cjs')
  useHistoricalCoefficients(data)
  const base = createReferenceState()
  const recalc =
    require('../../src/功能模块/基础设置/属性录入/配装器/工具函数/根据装备信息获取基础属性').default
  const { 秒伤计算 } = require('../../src/计算模块/计算函数')
  const { 获取技能统计数据 } = require('../../src/功能模块/计算结果/结果统计/util')
  const rows = []
  for (const c of manifest.cases) {
    const filename = path.join(dir, c.file),
      w = X.readFile(filename),
      s = w.Sheets['配装计算器'],
      d = w.Sheets['伤害与收益计算']
    assert.equal(s.N23.v, c.cycle)
    assert.equal(s.C26.v.includes('大橙武'), c.weapon === '橙武')
    const nativeDps = d.AD8?.v
    assert.ok(
      typeof nativeDps === 'number' && Number.isFinite(nativeDps),
      'Missing native result: caches must be populated by WPS',
    )
    const equipment = recalc({
      ...base.装备信息,
      装备列表: base.装备信息.装备列表.map((x) =>
        x.装备部位 === '武器' ? { ...x, id: c.weapon === '紫武' ? 47532 : 47813 } : x,
      ),
    })
    const cycle = data.计算循环.find((x) => x.名称 === c.cycle)
    const state = {
      ...base,
      装备信息: equipment,
      当前计算循环名称: c.cycle,
      当前奇穴信息: cycle.奇穴,
      当前输出计算目标名称: '54级木桩',
      网络延迟: 1,
      增益启用: false,
      增益数据: { 阵眼: '', 小吃: [], 团队增益: [] },
      自定义循环列表: [],
      团队增益轴: {},
      特殊配置: {},
    }
    const result = 秒伤计算({ 是否郭氏计算: false })(
      () => {},
      () => ({ data: state }),
    )
    const delta = result.秒伤 - nativeDps
    assert.ok(Math.abs(delta) < 1e-8, `${c.file}: webpage ${result.秒伤} != WPS ${nativeDps}`)
    const chart = 获取技能统计数据(result, true),
      counts = new Map(chart.map((x) => [x.显示名称 || x.统计名称 || x.技能名称, x.技能数量]))
    let groups = 0
    for (let r = 10; r <= 100; r++)
      if (d['BC' + r]?.v > 0) {
        groups++
        assert.ok(
          Math.abs(counts.get(d['BB' + r].v) - d['BE' + r].v) < 1e-8,
          `${c.file}: skill count ${d['BB' + r].v}`,
        )
      }
    assert.equal(groups, counts.size)
    const record = {
      ...c,
      status: 'passed',
      native_dps: nativeDps,
      web_dps: result.秒伤,
      absolute_error: Math.abs(delta),
      skill_groups: groups,
      saved_at: fs.statSync(filename).mtime.toISOString(),
      saved_sha256: crypto.createHash('sha256').update(fs.readFileSync(filename)).digest('hex'),
    }
    rows.push(record)
    console.log(c.file, nativeDps, result.秒伤, Math.abs(delta), groups)
  }
  const differences = rows
    .filter((x) => x.weapon === '橙武')
    .map((orange) => {
      const purple = rows.find((x) => x.weapon === '紫武' && x.cycle === orange.cycle)
      const native = orange.native_dps - purple.native_dps,
        web = orange.web_dps - purple.web_dps
      assert.ok(Math.abs(native - web) < 1e-8)
      return {
        cycle: orange.cycle,
        wps_orange_minus_purple: native,
        web_orange_minus_purple: web,
        absolute_error: Math.abs(native - web),
      }
    })
  const report = {
    engine: 'WPS Office for Mac (native desktop application)',
    method:
      'Original workbook copies; only C26/N23 changed; all formula caches cleared before WPS opened each file; native full recalculation requested and saved in WPS. Independent results read from WPS-written caches.',
    source_sha256: manifest.source_sha256,
    checked_at: new Date().toISOString(),
    cases: rows,
    differences,
    max_absolute_error: Math.max(...rows.map((x) => x.absolute_error)),
  }
  fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(report, null, 2))
  const table = rows
    .map(
      (x) =>
        `| ${x.weapon} | ${x.cycle} | ${x.native_dps.toFixed(8)} | ${x.web_dps.toFixed(8)} | ${x.absolute_error.toExponential(3)} | ${x.skill_groups} |`,
    )
    .join('\n')
  const diff = differences
    .map(
      (x) =>
        `| ${x.cycle} | ${x.wps_orange_minus_purple.toFixed(8)} | ${x.web_orange_minus_purple.toFixed(8)} | ${x.absolute_error.toExponential(3)} |`,
    )
    .join('\n')
  fs.writeFileSync(
    path.join(dir, '验证报告.md'),
    `# WPS 原生引擎独立验证\n\n已在 WPS Office for Mac 桌面应用中打开、强制重算并保存全部 9 个验证副本。未使用网页公式解释器生成对照答案。副本生成时清空了所有公式缓存，结果来自 WPS 保存后的数值。原工作簿未修改。\n\n验证条件：参考配装，轻剑保持原表配置；重剑为 1110 品级紫武或京江北誓大橙武；134 级木桩（网页称 54 级），30ms 延迟，默认战斗时间，不计算团队增益。\n\n| 武器 | 循环 | WPS DPS | 网页 DPS | 绝对误差 | 技能组数 |\n|---|---|---:|---:|---:|---:|\n${table}\n\n## 橙武与紫武的 DPS 差值\n\n| 循环 | WPS 橙武−紫武 | 网页橙武−紫武 | 绝对误差 |\n|---|---:|---:|---:|\n${diff}\n\n最大 DPS 绝对误差：${report.max_absolute_error}。逐技能组数、技能次数亦全部通过 1e-8 误差检查。“叠峰意截锋碧归循环”原表没有橙武手法，未伪造第 5 个橙武结果。\n\n这属于 WPS 原生引擎验证，不是 Microsoft Excel 本体验证。详细输入、保存时间和副本哈希见同目录 result.json。\n`,
  )
  console.log('Independent WPS validation passed; max error', report.max_absolute_error)
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
