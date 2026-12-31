// Exercise the actual shared calculator template; only imperative chart widgets,
// desktop pet, onboarding, and telemetry are replaced in this DOM-only test.
const { dom } = require('./register.cjs')
const Module = require('module')
const React = require('react')
const load = Module._load
Module._load = function (name, ...args) {
  if (
    ['技能统计图表', '收益图表', '登龙长阶'].some(
      (x) => name.endsWith('/' + x) || name === './' + x,
    )
  )
    return { __esModule: true, default: React.forwardRef((_props, _ref) => null) }
  if (name === '@/桌宠' || name === '@/功能模块/新手引导')
    return { __esModule: true, default: () => null }
  if (name === '@/工具函数/tools/log') return { 数据埋点: () => {} }
  if (name.endsWith('攻略/注册表')) return { 获取攻略组件: () => undefined, 获取攻略列表: () => [] }
  return load.call(this, name, ...args)
}
const assert = require('assert/strict')
const { render, screen, fireEvent, waitFor, within } = require('@testing-library/react')
const { MemoryRouter } = require('react-router-dom')
async function run() {
  const { 初始化心法数据 } = require('../../src/数据/数据工具/获取当前数据')
  const data = await 初始化心法数据('问水诀')
  const store = require('../../src/store').default
  const actions = require('../../src/store/data')
  store.dispatch(actions.加载当前角色())
  store.dispatch(actions.更新增益启用(false))
  store.dispatch(actions.更新网络延迟(1))
  store.dispatch(actions.更新当前输出计算目标名称('54级木桩'))
  const { 心法Provider } = require('../../src/心法模块/心法上下文')
  const Page = require('../../src/页面/计算器/dps').default
  const { container, unmount } = render(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(心法Provider, { value: data }, React.createElement(Page)),
    ),
  )
  await waitFor(() => screen.getByText('81930'), { timeout: 15000 })
  assert.ok(container.querySelector('.basic-set'))
  assert.ok(container.querySelector('.dps'))
  assert.equal(container.querySelector('.wsj-page'), null)
  screen.getByText('战斗配置')
  screen.getByText('伤害计算')
  fireEvent.click(screen.getByLabelText('秘籍设置'))
  await waitFor(() => screen.getByText('云飞玉皇'), { timeout: 5000 })
  const { 秒伤计算 } = require('../../src/计算模块/计算函数')
  store.dispatch(actions.更新网络延迟(0))
  store.dispatch(秒伤计算({ 是否更新显示计算结果: true }))
  await waitFor(() => assert.equal(container.querySelector('#Guide_8')?.textContent, '83142'), {
    timeout: 10000,
  })
  fireEvent.click(container.querySelector('#Guide_12'))
  const preset = data.默认数据.增益快捷设置数据.find((item) => item.快捷名称 === '开荒拉满')
  for (const section of ['.zengyi-title-text', '.tuandui-zengyi-header']) {
    const button = within(container.querySelector(section)).getByRole('button', {
      name: '快捷设置',
    })
    fireEvent.mouseEnter(button)
    const menuItem = await screen.findByRole('menuitem', { name: '开荒拉满' })
    fireEvent.click(menuItem)
    fireEvent.mouseLeave(button)
    await waitFor(() => assert.ok(!screen.queryByRole('menuitem', { name: '开荒拉满' })))
  }
  assert.deepEqual(store.getState().data.增益数据, {
    阵眼: preset.阵眼,
    小吃: preset.小吃,
    团队增益: preset.团队增益,
  })
  for (const section of ['.zengyi-title-text', '.tuandui-zengyi-header']) {
    const button = within(container.querySelector(section)).getByRole('button', {
      name: '快捷设置',
    })
    fireEvent.mouseEnter(button)
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Excel v1.8' }))
    fireEvent.mouseLeave(button)
    await waitFor(() => assert.ok(!screen.queryByRole('menuitem', { name: 'Excel v1.8' })))
  }
  const excel = data.默认数据.增益快捷设置数据.find((x) => x.快捷名称 === 'Excel v1.8')
  assert.deepEqual(store.getState().data.增益数据, {
    阵眼: excel.阵眼,
    小吃: excel.小吃,
    团队增益: excel.团队增益,
  })
  const toggle = container.querySelector('#Guide_14 input')
  if (!toggle.checked) fireEvent.click(toggle)
  await waitFor(() => assert.ok(Number(container.querySelector('#Guide_8').textContent) > 83142))
  console.log(
    'Excel v1.8 default gear, zero delay',
    container.querySelector('#Guide_8').textContent,
  )
  fireEvent.click(toggle)
  await waitFor(() => assert.equal(container.querySelector('#Guide_8').textContent, '83142'))
  unmount()
  console.log(
    'Shared template DOM passed: layout, default DPS, secrets drawer, delay recompute, progression presets',
  )
}
run()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => {
    dom.window.close()
    process.exit(process.exitCode || 0)
  })
