const fs = require('fs')
const path = require('path')
const ts = require('typescript')
const Module = require('module')
const { JSDOM } = require('jsdom')
const dom = new JSDOM('<html><head></head><body></body></html>', {
  url: 'http://localhost/dps/wsj',
  pretendToBeVisual: true,
})
for (const name of [
  'window',
  'document',
  'HTMLElement',
  'HTMLBodyElement',
  'HTMLHtmlElement',
  'Element',
  'Node',
  'SVGElement',
  'ShadowRoot',
  'MutationObserver',
  'localStorage',
  'location',
  'Event',
  'CustomEvent',
])
  global[name] = dom.window[name]
global.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window)
global.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window)
const style = dom.window.getComputedStyle.bind(dom.window)
global.getComputedStyle = dom.window.getComputedStyle = (el) => style(el)
global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
global.Worker = class {
  postMessage() {}
  terminate() {}
  addEventListener() {}
  removeEventListener() {}
}
dom.window.matchMedia = () => ({
  matches: false,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {},
})
const original = Module._resolveFilename
Module._resolveFilename = function (name, ...args) {
  return original.call(
    this,
    name.startsWith('@/')
      ? path.resolve(__dirname, '../../src', name.slice(2))
      : name.startsWith('src/')
        ? path.resolve(__dirname, '../..', name)
        : name,
    ...args,
  )
}
for (const ext of ['.ts', '.tsx'])
  require.extensions[ext] = (mod, filename) =>
    mod._compile(
      ts.transpileModule(
        fs
          .readFileSync(filename, 'utf8')
          .replace(/import\.meta\.url/g, JSON.stringify('file://' + filename)),
        {
          fileName: filename,
          compilerOptions: {
            module: 1,
            target: 7,
            jsx: ts.JsxEmit.ReactJSX,
            esModuleInterop: true,
          },
        },
      ).outputText,
      filename,
    )
for (const ext of ['.css', '.less', '.png', '.svg', '.jpg', '.gif', '.webp'])
  require.extensions[ext] = (mod) => {
    mod.exports = {}
  }
module.exports = { dom }
