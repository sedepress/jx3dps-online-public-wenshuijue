/** A deliberately scoped Excel interpreter for the supplied 问水诀 workbook.
 * Formulas are parsed, never eval'd. No cached formula result is used at runtime.
 */
export type Model = {
  cells: Record<string, Record<string, any>>
  names: Record<string, string>
  bounds: Record<string, number[]>
}
type Ref = { sheet: string; r: number; c: number; rows: number; cols: number }
type Node = { kind: string; value?: any; args?: Node[] }
const col = (s: string) => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0)
const letters = (n: number): string =>
  n ? letters(Math.floor((n - 1) / 26)) + String.fromCharCode(65 + ((n - 1) % 26)) : ''
const num = (v: any): number => {
  if (v === null || v === undefined) return 0
  if (v === '') throw Error('#VALUE! empty text')
  const n = typeof v === 'string' && v.endsWith('%') ? Number(v.slice(0, -1)) / 100 : Number(v)
  if (!Number.isFinite(n)) throw Error(`#VALUE! 非数值: ${v}`)
  return n
}
const str = (v: any): string => (v == null ? '' : String(v))
const compare = (a: any, b: any) => {
  if (a == null) a = typeof b === 'string' ? '' : 0
  if (b == null) b = typeof a === 'string' ? '' : 0
  if (typeof a !== typeof b) return typeof a === 'string' ? 1 : -1
  if (typeof a === 'string') {
    a = a.toLowerCase()
    b = b.toLowerCase()
  }
  return a === b ? 0 : a > b ? 1 : -1
}

function parse(formula: string): Node {
  const tokens: string[] = []
  const regex =
    /\s*("(?:[^"]|"")*"|'(?:[^']|'')*'|(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?|[A-Za-z_\u0080-\uffff$\\][A-Za-z0-9_\u0080-\uffff.$\\]*|<>|>=|<=|.)/g
  let m: RegExpExecArray | null
  while ((m = regex.exec(formula.replace(/^=/, '')))) tokens.push(m[1])
  let i = 0
  const precedence = {
    '=': 1,
    '<>': 1,
    '>': 1,
    '<': 1,
    '>=': 1,
    '<=': 1,
    '&': 2,
    '+': 3,
    '-': 3,
    '*': 4,
    '/': 4,
    '^': 5,
  }
  const expr = (min = 0): Node => {
    const t = tokens[i++]
    if (t === undefined) throw Error(`公式不完整: ${formula}`)
    let n: Node
    if (t === '(') {
      n = expr()
      if (tokens[i++] !== ')') throw Error('缺少右括号')
    } else if (t === '-' || t === '+') n = { kind: 'unary', value: t, args: [expr(5)] }
    else if (t.startsWith('"')) n = { kind: 'literal', value: t.slice(1, -1).replace(/""/g, '"') }
    else if (/^(\d|\.)/.test(t)) n = { kind: 'literal', value: Number(t) }
    else if (tokens[i] === '(') {
      i++
      const args: Node[] = []
      while (tokens[i] !== ')') {
        args.push(tokens[i] === ',' ? { kind: 'literal', value: null } : expr())
        if (tokens[i] !== ',') break
        i++
      }
      if (tokens[i++] !== ')') throw Error(`函数括号: ${formula}`)
      n = { kind: 'call', value: t, args }
    } else {
      let ref = t
      if (tokens[i] === '!') {
        i++
        ref += '!' + tokens[i++]
      }
      if (tokens[i] === ':') {
        i++
        ref += ':' + tokens[i++]
      }
      n = { kind: 'ref', value: ref }
    }
    while (tokens[i] === '%') {
      i++
      n = { kind: 'binary', value: '/', args: [n, { kind: 'literal', value: 100 }] }
    }
    while (i < tokens.length && precedence[tokens[i]] >= min) {
      const op = tokens[i++],
        p = precedence[op]
      n = { kind: 'binary', value: op, args: [n, expr(p + 1)] }
    }
    return n
  }
  const result = expr()
  if (i !== tokens.length) throw Error(`无法解析: ${formula} (${tokens.slice(i).join('')})`)
  return result
}

// Formulas/references are immutable workbook structure, unlike calculated
// values. Share their parsed forms across candidate-equipment calculations.
const parsedModels = new WeakMap<Model, { ast: Map<string, Node>; refs: Map<string, Ref> }>()
const wildcardPatterns = new Map<string, RegExp>()

