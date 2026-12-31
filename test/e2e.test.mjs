import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createConfigShare, createHttpHandler } from '../index.js'

const rootDir = fileURLToPath(new URL('..', import.meta.url))
const e2eDir = join(rootDir, 'test', 'e2e')
const reactLite = readFileSync(join(e2eDir, 'react-lite.js'), 'utf8')
const harness = readFileSync(join(e2eDir, 'harness.js'), 'utf8')
const clientSource = readFileSync(join(rootDir, 'client.js'), 'utf8')
const REDACTED = '__DSH_CONFIG_SHARE_REDACTED__'

function findBrowser() {
  const candidates = [
    process.env.DSH_E2E_BROWSER,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean)
  return candidates.find((candidate) => existsSync(candidate)) || null
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

class CDP {
  constructor(ws) {
    this.ws = ws
    this.nextId = 1
    this.pending = new Map()
    ws.addEventListener('message', (event) => {
      let message
      try {
        message = JSON.parse(typeof event.data === 'string' ? event.data : Buffer.from(event.data).toString('utf8'))
      } catch {
        return
      }
      if (message.id && this.pending.has(message.id)) {
        const pending = this.pending.get(message.id)
        this.pending.delete(message.id)
        if (message.error) pending.reject(new Error(message.error.message || 'CDP error'))
        else pending.resolve(message.result)
      }
    })
  }

  static async connect(url) {
    const ws = new WebSocket(url)
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true })
      ws.addEventListener('error', reject, { once: true })
    })
    return new CDP(ws)
  }

  send(method, params = {}) {
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.ws.send(JSON.stringify({ id, method, params }))
    })
  }

  async evaluate(expression) {
    const response = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (response.exceptionDetails) {
      throw new Error('Browser evaluation failed: ' + (response.exceptionDetails.exception?.description || response.exceptionDetails.text))
    }
    return response.result?.value
  }

  close() {
    try { this.ws.close() } catch {}
  }
}

function makeFixture() {
  const contextSchema = (value) => {
    if (value.defaultOverviewRange !== undefined && !['7d', '30d'].includes(value.defaultOverviewRange)) {
      throw new Error('defaultOverviewRange must be 7d or 30d')
    }
    return value
  }
  contextSchema.type = 'object'
  contextSchema.meta = { default: {} }
  contextSchema.dict = {
    defaultOverviewRange: { type: 'string', meta: { default: '30d' } },
    balanceSource: { type: 'string', meta: { default: 'account' } },
    theme: { type: 'string', meta: { default: 'light' } },
    limits: {
      type: 'object',
      meta: { default: {} },
      dict: {
        max: { type: 'number', meta: { default: 10 } },
        mode: { type: 'string', meta: { default: 'fast' } },
      },
    },
    tags: { type: 'array', meta: { default: ['a', 'b'] } },
  }
  const secretSchema = (value) => {
    if (value.keep !== undefined && typeof value.keep !== 'number') throw new Error('keep must be a number')
    return value
  }
  secretSchema.type = 'object'
  secretSchema.meta = { default: {} }
  secretSchema.dict = {
    apiKey: { type: 'string', meta: { default: '' } },
    nested: {
      type: 'object',
      meta: { default: {} },
      dict: {
        password: { type: 'string', meta: { default: 'pw-default' } },
      },
    },
    keep: { type: 'number', meta: { default: 1 } },
  }
  const entries = [
    {
      id: 'dsh-context',
      options: {
        id: 'dsh-context',
        name: 'dsh-context',
        config: {
          defaultOverviewRange: '30d',
          balanceSource: 'account',
          theme: 'dark',
          limits: { max: 50, mode: 'fast' },
          tags: ['a', 'b', 'c'],
        },
      },
      fiber: {
        effectiveConfig: {
          defaultOverviewRange: '30d',
          balanceSource: 'account',
          theme: 'dark',
          limits: { max: 50, mode: 'fast' },
          tags: ['a', 'b', 'c'],
        },
        runtime: {
          Config: contextSchema,
        },
      },
    },
    {
      id: 'secret-plugin',
      options: { id: 'secret-plugin', name: 'secret-plugin', config: { apiKey: 'local-api', nested: { password: 'local-pw' }, keep: 1 } },
      fiber: {
        effectiveConfig: { apiKey: 'local-api', nested: { password: 'local-pw' }, keep: 1 },
        runtime: {
          Config: secretSchema,
        },
      },
    },
    {
      id: 'fallback-plugin',
      options: { id: 'fallback-plugin', name: 'fallback-plugin', config: { note: 'local-note' } },
      fiber: {
        effectiveConfig: { note: 'local-note' },
        runtime: {
          // A validator without structural defaults: delta export must fall back to full.
          Config: (value) => value,
        },
      },
    },
    {
      id: 'multi-a',
      options: { id: 'multi-a', name: 'multi-plugin', config: { mode: 'a' } },
      fiber: { effectiveConfig: { mode: 'a' }, runtime: { Config: (value) => value } },
    },
    {
      id: 'multi-b',
      options: { id: 'multi-b', name: 'multi-plugin', config: { mode: 'b' } },
      fiber: { effectiveConfig: { mode: 'b' }, runtime: { Config: (value) => value } },
    },
  ]
  const bundles = [
    {
      name: 'dsh-context',
      official: false,
      installed: true,
      enabled: true,
      version: '0.101.3',
      meta: { title: { zh: '上下文 (dsh-context)', en: 'Context (dsh-context)' } },
      rows: [{ rowId: 'dsh-context', moduleName: 'dsh-context', entryId: 'include:dsh-context' }],
    },
    {
      name: 'secret-plugin',
      official: false,
      installed: true,
      enabled: true,
      version: '1.0.0',
      meta: { title: { zh: '密钥插件', en: 'Secret plugin' } },
      rows: [{ rowId: 'secret-plugin', moduleName: 'secret-plugin', entryId: 'include:secret-plugin' }],
    },
    {
      name: 'fallback-plugin',
      official: false,
      installed: true,
      enabled: true,
      version: '1.0.0',
      meta: { title: { zh: '回退插件', en: 'Fallback plugin' } },
      rows: [{ rowId: 'fallback-plugin', moduleName: 'fallback-plugin', entryId: 'include:fallback-plugin' }],
    },
    {
      name: 'multi-plugin',
      official: false,
      installed: true,
      enabled: true,
      version: '1.0.0',
      meta: { title: { zh: '多行插件', en: 'Multi row plugin' } },
      rows: [
        { rowId: 'multi-a', moduleName: 'multi-plugin', entryId: 'include:multi-a' },
        { rowId: 'multi-b', moduleName: 'multi-plugin', entryId: 'include:multi-b' },
      ],
    },
  ]
  const editor = {
    entries,
    configuration() {
      return entries.map((entry) => ({ entry, inserted: true }))
    },
    async editRow(entry, change) {
      const next = change(structuredClone(entry.options.config), structuredClone(entry.options.config))
      entry.options.config = structuredClone(next)
      entry.fiber.effectiveConfig = structuredClone(next)
    },
  }
  const pluginManager = {
    async listPlugins() {
      return entries.map((entry) => ({
        entryId: `include:${entry.id}`,
        patchId: entry.id,
        moduleName: entry.id,
        enabled: true,
        fiberPhase: 'active',
        meta: { title: { zh: entry.id, en: entry.id } },
      }))
    },
    async listBundles() {
      return structuredClone(bundles)
    },
  }
  return { entries, bundles, editor, pluginManager }
}

