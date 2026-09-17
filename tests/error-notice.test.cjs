const assert = require('node:assert/strict')
const test = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')
const React = require('react')

function loadModule(relative, globals = {}, mocks = {}) {
  const filename = path.resolve(__dirname, '..', relative)
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8').replaceAll('import.meta.env', '({ DEV: false })'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText
  const module = { exports: {} }
  const requireLocal = name => {
    if (mocks[name]) return mocks[name]
    if (name.endsWith('.css')) return {}
    if (!name.startsWith('.')) return require(name)
    const target = path.resolve(path.dirname(filename), name)
    return loadModule(path.relative(path.resolve(__dirname, '..'), target + (fs.existsSync(target + '.ts') ? '.ts' : '.tsx')), globals, mocks)
  }
  vm.runInNewContext(source, { module, exports: module.exports, require: requireLocal, ...globals }, { filename })
  return module.exports
}

function harness() {
  const elements = []
  let active
  let cursor
  const document = {
    getElementById: id => elements.find(element => element.id === id),
    createElement: () => ({ remove() { elements.splice(elements.indexOf(this), 1) } }),
    body: { appendChild: element => elements.push(element) },
  }
  const { ErrorNotice } = loadModule('src/components/ErrorNotice.tsx', { document }, {
    react: {
      useState(initial) {
        const instance = active
        const index = cursor++
        if (!(index in instance.states)) instance.states[index] = initial
        return [instance.states[index], next => { instance.states[index] = next }]
      },
      useEffect(effect) { if (!active.mounted) active.effects.push(effect) },
    },
    'react-dom': { createPortal: (node, host) => ({ node, host }) },
  })
  const render = instance => {
    active = instance
    cursor = 0
    return ErrorNotice(instance.props)
  }
  const mount = props => {
    const instance = { props, states: [], effects: [], mounted: false }
    render(instance)
    instance.cleanups = instance.effects.map(effect => effect())
    instance.mounted = true
    return instance
  }
  return { elements, mount, render, unmount: instance => instance.cleanups.forEach(cleanup => cleanup()) }
}

test('inline and fixed errors use the same global notice, retaining normalized message, ID and retry', () => {
  const { AhaToast } = loadModule('src/AhaToast.tsx')
  let retried = 0
  const actions = React.createElement('button', { onClick: () => retried++ }, '重试')
  for (const variant of ['inline', 'fixed']) {
    const result = AhaToast({ kind: 'error', variant, error: { message: '应用尚未发布', error_id: 'ERR-123456' }, actions })
    assert.equal(result.type.name, 'ErrorNotice')
    assert.equal(result.props.children, '应用尚未发布')
    assert.equal(result.props.errorId, 'ERR-123456')
    result.props.actions.props.onClick()
  }
  assert.equal(retried, 2)
  const status = AhaToast({ children: '链接已复制', variant: 'inline' })
  assert.equal(status.type, 'div')
  assert.equal(status.props.role, 'status')
  assert.ok(status.props.className.includes('is-inline'))
})

test('errors from different surfaces share one body-level stack with working actions and alert semantics', () => {
  const h = harness()
  let retried = 0
  const actions = React.createElement('button', { onClick: () => retried++ }, '重试')
  const first = h.mount({ children: '请求失败', resetKey: 'first', errorId: 'ERR-123456', actions })
  const second = h.mount({ children: '支付失败', resetKey: 'second' })
  const a = h.render(first)
  const b = h.render(second)
  assert.equal(h.elements.length, 1)
  assert.equal(a.host, b.host)
  assert.equal(a.host.id, 'aha-error-stack')
  assert.equal(a.node.props.role, 'alert')
  assert.equal(a.node.props['aria-live'], 'assertive')
  const content = a.node.props.children[1]
  assert.equal(content.props.children[1].props.errorId, 'ERR-123456')
  a.node.props.children[2].props.children.props.onClick()
  assert.equal(retried, 1)
  let stopped = false
  a.node.props.onClick({ stopPropagation() { stopped = true } })
  assert.equal(stopped, true)
  h.unmount(first)
  assert.equal(h.elements.length, 1)
  h.unmount(second)
  assert.equal(h.elements.length, 0)
})

test('dismissal hides only that error, changed errors reappear, and remounts leave no stale host', () => {
  const h = harness()
  const first = h.mount({ children: '加载失败', resetKey: 'load' })
  const second = h.mount({ children: '保存失败', resetKey: 'save' })
  const close = h.render(first).node.props.children[3]
  assert.equal(close.props['aria-label'], '关闭错误提示')
  close.props.onClick()
  assert.equal(h.render(first), null)
  assert.ok(h.render(second))
  first.props = { children: '网络已断开', resetKey: 'network' }
  assert.ok(h.render(first))
  h.unmount(first)
  h.unmount(second)
  const remounted = h.mount({ children: '重试失败', resetKey: 'retry' })
  assert.equal(h.elements.length, 1)
  assert.equal(h.render(remounted).host, h.elements[0])
  h.unmount(remounted)
  assert.equal(h.elements.length, 0)
})