export class WorkbookEngine {
  private cache = new Map<string, any>()
  private ast: Map<string, Node>
  private refs: Map<string, Ref>
  private ranges = new Map<string, any[]>()
  private dependents = new Map<string, Set<string>>()
  private active?: string
  private visiting = new Set<string>()
  constructor(
    public model: Model,
    public inputs: Record<string, any> = {},
    private memoizeRanges = true,
  ) {
    let parsed = parsedModels.get(model)
    if (!parsed) {
      parsed = { ast: new Map(), refs: new Map() }
      parsedModels.set(model, parsed)
    }
    this.ast = parsed.ast
    this.refs = parsed.refs
  }
  private dependOn(key: string) {
    if (!this.active || this.active === key) return
    let parents = this.dependents.get(key)
    if (!parents) this.dependents.set(key, (parents = new Set()))
    parents.add(this.active)
  }
  /** Reuse only results whose observed dependencies have not changed.
   * Dependency edges accumulate conservatively across branches; values remain
   * isolated per engine. A changed input invalidates cells AND cached ranges.
   */
  fork(inputs: Record<string, any>): WorkbookEngine {
    const next = new WorkbookEngine(this.model, inputs, this.memoizeRanges)
    next.dependents = this.dependents
    const dirty = new Set<string>()
    for (const key of new Set([...Object.keys(this.inputs), ...Object.keys(inputs)])) {
      if (
        !Object.is(this.inputs[key], inputs[key]) ||
        Object.prototype.hasOwnProperty.call(this.inputs, key) !==
          Object.prototype.hasOwnProperty.call(inputs, key)
      )
        dirty.add(key)
    }
    for (const key of dirty) for (const parent of this.dependents.get(key) || []) dirty.add(parent)
    for (const [key, value] of this.cache) if (!dirty.has(key)) next.cache.set(key, value)
    for (const [key, value] of this.ranges) if (!dirty.has(key)) next.ranges.set(key, value)
    return next
  }
  values(text: string, sheet = '配装计算器'): any[] {
    return this.list(this.reference(this.model.names[text] || text, sheet))
  }
  reference(text: string, sheet: string): Ref {
    const key = `${sheet}!${text}`
    const previous = this.refs.get(key)
    if (previous) return previous
    const parts = text.replace(/\$/g, '').split('!')
    if (parts.length > 1) {
      sheet = parts[0].replace(/^'|'$/g, '').replace(/''/g, "'")
      text = parts[1]
    } else text = parts[0]
    if (!this.model.cells[sheet]) throw Error(`未知工作表: ${sheet}`)
    const [a, b = a] = text.split(':')
    const split = (v: string) => {
      const m = /^([A-Z]+)(\d*)$/.exec(v)
      if (!m) throw Error(`无效引用: ${v}`)
      return [Number(m[2]) || 1, col(m[1])]
    }
    const [r, c] = split(a),
      [endR, endC] = split(b)
    const result = {
      sheet,
      r,
      c,
      rows: (/\d/.test(b) ? endR : this.model.bounds[sheet][0]) - r + 1,
      cols: endC - c + 1,
    }
    this.refs.set(key, result)
    return result
  }
  cell(sheet: string, address: string): any {
    address = address.replace(/\$/g, '')
    const key = `${sheet}!${address}`
    this.dependOn(key)
    if (Object.prototype.hasOwnProperty.call(this.inputs, key)) return this.inputs[key]
    if (this.cache.has(key)) return this.cache.get(key)
    if (this.visiting.has(key)) throw Error(`循环引用: ${key}`)
    const raw = this.model.cells[sheet]?.[address] ?? null
    if (typeof raw !== 'string' || !raw.startsWith('=')) return raw
    if (raw.includes('#REF!')) throw Error('#REF!')
    this.visiting.add(key)
    const parent = this.active
    this.active = key
    try {
      if (!this.ast.has(raw)) this.ast.set(raw, parse(raw))
      const result = this.scalar(this.evaluate(this.ast.get(raw)!, sheet, address)) ?? 0
      if (typeof result === 'number' && !Number.isFinite(result)) throw Error('计算溢出或除零')
      this.cache.set(key, result)
      return result
    } catch (e) {
      throw Error(`${key}: ${(e as Error).message}`)
    } finally {
      this.active = parent
      this.visiting.delete(key)
    }
  }
  private scalar(v: any): any {
    return v && typeof v === 'object' && 'sheet' in v
      ? this.cell(v.sheet, `${letters(v.c)}${v.r}`)
      : v
  }
  private list(v: any): any[] {
    if (!v || typeof v !== 'object' || !('sheet' in v)) return [v]
    const key = `@range:${v.sheet}!${v.r},${v.c},${v.rows},${v.cols}`
    this.dependOn(key)
    if (this.memoizeRanges && this.ranges.has(key)) return this.ranges.get(key)!
    const result: any[] = []
    // Excel full-column aggregate ranges have empty tails. Keep populated bounds.
    const end = Math.min(v.r + v.rows - 1, this.model.bounds[v.sheet][0])
    const parent = this.active
    this.active = key
    try {
      for (let r = v.r; r <= end; r++)
        for (let c = v.c; c < v.c + v.cols; c++) {
          try {
            result.push(this.cell(v.sheet, `${letters(c)}${r}`))
          } catch (e) {
            if ((e as Error).message.endsWith('#REF!')) result.push(e)
            else throw e
          }
        }
    } finally {
      this.active = parent
    }
    if (this.memoizeRanges) this.ranges.set(key, result)
    return result
  }
  private criterion(value: any, criterion: any): boolean {
    if (value instanceof Error) return false // COUNTIF ignores error cells in its range.
    if (typeof criterion !== 'string') return compare(value, criterion) === 0
    const m = /^(>=|<=|<>|>|<|=)?(.*)$/.exec(criterion)!
    const op = m[1] || '=',
      text = m[2]
    if (/[*?~]/.test(text)) {
      let matcher = wildcardPatterns.get(text)
      if (!matcher) {
        let pattern = ''
        for (let i = 0; i < text.length; i++) {
          const c = text[i]
          if (c === '~' && i + 1 < text.length)
            pattern += text[++i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          else
            pattern += c === '*' ? '.*' : c === '?' ? '.' : c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        }
        matcher = new RegExp(`^${pattern}$`, 'i')
        if (wildcardPatterns.size >= 4096) wildcardPatterns.clear()
        wildcardPatterns.set(text, matcher)
      }
      const match = matcher.test(str(value))
      return op === '<>' ? !match : match
    }
    const target = text !== '' && Number.isFinite(Number(text)) ? Number(text) : text
    if (typeof target === 'number' && typeof value === 'string') {
      if (value === '' || !Number.isFinite(Number(value))) return op === '<>'
      value = Number(value)
    }
    const c = compare(value, target)
    return { '=': c === 0, '<>': c !== 0, '>': c > 0, '<': c < 0, '>=': c >= 0, '<=': c <= 0 }[op]!
  }
  evaluate(n: Node, sheet: string, address = 'A1'): any {
    const ev = (x: Node) => this.evaluate(x, sheet, address)
    const val = (x: Node) => this.scalar(ev(x))
    const a = n.args || []
    if (n.kind === 'literal') return n.value
    if (n.kind === 'ref') {
      if (n.value === 'TRUE' || n.value === 'FALSE') return n.value === 'TRUE'
      if (this.model.names[n.value]) return this.reference(this.model.names[n.value], sheet)
      return this.reference(n.value, sheet)
    }
    if (n.kind === 'unary') return num(val(a[0])) * (n.value === '-' ? -1 : 1)
    if (n.kind === 'binary') {
      const x = val(a[0]),
        y = val(a[1])
      switch (n.value) {
        case '+':
          return num(x) + num(y)
        case '-':
          return num(x) - num(y)
        case '*':
          return num(x) * num(y)
        case '/':
          if (num(y) === 0) throw Error('#DIV/0!')
          return num(x) / num(y)
        case '^':
          return num(x) ** num(y)
        case '&':
          return str(x) + str(y)
        case '=':
          return compare(x, y) === 0
        case '<>':
          return compare(x, y) !== 0
        case '>':
          return compare(x, y) > 0
        case '<':
          return compare(x, y) < 0
        case '>=':
          return compare(x, y) >= 0
        case '<=':
          return compare(x, y) <= 0
      }
    }
    const f = n.value.toUpperCase()
    if (f === 'IF') return val(a[0]) ? ev(a[1]) : a[2] ? ev(a[2]) : false
    if (f === 'IFERROR') {
      try {
        return this.scalar(ev(a[0]))
      } catch (e) {
        if (/#(DIV\/0!|VALUE!|REF!|N\/A|NUM!|NAME\?)/.test((e as Error).message)) return ev(a[1])
        throw e
      }
    }
    if (f === 'AND') return a.every((x) => !!val(x))
    if (f === 'OR') return a.some((x) => !!val(x))
    if (f === 'CHOOSE') return ev(a[num(val(a[0]))])
    if (f === 'ROW' || f === 'COLUMN') {
      const r = a[0] ? ev(a[0]) : this.reference(address, sheet)
      return f === 'ROW' ? r.r : r.c
    }
    if (f === 'INDEX') {
      const r = ev(a[0]),
        row = num(val(a[1])),
        c = a[2] ? num(val(a[2])) : 1
      if (row < 1 || c < 1 || row > r.rows || c > r.cols) throw Error('#REF! INDEX')
      return { ...r, r: r.r + row - 1, c: r.c + c - 1, rows: 1, cols: 1 }
    }
    if (f === 'OFFSET') {
      const r = ev(a[0])
      return {
        ...r,
        r: r.r + num(val(a[1])),
        c: r.c + num(val(a[2])),
        rows: a[3] ? num(val(a[3])) : r.rows,
        cols: a[4] ? num(val(a[4])) : r.cols,
      }
    }
    if (f === 'MATCH') {
      const target = val(a[0]),
        range = ev(a[1]),
        mode = a[2] ? num(val(a[2])) : 1
      // Read lazily: rows beyond an exact match can depend on the current cell.
      let best = -1
      const length =
        Math.min(range.rows, this.model.bounds[range.sheet][0] - range.r + 1) * range.cols
      for (let i = 0; i < length; i++) {
        const v = this.cell(
          range.sheet,
          `${letters(range.c + (i % range.cols))}${range.r + Math.floor(i / range.cols)}`,
        )
        if (mode === 0 && this.criterion(v, target)) return i + 1
        if (mode !== 0 && (mode > 0 ? compare(v, target) <= 0 : compare(v, target) >= 0)) best = i
      }
      if (best >= 0) return best + 1
      throw Error('#N/A MATCH')
    }
    if (['COUNTIF', 'COUNTIFS', 'SUMIF', 'SUMIFS'].includes(f)) {
      const isSum = f.startsWith('SUM'),
        multi = f.endsWith('IFS')
      const sumRange = isSum ? this.list(ev(a[multi ? 0 : a[2] ? 2 : 0])) : []
      const conditions: [any[], any][] = []
      if (multi)
        for (let i = isSum ? 1 : 0; i < a.length; i += 2)
          conditions.push([this.list(ev(a[i])), val(a[i + 1])])
      else conditions.push([this.list(ev(a[0])), val(a[1])])
      return conditions[0][0].reduce(
        (total, _, i) =>
          total +
          (conditions.every(([r, c]) => this.criterion(r[i], c))
            ? isSum
              ? typeof sumRange[i] === 'number'
                ? sumRange[i]
                : 0
              : 1
            : 0),
        0,
      )
    }
    const values = a.map(val)
    const numbers = () =>
      a.flatMap((x) => this.list(ev(x))).filter((v) => typeof v === 'number') as number[]
    switch (f) {
      case 'INT':
        return Math.floor(num(values[0]))
      case 'ROUND': {
        const p = 10 ** num(values[1]),
          v = num(values[0])
        return (Math.sign(v) * Math.round(Math.abs(v) * p + 1e-10)) / p
      }
      case 'CEILING':
        return Math.ceil(num(values[0]) / num(values[1])) * num(values[1])
      case 'MAX': {
        const n = numbers()
        return n.length ? Math.max(...n) : 0
      }
      case 'MIN': {
        const n = numbers()
        return n.length ? Math.min(...n) : 0
      }
      case 'SUM':
        return numbers().reduce((s, v) => s + v, 0)
      case 'SUMPRODUCT': {
        const arrays = a.map((x) => this.list(ev(x)))
        return arrays[0].reduce(
          (s, _, i) => s + arrays.reduce((p, r) => p * (typeof r[i] === 'number' ? r[i] : 0), 1),
          0,
        )
      }
      case 'LEFT':
        return str(values[0]).slice(0, a[1] ? num(values[1]) : 1)
      case 'RIGHT':
        return str(values[0]).slice(-(a[1] ? num(values[1]) : 1))
      case 'MID':
        return str(values[0]).slice(num(values[1]) - 1, num(values[1]) - 1 + num(values[2]))
      case 'LEN':
        return str(values[0]).length
      case 'LENB':
        return [...str(values[0])].reduce((sum, c) => sum + (c.charCodeAt(0) > 255 ? 2 : 1), 0)
      case 'VALUE':
        return num(values[0])
      case 'FIND': {
        const i = str(values[1]).indexOf(str(values[0]), a[2] ? num(values[2]) - 1 : 0)
        if (i < 0) throw Error('#VALUE! FIND')
        return i + 1
      }
      case 'SUBSTITUTE':
        return str(values[0]).split(str(values[1])).join(str(values[2]))
      case 'REPT':
        return str(values[0]).repeat(num(values[1]))
      default:
        throw Error(`不支持的函数: ${f}`)
    }
  }
}