async function waitForCondition(fn, label, timeout = 10000) {
  const deadline = Date.now() + timeout
  let lastError = null
  while (Date.now() < deadline) {
    try {
      const value = await fn()
      if (value) return value
    } catch (error) {
      lastError = error
    }
    await delay(100)
  }
  throw new Error('Timed out waiting for ' + label + (lastError ? ': ' + lastError.message : ''))
}

const browser = findBrowser()

test('browser E2E: export review, rule toggles, preflight failure, field diff, backup restore and delta export/import', { skip: browser ? false : 'Edge/Chrome not found' }, async () => {
  const fixture = makeFixture()
  const homeDir = mkdtempSync(join(tmpdir(), 'dsh-config-share-e2e-home-'))
  const browserProfile = mkdtempSync(join(tmpdir(), 'dsh-config-share-e2e-browser-'))
  const profileDir = mkdtempSync(join(tmpdir(), 'dsh-config-share-e2e-profile-'))
  for (const [name, pkg] of [
    ['dsh-context', { name: 'dsh-context', version: '0.101.3', repository: { url: 'https://github.com/example/dsh-context.git' } }],
    ['secret-plugin', { name: 'secret-plugin', version: '1.0.0', private: true }],
  ]) {
    const directory = join(profileDir, 'node_modules', ...name.split('/'))
    mkdirSync(directory, { recursive: true })
    writeFileSync(join(directory, 'package.json'), JSON.stringify(pkg), 'utf8')
  }
  const service = createConfigShare({
    editor: fixture.editor,
    pluginManager: fixture.pluginManager,
    runtimeVersion: '0.4.0-rc.2',
    profile: 'desktop',
    profileDir,
    installTimes: new Map(),
    homeDir,
    infoCacheMs: 0,
    now: () => Date.now(),
  })
  const handler = createHttpHandler(service)
  const html = [
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>config-share e2e</title></head>',
    '<body><div id="root"></div>',
    '<script src="/react-lite.js"></script>',
    '<script>window.__ModuleLoader__={load:function(c){window.__pluginConfig=c}}</script>',
    '<script src="/client.js"></script>',
    '<script src="/harness.js"></script>',
    '</body></html>',
  ].join('')
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    if (url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(html)
      return
    }
    if (url.pathname === '/react-lite.js' || url.pathname === '/harness.js' || url.pathname === '/client.js') {
      const body = url.pathname === '/react-lite.js' ? reactLite : url.pathname === '/harness.js' ? harness : clientSource
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(body)
      return
    }
    if (url.pathname === '/plugins/dsh-config-share' || url.pathname.startsWith('/plugins/dsh-config-share/')) {
      handler(req, res).catch((error) => {
        res.writeHead(500)
        res.end(String(error))
      })
      return
    }
    res.writeHead(404)
    res.end('not found')
  })
  let child = null
  let cdp = null
  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const port = server.address().port
    child = spawn(browser, [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--remote-debugging-port=0',
      '--user-data-dir=' + browserProfile,
      'about:blank',
    ], { stdio: 'ignore' })
    let browserExit = null
    child.on('exit', (code, signal) => { browserExit = { code, signal } })
    const portFile = join(browserProfile, 'DevToolsActivePort')
    let devtoolsPort = null
    const portDeadline = Date.now() + 15000
    while (Date.now() < portDeadline) {
      if (browserExit) {
        throw new Error(`browser exited before opening the DevTools port (code ${browserExit.code}, signal ${browserExit.signal || 'none'})`)
      }
      if (existsSync(portFile)) {
        const lines = readFileSync(portFile, 'utf8').trim().split(/\r?\n/)
        devtoolsPort = Number(lines[0])
        if (Number.isFinite(devtoolsPort) && devtoolsPort > 0) break
      }
      await delay(100)
    }
    if (!devtoolsPort) throw new Error('browser did not open the DevTools port within 15 seconds')
    const targets = await (await fetch(`http://127.0.0.1:${devtoolsPort}/json/list`)).json()
    const target = targets.find((item) => item.type === 'page')
    assert.ok(target, 'browser page target')
    cdp = await CDP.connect(target.webSocketDebuggerUrl)
    await cdp.send('Page.enable')
    await cdp.send('Runtime.enable')

    const waitFor = async (expression, label, timeout = 10000) => {
      try {
        return await waitForCondition(() => cdp.evaluate(expression), label, timeout)
      } catch (error) {
        const body = await cdp.evaluate('document.body ? document.body.innerText : ""').catch(() => '')
        const errors = await cdp.evaluate('window.__e2e && window.__e2e.errors ? window.__e2e.errors : []').catch(() => [])
        throw new Error(error.message + '\nBody:\n' + String(body).slice(0, 2500) + '\nErrors:\n' + JSON.stringify(errors, null, 2))
      }
    }
    const bodyText = () => cdp.evaluate('document.body ? document.body.innerText : ""')
    const clickButton = async (text) => {
      const clicked = await cdp.evaluate(`(() => { const b = Array.from(document.querySelectorAll('button')).find((item) => !item.disabled && (item.textContent || '').includes(${JSON.stringify(text)})); if (!b) return false; b.click(); return true })()`)
      assert.equal(clicked, true, 'button should be clickable: ' + text)
      await delay(120)
    }
    const clickSelector = async (selector) => {
      const clicked = await cdp.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true })()`)
      assert.equal(clicked, true, 'element should be clickable: ' + selector)
      await delay(120)
    }
    const clickFilter = async (text) => {
      const clicked = await cdp.evaluate(`(() => { const b = Array.from(document.querySelectorAll('.cs-filterbar button')).find((item) => (item.textContent || '').includes(${JSON.stringify(text)})); if (!b) return false; b.click(); return true })()`)
      assert.equal(clicked, true, 'filter should be clickable: ' + text)
      await delay(120)
    }
    const setInput = async (selector, value) => {
      const updated = await cdp.evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return false;
        const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
        setter.call(el, ${JSON.stringify(value)});
        el.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
      })()`)
      assert.equal(updated, true, 'input should exist: ' + selector)
      await delay(150)
    }

    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/` })
    await waitFor("document.readyState === 'complete' && window.__e2e && window.__e2e.ready === true", 'E2E harness ready', 15000)
    assert.equal(await cdp.evaluate('window.__e2e.error || ""'), '')
    await waitFor("document.body.innerText.includes('插件配置分享') && document.body.innerText.includes('secret-plugin')", 'plugin catalog rendered')

    // 1. Export review + rule toggles.
    await clickSelector('.cs-row[data-plugin-name="secret-plugin"] input[type="checkbox"]')
    await waitFor("document.querySelector('.cs-row[data-plugin-name=\"secret-plugin\"]').getAttribute('data-selected') === 'true'", 'secret-plugin selected')
    await clickButton('导出所选插件配置')
    await waitFor("document.body.innerText.includes('导出前复核')", 'export review visible')
    await waitFor("Array.from(document.querySelectorAll('.cs-review-toggle')).some((label) => label.textContent.includes('apiKey'))", 'auto-sensitive apiKey listed')
    await cdp.evaluate(`(() => { const label = Array.from(document.querySelectorAll('.cs-review-toggle')).find((item) => item.textContent.includes('apiKey')); label.querySelector('input').click(); return true })()`)
    await waitForCondition(() => service.getRules().plugins['secret-plugin']?.keep?.includes('apiKey'), 'apiKey keep rule saved')
    await setInput('.cs-review-input', 'nested.password')
    await waitFor("Array.from(document.querySelectorAll('.cs-review-item button')).some((b) => b.textContent.includes('添加路径') && !b.disabled)", 'add path button enabled')
    await clickButton('添加路径')
    await waitForCondition(() => service.getRules().plugins['secret-plugin']?.redact?.includes('nested.password'), 'nested.password redact rule saved')
    await waitFor("document.querySelector('.cs-review-item').innerText.includes('强制脱敏') && document.querySelector('.cs-review-item').innerText.includes('nested.password')", 'forced path shown in review')
    await clickButton('确认导出')
    await waitFor('window.__e2e.downloads.length > 0', 'export download captured')
    const exportedText = await cdp.evaluate(`(async () => { const d = window.__e2e.downloads[0]; const response = await fetch(d.href); return await response.text() })()`)
    const exported = JSON.parse(exportedText)
    const exportedSecret = exported.configs.find((item) => item.id === 'secret-plugin')
    assert.ok(exportedSecret)
    assert.equal(exportedSecret.config.apiKey, 'local-api')
    assert.equal(exportedSecret.config.nested.password, REDACTED)
    assert.equal(exportedSecret.config.keep, 1)
    assert.equal(exportedSecret.redactedPaths.includes('nested.password'), true)
    assert.equal(exportedSecret.redactedPaths.includes('apiKey'), false)

    // 2. Import preview: schema preflight failure, then field diff and import.
    await clickButton('导入配置')
    await waitFor("document.body.innerText.includes('点击选择配置文件')", 'import drop zone visible')
    await clickButton('粘贴 JSON')
    await waitFor("document.querySelector('.cs-textarea') !== null", 'paste textarea visible')
    const invalidDocument = {
      schema: 'dsh-config-share',
      formatVersion: 2,
      exportedAt: '2026-12-31T02:30:00.000Z',
      dshVersion: '0.4.0-rc.2',
      source: { profile: 'test' },
      configs: [{
        id: 'dsh-context',
        name: 'dsh-context',
        title: '上下文 (dsh-context)',
        config: { defaultOverviewRange: 'bogus', balanceSource: 'account' },
        bundle: { name: 'dsh-context', title: '上下文 (dsh-context)', version: '0.101.3' },
      }],
    }
    await setInput('.cs-textarea', JSON.stringify(invalidDocument, null, 2))
    await clickButton('解析配置')
    await waitFor("document.body.innerText.includes('预检失败') && document.body.innerText.includes('schema 预检失败')", 'schema preflight failure shown')
    const importDisabled = await cdp.evaluate("Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('导入所选'))?.disabled === true")
    assert.equal(importDisabled, true)
    assert.equal(fixture.editor.entries.find((entry) => entry.id === 'dsh-context').options.config.defaultOverviewRange, '30d')

    const validDocument = structuredClone(invalidDocument)
    validDocument.configs[0].config.defaultOverviewRange = '7d'
    await clickButton('更换文件')
    await waitFor("document.body.innerText.includes('点击选择配置文件')", 'drop zone visible after replace')
    await clickButton('粘贴 JSON')
    await waitFor("document.querySelector('.cs-textarea') !== null", 'paste textarea visible after replace')
    await setInput('.cs-textarea', JSON.stringify(validDocument, null, 2))
    await clickButton('解析配置')
    await waitFor("document.body.innerText.includes('可导入') && document.body.innerText.includes('将变更')", 'valid import preview shown')
    await clickButton('展开详情')
    await waitFor("Array.from(document.querySelectorAll('button')).some((b) => b.textContent.includes('预览'))", 'row preview button visible')
    await clickButton('预览')
    await waitFor("document.body.innerText.includes('字段变化') && document.body.innerText.includes('defaultOverviewRange')", 'field diff list shown')
    const diffText = await cdp.evaluate("document.querySelector('.cs-diff')?.innerText || ''")
    assert.equal(diffText.includes('30d'), true)
    assert.equal(diffText.includes('7d'), true)
    await clickFilter('有问题')
    await waitFor("document.body.innerText.includes('当前筛选下没有插件')", 'issues filter empty')
    await clickFilter('全部')
    await waitFor("document.body.innerText.includes('可导入')", 'all filter restores the group')
    await cdp.evaluate("document.querySelector('.cs-advanced-toggle input').click()")
    await waitFor("document.querySelector('.cs-subrow-check') !== null", 'advanced row checkbox visible')
    await clickButton('折叠全部')
    await waitFor("document.querySelector('.cs-subrow-check') === null", 'collapse all hides row checkboxes')
    await clickButton('展开全部')
    await waitFor("document.querySelector('.cs-subrow-check') !== null", 'expand all restores row checkboxes')
    await cdp.evaluate("document.querySelector('.cs-subrow-check').click()")
    await waitFor("Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('导入所选')).disabled === true", 'row selection toggles import button off')
    await cdp.evaluate("document.querySelector('.cs-subrow-check').click()")
    await waitFor("Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('导入所选')).disabled === false", 'row selection toggles import button on')
    await clickButton('导入所选的 1 个')
    await waitFor("document.body.innerText.includes('导入完成')", 'import result shown')
    assert.equal(fixture.editor.entries.find((entry) => entry.id === 'dsh-context').options.config.defaultOverviewRange, '7d')
    assert.equal(service.listBackups().backups.length, 1)

    // 3. Backup center: preview and restore the pre-import backup.
    const backupName = service.listBackups().backups[0].filename
    await clickButton('备份与恢复')
    await waitFor("document.body.innerText.includes('本地备份中心') && document.querySelector('.cs-backup-card') !== null", 'backup center list shown')
    assert.equal((await bodyText()).includes(backupName), true)
    await clickButton('预览并恢复')
    await waitFor("document.body.innerText.includes('正在从备份预览恢复')", 'backup restore preview shown')
    await waitFor("document.body.innerText.includes('可导入')", 'backup restore preview importable')
    await clickButton('导入所选的 1 个')
    await waitFor("document.body.innerText.includes('导入完成')", 'restore import result shown')
    assert.equal(fixture.editor.entries.find((entry) => entry.id === 'dsh-context').options.config.defaultOverviewRange, '30d')
    assert.equal(service.listBackups().backups.length, 2)

    // 4. Delta export: enable the experimental option, review delta field differences, and download.
    await clickButton('导出配置')
    await waitFor("document.querySelector('.cs-row[data-plugin-name=\"dsh-context\"]') !== null", 'export view visible again')
    await clickSelector('.cs-row[data-plugin-name="dsh-context"] input[type="checkbox"]')
    await clickSelector('.cs-row[data-plugin-name="secret-plugin"] input[type="checkbox"]')
    await clickSelector('.cs-row[data-plugin-name="fallback-plugin"] input[type="checkbox"]')
    await waitFor("document.querySelector('.cs-row[data-plugin-name=\"secret-plugin\"]').getAttribute('data-selected') === 'true'", 'secret-plugin selected again')
    await waitFor("document.querySelector('.cs-row[data-plugin-name=\"fallback-plugin\"]').getAttribute('data-selected') === 'true'", 'fallback-plugin selected')
    await clickSelector('.cs-options input[data-delta-toggle="true"]')
    await waitFor("document.querySelector('.cs-options-hint[data-delta-mode=\"true\"]') !== null", 'delta option enabled')
    const downloadsBeforeDelta = await cdp.evaluate('window.__e2e.downloads.length')
    await clickButton('导出所选插件配置')
    await waitFor("document.querySelector('.cs-review[data-export-mode=\"delta\"]') !== null", 'delta review visible')
    await waitFor(
      "document.querySelector('.cs-review').innerText.includes('增量字段差异') && document.querySelector('.cs-review').innerText.includes('theme') && document.querySelector('.cs-review').innerText.includes('limits.max') && document.querySelector('.cs-review').innerText.includes('tags[2]') && document.querySelector('.cs-review').innerText.includes('defaultOverviewRange') && document.querySelector('.cs-review').innerText.includes('恢复默认值') && document.querySelector('.cs-review').innerText.includes('已回退为完整导出') && document.querySelector('.cs-review').innerText.includes('schema 缺少可推导的结构化默认值')",
      'delta review differences shown',
    )
    const reviewDeltaText = await cdp.evaluate("document.querySelector('.cs-review').innerText")
    assert.equal(reviewDeltaText.includes('增量模式'), true)
    assert.equal(await cdp.evaluate("document.querySelector('.cs-review [data-delta-item=\"fallback\"]')?.getAttribute('data-fallback-reason') || ''"), 'schema-underivable')
    await clickButton('确认导出')
    await waitFor(`window.__e2e.downloads.length > ${downloadsBeforeDelta}`, 'delta export download captured')
    await waitFor("document.querySelector('[data-export-summary=\"delta\"]') !== null", 'delta export summary shown')
    const exportSummaryText = await cdp.evaluate("document.querySelector('[data-export-summary=\"delta\"]').innerText")
    assert.equal(exportSummaryText.includes('本次导出结果'), true)
    assert.equal(exportSummaryText.includes('增量 2 行'), true)
    assert.equal(exportSummaryText.includes('完整回退 1 行'), true)
    assert.equal(exportSummaryText.includes('数组元素增量 1 处'), true)
    assert.equal(exportSummaryText.includes('schema 缺少可推导的结构化默认值'), true)
    assert.equal(await cdp.evaluate("document.querySelector('[data-export-summary=\"delta\"] [data-fallback-row=\"fallback-plugin\"]')?.getAttribute('data-fallback-reason') || ''"), 'schema-underivable')
    const deltaText = await cdp.evaluate(`(async () => { const d = window.__e2e.downloads[window.__e2e.downloads.length - 1]; const response = await fetch(d.href); return await response.text() })()`)
    const deltaDocument = JSON.parse(deltaText)
    assert.equal(deltaDocument.formatVersion, 3)
    assert.equal(deltaDocument.exportMode, 'delta')
    const deltaContext = deltaDocument.configs.find((item) => item.id === 'dsh-context')
    assert.ok(deltaContext)
    assert.equal(deltaContext.exportMode, 'delta')
    assert.deepEqual(deltaContext.config, { theme: 'dark', limits: { max: 50 } })
    assert.deepEqual(deltaContext.arrayDeltas, {
      tags: { kind: 'array', baseLength: 2, length: 3, indices: { 2: { kind: 'value', value: 'c' } } },
    })
    assert.equal(deltaContext.removedPaths.includes('defaultOverviewRange'), true)
    assert.equal(deltaContext.removedPaths.includes('balanceSource'), true)
    assert.equal(deltaContext.removedPaths.includes('limits.mode'), true)
    assert.equal(deltaContext.removedPaths.includes('theme'), false)
    const deltaSecret = deltaDocument.configs.find((item) => item.id === 'secret-plugin')
    assert.ok(deltaSecret)
    assert.equal(deltaSecret.exportMode, 'delta')
    assert.equal(deltaSecret.config.apiKey, 'local-api')
    assert.equal(deltaSecret.config.nested.password, REDACTED)
    assert.equal(Object.hasOwn(deltaSecret.config, 'keep'), false)
    assert.equal(deltaSecret.removedPaths.includes('keep'), true)
    assert.equal(deltaSecret.redactedPaths.includes('nested.password'), true)
    const deltaFallback = deltaDocument.configs.find((item) => item.id === 'fallback-plugin')
    assert.ok(deltaFallback)
    assert.equal(deltaFallback.exportMode, 'full')
    assert.deepEqual(deltaFallback.config, { note: 'local-note' })
    assert.equal(deltaFallback.fullExportReason.code, 'schema-underivable')
    assert.equal(Object.hasOwn(deltaFallback, 'removedPaths'), false)
    assert.equal(Object.hasOwn(deltaFallback, 'arrayDeltas'), false)

    // 5. Delta import merges into the local effective configuration and shows merged field diffs.
    const contextEntry = fixture.entries.find((entry) => entry.id === 'dsh-context')
    const localContext = {
      defaultOverviewRange: '7d',
      balanceSource: 'account',
      theme: 'light',
      localOnly: 'keep-me',
      limits: { max: 5, mode: 'local-mode', note: 'local-note' },
      tags: ['local-a', 'local-b'],
    }
    contextEntry.options.config = structuredClone(localContext)
    contextEntry.fiber.effectiveConfig = structuredClone(localContext)
    const secretEntry = fixture.entries.find((entry) => entry.id === 'secret-plugin')
    const localSecret = { apiKey: 'local-api', nested: { password: 'new-local-pw' }, keep: 99 }
    secretEntry.options.config = structuredClone(localSecret)
    secretEntry.fiber.effectiveConfig = structuredClone(localSecret)
    const fallbackEntry = fixture.entries.find((entry) => entry.id === 'fallback-plugin')
    const localFallback = { note: 'old' }
    fallbackEntry.options.config = structuredClone(localFallback)
    fallbackEntry.fiber.effectiveConfig = structuredClone(localFallback)
    // Simulate a different local plugin version for the version-mismatch warning.
    fixture.bundles.find((bundle) => bundle.name === 'dsh-context').version = '9.9.9'

    await clickButton('导入配置')
    await waitFor("document.body.innerText.includes('点击选择配置文件')", 'import view visible for delta')
    await clickButton('粘贴 JSON')
    await waitFor("document.querySelector('.cs-textarea') !== null", 'paste textarea visible for delta')
    await setInput('.cs-textarea', JSON.stringify(deltaDocument, null, 2))
    await clickButton('解析配置')
    await waitFor("document.querySelector('.cs-card [data-delta-mode=\"true\"]') !== null", 'delta import note shown')
    await waitFor("document.querySelector('[data-delta-version-mismatch=\"true\"]') !== null", 'delta version mismatch warning shown')
    const versionWarnText = await cdp.evaluate("document.querySelector('[data-delta-version-mismatch=\"true\"]').innerText")
    assert.equal(versionWarnText.includes('发送方版本与本机不一致'), true)
    assert.equal(versionWarnText.includes('removedPaths'), true)
    await waitFor("document.body.innerText.includes('可导入') && document.body.innerText.includes('增量')", 'delta preview importable')
    const deltaPreviewText = await bodyText()
    assert.equal(deltaPreviewText.includes('增量模式（exportMode=delta）'), true)
    assert.equal(deltaPreviewText.includes('恢复为默认值'), true)
    assert.equal(deltaPreviewText.includes('已回退为完整导出'), true)
    await clickButton('展开详情')
    await waitFor("Array.from(document.querySelectorAll('button')).some((b) => b.textContent.includes('预览'))", 'delta row preview button visible')
    await clickButton('预览')
    await waitFor("document.querySelector('.cs-diff') !== null && document.querySelector('.cs-diff').innerText.includes('theme')", 'delta merged field diff shown')
    const deltaDiffText = await cdp.evaluate("document.querySelector('.cs-diff').innerText")
    assert.equal(deltaDiffText.includes('defaultOverviewRange'), true)
    assert.equal(deltaDiffText.includes('limits.max'), true)
    assert.equal(deltaDiffText.includes('limits.mode'), true)
    assert.equal(deltaDiffText.includes('light'), true)
    assert.equal(deltaDiffText.includes('dark'), true)
    assert.equal(deltaDiffText.includes('localOnly'), false)
    const fallbackChecked = await cdp.evaluate("document.querySelector('.cs-row[data-preview-plugin=\"fallback-plugin\"] input[type=\"checkbox\"]')?.checked === true")
    assert.equal(fallbackChecked, true)
    const secretChecked = await cdp.evaluate("(() => { const el = document.querySelector('.cs-row[data-preview-plugin=\"secret-plugin\"] input[type=\"checkbox\"]'); if (!el) return 'missing'; if (!el.checked) el.click(); return 'ok' })()")
    assert.equal(secretChecked, 'ok')
    await waitFor("Array.from(document.querySelectorAll('button')).some((b) => b.textContent.includes('导入所选的 3 个插件') && !b.disabled)", 'all three delta plugins selected')
    await clickButton('导入所选的 3 个插件')
    await waitFor("document.body.innerText.includes('导入完成')", 'delta import result shown')

    const writtenContext = contextEntry.options.config
    assert.equal(writtenContext.theme, 'dark')
    assert.equal(writtenContext.localOnly, 'keep-me')
    assert.equal(Object.hasOwn(writtenContext, 'defaultOverviewRange'), false)
    assert.equal(Object.hasOwn(writtenContext, 'balanceSource'), false)
    assert.deepEqual(writtenContext.limits, { max: 50, note: 'local-note' })
    assert.deepEqual(writtenContext.tags, ['local-a', 'local-b', 'c'])
    const writtenSecret = secretEntry.options.config
    assert.equal(writtenSecret.apiKey, 'local-api')
    assert.equal(writtenSecret.nested.password, 'new-local-pw')
    assert.equal(Object.hasOwn(writtenSecret, 'keep'), false)
    assert.deepEqual(fallbackEntry.options.config, { note: 'local-note' })

    assert.equal(service.listBackups().backups.length, 3)
    const latestBackup = JSON.parse(service.readBackup(service.listBackups().backups[0].filename).text)
    const backupContext = latestBackup.configs.find((item) => item.id === 'dsh-context')
    assert.deepEqual(backupContext.config, localContext)
    const backupSecret = latestBackup.configs.find((item) => item.id === 'secret-plugin')
    assert.deepEqual(backupSecret.config, localSecret)
    const backupFallback = latestBackup.configs.find((item) => item.id === 'fallback-plugin')
    assert.deepEqual(backupFallback.config, localFallback)

    // 4. Plugin list export for installing plugins on another machine.
    await clickButton('插件列表')
    await waitFor("document.body.innerText.includes('插件列表预览') && document.querySelector('[data-plugin-list-name]') !== null", 'plugin list panel shown')
    await waitFor("document.querySelector('.cs-plugin-list-preview') && document.querySelector('.cs-plugin-list-preview').innerText.includes('dsh-context@0.101.3')", 'default public plugin preview shown')
    const initialListText = await cdp.evaluate("document.querySelector('.cs-plugin-list-preview').innerText")
    assert.equal(initialListText.includes('secret-plugin@1.0.0'), false)
    await cdp.evaluate("document.querySelector('.cs-row[data-plugin-list-name=\"secret-plugin\"] input[type=checkbox]').click()")
    await waitFor("document.querySelector('.cs-plugin-list-preview') && document.querySelector('.cs-plugin-list-preview').innerText.includes('secret-plugin@1.0.0')", 'private plugin added to plugin list')
    const listText = await cdp.evaluate("document.querySelector('.cs-plugin-list-preview').innerText")
    assert.equal(listText.includes('本地/私有插件'), true)
    assert.equal(listText.includes('dsh-context@0.101.3'), true)
    assert.equal(listText.includes('local-api'), false)
    const beforeListDownloads = await cdp.evaluate('window.__e2e.downloads.length')
    await clickButton('下载插件列表.txt')
    await waitFor(`window.__e2e.downloads.length > ${beforeListDownloads}`, 'plugin list download captured')
    const listDownload = await cdp.evaluate('window.__e2e.downloads[window.__e2e.downloads.length - 1]')
    assert.equal(listDownload.filename, '插件列表.txt')
    const downloadedListText = await cdp.evaluate(`(async () => { const d = window.__e2e.downloads[window.__e2e.downloads.length - 1]; const response = await fetch(d.href); return await response.text() })()`)
    assert.equal(downloadedListText.includes('请帮我安装下面列出的 DSH 插件'), true)
    assert.equal(downloadedListText.includes('安装标识：dsh-context@0.101.3'), true)
    assert.equal(downloadedListText.includes('安装标识：secret-plugin@1.0.0'), true)
    assert.equal(downloadedListText.includes('注意：本地/私有插件'), true)
    assert.equal(downloadedListText.includes('local-api'), false)

    // 5. Advanced partial row selection keeps the plugin selected when switching back to normal mode.
    await clickButton('导入配置')
    await waitFor("document.body.innerText.includes('点击选择配置文件')", 'import drop zone visible for partial selection test')
    await clickButton('粘贴 JSON')
    await waitFor("document.querySelector('.cs-textarea') !== null", 'paste textarea visible for partial selection test')
    const multiDocument = {
      schema: 'dsh-config-share',
      formatVersion: 2,
      exportedAt: '2026-12-31T04:00:00.000Z',
      dshVersion: '0.4.0-rc.2',
      source: { profile: 'test' },
      configs: [
        {
          id: 'multi-a',
          name: 'multi-plugin',
          title: '多行插件 A',
          config: { mode: 'a2' },
          bundle: { name: 'multi-plugin', title: '多行插件', version: '1.0.0' },
        },
        {
          id: 'multi-b',
          name: 'multi-plugin',
          title: '多行插件 B',
          config: { mode: 'b2' },
          bundle: { name: 'multi-plugin', title: '多行插件', version: '1.0.0' },
        },
      ],
    }
    await setInput('.cs-textarea', JSON.stringify(multiDocument, null, 2))
    await clickButton('解析配置')
    await waitFor("document.body.innerText.includes('多行插件') && document.body.innerText.includes('2 个可导入')", 'multi-row preview shown')
    await clickButton('展开详情')
    await cdp.evaluate("document.querySelector('.cs-advanced-toggle input').click()")
    await waitFor("document.querySelectorAll('.cs-subrow-check').length === 2", 'two row checkboxes visible')
    await cdp.evaluate("document.querySelectorAll('.cs-subrow-check')[0].click()")
    await waitFor("document.querySelector('[data-preview-plugin=\"multi-plugin\"]')?.innerText.includes('部分选择') && document.querySelector('[data-preview-plugin=\"multi-plugin\"]')?.innerText.includes('已选 1 / 2 个可导入配置行')", 'partial selection badge and hint shown')
    await waitFor("document.querySelector('.cs-import-footer-text').innerText.includes('已选 1 个配置行')", 'row count shown in advanced mode')

    await cdp.evaluate("document.querySelector('.cs-advanced-toggle input').click()")
    await waitFor("document.querySelector('[data-partial-selection=\"true\"]')?.innerText.includes('多行插件')", 'partial selection notice shown in normal mode')
    await waitFor("document.querySelector('[data-preview-plugin=\"multi-plugin\"]')?.getAttribute('data-selected') === 'true'", 'group remains selected in normal mode')
    await waitFor("document.querySelector('.cs-import-footer-text').innerText.includes('已选 1 个插件')", 'plugin count shown in normal mode')

    await cdp.evaluate("document.querySelector('.cs-advanced-toggle input').click()")
    await waitFor("document.querySelectorAll('.cs-subrow-check').length === 2", 'row checkboxes visible again')
    const partialState = await cdp.evaluate("Array.from(document.querySelectorAll('.cs-subrow-check')).map(function (box) { return box.checked })")
    assert.deepEqual(partialState, [false, true])
    await cdp.evaluate("document.querySelector('[data-preview-plugin=\"multi-plugin\"] > .cs-row-main input[type=\"checkbox\"]').click()")
    await waitFor("Array.from(document.querySelectorAll('.cs-subrow-check')).every(function (box) { return box.checked })", 'clicking a partially selected group selects all its rows')
    await cdp.evaluate("document.querySelector('.cs-advanced-toggle input').click()")
    await waitFor("document.querySelector('[data-partial-selection=\"true\"]') === null && document.querySelector('[data-preview-plugin=\"multi-plugin\"]')?.getAttribute('data-selected') === 'true'", 'fully selected group switches back to normal mode without partial notice')
    await clickButton('导入所选的 1 个插件')
    await waitFor("document.body.innerText.includes('导入完成')", 'whole-plugin import result shown')
    assert.equal(fixture.editor.entries.find((entry) => entry.id === 'multi-a').options.config.mode, 'a2')
    assert.equal(fixture.editor.entries.find((entry) => entry.id === 'multi-b').options.config.mode, 'b2')
  } finally {
    if (cdp) cdp.close()
    if (child) {
      child.kill()
      await Promise.race([once(child, 'exit'), delay(2000)]).catch(() => {})
    }
    await new Promise((resolve) => server.close(resolve)).catch(() => {})
    rmSync(homeDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    rmSync(browserProfile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    rmSync(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
})
