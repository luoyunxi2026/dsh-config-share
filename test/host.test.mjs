import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import {
  __test,
  createConfigShare,
  createHttpHandler,
  parseShareText,
  validateDocument,
} from '../index.js'

const BASE = '/plugins/dsh-config-share'

function fixtureRows() {
  return [
    {
      id: 'hmr',
      name: '@deepseek-ai/dsh-hmr',
      title: '插件热重载',
      config: { enabled: true },
    },
    {
      id: 'llm-pi-ai',
      name: '@deepseek-ai/dsh-llm-pi-ai',
      title: '模型供应商',
      titleEn: 'Model providers',
      config: {
        providers: {
          tokenrouter: {
            apiKey: 'sk-original',
            baseURL: 'https://api.example.test/v1',
            models: [{ id: 'deepseek/test', name: 'Test' }],
          },
        },
        timeoutMs: 30000,
        maxTokens: 4096,
      },
    },
    {
      id: 'dsh-context',
      name: 'dsh-context',
      title: '上下文概览',
      titleEn: 'Context overview',
      config: { defaultOverviewRange: '30d', balanceSource: 'account' },
    },
    {
      id: 'multi-a',
      name: 'multi-module-a',
      title: '多配置 A',
      config: { mode: 'a', nested: { x: 1 } },
    },
    {
      id: 'multi-b',
      name: 'multi-module-b',
      title: '多配置 B',
      config: {},
    },
    {
      id: 'multi-c',
      name: 'multi-module-c',
      title: '多配置 C',
      config: { mode: 'c' },
    },
    {
      id: 'dynamic',
      name: 'dynamic-plugin',
      title: '动态表达式插件',
      config: { value: { __jsExpr: '1 + 1' } },
    },
    {
      id: 'non-json',
      name: 'non-json-plugin',
      title: '非 JSON 插件',
      config: { keep: 1, lost: undefined },
    },
    {
      id: 'empty',
      name: 'empty-plugin',
      title: '空配置插件',
      config: {},
    },
    {
      id: 'broken',
      name: 'broken-plugin',
      title: '坏插件',
      config: { mode: 'old' },
      fail: 'schema validation failed',
    },
    {
      id: 'dup-a',
      name: 'same-package',
      title: '重复包 A',
      config: { variant: 'a' },
    },
    {
      id: 'dup-b',
      name: 'same-package',
      title: '重复包 B',
      config: { variant: 'b' },
    },
    {
      id: 'config-share',
      name: 'dsh-config-share',
      title: '配置分享',
      config: { internal: true },
    },
  ]
}

function bundleRef(name, title = name, version = null) {
  return { name, title, version }
}

function fixtureBundles() {
  return [
    {
      name: 'dsh-better-sidebar',
      official: false,
      installed: true,
      enabled: true,
      version: '0.37.0',
      meta: { title: { zh: 'Better Sidebar', en: 'Better Sidebar' }, description: { zh: '侧栏增强', en: 'Sidebar' }, icon: 'data:image/png;base64,AAAA' },
      rows: [{ rowId: 'better-sidebar', moduleName: 'dsh-better-sidebar' }],
    },
    {
      name: 'dsh-context',
      official: false,
      installed: true,
      enabled: true,
      version: '0.101.3',
      meta: { title: { zh: '上下文 (dsh-context)', en: 'Context (dsh-context)' }, description: { zh: '上下文概览', en: 'Context overview' } },
      rows: [{ rowId: 'dsh-context', moduleName: 'dsh-context', entryId: 'include:dsh-context' }],
    },
    {
      name: 'multi-plugin',
      official: false,
      installed: true,
      enabled: true,
      version: '1.2.3',
      meta: { title: { zh: '多配置插件', en: 'Multi-config plugin' } },
      rows: [
        { rowId: 'multi-a', moduleName: 'multi-module-a', entryId: 'include:multi-a' },
        { rowId: 'multi-b', moduleName: 'multi-module-b', entryId: 'include:multi-b' },
        { rowId: 'multi-c', moduleName: 'multi-module-c', entryId: 'include:multi-c' },
      ],
    },
    {
      name: 'dynamic-plugin',
      official: false,
      installed: true,
      enabled: true,
      version: '2.0.0',
      meta: { title: { zh: '动态表达式插件', en: 'Dynamic plugin' } },
      rows: [{ rowId: 'dynamic', moduleName: 'dynamic-plugin', entryId: 'include:dynamic' }],
    },
    {
      name: 'non-json-plugin',
      official: false,
      installed: true,
      enabled: true,
      version: '3.0.0',
      meta: { title: { zh: '非 JSON 插件', en: 'Non-JSON plugin' } },
      rows: [{ rowId: 'non-json', moduleName: 'non-json-plugin', entryId: 'include:non-json' }],
    },
    {
      name: 'empty-plugin',
      official: false,
      installed: true,
      enabled: true,
      version: '4.0.0',
      meta: { title: { zh: '空配置插件', en: 'Empty plugin' } },
      rows: [{ rowId: 'empty', moduleName: 'empty-plugin', entryId: 'include:empty' }],
    },
    {
      name: 'broken-plugin',
      official: false,
      installed: true,
      enabled: true,
      version: '5.0.0',
      meta: { title: { zh: '坏插件', en: 'Broken plugin' } },
      rows: [{ rowId: 'broken', moduleName: 'broken-plugin', entryId: 'include:broken' }],
    },
    {
      name: 'dsh-config-share',
      official: false,
      installed: true,
      enabled: true,
      version: '0.1.0',
      meta: { title: { zh: '插件配置分享', en: 'Plugin config sharing' } },
      rows: [{ rowId: 'config-share', moduleName: 'dsh-config-share', entryId: 'include:config-share' }],
    },
    {
      name: 'disabled-plugin',
      official: false,
      installed: true,
      enabled: false,
      version: '6.0.0',
      meta: { title: { zh: '禁用插件', en: 'Disabled plugin' } },
      rows: [{ rowId: 'disabled-row', moduleName: 'disabled-plugin' }],
    },
    {
      name: '@deepseek-ai/dsh-base',
      official: false,
      installed: false,
      enabled: true,
      version: '0.4.0-rc.2',
      meta: { title: { zh: '核心基础包', en: 'Core base' } },
      rows: [
        { rowId: 'hmr', moduleName: '@deepseek-ai/dsh-hmr', entryId: 'include:hmr' },
        { rowId: 'llm-pi-ai', moduleName: '@deepseek-ai/dsh-llm-pi-ai', entryId: 'include:llm-pi-ai' },
        { rowId: 'dup-a', moduleName: 'same-package', entryId: 'include:dup-a' },
        { rowId: 'dup-b', moduleName: 'same-package', entryId: 'include:dup-b' },
      ],
    },
    {
      name: '@deepseek-ai/dsh-experimental-official',
      official: true,
      installed: true,
      enabled: true,
      version: '0.4.0-rc.2',
      meta: { title: { zh: '官方实验插件', en: 'Official experimental' } },
      rows: [{ rowId: 'official-row', moduleName: 'official-module' }],
    },
  ]
}

function fixtureInstallTimes() {
  return {
    'dsh-better-sidebar': '2026-12-28T08:38:00.000Z',
    'dsh-context': '2026-12-29T13:28:20.000Z',
    'multi-plugin': '2026-12-30T01:00:00.000Z',
    'dynamic-plugin': '2026-12-30T02:00:00.000Z',
    'non-json-plugin': '2026-12-30T03:00:00.000Z',
    'empty-plugin': '2026-12-30T04:00:00.000Z',
    'broken-plugin': '2026-12-30T05:00:00.000Z',
    'dsh-config-share': '2026-12-30T13:54:38.000Z',
    'disabled-plugin': '2026-12-30T06:00:00.000Z',
  }
}

function sensitiveFixture(localConfig = { apiKey: 'local-key', nested: { password: 'local-pw' }, keep: 1 }) {
  const rows = fixtureRows().concat([{ id: 'secret-plugin', name: 'secret-plugin', title: '敏感插件', config: localConfig }])
  const bundles = fixtureBundles().concat([{
    name: 'secret-plugin',
    official: false,
    installed: true,
    enabled: true,
    version: '1.0.0',
    meta: { title: { zh: '敏感插件', en: 'Secret plugin' } },
    rows: [{ rowId: 'secret-plugin', moduleName: 'secret-plugin', entryId: 'include:secret-plugin' }],
  }])
  return { rows, bundles }
}

function makeEditor(rows = fixtureRows()) {
  const entries = rows.map((row) => {
    const entry = {
      id: row.id,
      options: {
        id: row.id,
        name: row.name,
        config: structuredClone(row.config),
      },
      inherited: row.inherited && typeof row.inherited === 'object' ? structuredClone(row.inherited) : {},
      calls: 0,
      fail: row.fail,
    }
    if (row.schema) {
      entry.fiber = {
        effectiveConfig: structuredClone(row.config),
        config: structuredClone(row.config),
        runtime: { Config: row.schema },
      }
    }
    return entry
  })
  return {
    entries,
    configuration() {
      return entries.map((entry) => ({
        entry,
        inherited: structuredClone(entry.inherited ?? {}),
        override: structuredClone(entry.options.config),
        inserted: true,
      }))
    },
    async editRow(entry, change) {
      entry.calls += 1
      const next = change(structuredClone(entry.options.config), structuredClone(entry.inherited ?? {}))
      if (entry.fail) throw new Error(entry.fail)
      if (next && next.__invalid === true) throw new Error('schema validation failed')
      entry.options.config = structuredClone(next)
      if (entry.fiber && entry.fiber.effectiveConfig !== undefined) {
        entry.fiber.effectiveConfig = structuredClone(next)
        entry.fiber.config = structuredClone(next)
      }
    },
  }
}

function makePluginManager(rows = fixtureRows(), bundles = fixtureBundles()) {
  return {
    async listPlugins() {
      return rows.map((row) => ({
        entryId: `include:${row.id}`,
        patchId: row.id,
        moduleName: row.name,
        enabled: true,
        fiberPhase: 'active',
        meta: { title: { zh: row.title, en: row.titleEn || row.title } },
      }))
    },
    async listBundles() {
      return structuredClone(bundles)
    },
  }
}

function makeService(options = {}) {
  const rows = options.rows || fixtureRows()
  const bundles = options.bundles || fixtureBundles()
  const editor = options.editor || makeEditor(rows)
  const homeDir = options.homeDir || mkdtempSync(join(tmpdir(), 'dsh-config-share-test-'))
  const service = createConfigShare({
    editor,
    pluginManager: options.pluginManager === undefined ? makePluginManager(rows, bundles) : options.pluginManager,
    runtimeVersion: '0.4.0-rc.2',
    profile: 'desktop',
    profileDir: options.profileDir ?? null,
    installTimes: options.installTimes === undefined ? fixtureInstallTimes() : options.installTimes,
    costMeter: options.costMeter ?? null,
    tweakerooPath: options.tweakerooPath ?? join(homeDir, 'tweakeroo.json'),
    homeDir,
    infoCacheMs: 0,
    now: options.now || (() => Date.parse('2026-12-30T13:45:09.123Z')),
    adapterRegistry: options.adapterRegistry ?? null,
    hostCtx: options.hostCtx ?? null,
    backupKeepCount: options.backupKeepCount,
    backupMaxBytes: options.backupMaxBytes,
    packageCacheMs: options.packageCacheMs,
    costMeterCacheMs: options.costMeterCacheMs,
  })
  return { service, editor, homeDir }
}

function docOf(configs, extra = {}) {
  return {
    schema: 'dsh-config-share',
    formatVersion: 1,
    exportedAt: '2026-12-30T13:45:09.123Z',
    dshVersion: '0.4.0-rc.2',
    source: { profile: 'desktop' },
    configs,
    ...extra,
  }
}

function item(id, name, config, title = id, bundle = null) {
  return { id, name, title, config, ...(bundle === null ? {} : { bundle }) }
}

function makeDeltaSchema() {
  const schema = function (value) {
    if (!value || typeof value !== 'object') throw new Error('config must be an object')
    if (value.defaultOverviewRange !== undefined && !['7d', '30d', '90d'].includes(value.defaultOverviewRange)) {
      throw new Error('defaultOverviewRange must be 7d, 30d or 90d')
    }
    if (value.keep !== undefined && typeof value.keep !== 'number') throw new Error('keep must be a number')
    if (value.nested !== undefined) {
      if (!value.nested || typeof value.nested !== 'object') throw new Error('nested must be an object')
      if (value.nested.level !== undefined && typeof value.nested.level !== 'number') throw new Error('nested.level must be a number')
    }
    return value
  }
  schema.type = 'object'
  schema.meta = { default: {} }
  schema.dict = {
    defaultOverviewRange: { type: 'string', meta: { default: '30d' } },
    balanceSource: { type: 'string', meta: { default: 'account' } },
    theme: { type: 'string', meta: { default: 'light' } },
    keep: { type: 'number', meta: { default: 1 } },
    password: { type: 'string', meta: { default: 'pw-default' } },
    nested: {
      type: 'object',
      meta: { default: {} },
      dict: {
        a: { type: 'number', meta: { default: 1 } },
        b: { type: 'number', meta: { default: 2 } },
        level: { type: 'number' },
      },
    },
    flags: { type: 'array', meta: { default: [] } },
    extra: { type: 'dict', meta: { default: {} } },
  }
  return schema
}

function deltaFixture(config, extra = {}) {
  const rows = fixtureRows().concat([{
    id: 'delta-plugin',
    name: 'delta-plugin',
    title: '增量插件',
    config,
    schema: extra.schema ?? makeDeltaSchema(),
    inherited: extra.inherited,
  }])
  const bundles = fixtureBundles().concat([{
    name: 'delta-plugin',
    official: false,
    installed: true,
    enabled: true,
    version: extra.version ?? '1.0.0',
    meta: { title: { zh: '增量插件', en: 'Delta plugin' } },
    rows: [{ rowId: 'delta-plugin', moduleName: 'delta-plugin', entryId: 'include:delta-plugin' }],
  }])
  return { rows, bundles }
}

function makeResponse() {
  return {
    headersSent: false,
    status: 0,
    headers: {},
    body: '',
    writeHead(status, headers) {
      this.status = status
      this.headers = headers
    },
    end(body) {
      this.body = body || ''
      this.headersSent = true
    },
  }
}

function invoke(handler, { method = 'GET', url = `${BASE}/entries`, headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const chunks = body === undefined
      ? []
      : [Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))]
    const req = Readable.from(chunks)
    req.method = method
    req.url = url
    req.headers = headers
    const res = makeResponse()
    handler(req, res).then(() => resolve(res), reject)
  })
}

test('catalog lists installed non-official bundles in directory order and groups their config rows', async () => {
  const { service } = makeService()
  const result = await service.listEntries()
  assert.equal(result.ok, true)
  assert.equal(result.dshVersion, '0.4.0-rc.2')
  assert.equal(result.profile, 'desktop')
  assert.deepEqual(result.plugins.map((plugin) => plugin.name), [
    'dsh-better-sidebar',
    'broken-plugin',
    'dsh-config-share',
    'dsh-context',
    'disabled-plugin',
    'dynamic-plugin',
    'empty-plugin',
    'multi-plugin',
    'non-json-plugin',
  ])
  assert.equal(result.entries, undefined)

  const sidebar = result.plugins[0]
  assert.equal(sidebar.title, 'Better Sidebar')
  assert.equal(sidebar.version, '0.37.0')
  assert.equal(sidebar.icon, 'data:image/png;base64,AAAA')
  assert.equal(sidebar.exportable, false)
  assert.equal(sidebar.empty, true)
  assert.deepEqual(sidebar.rows, [])

  const context = result.plugins.find((plugin) => plugin.name === 'dsh-context')
  assert.equal(context.title, '上下文 (dsh-context)')
  assert.equal(context.enabled, true)
  assert.equal(context.exportable, true)
  assert.equal(context.empty, false)
  assert.equal(context.installedAt, '2026-12-29T13:28:20.000Z')
  assert.equal(context.rows.length, 1)
  assert.equal(context.rows[0].id, 'dsh-context')
  assert.equal(context.rows[0].title, '上下文 (dsh-context)')
  assert.equal(context.rows[0].fieldCount, 2)
  assert.deepEqual(context.rows[0].config, { defaultOverviewRange: '30d', balanceSource: 'account' })

  const multi = result.plugins.find((plugin) => plugin.name === 'multi-plugin')
  assert.equal(multi.rows.length, 3)
  assert.deepEqual(multi.rows.map((row) => row.id), ['multi-a', 'multi-b', 'multi-c'])
  assert.equal(multi.rows.find((row) => row.id === 'multi-b').empty, true)
  assert.equal(multi.exportable, true)

  const dynamic = result.plugins.find((plugin) => plugin.name === 'dynamic-plugin')
  assert.equal(dynamic.dynamic, true)
  assert.equal(dynamic.exportable, true)

  const weird = result.plugins.find((plugin) => plugin.name === 'non-json-plugin')
  assert.equal(weird.hasNonJson, true)
  assert.equal(weird.exportable, false)
  assert.equal(weird.rows[0].nonJson, true)
  assert.equal(weird.rows[0].config, null)

  const empty = result.plugins.find((plugin) => plugin.name === 'empty-plugin')
  assert.equal(empty.empty, true)
  assert.equal(empty.exportable, false)

  const self = result.plugins.find((plugin) => plugin.name === 'dsh-config-share')
  assert.equal(self.isSelf, true)
  assert.equal(self.exportable, false)
  assert.equal(self.installedAt, '2026-12-30T13:54:38.000Z')
  assert.equal(self.rows.length, 1)

  const disabled = result.plugins.find((plugin) => plugin.name === 'disabled-plugin')
  assert.equal(disabled.enabled, false)
  assert.equal(disabled.exportable, false)
  assert.deepEqual(disabled.rows, [])

  const allRowIds = result.plugins.flatMap((plugin) => plugin.rows.map((row) => row.id))
  assert.equal(allRowIds.includes('hmr'), false)
  assert.equal(allRowIds.includes('llm-pi-ai'), false)
  assert.equal(allRowIds.includes('dup-a'), false)
})

test('catalog reports a clear error when the plugin manager is unavailable', async () => {
  const { service, homeDir } = makeService({ pluginManager: null })
  try {
    await assert.rejects(() => service.listEntries(), (error) => error.code === 'PLUGIN_MANAGER_UNAVAILABLE' && error.status === 503)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('catalog derives install time from profile node_modules when no override is supplied', async () => {
  const profileDir = mkdtempSync(join(tmpdir(), 'dsh-config-share-profile-'))
  const { service, homeDir } = makeService({ installTimes: null, profileDir })
  try {
    mkdirSync(join(profileDir, 'node_modules', 'dsh-context'), { recursive: true })
    writeFileSync(join(profileDir, 'node_modules', 'dsh-context', 'package.json'), '{}')
    const result = await service.listEntries()
    const context = result.plugins.find((plugin) => plugin.name === 'dsh-context')
    assert.equal(typeof context.installedAt, 'string')
    assert.equal(Number.isNaN(Date.parse(context.installedAt)), false)
    const sidebar = result.plugins.find((plugin) => plugin.name === 'dsh-better-sidebar')
    assert.equal(sidebar.installedAt, null)
  } finally {
    rmSync(profileDir, { recursive: true, force: true })
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('buildExport exports non-empty rows of selected bundles with bundle metadata', async () => {
  const { service } = makeService()
  const result = await service.buildExport(['dsh-context', 'multi-plugin', 'dsh-context'])
  assert.equal(result.ok, true)
  assert.equal(result.count, 2)
  assert.equal(result.configCount, 3)
  assert.match(result.filename, /^dsh-config-20261230-134509-123\.dsh-config\.json$/)
  assert.equal(result.document.schema, 'dsh-config-share')
  assert.equal(result.document.formatVersion, 2)
  assert.equal(result.document.dshVersion, '0.4.0-rc.2')
  assert.equal(result.document.source.profile, 'desktop')
  assert.deepEqual(result.document.configs.map((entry) => entry.id), ['dsh-context', 'multi-a', 'multi-c'])
  assert.deepEqual(result.document.configs[0].bundle, bundleRef('dsh-context', '上下文 (dsh-context)', '0.101.3'))
  assert.deepEqual(result.document.configs[1].bundle, bundleRef('multi-plugin', '多配置插件', '1.2.3'))
  assert.equal(result.document.configs.some((entry) => entry.id === 'multi-b'), false)

  const parsed = parseShareText(JSON.stringify(result.document))
  assert.equal(parsed.configs.length, 3)
  assert.equal(parsed.configs[0].title, '上下文 (dsh-context)')
  assert.equal(parsed.configs[0].bundle.name, 'dsh-context')
  assert.deepEqual(parsed.configs[0].config, result.document.configs[0].config)

  await assert.rejects(() => service.buildExport([]), (error) => error.code === 'NO_SELECTION')
  await assert.rejects(() => service.buildExport(['missing']), (error) => error.code === 'ENTRY_NOT_FOUND')
  await assert.rejects(() => service.buildExport(['dsh-config-share']), (error) => error.code === 'UNSUPPORTED_CONFIG')
  await assert.rejects(() => service.buildExport(['non-json-plugin']), (error) => error.code === 'UNSUPPORTED_CONFIG')
  await assert.rejects(() => service.buildExport(['empty-plugin']), (error) => error.code === 'UNSUPPORTED_CONFIG')
  await assert.rejects(() => service.buildExport(['dsh-better-sidebar']), (error) => error.code === 'UNSUPPORTED_CONFIG')
  await assert.rejects(() => service.buildExport(['disabled-plugin']), (error) => error.code === 'UNSUPPORTED_CONFIG')
})

test('redactConfig replaces sensitive keys and records their paths', () => {
  const result = __test.redactConfig({
    apiKey: 'secret-a',
    nested: { token: 'secret-b', keep: 1 },
    list: [{ privateKey: 'secret-c' }, { someApiKey: 'secret-d' }],
    maxTokens: 10,
  })
  assert.deepEqual(result.redactedPaths, ['apiKey', 'nested.token', 'list[0].privateKey', 'list[1].someApiKey'])
  assert.equal(result.config.apiKey, __test.REDACTED_SENTINEL)
  assert.equal(result.config.nested.token, __test.REDACTED_SENTINEL)
  assert.equal(result.config.list[0].privateKey, __test.REDACTED_SENTINEL)
  assert.equal(result.config.list[1].someApiKey, __test.REDACTED_SENTINEL)
  assert.equal(result.config.nested.keep, 1)
  assert.equal(result.config.maxTokens, 10)
  assert.equal(JSON.stringify(result.config).includes('secret-a'), false)

  const localOnly = __test.redactConfig({
    apiKey: 'kept-when-disabled',
    regions: { cn: { pool: { enabled: true, memberAccountIds: ['a'], orderAccountIds: ['a'] } } },
  }, { includeSensitive: false })
  assert.equal(localOnly.config.apiKey, 'kept-when-disabled')
  assert.equal(localOnly.config.regions.cn.pool.memberAccountIds, __test.REDACTED_SENTINEL)
  assert.equal(localOnly.config.regions.cn.pool.orderAccountIds, __test.REDACTED_SENTINEL)
  assert.equal(localOnly.config.regions.cn.pool.enabled, true)
  assert.deepEqual(localOnly.redactedPaths, ['regions.cn.pool.memberAccountIds', 'regions.cn.pool.orderAccountIds'])
})

test('array elements are redacted by value scan, explicit paths, omission and keep rules', () => {
  const highEntropy = 'sk-1234567890abcdef1234567890'
  const result = __test.redactConfig({
    apiTokens: [highEntropy, 'public-token'],
    values: ['secret-value-1', 'plain'],
    nested: [[highEntropy]],
    items: [{ token: 'secret-object-value' }, { password: 'object-pw' }],
    skipped: [highEntropy],
  }, {
    includeSensitive: true,
    secretPaths: ['values[0]'],
    omitPaths: ['nested[0][0]'],
    keepPaths: ['skipped[0]'],
  })
  assert.equal(result.config.apiTokens[0], __test.REDACTED_SENTINEL)
  assert.equal(result.config.apiTokens[1], 'public-token')
  assert.equal(result.config.values[0], __test.REDACTED_SENTINEL)
  assert.equal(result.config.values[1], 'plain')
  assert.deepEqual(result.config.nested, [[]])
  assert.equal(result.config.items[0].token, __test.REDACTED_SENTINEL)
  assert.equal(result.config.items[1].password, __test.REDACTED_SENTINEL)
  assert.equal(result.config.skipped[0], highEntropy)
  assert.equal(JSON.stringify(result.config).split(highEntropy).length - 1, 1)
  for (const path of ['apiTokens[0]', 'values[0]', 'nested[0][0]', 'items[0].token', 'items[1].password']) {
    assert.equal(result.redactedPaths.includes(path), true, path)
  }
  assert.equal(result.omittedPaths.includes('nested[0][0]'), true)
  assert.equal(result.redactedPaths.includes('skipped[0]'), false)

  const missing = __test.redactConfig({ keep: 1 }, { secretPaths: ['ghost[0]'], omitPaths: ['missing'] })
  assert.deepEqual(missing.redactedPaths, [])
  assert.deepEqual(missing.omittedPaths, [])
})

test('full and delta exports redact array element secrets', async () => {
  const secret = 'sk-1234567890abcdef1234567890'
  const schema = {
    type: 'object',
    meta: { default: {} },
    dict: {
      apiTokens: { type: 'array', meta: { default: ['default-a'] } },
    },
  }
  const { rows, bundles } = deltaFixture({ apiTokens: [secret, 'public-token'] }, { schema })
  const { service, homeDir } = makeService({ rows, bundles })
  try {
    const full = await service.buildExport(['delta-plugin'])
    const item = full.document.configs[0]
    assert.deepEqual(item.config.apiTokens, [__test.REDACTED_SENTINEL, 'public-token'])
    assert.equal(item.redactedPaths.includes('apiTokens[0]'), true)
    assert.equal(JSON.stringify(full.document).includes(secret), false)

    const raw = await service.buildExport(['delta-plugin'], null, { redact: false })
    assert.deepEqual(raw.document.configs[0].config.apiTokens, [secret, 'public-token'])

    const delta = await service.buildExport(['delta-plugin'], null, { mode: 'delta' })
    const deltaItem = delta.document.configs[0]
    assert.equal(JSON.stringify(delta.document).includes(secret), false)
    assert.equal(deltaItem.arrayDeltas.apiTokens.indices['0'].value, __test.REDACTED_SENTINEL)
    assert.equal(deltaItem.arrayDeltas.apiTokens.indices['1'].value, 'public-token')
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('untrusted documents and delta merges reject prototype-polluting keys without touching Object.prototype', () => {
  const pollutedConfig = JSON.parse('{"__proto__":{"auditPolluted":"yes"},"keep":1}')
  const nestedPolluted = JSON.parse('{"nested":{"__proto__":{"auditPolluted":"yes"}}}')
  for (const config of [pollutedConfig, nestedPolluted]) {
    const doc = docOf([{ id: 'x', name: 'x', title: 'X', config }], { formatVersion: 2 })
    assert.throws(() => parseShareText(JSON.stringify(doc)), (error) => error.code === 'INVALID_CONFIG')
  }
  const arrayDeltaDoc = {
    schema: 'dsh-config-share',
    formatVersion: 3,
    exportMode: 'delta',
    exportedAt: '2026-12-31T00:00:00.000Z',
    dshVersion: '0.4.0-rc.2',
    source: { profile: 'test' },
    configs: [{
      id: 'y',
      name: 'y',
      title: 'Y',
      exportMode: 'delta',
      config: {},
      arrayDeltas: JSON.parse('{"__proto__.arr":{"kind":"array","baseLength":0,"length":1,"indices":{"0":{"kind":"value","value":"x"}}}}'),
    }],
  }
  assert.throws(() => parseShareText(JSON.stringify(arrayDeltaDoc)), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => parseShareText(JSON.stringify({
    ...arrayDeltaDoc,
    configs: [{ id: 'y', name: 'y', exportMode: 'delta', config: {}, removedPaths: ['constructor.prototype.auditPolluted'] }],
  })), (error) => error.code === 'INVALID_FORMAT')

  assert.throws(() => __test.mergeDeltaRedactedConfig(pollutedConfig, {}, [], [], [], {}), (error) => error.code === 'INVALID_CONFIG')
  const arrayResult = __test.mergeDeltaRedactedConfig({}, {}, [], [], [], arrayDeltaDoc.configs[0].arrayDeltas)
  assert.deepEqual(arrayResult.skippedArrayDeltas, [{ path: '__proto__.arr', reason: 'invalid-path' }])
  assert.equal(Object.prototype.auditPolluted, undefined)
  assert.equal(Object.prototype.arr, undefined)

  const dirtyRedaction = __test.redactConfig(JSON.parse('{"__proto__":{"auditPolluted":"yes"},"keep":1}'))
  assert.equal(Object.hasOwn(dirtyRedaction.config, '__proto__'), false)
  assert.equal(dirtyRedaction.config.keep, 1)
  assert.equal(Object.prototype.auditPolluted, undefined)
  assert.deepEqual(__test.parsePath('__proto__.x'), null)
  assert.deepEqual(__test.parsePath('a.constructor.prototype.x'), null)
})

test('locale metadata describes default redaction accurately', () => {
  const zh = JSON.parse(readFileSync(new URL('../locale/zh.json', import.meta.url), 'utf8'))
  const en = JSON.parse(readFileSync(new URL('../locale/en.json', import.meta.url), 'utf8'))
  assert.match(zh.meta.description, /默认脱敏/)
  assert.doesNotMatch(zh.meta.description, /不会脱敏/)
  assert.match(en.meta.description, /redacted by default/i)
  assert.doesNotMatch(en.meta.description, /Exports are not redacted/i)
})

test('buildExport redacts sensitive values by default and can opt out', async () => {
  const { rows, bundles } = sensitiveFixture()
  const { service, homeDir } = makeService({ rows, bundles })
  try {
    const result = await service.buildExport(['secret-plugin'])
    assert.equal(result.document.formatVersion, 2)
    assert.equal(result.document.redacted, true)
    assert.equal(result.document.redactionVersion, 1)
    assert.equal(result.redactedCount, 2)
    assert.equal(result.redactedConfigCount, 1)
    assert.deepEqual(result.document.configs[0].redactedPaths, ['apiKey', 'nested.password'])
    assert.equal(result.document.configs[0].config.apiKey, __test.REDACTED_SENTINEL)
    assert.equal(result.document.configs[0].config.nested.password, __test.REDACTED_SENTINEL)
    assert.equal(JSON.stringify(result.document).includes('local-key'), false)
    assert.equal(JSON.stringify(result.document).includes('local-pw'), false)

    const raw = await service.buildExport(['secret-plugin'], null, { redact: false })
    assert.equal(raw.document.formatVersion, 2)
    assert.equal(raw.document.redacted, undefined)
    assert.equal(raw.document.configs[0].config.apiKey, 'local-key')
    assert.equal(raw.document.configs[0].redactedPaths, undefined)
    assert.equal(raw.redactedCount, 0)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('import preserves local secrets for redacted paths and writes non-secret changes', async () => {
  const { rows, bundles } = sensitiveFixture()
  const { service, editor, homeDir } = makeService({ rows, bundles })
  try {
    const shared = docOf([{
      id: 'secret-plugin',
      name: 'secret-plugin',
      title: '敏感插件',
      config: { apiKey: __test.REDACTED_SENTINEL, nested: { password: __test.REDACTED_SENTINEL }, keep: 2 },
      bundle: bundleRef('secret-plugin', '敏感插件', '1.0.0'),
      redactedPaths: ['apiKey', 'nested.password'],
    }], { formatVersion: 2, redacted: true, redactionVersion: 1 })

    const previewed = await service.preview(JSON.stringify(shared))
    const item = previewed.items[0]
    assert.equal(item.status, 'ready')
    assert.deepEqual(item.preservedSecrets, ['apiKey', 'nested.password'])
    assert.deepEqual(item.missingSecrets, [])
    assert.deepEqual(item.changedFields, ['keep'])
    assert.equal(JSON.stringify(previewed).includes('local-key'), false)
    assert.equal(JSON.stringify(previewed).includes('local-pw'), false)

    const result = await service.importConfigs(JSON.stringify(shared))
    assert.equal(result.summary.imported, 1)
    assert.deepEqual(result.results[0].preservedSecrets, ['apiKey', 'nested.password'])
    assert.deepEqual(editor.entries.find((entry) => entry.id === 'secret-plugin').options.config, {
      apiKey: 'local-key',
      nested: { password: 'local-pw' },
      keep: 2,
    })
    const backup = JSON.parse(readFileSync(result.backup.path, 'utf8'))
    assert.equal(backup.formatVersion, 2)
    assert.equal(backup.configs[0].config.apiKey, 'local-key')
    assert.equal(backup.configs[0].redactedPaths, undefined)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('redacted paths missing locally are removed instead of writing sentinels', async () => {
  const { rows, bundles } = sensitiveFixture({ keep: 1 })
  const { service, editor, homeDir } = makeService({ rows, bundles })
  try {
    const shared = docOf([{
      id: 'secret-plugin',
      name: 'secret-plugin',
      title: '敏感插件',
      config: { apiKey: __test.REDACTED_SENTINEL, nested: { password: __test.REDACTED_SENTINEL }, keep: 2 },
      bundle: bundleRef('secret-plugin', '敏感插件', '1.0.0'),
      redactedPaths: ['apiKey', 'nested.password'],
    }], { formatVersion: 2 })

    const previewed = await service.preview(JSON.stringify(shared))
    assert.equal(previewed.items[0].status, 'ready')
    assert.deepEqual(previewed.items[0].preservedSecrets, [])
    assert.deepEqual(previewed.items[0].missingSecrets, ['apiKey', 'nested.password'])

    const result = await service.importConfigs(JSON.stringify(shared))
    assert.equal(result.summary.imported, 1)
    const saved = editor.entries.find((entry) => entry.id === 'secret-plugin').options.config
    assert.deepEqual(saved, { keep: 2 })
    assert.equal(JSON.stringify(saved).includes('__DSH_CONFIG_SHARE_REDACTED__'), false)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('redacted-only differences are reported as unchanged', async () => {
  const { rows, bundles } = sensitiveFixture({ apiKey: 'local-key', keep: 1 })
  const { service, editor, homeDir } = makeService({ rows, bundles })
  try {
    const shared = docOf([{
      id: 'secret-plugin',
      name: 'secret-plugin',
      title: '敏感插件',
      config: { apiKey: __test.REDACTED_SENTINEL, keep: 1 },
      bundle: bundleRef('secret-plugin', '敏感插件', '1.0.0'),
      redactedPaths: ['apiKey'],
    }], { formatVersion: 2 })
    const previewed = await service.preview(JSON.stringify(shared))
    assert.equal(previewed.items[0].status, 'unchanged')
    assert.deepEqual(previewed.items[0].preservedSecrets, ['apiKey'])
    assert.deepEqual(previewed.items[0].changedFields, [])
    const result = await service.importConfigs(JSON.stringify(shared))
    assert.equal(result.summary.unchanged, 1)
    assert.equal(editor.entries.find((entry) => entry.id === 'secret-plugin').calls, 0)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('value-shape scanning finds secrets under benign key names', () => {
  const highEntropy = 'aB3dE6gH9jK2mN5pQ8sT1vW4yZ7cF0iL'
  const paths = __test.findValueSecretPaths({
    value: 'sk-1234567890abcdef123456',
    auth: 'Bearer abcdefghijklmnopqrstuvwx',
    url: 'https://user:password@example.com/api',
    pem: '-----BEGIN PRIVATE KEY-----\nMIIExample\n-----END PRIVATE KEY-----',
    jwt: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijklmnopqrstuvwxyz123456',
    opaque: highEntropy,
    keep: 'normal-value',
    count: 42,
  })
  for (const path of ['value', 'auth', 'url', 'pem', 'jwt', 'opaque']) assert.equal(paths.includes(path), true, path)
  assert.equal(paths.includes('keep'), false)
  assert.equal(paths.includes('count'), false)
  assert.equal(__test.looksLikeSecretValue('normal-value'), false)
  assert.equal(__test.looksLikeSecretValue('a'.repeat(40)), false)
})

test('value scanning is used by export redaction and import preserves local values', async () => {
  const localConfig = { value: 'sk-local-1234567890abcdef123456', keep: 1 }
  const { rows, bundles } = sensitiveFixture(localConfig)
  const { service, editor, homeDir } = makeService({ rows, bundles })
  try {
    const exported = await service.buildExport(['secret-plugin'])
    assert.deepEqual(exported.document.configs[0].redactedPaths, ['value'])
    assert.equal(exported.document.configs[0].config.value, __test.REDACTED_SENTINEL)
    assert.equal(JSON.stringify(exported.document).includes('sk-local-1234567890abcdef123456'), false)
    const modified = structuredClone(exported.document)
    modified.configs[0].config.keep = 2
    const result = await service.importConfigs(JSON.stringify(modified))
    assert.equal(result.summary.imported, 1)
    assert.deepEqual(editor.entries.find((entry) => entry.id === 'secret-plugin').options.config, {
      value: 'sk-local-1234567890abcdef123456',
      keep: 2,
    })
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('schema role=secret marks fields for redaction even when their names are not sensitive', async () => {
  const localConfig = { auth: 'local-auth-value', keep: 1 }
  const rows = fixtureRows().concat([{ id: 'schema-secret-plugin', name: 'schema-secret-plugin', title: 'Schema 密钥插件', config: localConfig }])
  const bundles = fixtureBundles().concat([{
    name: 'schema-secret-plugin',
    official: false,
    installed: true,
    enabled: true,
    version: '1.0.0',
    meta: { title: { zh: 'Schema 密钥插件', en: 'Schema secret plugin' } },
    rows: [{ rowId: 'schema-secret-plugin', moduleName: 'schema-secret-plugin', entryId: 'include:schema-secret-plugin' }],
  }])
  const editor = makeEditor(rows)
  editor.entries.find((entry) => entry.id === 'schema-secret-plugin').fiber = {
    effectiveConfig: { auth: 'local-auth-value', keep: 1 },
    runtime: {
      Config: {
        type: 'object',
        dict: {
          auth: { type: 'string', meta: { role: 'secret' } },
          keep: { type: 'number' },
        },
      },
    },
  }
  const { service, homeDir } = makeService({ rows, bundles, editor })
  try {
    const catalog = await service.listEntries()
    const plugin = catalog.plugins.find((entry) => entry.name === 'schema-secret-plugin')
    assert.equal(plugin.rows[0].sensitive.includes('auth'), true)
    assert.equal(plugin.rows[0].forcedPaths.includes('auth'), true)

    const exported = await service.buildExport(['schema-secret-plugin'])
    assert.equal(exported.document.configs[0].config.auth, __test.REDACTED_SENTINEL)
    assert.deepEqual(exported.document.configs[0].redactedPaths, ['auth'])

    const raw = await service.buildExport(['schema-secret-plugin'], null, { redact: false })
    assert.equal(raw.document.configs[0].config.auth, __test.REDACTED_SENTINEL)
    assert.deepEqual(raw.document.configs[0].redactedPaths, ['auth'])

    const modified = structuredClone(exported.document)
    modified.configs[0].config.keep = 2
    const result = await service.importConfigs(JSON.stringify(modified))
    assert.equal(result.summary.imported, 1)
    assert.deepEqual(editor.entries.find((entry) => entry.id === 'schema-secret-plugin').options.config, {
      auth: 'local-auth-value',
      keep: 2,
    })
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('adapter registry declares secret/local paths and custom read/write settings', async () => {
  const registry = __test.createAdapterRegistry()
  const declarative = {
    id: 'custom-declarative',
    plugin: 'custom-plugin',
    secretPaths: ['auth'],
    localOnlyPaths: ['accountId'],
  }
  const disposeDeclarative = registry.register(declarative)
  assert.equal(registry.list().length, 1)
  assert.equal(registry.get('custom-declarative').secretPaths[0], 'auth')
  assert.throws(() => registry.register({ ...declarative }), /already registered/)
  assert.throws(() => registry.register({ id: 'bad', plugin: 'p', secretPaths: ['a..b'] }), /invalid path/)
  assert.throws(() => registry.register({ id: 'bad-read', plugin: 'p', read: async () => ({}) }), /write/)

  let written = null
  const customAdapter = {
    id: 'adapter-settings',
    plugin: 'adapter-plugin',
    title: '适配器设置',
    read: async () => ({ token: 'adapter-local', keep: 1 }),
    write: async ({ config }) => { written = config },
    secretPaths: ['token'],
    requiresRestart: true,
  }
  registry.register(customAdapter)

  const localConfig = { auth: 'custom-auth', accountId: 'local-account', keep: 1 }
  const rows = fixtureRows().concat([{ id: 'custom-plugin', name: 'custom-plugin', title: '自定义插件', config: localConfig }])
  const bundles = fixtureBundles().concat([
    {
      name: 'custom-plugin',
      official: false,
      installed: true,
      enabled: true,
      version: '1.0.0',
      meta: { title: { zh: '自定义插件', en: 'Custom plugin' } },
      rows: [{ rowId: 'custom-plugin', moduleName: 'custom-plugin', entryId: 'include:custom-plugin' }],
    },
    {
      name: 'adapter-plugin',
      official: false,
      installed: true,
      enabled: true,
      version: '1.0.0',
      meta: { title: { zh: '适配器插件', en: 'Adapter plugin' } },
      rows: [],
    },
  ])
  const { service, editor, homeDir } = makeService({ rows, bundles, adapterRegistry: registry })
  try {
    const catalog = await service.listEntries()
    const custom = catalog.plugins.find((entry) => entry.name === 'custom-plugin')
    assert.equal(custom.rows[0].sensitive.includes('auth'), true)
    assert.equal(custom.rows[0].sensitive.includes('accountId'), true)
    assert.equal(custom.rows[0].forcedPaths.includes('auth'), true)
    assert.equal(custom.rows[0].forcedPaths.includes('accountId'), true)

    const adapterPlugin = catalog.plugins.find((entry) => entry.name === 'adapter-plugin')
    const adapterRow = adapterPlugin.rows.find((row) => row.id === 'adapter-settings')
    assert.equal(adapterRow.source, 'adapter')
    assert.equal(adapterRow.adapterId, 'adapter-settings')
    assert.deepEqual(adapterRow.config, { token: 'adapter-local', keep: 1 })

    const exported = await service.buildExport(['custom-plugin', 'adapter-plugin'])
    const customExport = exported.document.configs.find((entry) => entry.id === 'custom-plugin')
    assert.deepEqual(customExport.redactedPaths.slice().sort(), ['accountId', 'auth'])
    assert.equal(customExport.config.auth, __test.REDACTED_SENTINEL)
    assert.equal(customExport.config.accountId, __test.REDACTED_SENTINEL)
    const adapterExport = exported.document.configs.find((entry) => entry.id === 'adapter-settings')
    assert.equal(adapterExport.source, 'adapter')
    assert.equal(adapterExport.adapterId, 'adapter-settings')
    assert.equal(adapterExport.config.token, __test.REDACTED_SENTINEL)
    assert.deepEqual(adapterExport.redactedPaths, ['token'])

    const modified = structuredClone(exported.document)
    modified.configs.find((entry) => entry.id === 'custom-plugin').config.keep = 2
    modified.configs.find((entry) => entry.id === 'adapter-settings').config.keep = 2
    const result = await service.importConfigs(JSON.stringify(modified))
    assert.equal(result.summary.imported, 2)
    assert.deepEqual(editor.entries.find((entry) => entry.id === 'custom-plugin').options.config, {
      auth: 'custom-auth',
      accountId: 'local-account',
      keep: 2,
    })
    assert.deepEqual(written, { token: 'adapter-local', keep: 2 })
    const adapterResult = result.results.find((entry) => entry.id === 'adapter-settings')
    assert.equal(adapterResult.requiresRestart, true)
    assert.deepEqual(adapterResult.preservedSecrets, ['token'])

    const raw = await service.buildExport(['custom-plugin'], null, { redact: false })
    assert.equal(raw.document.configs[0].config.auth, __test.REDACTED_SENTINEL)
    assert.equal(raw.document.configs[0].config.accountId, __test.REDACTED_SENTINEL)

    disposeDeclarative()
    assert.equal(registry.get('custom-declarative'), undefined)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('WorkBuddy account pool member and order IDs are never exported and stay local on import', async () => {
  const localConfig = {
    imageRequestBudgetMiB: 14,
    regions: {
      cn: {
        pool: {
          enabled: true,
          cascadeGuard: true,
          targetModelId: 'deepseek-v4.1-flash',
          memberAccountIds: ['local-a', 'local-b'],
          orderAccountIds: ['local-b'],
        },
      },
      global: {
        pool: {
          enabled: false,
          memberAccountIds: ['global-a'],
          orderAccountIds: [],
        },
      },
    },
  }
  const rows = fixtureRows().concat([{ id: 'dsh-connect-workbuddy', name: 'dsh-connect-workbuddy', title: 'dsh-connect-workbuddy', config: localConfig }])
  const bundles = fixtureBundles().concat([{
    name: 'dsh-connect-workbuddy',
    official: false,
    installed: true,
    enabled: true,
    version: '5.43.12',
    meta: { title: { zh: 'dsh-connect-workbuddy', en: 'WorkBuddy' } },
    rows: [{ rowId: 'dsh-connect-workbuddy', moduleName: 'dsh-connect-workbuddy', entryId: 'include:dsh-connect-workbuddy' }],
  }])
  const { service, editor, homeDir } = makeService({ rows, bundles })
  try {
    const exported = await service.buildExport(['dsh-connect-workbuddy'])
    const exportedConfig = exported.document.configs[0].config
    assert.equal(exportedConfig.regions.cn.pool.memberAccountIds, __test.REDACTED_SENTINEL)
    assert.equal(exportedConfig.regions.cn.pool.orderAccountIds, __test.REDACTED_SENTINEL)
    assert.equal(exportedConfig.regions.global.pool.memberAccountIds, __test.REDACTED_SENTINEL)
    assert.equal(exportedConfig.regions.global.pool.orderAccountIds, __test.REDACTED_SENTINEL)
    assert.equal(exportedConfig.regions.cn.pool.enabled, true)
    assert.equal(exportedConfig.regions.cn.pool.cascadeGuard, true)
    assert.deepEqual(exported.document.configs[0].redactedPaths.slice().sort(), [
      'regions.cn.pool.memberAccountIds',
      'regions.cn.pool.orderAccountIds',
      'regions.global.pool.memberAccountIds',
      'regions.global.pool.orderAccountIds',
    ])
    assert.equal(JSON.stringify(exported.document).includes('local-a'), false)
    assert.equal(JSON.stringify(exported.document).includes('global-a'), false)

    const modified = structuredClone(exported.document)
    modified.configs[0].config.regions.cn.pool.enabled = false
    modified.configs[0].config.regions.cn.pool.targetModelId = 'balanced-model'
    const result = await service.importConfigs(JSON.stringify(modified))
    assert.equal(result.summary.imported, 1)
    const saved = editor.entries.find((entry) => entry.id === 'dsh-connect-workbuddy').options.config
    assert.deepEqual(saved.regions.cn.pool.memberAccountIds, ['local-a', 'local-b'])
    assert.deepEqual(saved.regions.cn.pool.orderAccountIds, ['local-b'])
    assert.deepEqual(saved.regions.global.pool.memberAccountIds, ['global-a'])
    assert.equal(saved.regions.cn.pool.enabled, false)
    assert.equal(saved.regions.cn.pool.targetModelId, 'balanced-model')

    const raw = await service.buildExport(['dsh-connect-workbuddy'], null, { redact: false })
    assert.equal(raw.document.configs[0].config.regions.cn.pool.memberAccountIds, __test.REDACTED_SENTINEL)
    assert.equal(raw.document.configs[0].config.regions.cn.pool.orderAccountIds, __test.REDACTED_SENTINEL)
    assert.equal(raw.redactedCount, 4)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('share document validation accepts optional bundle metadata and rejects invalid bundles', () => {
  assert.throws(() => parseShareText('{bad json'), (error) => error.code === 'INVALID_JSON')
  assert.throws(() => validateDocument([]), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument({ schema: 'other', formatVersion: 1, configs: [item('a', 'p', {})] }), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument({ schema: 'dsh-config-share', formatVersion: 4, configs: [item('a', 'p', {})] }), (error) => error.code === 'UNSUPPORTED_VERSION')
  assert.throws(() => validateDocument({ schema: 'dsh-config-share', formatVersion: 3, configs: [item('a', 'p', {})] }), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument(docOf([])), (error) => error.code === 'NO_CONFIGS')
  assert.throws(() => validateDocument(docOf([item('a', 'p', {}), item('a', 'q', {})])), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument(docOf([item('a', 'p', [])])), (error) => error.code === 'INVALID_CONFIG')
  assert.throws(() => validateDocument(docOf([item('', 'p', {})])), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument(docOf([item('a', 'p', {}, 'a', { title: 'no name' })])), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument(docOf([item('a', 'p', {}, 'a', { name: '' })])), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument(docOf([{ ...item('a', 'p', {}), redactedPaths: ['apiKey'] }])), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument(docOf([{ ...item('a', 'p', {}), redactedPaths: ['a..b'] }], { formatVersion: 2 })), (error) => error.code === 'INVALID_FORMAT')
  const redacted = validateDocument(docOf([{ ...item('a', 'p', {}), redactedPaths: ['a', 'list[0].apiKey'] }], { formatVersion: 2 }))
  assert.deepEqual(redacted.configs[0].redactedPaths, ['a', 'list[0].apiKey'])
  assert.equal(redacted.formatVersion, 2)

  const legacy = validateDocument(docOf([item('a', 'p', { x: 1 })]))
  assert.equal(legacy.configs[0].bundle, null)
  const grouped = validateDocument(docOf([item('a', 'p', { x: 1 }, 'A', { name: 'bundle-a', version: '1.0.0' })]))
  assert.deepEqual(grouped.configs[0].bundle, { name: 'bundle-a', title: 'bundle-a', version: '1.0.0' })
})

test('preview matches bundle rows, falls back to a single row, and never falls back to core rows', async () => {
  const { service } = makeService()
  const context = bundleRef('dsh-context')
  const multi = bundleRef('multi-plugin')
  const shared = docOf([
    item('dsh-context', 'dsh-context', { defaultOverviewRange: '30d', balanceSource: 'account' }, '上下文 (dsh-context)', context),
    item('multi-a', 'multi-module-a', { mode: 'changed-a', nested: { x: 2 } }, '多配置 A', multi),
    item('renamed-multi', 'multi-module-a', { mode: 'changed' }, '多配置重命名', multi),
    item('old-context-id', 'renamed-context', { defaultOverviewRange: '7d', balanceSource: 'account' }, '旧条目 ID', context),
    item('ghost', 'ghost-plugin', { enabled: true }, '未安装插件', bundleRef('ghost-plugin', '未安装插件', '1.0.0')),
    item('disabled-row', 'disabled-plugin', { enabled: true }, '禁用插件', bundleRef('disabled-plugin', '禁用插件', '6.0.0')),
    item('config-share', 'dsh-config-share', { internal: false }, '插件配置分享', bundleRef('dsh-config-share', '插件配置分享', '0.1.0')),
    item('hmr', '@deepseek-ai/dsh-hmr', { enabled: false }, '核心热重载', bundleRef('@deepseek-ai/dsh-base', '核心基础包', '0.4.0-rc.2')),
  ])
  const result = await service.preview(JSON.stringify(shared))
  const byId = new Map(result.items.map((entry) => [entry.id, entry]))

  assert.equal(byId.get('dsh-context').status, 'unchanged')
  assert.equal(byId.get('dsh-context').matchedBy, 'id')
  assert.equal(byId.get('dsh-context').bundle.name, 'dsh-context')
  assert.equal(byId.get('dsh-context').legacy, false)
  assert.deepEqual(byId.get('dsh-context').changedFields, [])

  assert.equal(byId.get('multi-a').status, 'ready')
  assert.equal(byId.get('multi-a').matchedBy, 'id')
  assert.deepEqual(byId.get('multi-a').changedFields, ['mode', 'nested'])
  assert.equal(byId.get('multi-a').bundle.name, 'multi-plugin')

  assert.equal(byId.get('renamed-multi').status, 'ambiguous')
  assert.deepEqual(byId.get('renamed-multi').candidates, ['multi-a', 'multi-b', 'multi-c'])
  assert.equal(byId.get('renamed-multi').bundle.name, 'multi-plugin')

  assert.equal(byId.get('old-context-id').status, 'ready')
  assert.equal(byId.get('old-context-id').matchedBy, 'bundle')
  assert.equal(byId.get('old-context-id').matchedId, 'dsh-context')
  assert.deepEqual(byId.get('old-context-id').changedFields, ['defaultOverviewRange'])

  assert.equal(byId.get('ghost').status, 'missing')
  assert.equal(byId.get('ghost').bundle.name, 'ghost-plugin')
  assert.equal(byId.get('disabled-row').status, 'missing')
  assert.equal(byId.get('disabled-row').reason, 'plugin-inactive')
  assert.equal(byId.get('config-share').status, 'blocked')
  assert.equal(byId.get('hmr').status, 'missing')
  assert.equal(byId.get('hmr').bundle.name, '@deepseek-ai/dsh-base')
  assert.equal(result.summary.total, 8)
  assert.equal(result.summary.ready, 2)
  assert.equal(result.summary.unchanged, 1)
  assert.equal(result.summary.ambiguous, 1)
  assert.equal(result.summary.missing, 3)
  assert.equal(result.summary.blocked, 1)
})

test('legacy files without bundle metadata still match and attach installed bundle info when possible', async () => {
  const { service } = makeService()
  const shared = docOf([
    item('dsh-context', 'dsh-context', { defaultOverviewRange: '30d', balanceSource: 'account' }),
    item('llm-pi-ai', '@deepseek-ai/dsh-llm-pi-ai', { providers: { tokenrouter: { apiKey: 'sk-new' } }, timeoutMs: 45000, maxTokens: 4096 }),
    item('whatever', 'same-package', { variant: 'c' }),
    item('ghost', 'ghost-plugin', { enabled: true }),
    item('config-share', 'dsh-config-share', { internal: false }),
  ])
  const result = await service.preview(JSON.stringify(shared))
  const byId = new Map(result.items.map((entry) => [entry.id, entry]))

  assert.equal(byId.get('dsh-context').status, 'unchanged')
  assert.equal(byId.get('dsh-context').legacy, true)
  assert.equal(byId.get('dsh-context').bundle.name, 'dsh-context')

  assert.equal(byId.get('llm-pi-ai').status, 'ready')
  assert.equal(byId.get('llm-pi-ai').legacy, true)
  assert.equal(byId.get('llm-pi-ai').bundle, null)
  assert.equal(byId.get('llm-pi-ai').matchedBy, 'id')
  assert.equal(byId.get('llm-pi-ai').hasSensitive, true)

  assert.equal(byId.get('whatever').status, 'ambiguous')
  assert.deepEqual(byId.get('whatever').candidates, ['dup-a', 'dup-b'])
  assert.equal(byId.get('ghost').status, 'missing')
  assert.equal(byId.get('config-share').status, 'blocked')
})

test('import writes selected bundle rows, skips unchanged and missing rows, and backs up with bundle metadata', async () => {
  const { service, editor, homeDir } = makeService()
  try {
    const beforeContext = structuredClone(editor.entries.find((entry) => entry.id === 'dsh-context').options.config)
    const beforeMultiA = structuredClone(editor.entries.find((entry) => entry.id === 'multi-a').options.config)
    const beforeMultiC = structuredClone(editor.entries.find((entry) => entry.id === 'multi-c').options.config)
    const beforeBroken = structuredClone(editor.entries.find((entry) => entry.id === 'broken').options.config)
    const shared = docOf([
      item('dsh-context', 'dsh-context', { defaultOverviewRange: '7d', balanceSource: 'account' }, '上下文 (dsh-context)', bundleRef('dsh-context', '上下文 (dsh-context)', '0.101.3')),
      item('multi-a', 'multi-module-a', { mode: 'imported-a', nested: { x: 9 } }, '多配置 A', bundleRef('multi-plugin', '多配置插件', '1.2.3')),
      item('multi-c', 'multi-module-c', { mode: 'imported-c' }, '多配置 C', bundleRef('multi-plugin', '多配置插件', '1.2.3')),
      item('broken', 'broken-plugin', { mode: 'new' }, '坏插件', bundleRef('broken-plugin', '坏插件', '5.0.0')),
      item('ghost', 'ghost-plugin', { enabled: true }, '未安装插件', bundleRef('ghost-plugin', '未安装插件', '1.0.0')),
    ])
    const text = JSON.stringify(shared)
    const result = await service.importConfigs(text)
    assert.equal(result.ok, true)
    assert.deepEqual(result.summary, {
      total: 5,
      imported: 3,
      unchanged: 0,
      failed: 1,
      missing: 1,
      ambiguous: 0,
      blocked: 0,
      notSelected: 0,
    })
    const statusById = new Map(result.results.map((entry) => [entry.id, entry.status]))
    assert.equal(statusById.get('dsh-context'), 'imported')
    assert.equal(statusById.get('multi-a'), 'imported')
    assert.equal(statusById.get('multi-c'), 'imported')
    assert.equal(statusById.get('broken'), 'failed')
    assert.equal(statusById.get('ghost'), 'missing')
    assert.equal(result.results.find((entry) => entry.id === 'multi-a').bundle.name, 'multi-plugin')
    assert.equal(result.results.find((entry) => entry.id === 'ghost').bundle.name, 'ghost-plugin')

    assert.deepEqual(editor.entries.find((entry) => entry.id === 'dsh-context').options.config, shared.configs[0].config)
    assert.deepEqual(editor.entries.find((entry) => entry.id === 'multi-a').options.config, shared.configs[1].config)
    assert.deepEqual(editor.entries.find((entry) => entry.id === 'multi-c').options.config, shared.configs[2].config)
    assert.deepEqual(editor.entries.find((entry) => entry.id === 'broken').options.config, beforeBroken)

    assert.ok(result.backup)
    assert.equal(result.backup.count, 4)
    assert.equal(existsSync(result.backup.path), true)
    assert.equal(result.backup.path.startsWith(join(homeDir, 'storages', 'config-share', 'backups')), true)
    const backup = JSON.parse(readFileSync(result.backup.path, 'utf8'))
    assert.equal(backup.schema, 'dsh-config-share')
    assert.equal(backup.kind, 'backup')
    const backupById = new Map(backup.configs.map((entry) => [entry.id, entry]))
    assert.deepEqual(backupById.get('dsh-context').config, beforeContext)
    assert.equal(backupById.get('dsh-context').bundle.name, 'dsh-context')
    assert.deepEqual(backupById.get('multi-a').config, beforeMultiA)
    assert.equal(backupById.get('multi-a').bundle.name, 'multi-plugin')
    assert.deepEqual(backupById.get('multi-c').config, beforeMultiC)
    assert.deepEqual(backupById.get('broken').config, beforeBroken)
    assert.equal(backupById.get('broken').bundle.name, 'broken-plugin')
    assert.equal(backupById.has('ghost'), false)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('import respects the selected configuration row ids and validates the selection', async () => {
  const { service, editor, homeDir } = makeService()
  try {
    const shared = docOf([
      item('dsh-context', 'dsh-context', { defaultOverviewRange: '7d', balanceSource: 'account' }, '上下文', bundleRef('dsh-context')),
      item('multi-a', 'multi-module-a', { mode: 'changed-a' }, '多配置 A', bundleRef('multi-plugin')),
    ])
    const text = JSON.stringify(shared)
    const parsed = validateDocument(shared)
    const contextKey = parsed.configs[0].key
    const result = await service.importConfigs(text, [contextKey])
    assert.deepEqual(result.summary, {
      total: 2,
      imported: 1,
      unchanged: 0,
      failed: 0,
      missing: 0,
      ambiguous: 0,
      blocked: 0,
      notSelected: 1,
    })
    assert.equal(result.results.find((entry) => entry.id === 'multi-a').status, 'not_selected')
    assert.deepEqual(editor.entries.find((entry) => entry.id === 'multi-a').options.config, { mode: 'a', nested: { x: 1 } })
    assert.equal(editor.entries.find((entry) => entry.id === 'multi-a').calls, 0)

    await assert.rejects(() => service.importConfigs(text, []), (error) => error.code === 'NO_SELECTION')
    await assert.rejects(() => service.importConfigs(text, 'all'), (error) => error.code === 'BAD_REQUEST')
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('legacy file import still writes core rows and backs up without bundle metadata', async () => {
  const { service, editor, homeDir } = makeService()
  try {
    const before = structuredClone(editor.entries.find((entry) => entry.id === 'llm-pi-ai').options.config)
    const shared = docOf([
      item('llm-pi-ai', '@deepseek-ai/dsh-llm-pi-ai', { providers: { tokenrouter: { apiKey: 'sk-imported' } }, timeoutMs: 45000, maxTokens: 4096 }),
      item('dsh-context', 'dsh-context', { defaultOverviewRange: '30d', balanceSource: 'account' }),
    ])
    const result = await service.importConfigs(JSON.stringify(shared))
    assert.equal(result.summary.imported, 1)
    assert.equal(result.summary.unchanged, 1)
    assert.equal(result.results.find((entry) => entry.id === 'llm-pi-ai').legacy, true)
    assert.equal(result.results.find((entry) => entry.id === 'llm-pi-ai').bundle, null)
    assert.equal(result.results.find((entry) => entry.id === 'dsh-context').legacy, true)
    assert.equal(result.results.find((entry) => entry.id === 'dsh-context').bundle.name, 'dsh-context')
    assert.equal(result.backup.count, 1)
    const backup = JSON.parse(readFileSync(result.backup.path, 'utf8'))
    assert.deepEqual(backup.configs[0].config, before)
    assert.equal(backup.configs[0].bundle, undefined)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('a failed backup prevents every write', async () => {
  const homeDir = mkdtempSync(join(tmpdir(), 'dsh-config-share-home-'))
  const blockingFile = join(homeDir, 'not-a-directory')
  writeFileSync(blockingFile, 'x')
  const { service, editor } = makeService({ homeDir: blockingFile })
  try {
    const before = structuredClone(editor.entries.find((entry) => entry.id === 'dsh-context').options.config)
    const shared = docOf([
      item('dsh-context', 'dsh-context', { defaultOverviewRange: '7d', balanceSource: 'account' }, '上下文', bundleRef('dsh-context')),
    ])
    await assert.rejects(() => service.importConfigs(JSON.stringify(shared)), (error) => error.code === 'BACKUP_FAILED')
    assert.deepEqual(editor.entries.find((entry) => entry.id === 'dsh-context').options.config, before)
    assert.equal(editor.entries.find((entry) => entry.id === 'dsh-context').calls, 0)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('concurrent imports are refused while one is running', async () => {
  const editor = makeEditor()
  let release
  const gate = new Promise((resolve) => { release = resolve })
  const original = editor.editRow
  editor.editRow = async (entry, change) => {
    await gate
    return original(entry, change)
  }
  const homeDir = mkdtempSync(join(tmpdir(), 'dsh-config-share-busy-'))
  const service = createConfigShare({
    editor,
    pluginManager: makePluginManager(),
    homeDir,
    infoCacheMs: 0,
    now: () => Date.parse('2026-12-30T13:45:09.123Z'),
  })
  try {
    const shared = JSON.stringify(docOf([
      item('dsh-context', 'dsh-context', { defaultOverviewRange: '7d', balanceSource: 'account' }, '上下文', bundleRef('dsh-context')),
    ]))
    const first = service.importConfigs(shared)
    await assert.rejects(() => service.importConfigs(shared), (error) => error.code === 'BUSY')
    release()
    const result = await first
    assert.equal(result.summary.imported, 1)
  } finally {
    release()
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('export then import reproduces the exported configurations', async () => {
  const first = makeService()
  const exported = await first.service.buildExport(['dsh-context', 'multi-plugin'])
  const text = JSON.stringify(exported.document)
  const rows = fixtureRows().map((row) => ['dsh-context', 'multi-a', 'multi-c'].includes(row.id)
    ? { ...row, config: { reset: true } }
    : row)
  const second = makeService({ rows })
  try {
    const result = await second.service.importConfigs(text)
    assert.equal(result.summary.imported, 3)
    const reexported = await second.service.buildExport(['dsh-context', 'multi-plugin'])
    assert.deepEqual(reexported.document.configs, exported.document.configs)
  } finally {
    rmSync(first.homeDir, { recursive: true, force: true })
    rmSync(second.homeDir, { recursive: true, force: true })
  }
})

test('effective schema config is exported even when the raw row config is empty', async () => {
  const rows = fixtureRows().concat([{ id: 'schema-plugin', name: 'schema-plugin', title: 'Schema 插件', config: {} }])
  const bundles = fixtureBundles().concat([{
    name: 'schema-plugin',
    official: false,
    installed: true,
    enabled: true,
    version: '1.0.0',
    meta: { title: { zh: 'Schema 插件', en: 'Schema plugin' } },
    rows: [{ rowId: 'schema-plugin', moduleName: 'schema-plugin', entryId: 'include:schema-plugin' }],
  }])
  const editor = makeEditor(rows)
  const volatileKey = Symbol.for('cosmokit.volatile.write')
  const volatileMode = { [volatileKey]: true, get() { return 'fast' } }
  editor.entries.find((entry) => entry.id === 'schema-plugin').fiber = {
    effectiveConfig: { enabled: true, nested: { mode: volatileMode }, optional: undefined },
  }
  const { service, homeDir } = makeService({ rows, bundles, editor })
  try {
    const catalog = await service.listEntries()
    const plugin = catalog.plugins.find((entry) => entry.name === 'schema-plugin')
    assert.equal(plugin.exportable, true)
    assert.deepEqual(plugin.rows[0].config, { enabled: true, nested: { mode: 'fast' } })

    const exported = await service.buildExport(['schema-plugin'])
    assert.deepEqual(exported.document.configs[0].config, { enabled: true, nested: { mode: 'fast' } })
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('tweakeroo settings are read from its JSON file, exported, imported, and backed up', async () => {
  const homeDir = mkdtempSync(join(tmpdir(), 'dsh-config-share-tweak-'))
  const tweakerooPath = join(homeDir, 'tweakeroo.json')
  const original = { timeContextMode: 'compact', apiKey: 'tweak-local', disabledTools: ['example'], clientPrefs: { 'dsh-tweakeroo:settings': '{"x":1}' } }
  writeFileSync(tweakerooPath, JSON.stringify(original))
  const rows = fixtureRows().concat([{ id: 'tweakeroo', name: 'dsh-tweakeroo', title: 'dsh-tweakeroo', config: {} }])
  const bundles = fixtureBundles().concat([{
    name: 'dsh-tweakeroo',
    official: false,
    installed: true,
    enabled: true,
    version: '1.4.3',
    meta: { title: { zh: 'dsh-tweakeroo', en: 'dsh-tweakeroo' } },
    rows: [{ rowId: 'tweakeroo', moduleName: 'dsh-tweakeroo', entryId: 'include:tweakeroo' }],
  }])
  const { service } = makeService({ rows, bundles, homeDir, tweakerooPath })
  try {
    const catalog = await service.listEntries()
    const plugin = catalog.plugins.find((entry) => entry.name === 'dsh-tweakeroo')
    assert.equal(plugin.exportable, true)
    const settingsRow = plugin.rows.find((row) => row.id === 'tweakeroo-settings')
    assert.equal(settingsRow.source, 'tweakeroo-file')
    assert.deepEqual(settingsRow.config, original)

    const exported = await service.buildExport(['dsh-tweakeroo'])
    const item = exported.document.configs.find((entry) => entry.id === 'tweakeroo-settings')
    assert.equal(item.source, 'tweakeroo-file')
    assert.equal(item.config.apiKey, __test.REDACTED_SENTINEL)
    assert.equal(item.config.timeContextMode, 'compact')
    assert.deepEqual(item.redactedPaths, ['apiKey'])

    const modified = structuredClone(exported.document)
    modified.configs.find((entry) => entry.id === 'tweakeroo-settings').config.timeContextMode = 'remove'
    const result = await service.importConfigs(JSON.stringify(modified))
    assert.equal(result.summary.imported, 1)
    assert.equal(result.results.find((entry) => entry.id === 'tweakeroo-settings').requiresRestart, true)
    assert.equal(JSON.parse(readFileSync(tweakerooPath, 'utf8')).timeContextMode, 'remove')
    assert.equal(JSON.parse(readFileSync(tweakerooPath, 'utf8')).apiKey, 'tweak-local')
    assert.equal(result.backup.count, 1)
    const backup = JSON.parse(readFileSync(result.backup.path, 'utf8'))
    assert.equal(backup.configs[0].source, 'tweakeroo-file')
    assert.equal(backup.configs[0].config.timeContextMode, 'compact')
    assert.equal(backup.configs[0].config.apiKey, 'tweak-local')
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('cost-meter ledger config is exported and imported through its service', async () => {
  let meterConfig = { currency: 'USD', hideBudget: false, apiKey: 'meter-local', prices: { models: {} } }
  const calls = []
  const costMeter = {
    async getState() {
      return { config: structuredClone(meterConfig) }
    },
    async updateConfig(patch) {
      calls.push(structuredClone(patch))
      meterConfig = structuredClone(patch)
      return { ok: true }
    },
  }
  const rows = fixtureRows().concat([{ id: 'cost-meter', name: 'dsh-cost-meter', title: 'dsh-cost-meter', config: {} }])
  const bundles = fixtureBundles().concat([{
    name: 'dsh-cost-meter',
    official: false,
    installed: true,
    enabled: true,
    version: '1.9.143',
    meta: { title: { zh: '费用计量', en: 'Cost meter' } },
    rows: [{ rowId: 'cost-meter', moduleName: 'dsh-cost-meter', entryId: 'include:cost-meter' }],
  }])
  const { service, homeDir } = makeService({ rows, bundles, costMeter })
  try {
    const catalog = await service.listEntries()
    const plugin = catalog.plugins.find((entry) => entry.name === 'dsh-cost-meter')
    const settingsRow = plugin.rows.find((row) => row.id === 'cost-meter-config')
    assert.equal(settingsRow.source, 'cost-meter')
    assert.deepEqual(settingsRow.config, meterConfig)
    assert.equal(plugin.exportable, true)

    const exported = await service.buildExport(['dsh-cost-meter'])
    const item = exported.document.configs.find((entry) => entry.id === 'cost-meter-config')
    assert.equal(item.source, 'cost-meter')
    assert.equal(item.config.apiKey, __test.REDACTED_SENTINEL)
    assert.deepEqual(item.redactedPaths, ['apiKey'])

    const modified = structuredClone(exported.document)
    modified.configs.find((entry) => entry.id === 'cost-meter-config').config.hideBudget = true
    const result = await service.importConfigs(JSON.stringify(modified))
    assert.equal(result.summary.imported, 1)
    assert.equal(calls.length, 1)
    assert.equal(meterConfig.hideBudget, true)
    assert.equal(meterConfig.apiKey, 'meter-local')
    const backup = JSON.parse(readFileSync(result.backup.path, 'utf8'))
    assert.equal(backup.configs[0].source, 'cost-meter')
    assert.equal(backup.configs[0].config.hideBudget, false)
    assert.equal(backup.configs[0].config.apiKey, 'meter-local')
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('plugin package metadata and cost-meter config are cached within TTL and refreshed after expiry', async () => {
  const profileDir = mkdtempSync(join(tmpdir(), 'dsh-config-share-profile-cache-'))
  const writePackage = (name, pkg) => {
    const directory = join(profileDir, 'node_modules', ...name.split('/'))
    mkdirSync(directory, { recursive: true })
    writeFileSync(join(directory, 'package.json'), JSON.stringify(pkg), 'utf8')
  }
  writePackage('dsh-context', { name: 'dsh-context', version: '1.0.0', repository: { url: 'https://github.com/example/dsh-context.git' } })
  let clock = 100000
  let getStateCalls = 0
  let meterConfig = { currency: 'USD', hideBudget: false, apiKey: 'meter-local' }
  const costMeter = {
    async getState() {
      getStateCalls += 1
      return { config: structuredClone(meterConfig) }
    },
    async updateConfig(patch) {
      meterConfig = structuredClone(patch)
    },
  }
  const rows = fixtureRows().concat([{ id: 'cost-meter', name: 'dsh-cost-meter', title: 'dsh-cost-meter', config: {} }])
  const bundles = fixtureBundles().concat([{
    name: 'dsh-cost-meter',
    official: false,
    installed: true,
    enabled: true,
    version: '1.9.143',
    meta: { title: { zh: '费用计量', en: 'Cost meter' } },
    rows: [{ rowId: 'cost-meter', moduleName: 'dsh-cost-meter', entryId: 'include:cost-meter' }],
  }])
  const { service, homeDir } = makeService({
    rows,
    bundles,
    profileDir,
    costMeter,
    now: () => clock,
    infoCacheMs: 0,
    packageCacheMs: 5000,
    costMeterCacheMs: 5000,
  })
  try {
    const first = await service.listEntries()
    assert.equal(getStateCalls, 1)
    const meterRow = first.plugins.find((plugin) => plugin.name === 'dsh-cost-meter').rows.find((row) => row.id === 'cost-meter-config')
    assert.deepEqual(meterRow.config, meterConfig)
    await service.listEntries()
    assert.equal(getStateCalls, 1)

    const firstList = await service.buildPluginList(['dsh-context'])
    assert.equal(firstList.plugins[0].version, '1.0.0')
    assert.equal(firstList.plugins[0].repository, 'https://github.com/example/dsh-context')
    writePackage('dsh-context', { name: 'dsh-context', version: '2.0.0', repository: { url: 'https://github.com/example/dsh-context.git' } })
    const cachedList = await service.buildPluginList(['dsh-context'])
    assert.equal(cachedList.plugins[0].version, '1.0.0')
    assert.equal(getStateCalls, 1)

    clock += 6000
    const refreshedList = await service.buildPluginList(['dsh-context'])
    assert.equal(refreshedList.plugins[0].version, '2.0.0')
    assert.equal(getStateCalls, 2)

    const exported = await service.buildExport(['dsh-cost-meter'])
    assert.equal(getStateCalls, 2)
    const document = structuredClone(exported.document)
    document.configs.find((item) => item.id === 'cost-meter-config').config.hideBudget = true
    const imported = await service.importConfigs(JSON.stringify(document))
    assert.equal(imported.summary.imported, 1)
    assert.equal(getStateCalls, 3)
    assert.equal(meterConfig.hideBudget, true)

    const afterImport = await service.listEntries()
    assert.equal(getStateCalls, 4)
    const refreshedMeter = afterImport.plugins.find((plugin) => plugin.name === 'dsh-cost-meter').rows.find((row) => row.id === 'cost-meter-config')
    assert.equal(refreshedMeter.config.hideBudget, true)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
    rmSync(profileDir, { recursive: true, force: true })
  }
})

test('session-manager localStorage settings are exported, previewed, imported and backed up', async () => {
  const rows = fixtureRows().concat([{ id: 'dsh-session-manager', name: 'dsh-session-manager', title: 'dsh-session-manager', config: {} }])
  const bundles = fixtureBundles().concat([{
    name: 'dsh-session-manager',
    official: false,
    installed: true,
    enabled: true,
    version: '0.8.7',
    meta: { title: { zh: '会话与工作区管理', en: 'Session manager' } },
    rows: [{ rowId: 'dsh-session-manager', moduleName: 'dsh-session-manager', entryId: 'include:dsh-session-manager' }],
  }])
  const { service, homeDir } = makeService({ rows, bundles })
  try {
    const localSettings = {
      'session-manager-local': {
        'dsh-session-manager-dialog-opacity': '80',
        'dsh-session-manager-footer-icon-only': '1',
        'dsh-session-manager-registry': 'registry.npmjs.org',
      },
    }
    const exported = await service.buildExport(['dsh-session-manager'], localSettings)
    const item = exported.document.configs.find((entry) => entry.id === 'session-manager-local')
    assert.equal(item.source, 'localStorage')
    assert.equal(item.config['dsh-session-manager-dialog-opacity'], '80')

    const previewed = await service.preview(JSON.stringify(exported.document), localSettings)
    assert.equal(previewed.items.find((entry) => entry.id === 'session-manager-local').status, 'unchanged')

    const modified = structuredClone(exported.document)
    modified.configs.find((entry) => entry.id === 'session-manager-local').config['dsh-session-manager-dialog-opacity'] = '70'
    const previewChanged = await service.preview(JSON.stringify(modified), localSettings)
    assert.equal(previewChanged.items.find((entry) => entry.id === 'session-manager-local').status, 'ready')

    const result = await service.importConfigs(JSON.stringify(modified), undefined, localSettings)
    assert.equal(result.summary.imported, 1)
    assert.equal(result.results[0].source, 'localStorage')
    const backup = JSON.parse(readFileSync(result.backup.path, 'utf8'))
    assert.equal(backup.configs[0].source, 'localStorage')
    assert.equal(backup.configs[0].config['dsh-session-manager-dialog-opacity'], '80')
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('sensitive field detection avoids token-count fields', () => {
  const paths = __test.findSensitive({
    apiKey: 'a',
    maxTokens: 100,
    contextTokens: 10,
    token: 'b',
    nested: {
      refresh_token: 'c',
      password: 'd',
      clientSecret: 'e',
      accessToken: 'f',
      note: 'ok',
    },
    list: [{ privateKey: 'g' }, { someApiKey: 'h' }],
  })
  assert.deepEqual(paths, [
    'apiKey',
    'token',
    'nested.refresh_token',
    'nested.password',
    'nested.clientSecret',
    'nested.accessToken',
    'list[0].privateKey',
    'list[1].someApiKey',
  ])
})

test('profile name falls back to the profile directory holding the patch', () => {
  const previous = process.env.DSH_PROFILE
  delete process.env.DSH_PROFILE
  try {
    assert.equal(
      __test.profileNameFromEditor({ documentPath: 'C:\\Users\\test\\.dsh\\profiles\\work\\cordis.patch.yml' }),
      'work',
    )
    assert.equal(__test.profileNameFromEditor({}), null)
  } finally {
    if (previous === undefined) delete process.env.DSH_PROFILE
    else process.env.DSH_PROFILE = previous
  }
})

test('configuration analysis flags non-JSON values and excessive depth', () => {
  const circular = {}
  circular.self = circular
  assert.equal(__test.analyzeConfig(circular).nonJson, true)
  assert.equal(__test.analyzeConfig({ value: undefined }).nonJson, true)
  let deep = {}
  let cursor = deep
  for (let index = 0; index < 70; index++) {
    cursor.next = {}
    cursor = cursor.next
  }
  assert.throws(() => __test.analyzeConfig(deep), (error) => error.code === 'INVALID_CONFIG')
})

test('preview and import report field-level diffs for nested changes', async () => {
  const localConfig = { nested: { a: 1, b: 2 }, keep: 'same', arr: [1, 2] }
  const { rows, bundles } = sensitiveFixture(localConfig)
  const { service, homeDir } = makeService({ rows, bundles })
  try {
    const document = docOf([{
      id: 'secret-plugin',
      name: 'secret-plugin',
      title: '敏感插件',
      config: { nested: { a: 9, c: 3 }, keep: 'same', arr: [1, 3] },
      bundle: { name: 'secret-plugin', title: '敏感插件', version: '1.0.0' },
    }])
    const previewed = await service.preview(JSON.stringify(document))
    const item = previewed.items[0]
    assert.equal(item.status, 'ready')
    const byPath = Object.fromEntries(item.fieldDiffs.map((entry) => [entry.path, entry]))
    assert.equal(byPath['nested.a'].kind, 'changed')
    assert.equal(byPath['nested.a'].before, 1)
    assert.equal(byPath['nested.a'].after, 9)
    assert.equal(byPath['nested.b'].kind, 'removed')
    assert.equal(byPath['nested.b'].before, 2)
    assert.equal(byPath['nested.c'].kind, 'added')
    assert.equal(byPath['nested.c'].after, 3)
    assert.equal(byPath.arr.kind, 'changed')
    assert.equal(byPath.keep, undefined)
    assert.equal(item.fieldDiffTotal, 4)
    assert.equal(item.fieldDiffTruncated, false)

    const imported = await service.importConfigs(JSON.stringify(document))
    const result = imported.results[0]
    assert.equal(result.status, 'imported')
    assert.equal(result.fieldDiffTotal, 4)
    assert.equal(result.fieldDiffs.some((entry) => entry.path === 'nested.a' && entry.after === 9), true)
    assert.equal(result.changedFields.includes('nested'), true)

    const large = __test.diffConfig({ big: 'x'.repeat(5000) }, { big: 'y'.repeat(5000) })
    assert.equal(large.diffs[0].before.__truncated, true)
    assert.equal(large.diffs[0].after.__truncated, true)
    assert.equal(typeof large.diffs[0].before.preview, 'string')
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('schema preflight rejects invalid imports before writing and reports the error', async () => {
  const rows = fixtureRows().concat([{ id: 'preflight-plugin', name: 'preflight-plugin', title: '预检插件', config: { mode: 'good' } }])
  const bundles = fixtureBundles().concat([{
    name: 'preflight-plugin',
    official: false,
    installed: true,
    enabled: true,
    version: '1.0.0',
    meta: { title: { zh: '预检插件', en: 'Preflight plugin' } },
    rows: [{ rowId: 'preflight-plugin', moduleName: 'preflight-plugin', entryId: 'include:preflight-plugin' }],
  }])
  const editor = makeEditor(rows)
  const entry = editor.entries.find((item) => item.id === 'preflight-plugin')
  entry.fiber = {
    effectiveConfig: { mode: 'good' },
    runtime: {
      Config: (value) => {
        if (value.mode === 'bad') throw new Error('mode must be good')
        return value
      },
    },
  }
  const { service, homeDir } = makeService({ rows, bundles, editor })
  try {
    const badDocument = docOf([{
      id: 'preflight-plugin',
      name: 'preflight-plugin',
      title: '预检插件',
      config: { mode: 'bad' },
      bundle: { name: 'preflight-plugin', title: '预检插件', version: '1.0.0' },
    }])
    const previewed = await service.preview(JSON.stringify(badDocument))
    const item = previewed.items[0]
    assert.equal(item.status, 'invalid')
    assert.equal(item.importable, false)
    assert.match(item.preflightError, /mode must be good/)
    assert.equal(item.fieldDiffTotal, 1)
    assert.equal(previewed.summary.invalid, 1)

    const imported = await service.importConfigs(JSON.stringify(badDocument))
    assert.equal(imported.summary.failed, 1)
    assert.equal(imported.summary.imported, 0)
    assert.equal(imported.backup, null)
    assert.equal(imported.results[0].status, 'failed')
    assert.match(imported.results[0].error, /mode must be good/)
    assert.deepEqual(entry.options.config, { mode: 'good' })

    const goodDocument = structuredClone(badDocument)
    goodDocument.configs[0].config.mode = 'good2'
    const applied = await service.importConfigs(JSON.stringify(goodDocument))
    assert.equal(applied.summary.imported, 1)
    assert.deepEqual(entry.options.config, { mode: 'good2' })
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('WorkBuddy lastCatalog is omitted and machine-local fields are never exported', async () => {
  const localConfig = {
    regions: {
      cn: {
        lastCatalog: [{ id: 'cached-model' }],
        pool: { enabled: true, memberAccountIds: ['local-a'], orderAccountIds: ['local-a'] },
      },
    },
    keep: 1,
  }
  const rows = fixtureRows().concat([{ id: 'dsh-connect-workbuddy', name: 'dsh-connect-workbuddy', title: 'WorkBuddy', config: localConfig }])
  const bundles = fixtureBundles().concat([{
    name: 'dsh-connect-workbuddy',
    official: false,
    installed: true,
    enabled: true,
    version: '5.43.12',
    meta: { title: { zh: 'WorkBuddy', en: 'WorkBuddy' } },
    rows: [{ rowId: 'dsh-connect-workbuddy', moduleName: 'dsh-connect-workbuddy', entryId: 'include:dsh-connect-workbuddy' }],
  }])
  const { service, editor, homeDir } = makeService({ rows, bundles })
  try {
    const exported = await service.buildExport(['dsh-connect-workbuddy'], null, { redact: false })
    const item = exported.document.configs[0]
    assert.equal(item.config.regions.cn.lastCatalog, undefined)
    assert.equal(item.config.regions.cn.pool.memberAccountIds, __test.REDACTED_SENTINEL)
    assert.equal(item.omittedPaths.includes('regions.cn.lastCatalog'), true)
    assert.equal(item.redactedPaths.includes('regions.cn.lastCatalog'), true)
    assert.equal(exported.redactedCount, 2)
    assert.equal(exported.omittedCount, 1)

    const modified = structuredClone(exported.document)
    modified.configs[0].config.regions.cn.pool.enabled = false
    modified.configs[0].config.keep = 2
    const imported = await service.importConfigs(JSON.stringify(modified))
    assert.equal(imported.summary.imported, 1)
    const next = editor.entries.find((entry) => entry.id === 'dsh-connect-workbuddy').options.config
    assert.deepEqual(next.regions.cn.lastCatalog, [{ id: 'cached-model' }])
    assert.equal(next.regions.cn.pool.enabled, false)
    assert.deepEqual(next.regions.cn.pool.memberAccountIds, ['local-a'])
    assert.equal(next.keep, 2)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('redactConfig omits machine-local paths and keeps public URLs', () => {
  const result = __test.redactConfig({
    workspaceId: 'ws-local',
    localPath: 'C:\\Users\\me\\data',
    posixPath: '/home/me/data',
    localUrl: 'http://127.0.0.1:8080/api',
    privateUrl: 'http://192.168.1.20/status',
    fileUrl: 'file:///C:/Users/me/file.txt',
    publicUrl: 'https://api.example.com/v1',
    keep: 1,
  }, { includeSensitive: false })
  for (const path of ['workspaceId', 'localPath', 'posixPath', 'localUrl', 'privateUrl', 'fileUrl']) {
    assert.equal(Object.hasOwn(result.config, path), false, path)
    assert.equal(result.omittedPaths.includes(path), true, path)
  }
  assert.equal(result.config.publicUrl, 'https://api.example.com/v1')
  assert.equal(result.config.keep, 1)
  assert.equal(result.redactedPaths.includes('publicUrl'), false)
})

test('adapter omitPaths are omitted from exports and preserved locally on import', async () => {
  const registry = __test.createAdapterRegistry()
  registry.register({ id: 'custom-omit', plugin: 'custom-plugin', omitPaths: ['cache'] })
  const localConfig = { cache: { generatedAt: 1 }, apiKey: 'local-key', keep: 1 }
  const rows = fixtureRows().concat([{ id: 'custom-plugin', name: 'custom-plugin', title: '自定义插件', config: localConfig }])
  const bundles = fixtureBundles().concat([{
    name: 'custom-plugin',
    official: false,
    installed: true,
    enabled: true,
    version: '1.0.0',
    meta: { title: { zh: '自定义插件', en: 'Custom plugin' } },
    rows: [{ rowId: 'custom-plugin', moduleName: 'custom-plugin', entryId: 'include:custom-plugin' }],
  }])
  const { service, editor, homeDir } = makeService({ rows, bundles, adapterRegistry: registry })
  try {
    const catalog = await service.listEntries()
    const row = catalog.plugins.find((plugin) => plugin.name === 'custom-plugin').rows[0]
    assert.equal(row.omittedPaths.includes('cache'), true)
    assert.equal(row.autoSensitive.includes('apiKey'), true)

    const exported = await service.buildExport(['custom-plugin'])
    const item = exported.document.configs[0]
    assert.equal(item.config.cache, undefined)
    assert.equal(item.config.apiKey, __test.REDACTED_SENTINEL)
    assert.deepEqual(item.omittedPaths, ['cache'])
    assert.equal(exported.redactedCount, 1)
    assert.equal(exported.omittedCount, 1)

    const modified = structuredClone(exported.document)
    modified.configs[0].config.keep = 2
    const imported = await service.importConfigs(JSON.stringify(modified))
    assert.equal(imported.summary.imported, 1)
    const next = editor.entries.find((entry) => entry.id === 'custom-plugin').options.config
    assert.deepEqual(next.cache, { generatedAt: 1 })
    assert.equal(next.apiKey, 'local-key')
    assert.equal(next.keep, 2)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('redaction rules persist, keep auto-detected paths, and extra redaction paths are forced', async () => {
  const localConfig = { apiKey: 'local-api', value: 'plain', nested: { password: 'local-pw' }, keep: 1 }
  const { rows, bundles } = sensitiveFixture(localConfig)
  const { service, homeDir } = makeService({ rows, bundles })
  try {
    assert.deepEqual(service.getRules(), { version: 1, plugins: {} })
    const saved = service.saveRules({
      version: 1,
      plugins: {
        'secret-plugin': { redact: ['keep'], keep: ['apiKey', 'nested.password'] },
      },
    })
    assert.deepEqual(service.getRules(), saved)
    assert.throws(() => service.saveRules({ plugins: { 'secret-plugin': { redact: ['a..b'] } } }), /invalid path/)

    const exported = await service.buildExport(['secret-plugin'])
    const item = exported.document.configs[0]
    assert.equal(item.config.apiKey, 'local-api')
    assert.equal(item.config.nested.password, 'local-pw')
    assert.equal(item.config.keep, __test.REDACTED_SENTINEL)
    assert.deepEqual(item.redactedPaths, ['keep'])
    assert.equal(exported.redactedCount, 1)

    const raw = await service.buildExport(['secret-plugin'], null, { redact: false })
    assert.equal(raw.document.configs[0].config.apiKey, 'local-api')
    assert.equal(raw.document.configs[0].config.keep, __test.REDACTED_SENTINEL)
    assert.deepEqual(raw.document.configs[0].redactedPaths, ['keep'])

    const forced = __test.redactConfig({ auth: 'secret', keep: 1 }, { secretPaths: ['auth'], keepPaths: ['auth'] })
    assert.equal(forced.config.auth, __test.REDACTED_SENTINEL)
    assert.deepEqual(forced.redactedPaths, ['auth'])
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('adapter read failures are exposed on the plugin catalog', async () => {
  const registry = __test.createAdapterRegistry()
  registry.register({
    id: 'broken-adapter',
    plugin: 'custom-plugin',
    title: '坏适配器',
    read: async () => { throw new Error('disk unavailable') },
    write: async () => {},
  })
  registry.register({
    id: 'bad-return',
    plugin: 'custom-plugin',
    title: '空适配器',
    read: async () => null,
    write: async () => {},
  })
  const rows = fixtureRows().concat([{ id: 'custom-plugin', name: 'custom-plugin', title: '自定义插件', config: { keep: 1 } }])
  const bundles = fixtureBundles().concat([{
    name: 'custom-plugin',
    official: false,
    installed: true,
    enabled: true,
    version: '1.0.0',
    meta: { title: { zh: '自定义插件', en: 'Custom plugin' } },
    rows: [{ rowId: 'custom-plugin', moduleName: 'custom-plugin', entryId: 'include:custom-plugin' }],
  }])
  const { service, homeDir } = makeService({ rows, bundles, adapterRegistry: registry })
  try {
    const catalog = await service.listEntries()
    const plugin = catalog.plugins.find((item) => item.name === 'custom-plugin')
    assert.equal(plugin.hasAdapterErrors, true)
    assert.equal(plugin.adapterErrors.length, 2)
    assert.match(plugin.adapterErrors.find((item) => item.adapterId === 'broken-adapter').message, /disk unavailable/)
    assert.match(plugin.adapterErrors.find((item) => item.adapterId === 'bad-return').message, /did not return a JSON object/)
    assert.equal(plugin.exportable, true)

    const exported = await service.buildExport(['custom-plugin'])
    assert.equal(exported.adapterErrorCount, 2)
    assert.equal(exported.adapterErrors.length, 2)
    assert.equal(exported.adapterErrors.every((item) => item.plugin === 'custom-plugin'), true)
    assert.match(exported.adapterErrors.find((item) => item.adapterId === 'broken-adapter').message, /disk unavailable/)
    assert.equal(JSON.stringify(exported.document).includes('disk unavailable'), false)
    const clean = await service.buildExport(['dsh-context'])
    assert.deepEqual(clean.adapterErrors, [])
    assert.equal(clean.adapterErrorCount, 0)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('notify-me preferences and WorkBuddy icon style export and import as localStorage rows', async () => {
  const rows = fixtureRows()
  const bundles = fixtureBundles().concat([
    {
      name: 'dsh-notify-me',
      official: false,
      installed: true,
      enabled: true,
      version: '1.28.18',
      meta: { title: { zh: '通知提醒', en: 'Notifications' } },
      rows: [],
    },
    {
      name: 'dsh-connect-workbuddy',
      official: false,
      installed: true,
      enabled: true,
      version: '5.43.12',
      meta: { title: { zh: 'WorkBuddy', en: 'WorkBuddy' } },
      rows: [],
    },
  ])
  const localSettings = {
    'notify-me-local': { enabled: true, language: 'zh', volume: 0.5 },
    'workbuddy-local': { iconStyle: 'claude' },
  }
  const { service, homeDir } = makeService({ rows, bundles })
  try {
    const exported = await service.buildExport(['dsh-notify-me', 'dsh-connect-workbuddy'], localSettings)
    const notify = exported.document.configs.find((item) => item.id === 'notify-me-local')
    const workbuddy = exported.document.configs.find((item) => item.id === 'workbuddy-local')
    assert.equal(notify.source, 'localStorage')
    assert.deepEqual(notify.config, localSettings['notify-me-local'])
    assert.equal(workbuddy.source, 'localStorage')
    assert.deepEqual(workbuddy.config, { iconStyle: 'claude' })

    const document = docOf([
      {
        id: 'notify-me-local',
        name: 'dsh-notify-me',
        title: '通知偏好',
        source: 'localStorage',
        config: { enabled: false, language: 'en' },
        bundle: { name: 'dsh-notify-me', title: '通知提醒', version: '1.28.18' },
      },
      {
        id: 'workbuddy-local',
        name: 'dsh-connect-workbuddy',
        title: '界面图标设置',
        source: 'localStorage',
        config: { iconStyle: 'original' },
        bundle: { name: 'dsh-connect-workbuddy', title: 'WorkBuddy', version: '5.43.12' },
      },
    ])
    const previewed = await service.preview(JSON.stringify(document), localSettings)
    assert.equal(previewed.items.every((item) => item.status === 'ready'), true)
    const imported = await service.importConfigs(JSON.stringify(document), undefined, localSettings)
    assert.equal(imported.summary.imported, 2)
    assert.equal(imported.backup.count, 2)
    const notifyResult = imported.results.find((item) => item.id === 'notify-me-local')
    const workbuddyResult = imported.results.find((item) => item.id === 'workbuddy-local')
    assert.deepEqual(notifyResult.effectiveConfig, { enabled: false, language: 'en' })
    assert.deepEqual(workbuddyResult.effectiveConfig, { iconStyle: 'original' })
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('export presets persist, validate, and are exposed through HTTP routes', async () => {
  const { service, homeDir } = makeService()
  const handler = createHttpHandler(service)
  try {
    assert.deepEqual(service.getPresets(), { version: 1, presets: {} })
    const saved = service.savePresets({
      version: 1,
      presets: { '常用配置': { plugins: ['dsh-context', 'secret-plugin', 'dsh-context'] } },
    })
    assert.deepEqual(saved.presets['常用配置'].plugins, ['dsh-context', 'secret-plugin'])
    assert.deepEqual(service.getPresets(), saved)
    assert.throws(() => service.savePresets({ presets: { '': { plugins: [] } } }), /1 to 80/)
    assert.throws(() => service.savePresets({ presets: { a: { plugins: 'nope' } } }), /must be an array/)
    assert.throws(() => service.savePresets({ presets: { a: { plugins: [''] } } }), /invalid plugin name/)

    const listed = await invoke(handler, { method: 'GET', url: `${BASE}/presets` })
    assert.equal(listed.status, 200)
    assert.deepEqual(JSON.parse(listed.body).presets.presets['常用配置'].plugins, ['dsh-context', 'secret-plugin'])
    const posted = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/presets`,
      headers: { 'content-type': 'application/json', host: '127.0.0.1:52048', origin: 'http://127.0.0.1:52048' },
      body: { presets: { version: 1, presets: { '第二个': { plugins: ['dsh-context'] } } } },
    })
    assert.equal(posted.status, 200)
    assert.deepEqual(JSON.parse(posted.body).presets.presets['第二个'].plugins, ['dsh-context'])
    const crossOrigin = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/presets`,
      headers: { 'content-type': 'application/json', host: '127.0.0.1:52048', origin: 'https://evil.example' },
      body: { presets: { version: 1, presets: {} } },
    })
    assert.equal(crossOrigin.status, 403)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('plugin list export builds installable text, preserves order and exposes metadata', async () => {
  const profileDir = mkdtempSync(join(tmpdir(), 'dsh-config-share-profile-'))
  const writePackage = (name, pkg) => {
    const directory = join(profileDir, 'node_modules', ...name.split('/'))
    mkdirSync(directory, { recursive: true })
    writeFileSync(join(directory, 'package.json'), JSON.stringify(pkg), 'utf8')
  }
  writePackage('dsh-better-sidebar', {
    name: 'dsh-better-sidebar',
    version: '0.37.0',
    repository: { type: 'git', url: 'git+https://github.com/omdsh-dev/DSH-better-sidebar.git' },
  })
  writePackage('empty-plugin', { name: 'empty-plugin', version: '0.1.0', private: true })
  writePackage('dsh-config-share', {
    name: 'dsh-config-share',
    version: '0.1.0',
    private: true,
    repository: { url: 'https://github.com/example/dsh-config-share.git' },
  })
  writePackage('dsh-context', { name: 'dsh-context', version: '0.101.3' })
  const { service, homeDir } = makeService({ profileDir })
  const handler = createHttpHandler(service)
  try {
    const catalog = await service.listEntries()
    const sidebarInCatalog = catalog.plugins.find((plugin) => plugin.name === 'dsh-better-sidebar')
    assert.equal(sidebarInCatalog.repository, 'https://github.com/omdsh-dev/DSH-better-sidebar')
    assert.equal(sidebarInCatalog.hasPublicSource, true)
    assert.equal(sidebarInCatalog.isPrivate, false)

    const result = await service.buildPluginList(['dsh-better-sidebar', 'empty-plugin', 'dsh-config-share', 'dsh-better-sidebar'])
    assert.equal(result.ok, true)
    assert.equal(result.filename, '插件列表.txt')
    assert.equal(result.count, 3)
    assert.deepEqual(result.plugins.map((plugin) => plugin.name), ['dsh-better-sidebar', 'empty-plugin', 'dsh-config-share'])
    const sidebar = result.plugins[0]
    assert.equal(sidebar.installSpec, 'dsh-better-sidebar@0.37.0')
    assert.equal(sidebar.repository, 'https://github.com/omdsh-dev/DSH-better-sidebar')
    assert.equal(sidebar.private, false)
    assert.equal(sidebar.warning, null)
    const empty = result.plugins[1]
    assert.equal(empty.private, true)
    assert.match(empty.warning, /本地\/私有插件/)
    assert.match(empty.warning, /未提供仓库地址/)
    assert.equal(empty.version, '0.1.0')
    const selfEntry = result.plugins[2]
    assert.equal(selfEntry.private, true)
    assert.equal(selfEntry.repository, 'https://github.com/example/dsh-config-share')
    assert.match(selfEntry.warning, /仓库地址，请确认访问权限/)
    assert.equal(result.text.includes('安装标识：dsh-better-sidebar@0.37.0'), true)
    assert.equal(result.text.includes('仓库：https://github.com/omdsh-dev/DSH-better-sidebar'), true)
    assert.equal(result.text.includes('注意：本地/私有插件'), true)
    assert.equal(result.text.includes('npm 找不到该包时，可尝试清单里的仓库地址'), true)
    assert.equal(result.text.includes('仓库：https://github.com/example/dsh-config-share'), true)
    assert.equal(result.text.includes('插件数量：3'), true)
    assert.equal(result.text.includes('internal'), false)

    const noRepo = await service.buildPluginList(['dsh-context'])
    assert.match(noRepo.plugins[0].warning, /没有读取到公开仓库地址/)
    const noPackage = await service.buildPluginList(['dynamic-plugin'])
    assert.match(noPackage.plugins[0].warning, /没有读取到插件的 package\.json/)

    await assert.rejects(() => service.buildPluginList([]), /Select at least one plugin/)
    await assert.rejects(() => service.buildPluginList(['missing-plugin']), /not available/)

    const response = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/plugin-list`,
      headers: { 'content-type': 'application/json', host: '127.0.0.1:52048', origin: 'http://127.0.0.1:52048' },
      body: { plugins: ['dsh-better-sidebar'] },
    })
    assert.equal(response.status, 200)
    const body = JSON.parse(response.body)
    assert.equal(body.filename, '插件列表.txt')
    assert.equal(body.count, 1)
    assert.equal(body.text.includes('dsh-better-sidebar@0.37.0'), true)
    const crossOrigin = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/plugin-list`,
      headers: { 'content-type': 'application/json', host: '127.0.0.1:52048', origin: 'https://evil.example' },
      body: { plugins: ['dsh-better-sidebar'] },
    })
    assert.equal(crossOrigin.status, 403)
    const wrongType = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/plugin-list`,
      headers: { 'content-type': 'text/plain' },
      body: { plugins: ['dsh-better-sidebar'] },
    })
    assert.equal(wrongType.status, 415)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
    rmSync(profileDir, { recursive: true, force: true })
  }
})

test('backups can be listed, read, and are pruned by count and size while keeping the newest', async () => {
  const { rows, bundles } = sensitiveFixture({ apiKey: 'local-api', keep: 0 })
  const base = Date.parse('2026-12-30T13:45:09.123Z')
  let tick = 0
  const { service, homeDir } = makeService({ rows, bundles, backupKeepCount: 2, now: () => base + tick++ * 1000 })
  try {
    for (let index = 1; index <= 3; index++) {
      const document = docOf([{
        id: 'secret-plugin',
        name: 'secret-plugin',
        title: '敏感插件',
        config: { apiKey: `remote-${index}`, keep: index },
        bundle: { name: 'secret-plugin', title: '敏感插件', version: '1.0.0' },
      }])
      const result = await service.importConfigs(JSON.stringify(document))
      assert.equal(result.summary.imported, 1)
    }
    const listed = service.listBackups()
    assert.equal(listed.backups.length, 2)
    assert.equal(listed.invalid.length, 0)
    assert.equal(listed.policy.keepCount, 2)
    assert.equal(listed.backups[0].configCount, 1)
    assert.equal(listed.backups[0].plugins[0].name, 'secret-plugin')
    assert.ok(listed.totalSize > 0)
    const newest = service.readBackup(listed.backups[0].filename)
    const document = JSON.parse(newest.text)
    assert.equal(document.schema, 'dsh-config-share')
    assert.equal(document.configs[0].config.keep, 2)
    assert.throws(() => service.readBackup('../secret.json'), /Invalid backup filename/)
    assert.throws(() => service.readBackup('import-backup-missing.dsh-config.json'), /not found/i)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }

  const big = makeService({
    rows: sensitiveFixture({ apiKey: 'local-api', blob: 'x'.repeat(3000) }).rows,
    bundles: sensitiveFixture({ apiKey: 'local-api', blob: 'x'.repeat(3000) }).bundles,
    backupKeepCount: 50,
    backupMaxBytes: 1024,
    now: () => base + tick++ * 1000,
  })
  try {
    for (let index = 1; index <= 2; index++) {
      const document = docOf([{
        id: 'secret-plugin',
        name: 'secret-plugin',
        config: { apiKey: `remote-${index}`, blob: 'y'.repeat(3000) },
        bundle: { name: 'secret-plugin', title: '敏感插件', version: '1.0.0' },
      }])
      await big.service.importConfigs(JSON.stringify(document))
    }
    assert.equal(big.service.listBackups().backups.length, 1)
  } finally {
    rmSync(big.homeDir, { recursive: true, force: true })
  }
})

test('HTTP handler serves backups and persists redaction rules with origin checks', async () => {
  const { rows, bundles } = sensitiveFixture({ apiKey: 'local-api', keep: 1 })
  const { service, homeDir } = makeService({ rows, bundles })
  const handler = createHttpHandler(service)
  try {
    const initialRules = await invoke(handler, { method: 'GET', url: `${BASE}/rules` })
    assert.equal(initialRules.status, 200)
    assert.deepEqual(JSON.parse(initialRules.body).rules, { version: 1, plugins: {} })

    const savedRules = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/rules`,
      headers: { 'content-type': 'application/json', host: '127.0.0.1:52048', origin: 'http://127.0.0.1:52048' },
      body: { rules: { version: 1, plugins: { 'secret-plugin': { redact: ['keep'], keep: [] } } } },
    })
    assert.equal(savedRules.status, 200)
    assert.deepEqual(JSON.parse(savedRules.body).rules.plugins['secret-plugin'].redact, ['keep'])

    const crossOrigin = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/rules`,
      headers: { 'content-type': 'application/json', host: '127.0.0.1:52048', origin: 'https://evil.example' },
      body: { rules: { plugins: {} } },
    })
    assert.equal(crossOrigin.status, 403)

    const document = docOf([{
      id: 'secret-plugin',
      name: 'secret-plugin',
      config: { apiKey: 'remote-api', keep: 2 },
      bundle: { name: 'secret-plugin', title: '敏感插件', version: '1.0.0' },
    }])
    const imported = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/import`,
      headers: { 'content-type': 'application/json' },
      body: { text: JSON.stringify(document) },
    })
    assert.equal(imported.status, 200)

    const backups = await invoke(handler, { method: 'GET', url: `${BASE}/backups` })
    assert.equal(backups.status, 200)
    const backupsBody = JSON.parse(backups.body)
    assert.equal(backupsBody.backups.length, 1)
    const filename = backupsBody.backups[0].filename
    const backup = await invoke(handler, { method: 'GET', url: `${BASE}/backup?name=${encodeURIComponent(filename)}` })
    assert.equal(backup.status, 200)
    assert.equal(JSON.parse(backup.body).ok, true)
    assert.equal(JSON.parse(backup.body).text.includes('"keep": 1'), true)
    const badName = await invoke(handler, { method: 'GET', url: `${BASE}/backup?name=..%2Fsecret.json` })
    assert.equal(badName.status, 400)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('HTTP handler serves the plugin catalog and validates export, preview and origin rules', async () => {
  const { service, homeDir } = makeService()
  const handler = createHttpHandler(service)
  try {
    const entries = await invoke(handler)
    assert.equal(entries.status, 200)
    assert.equal(entries.headers['Cache-Control'], 'no-store')
    const catalog = JSON.parse(entries.body)
    assert.equal(catalog.ok, true)
    assert.equal(Array.isArray(catalog.plugins), true)
    assert.equal(catalog.entries, undefined)
    assert.equal(catalog.plugins.some((plugin) => plugin.name === 'dsh-context'), true)

    const wrongMethod = await invoke(handler, { method: 'GET', url: `${BASE}/export` })
    assert.equal(wrongMethod.status, 405)
    assert.equal(JSON.parse(wrongMethod.body).error.code, 'METHOD_NOT_ALLOWED')

    const noType = await invoke(handler, { method: 'POST', url: `${BASE}/preview`, body: { text: '{}' } })
    assert.equal(noType.status, 415)

    const wrongOrigin = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/preview`,
      headers: { 'content-type': 'application/json', host: '127.0.0.1:51762', origin: 'https://evil.example' },
      body: { text: '{}' },
    })
    assert.equal(wrongOrigin.status, 403)

    const badJson = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/preview`,
      headers: { 'content-type': 'application/json', host: '127.0.0.1:51762', origin: 'http://127.0.0.1:51762' },
      body: '{bad',
    })
    assert.equal(badJson.status, 400)
    assert.equal(JSON.parse(badJson.body).error.code, 'INVALID_JSON')

    const arrayBody = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/export`,
      headers: { 'content-type': 'application/json' },
      body: '[]',
    })
    assert.equal(arrayBody.status, 400)
    assert.equal(JSON.parse(arrayBody.body).error.code, 'BAD_REQUEST')

    const exported = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/export`,
      headers: { 'content-type': 'application/json; charset=utf-8', host: '127.0.0.1:51762', origin: 'http://127.0.0.1:51762' },
      body: { plugins: ['dsh-context', 'multi-plugin'] },
    })
    assert.equal(exported.status, 200)
    const exportedBody = JSON.parse(exported.body)
    assert.equal(exportedBody.ok, true)
    assert.equal(exportedBody.count, 2)
    assert.equal(exportedBody.configCount, 3)
    assert.equal(exportedBody.document.configs[0].bundle.name, 'dsh-context')

    const legacyBody = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/export`,
      headers: { 'content-type': 'application/json' },
      body: { ids: ['dsh-context'] },
    })
    assert.equal(legacyBody.status, 200)
    assert.equal(JSON.parse(legacyBody.body).configCount, 1)

    const previewed = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/preview`,
      headers: { 'content-type': 'application/json' },
      body: { text: JSON.stringify(exportedBody.document) },
    })
    assert.equal(previewed.status, 200)
    const previewBody = JSON.parse(previewed.body)
    assert.equal(previewBody.items.every((entry) => entry.status === 'unchanged'), true)
    assert.equal(previewBody.items[0].bundle.name, 'dsh-context')

    const missing = await invoke(handler, { method: 'GET', url: `${BASE}/nope` })
    assert.equal(missing.status, 404)
    const outside = await invoke(handler, { method: 'GET', url: '/plugins/other/entries' })
    assert.equal(outside.status, 404)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('HTTP handler enforces the body size limit', async () => {
  const { service, homeDir } = makeService()
  const handler = createHttpHandler(service)
  try {
    const huge = 'x'.repeat(6 * 1024 * 1024 + 10)
    const response = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/preview`,
      headers: { 'content-type': 'application/json' },
      body: { text: huge },
    })
    assert.equal(response.status, 413)
    assert.equal(JSON.parse(response.body).error.code, 'TOO_LARGE')
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('delta export emits only non-default overrides for schema rows and keeps full export as default', async () => {
  const fullConfig = {
    defaultOverviewRange: '30d',
    balanceSource: 'account',
    theme: 'dark',
    keep: 1,
    nested: { a: 5, b: 2, level: 3 },
    flags: [1],
    extra: { apiKey: 'sk-delta-secret-1234567890', theme: 'x' },
    unknownKey: 'kept',
  }
  const { rows, bundles } = deltaFixture(fullConfig)
  const { service, homeDir } = makeService({ rows, bundles })
  try {
    const full = await service.buildExport(['delta-plugin'])
    assert.equal(full.document.formatVersion, 2)
    assert.equal(Object.hasOwn(full.document, 'exportMode'), false)
    assert.equal(Object.hasOwn(full.document.configs[0], 'exportMode'), false)
    assert.equal(Object.hasOwn(full.document.configs[0], 'removedPaths'), false)
    assert.equal(Object.hasOwn(full.document.configs[0], 'arrayDeltas'), false)
    assert.equal(Object.hasOwn(full.document.configs[0], 'fullExportReason'), false)
    assert.equal(full.document.configs[0].config.theme, 'dark')

    const result = await service.buildExport(['delta-plugin'], null, { mode: 'delta' })
    const item = result.document.configs[0]
    assert.equal(result.document.formatVersion, 3)
    assert.equal(result.document.exportMode, 'delta')
    assert.equal(result.mode, 'delta')
    assert.equal(result.deltaCount, 1)
    assert.equal(result.fullFallbackCount, 0)
    assert.equal(item.exportMode, 'delta')
    assert.deepEqual(item.config, {
      theme: 'dark',
      nested: { a: 5, level: 3 },
      extra: { apiKey: __test.REDACTED_SENTINEL, theme: 'x' },
      unknownKey: 'kept',
    })
    assert.deepEqual(item.arrayDeltas, {
      flags: { kind: 'array', baseLength: 0, length: 1, indices: { 0: { kind: 'value', value: 1 } } },
    })
    assert.deepEqual(item.removedPaths.slice().sort(), ['balanceSource', 'defaultOverviewRange', 'keep', 'nested.b'].sort())
    assert.equal(item.redactedPaths.includes('extra.apiKey'), true)
    assert.equal(result.removedCount, 4)
    assert.equal(result.arrayDeltaCount, 1)
    assert.equal(result.summary.deltaCount, 1)
    assert.equal(result.summary.fullFallbackCount, 0)
    assert.equal(result.summary.arrayDeltaCount, 1)
    assert.equal(result.summary.removedCount, 4)
    assert.equal(result.summary.documentBytes > 0, true)
    assert.equal(result.documentBytes, result.summary.documentBytes)

    const reparsed = parseShareText(JSON.stringify(result.document))
    assert.equal(reparsed.exportMode, 'delta')
    assert.equal(reparsed.configs[0].exportMode, 'delta')
    assert.deepEqual(reparsed.configs[0].removedPaths, item.removedPaths)
    assert.deepEqual(reparsed.configs[0].arrayDeltas, item.arrayDeltas)

    await assert.rejects(() => service.buildExport(['delta-plugin'], null, { mode: 'bogus' }), (error) => error.code === 'BAD_REQUEST')
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('delta export treats schema defaults and inherited values as the baseline', async () => {
  const config = {
    defaultOverviewRange: '30d',
    balanceSource: 'account',
    theme: 'dark',
    keep: 1,
    nested: { a: 3, b: 2, level: 4 },
  }
  const { rows, bundles } = deltaFixture(config, { inherited: { nested: { a: 3 }, theme: 'light' } })
  const { service, homeDir } = makeService({ rows, bundles })
  try {
    const result = await service.buildExport(['delta-plugin'], null, { mode: 'delta' })
    const item = result.document.configs[0]
    assert.equal(item.exportMode, 'delta')
    assert.deepEqual(item.config, { theme: 'dark', nested: { level: 4 } })
    assert.deepEqual(item.removedPaths.slice().sort(), ['balanceSource', 'defaultOverviewRange', 'keep', 'nested.b'].sort())
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('delta export falls back to full rows when a schema cannot yield defaults', async () => {
  const opaqueSchema = function (value) { return value }
  const { rows, bundles } = deltaFixture({ theme: 'dark', quiet: true }, { schema: opaqueSchema })
  const { service, editor, homeDir } = makeService({ rows, bundles })
  try {
    // The row has a callable schema, but no structural defaults: it must stay a full row.
    assert.equal(typeof editor.entries.find((entry) => entry.id === 'delta-plugin').fiber.runtime.Config, 'function')
    const result = await service.buildExport(['delta-plugin'], null, { mode: 'delta' })
    const item = result.document.configs[0]
    assert.equal(result.document.formatVersion, 3)
    assert.equal(result.document.exportMode, 'delta')
    assert.equal(result.deltaCount, 0)
    assert.equal(result.fullFallbackCount, 1)
    assert.equal(item.exportMode, 'full')
    assert.equal(Object.hasOwn(item, 'removedPaths'), false)
    assert.equal(item.fullExportReason.code, 'schema-underivable')
    assert.deepEqual(item.config, { theme: 'dark', quiet: true })

    // Schema-less Cordis rows also fall back in the same delta document.
    const mixed = await service.buildExport(['delta-plugin', 'dsh-context'], null, { mode: 'delta' })
    assert.equal(mixed.deltaCount, 0)
    assert.equal(mixed.fullFallbackCount, 2)
    assert.equal(mixed.document.configs.every((entry) => entry.exportMode === 'full'), true)
    assert.equal(mixed.document.configs.find((entry) => entry.id === 'delta-plugin').fullExportReason.code, 'schema-underivable')
    assert.equal(mixed.document.configs.find((entry) => entry.id === 'dsh-context').fullExportReason.code, 'schema-missing')
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('delta export falls back to full for cost-meter, tweakeroo, localStorage and adapter rows', async () => {
  const homeDir = mkdtempSync(join(tmpdir(), 'dsh-config-share-delta-sources-'))
  try {
    const tweakerooPath = join(homeDir, 'tweakeroo.json')
    writeFileSync(tweakerooPath, JSON.stringify({ timeContextMode: 'compact', disabledTools: [] }))
    const meterConfig = { currency: 'USD', hideBudget: false, prices: { models: {} } }
    const costMeter = {
      async getState() { return { config: structuredClone(meterConfig) } },
      async updateConfig() { return { ok: true } },
    }
    const registry = __test.createAdapterRegistry()
    registry.register({
      id: 'delta-adapter-row',
      plugin: 'adapter-plugin',
      title: '适配器设置',
      read: async () => ({ token: 'adapter-local', keep: 1 }),
      write: async () => {},
      secretPaths: ['token'],
    })
    const rows = fixtureRows().concat([
      { id: 'cost-meter', name: 'dsh-cost-meter', title: 'dsh-cost-meter', config: {} },
      { id: 'tweakeroo', name: 'dsh-tweakeroo', title: 'dsh-tweakeroo', config: {} },
      { id: 'dsh-session-manager', name: 'dsh-session-manager', title: 'dsh-session-manager', config: {} },
    ])
    const bundles = fixtureBundles().concat([
      { name: 'dsh-cost-meter', official: false, installed: true, enabled: true, version: '1.9.143', meta: { title: { zh: '费用计量', en: 'Cost meter' } }, rows: [{ rowId: 'cost-meter', moduleName: 'dsh-cost-meter', entryId: 'include:cost-meter' }] },
      { name: 'dsh-tweakeroo', official: false, installed: true, enabled: true, version: '1.4.3', meta: { title: { zh: 'dsh-tweakeroo', en: 'dsh-tweakeroo' } }, rows: [{ rowId: 'tweakeroo', moduleName: 'dsh-tweakeroo', entryId: 'include:tweakeroo' }] },
      { name: 'dsh-session-manager', official: false, installed: true, enabled: true, version: '0.8.7', meta: { title: { zh: '会话与工作区管理', en: 'Session manager' } }, rows: [{ rowId: 'dsh-session-manager', moduleName: 'dsh-session-manager', entryId: 'include:dsh-session-manager' }] },
      { name: 'adapter-plugin', official: false, installed: true, enabled: true, version: '1.0.0', meta: { title: { zh: '适配器插件', en: 'Adapter plugin' } }, rows: [] },
    ])
    const { service } = makeService({ rows, bundles, homeDir, tweakerooPath, costMeter, adapterRegistry: registry })
    const localSettings = { 'session-manager-local': { 'dsh-session-manager-dialog-opacity': '80' } }
    const result = await service.buildExport(
      ['dsh-cost-meter', 'dsh-tweakeroo', 'dsh-session-manager', 'adapter-plugin'],
      localSettings,
      { mode: 'delta' },
    )
    assert.equal(result.mode, 'delta')
    assert.equal(result.deltaCount, 0)
    assert.equal(result.fullFallbackCount, 4)
    assert.equal(result.document.formatVersion, 3)
    assert.equal(result.document.exportMode, 'delta')
    for (const entry of result.document.configs) {
      assert.equal(entry.exportMode, 'full')
      assert.equal(Object.hasOwn(entry, 'removedPaths'), false)
      assert.equal(typeof entry.fullExportReason.code, 'string')
    }
    assert.equal(result.document.configs.find((entry) => entry.id === 'cost-meter-config').fullExportReason.code, 'source-cost-meter')
    assert.equal(result.document.configs.find((entry) => entry.id === 'tweakeroo-settings').fullExportReason.code, 'source-tweakeroo-file')
    assert.equal(result.document.configs.find((entry) => entry.id === 'session-manager-local').fullExportReason.code, 'source-localStorage')
    assert.equal(result.document.configs.find((entry) => entry.id === 'delta-adapter-row').fullExportReason.code, 'source-adapter')
    assert.equal(result.arrayDeltaCount, 0)
    assert.equal(result.summary.configCount, 4)
    assert.equal(result.summary.fullFallbackCount, 4)
    const byId = new Map(result.document.configs.map((entry) => [entry.id, entry]))
    assert.equal(byId.get('cost-meter-config').source, 'cost-meter')
    assert.equal(byId.get('cost-meter-config').config.currency, 'USD')
    assert.deepEqual(byId.get('tweakeroo-settings').config, { timeContextMode: 'compact', disabledTools: [] })
    assert.equal(byId.get('session-manager-local').config['dsh-session-manager-dialog-opacity'], '80')
    const adapterItem = byId.get('delta-adapter-row')
    assert.equal(adapterItem.source, 'adapter')
    assert.equal(adapterItem.adapterId, 'delta-adapter-row')
    assert.equal(adapterItem.config.token, __test.REDACTED_SENTINEL)
    assert.equal(adapterItem.config.keep, 1)
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('delta import merges into the local effective config, resets removed paths, keeps local fields and backs up real values', async () => {
  const senderFull = {
    defaultOverviewRange: '30d',
    balanceSource: 'account',
    theme: 'dark',
    keep: 1,
    nested: { a: 5, b: 2, level: 3 },
    flags: [1, 2],
    deviceId: 'sender-machine',
  }
  const senderFixture = deltaFixture(senderFull)
  const sender = makeService({ rows: senderFixture.rows, bundles: senderFixture.bundles })
  const recipientFull = {
    defaultOverviewRange: '7d',
    balanceSource: 'account',
    theme: 'light',
    keep: 1,
    nested: { a: 1, b: 2, level: 7 },
    recipientOnly: 'keep-me',
    apiKey: 'local-key',
    deviceId: 'machine-123',
    hostname: 'my-host',
  }
  const recipientFixture = deltaFixture(recipientFull)
  const recipient = makeService({ rows: recipientFixture.rows, bundles: recipientFixture.bundles })
  try {
    const exported = await sender.service.buildExport(['delta-plugin'], null, { mode: 'delta' })
    const document = structuredClone(exported.document)
    const item = document.configs[0]
    assert.equal(item.exportMode, 'delta')
    assert.equal(item.config.deviceId, undefined)
    assert.equal(item.omittedPaths.includes('deviceId'), true)
    assert.equal(item.config.theme, 'dark')
    assert.deepEqual(item.removedPaths.slice().sort(), ['balanceSource', 'defaultOverviewRange', 'keep', 'nested.b'].sort())

    // Craft a delta file that also tries to delete a redacted path and local fields.
    item.config.apiKey = __test.REDACTED_SENTINEL
    item.redactedPaths = [...new Set([...(item.redactedPaths || []), 'apiKey'])]
    item.removedPaths.push('apiKey', 'hostname', 'deviceId')

    const previewed = await recipient.service.preview(JSON.stringify(document))
    const previewItem = previewed.items[0]
    assert.equal(previewed.document.exportMode, 'delta')
    assert.equal(previewed.document.deltaCount, 1)
    assert.equal(previewed.document.fullFallbackCount, 0)
    assert.equal(previewItem.exportMode, 'delta')
    assert.equal(previewItem.status, 'ready')
    assert.equal(previewItem.importable, true)
    const diffByPath = new Map(previewItem.fieldDiffs.map((entry) => [entry.path, entry]))
    assert.equal(diffByPath.get('theme').kind, 'changed')
    assert.equal(diffByPath.get('defaultOverviewRange').kind, 'removed')
    assert.equal(diffByPath.get('nested.a').kind, 'changed')
    assert.equal(diffByPath.get('nested.level').kind, 'changed')
    assert.equal(diffByPath.get('flags').kind, 'added')
    for (const untouched of ['apiKey', 'deviceId', 'hostname', 'recipientOnly']) {
      assert.equal(diffByPath.has(untouched), false, `${untouched} must stay local`)
    }

    const result = await recipient.service.importConfigs(JSON.stringify(document))
    assert.equal(result.summary.imported, 1)
    assert.equal(result.results[0].exportMode, 'delta')
    const written = recipient.editor.entries.find((entry) => entry.id === 'delta-plugin').options.config
    assert.equal(written.theme, 'dark')
    assert.equal(Object.hasOwn(written, 'defaultOverviewRange'), false)
    assert.equal(Object.hasOwn(written, 'balanceSource'), false)
    assert.equal(Object.hasOwn(written, 'keep'), false)
    assert.deepEqual(written.nested, { a: 5, level: 3 })
    assert.deepEqual(written.flags, [1, 2])
    assert.equal(written.recipientOnly, 'keep-me')
    assert.equal(written.apiKey, 'local-key')
    assert.equal(written.deviceId, 'machine-123')
    assert.equal(written.hostname, 'my-host')

    const backup = JSON.parse(recipient.service.readBackup(result.backup.filename).text)
    assert.equal(backup.formatVersion, 2)
    assert.deepEqual(backup.configs[0].config, recipientFull)
    assert.equal(backup.configs[0].config.apiKey, 'local-key')
  } finally {
    rmSync(sender.homeDir, { recursive: true, force: true })
    rmSync(recipient.homeDir, { recursive: true, force: true })
  }
})

test('delta import preflights the merged full configuration and writes nothing on failure', async () => {
  const local = { theme: 'light', keep: 1, nested: { a: 1, b: 2, level: 1 } }
  const { rows, bundles } = deltaFixture(local)
  const { service, editor, homeDir } = makeService({ rows, bundles })
  try {
    const goodDoc = {
      schema: 'dsh-config-share',
      formatVersion: 3,
      exportMode: 'delta',
      exportedAt: '2026-12-31T00:00:00.000Z',
      configs: [{
        id: 'delta-plugin',
        name: 'delta-plugin',
        title: '增量插件',
        config: { theme: 'dark' },
        exportMode: 'delta',
        removedPaths: ['defaultOverviewRange'],
        bundle: { name: 'delta-plugin', title: '增量插件', version: '1.0.0' },
      }],
    }
    const goodPreview = await service.preview(JSON.stringify(goodDoc))
    assert.equal(goodPreview.items[0].status, 'ready')
    assert.equal(goodPreview.items[0].preflight.ok, true)

    const badDoc = structuredClone(goodDoc)
    badDoc.configs[0].config.keep = 'oops'
    const badPreview = await service.preview(JSON.stringify(badDoc))
    assert.equal(badPreview.items[0].status, 'invalid')
    assert.equal(badPreview.items[0].importable, false)
    assert.equal(badPreview.items[0].preflight.ok, false)
    assert.match(badPreview.items[0].preflightError, /keep must be a number/)

    const importedBad = await service.importConfigs(JSON.stringify(badDoc))
    assert.equal(importedBad.summary.failed, 1)
    assert.equal(importedBad.backup, null)
    assert.equal(editor.entries.find((entry) => entry.id === 'delta-plugin').calls, 0)
    assert.deepEqual(editor.entries.find((entry) => entry.id === 'delta-plugin').options.config, local)

    const importedGood = await service.importConfigs(JSON.stringify(goodDoc))
    assert.equal(importedGood.summary.imported, 1)
    assert.deepEqual(editor.entries.find((entry) => entry.id === 'delta-plugin').options.config, {
      theme: 'dark',
      keep: 1,
      nested: { a: 1, b: 2, level: 1 },
    })
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('delta export applies redaction, omitPaths, local-field protection and user rules', async () => {
  const config = {
    theme: 'dark',
    defaultOverviewRange: '30d',
    token: 'plain-token-value',
    manualSecret: 'manual-value',
    apiKey: 'local-secret',
    password: 'pw-default',
    deviceId: 'machine-1',
    localCache: { x: 1 },
    auth: 'local-auth',
  }
  const registry = __test.createAdapterRegistry()
  registry.register({
    id: 'delta-declarative',
    plugin: 'delta-plugin',
    secretPaths: ['auth'],
    omitPaths: ['localCache'],
  })
  const { rows, bundles } = deltaFixture(config)
  const { service, homeDir } = makeService({ rows, bundles, adapterRegistry: registry })
  try {
    await service.saveRules({
      version: 1,
      plugins: { 'delta-plugin': { redact: ['manualSecret'], keep: ['token'] } },
    })
    const result = await service.buildExport(['delta-plugin'], null, { mode: 'delta' })
    const item = result.document.configs[0]
    assert.deepEqual(item.config, {
      theme: 'dark',
      token: 'plain-token-value',
      manualSecret: __test.REDACTED_SENTINEL,
      apiKey: __test.REDACTED_SENTINEL,
      auth: __test.REDACTED_SENTINEL,
    })
    assert.equal(item.redactedPaths.includes('manualSecret'), true)
    assert.equal(item.redactedPaths.includes('apiKey'), true)
    assert.equal(item.redactedPaths.includes('auth'), true)
    assert.equal(item.redactedPaths.includes('password'), true)
    assert.equal(item.omittedPaths.includes('deviceId'), true)
    assert.equal(item.omittedPaths.includes('localCache'), true)
    assert.deepEqual(item.removedPaths, ['defaultOverviewRange'])
    assert.equal(result.redactedCount, 3)
    assert.equal(result.omittedCount, 2)

    // The sensitive default and omitted local fields stay out of removedPaths.
    for (const protectedPath of ['password', 'deviceId', 'localCache', 'apiKey', 'auth', 'manualSecret']) {
      assert.equal(item.removedPaths.includes(protectedPath), false)
    }
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('delta document validation requires formatVersion 3 and explicit item modes', () => {
  const bundle = { name: 'delta-plugin', title: '增量插件', version: '1.0.0' }
  const base = {
    schema: 'dsh-config-share',
    formatVersion: 3,
    exportMode: 'delta',
    exportedAt: '2026-12-31T00:00:00.000Z',
    configs: [{
      id: 'delta-plugin',
      name: 'delta-plugin',
      title: '增量插件',
      config: { theme: 'dark' },
      exportMode: 'delta',
      removedPaths: ['theme'],
      bundle,
    }],
  }
  const valid = validateDocument(base)
  assert.equal(valid.formatVersion, 3)
  assert.equal(valid.exportMode, 'delta')
  assert.equal(valid.configs[0].exportMode, 'delta')
  assert.deepEqual(valid.configs[0].removedPaths, ['theme'])

  assert.throws(() => validateDocument({ ...base, exportMode: undefined }), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument({ ...base, formatVersion: 2 }), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument({ ...base, configs: [{ ...base.configs[0], exportMode: undefined }] }), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument({ ...base, configs: [{ ...base.configs[0], exportMode: 'third' }] }), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument({ ...base, configs: [{ ...base.configs[0], source: 'cost-meter' }] }), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument({ ...base, configs: [{ ...base.configs[0], removedPaths: ['a..b'] }] }), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument({ ...base, configs: [{ ...base.configs[0], removedPaths: 'theme' }] }), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument(docOf([{ ...item('a', 'p', {}), removedPaths: ['a'] }], { formatVersion: 2 })), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument(docOf([{ ...item('a', 'p', {}), exportMode: 'delta' }], { formatVersion: 2 })), (error) => error.code === 'INVALID_FORMAT')
  assert.throws(() => validateDocument({ ...docOf([item('a', 'p', {})], { formatVersion: 1 }), exportMode: 'delta' }), (error) => error.code === 'INVALID_FORMAT')

  const legacy = validateDocument(docOf([item('a', 'p', { x: 1 })]))
  assert.equal(legacy.formatVersion, 1)
  assert.equal(legacy.exportMode, 'full')
  assert.equal(legacy.configs[0].exportMode, 'full')
  assert.deepEqual(legacy.configs[0].removedPaths, [])
  const v2 = validateDocument(docOf([item('a', 'p', { x: 1 })], { formatVersion: 2 }))
  assert.equal(v2.exportMode, 'full')
})

test('HTTP export route supports mode delta and rejects unknown modes', async () => {
  const { rows, bundles } = deltaFixture({ theme: 'dark' })
  const { service, homeDir } = makeService({ rows, bundles })
  const handler = createHttpHandler(service)
  try {
    const delta = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/export`,
      headers: { 'content-type': 'application/json' },
      body: { plugins: ['delta-plugin'], mode: 'delta' },
    })
    assert.equal(delta.status, 200)
    const deltaBody = JSON.parse(delta.body)
    assert.equal(deltaBody.mode, 'delta')
    assert.equal(deltaBody.document.formatVersion, 3)
    assert.equal(deltaBody.document.exportMode, 'delta')
    assert.equal(deltaBody.document.configs[0].exportMode, 'delta')

    const full = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/export`,
      headers: { 'content-type': 'application/json' },
      body: { plugins: ['delta-plugin'] },
    })
    assert.equal(full.status, 200)
    assert.equal(JSON.parse(full.body).document.formatVersion, 2)
    assert.equal(Object.hasOwn(JSON.parse(full.body).document, 'exportMode'), false)

    const bad = await invoke(handler, {
      method: 'POST',
      url: `${BASE}/export`,
      headers: { 'content-type': 'application/json' },
      body: { plugins: ['delta-plugin'], mode: 'bogus' },
    })
    assert.equal(bad.status, 400)
    assert.equal(JSON.parse(bad.body).error.code, 'BAD_REQUEST')
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('delta element-level rules cover nested objects, dict defaults and array add/delete/change', async () => {
  const schema = function (value) { return value }
  schema.type = 'object'
  schema.meta = { default: {} }
  schema.dict = {
    items: {
      type: 'array',
      meta: {
        default: [
          { name: 'a', nested: { x: 1, y: 2 }, tags: ['t1', 't2'] },
          { name: 'b', tags: ['t3'] },
        ],
      },
    },
    primitiveList: { type: 'array', meta: { default: ['a', 'b'] } },
    shrinkList: { type: 'array', meta: { default: ['a', 'b', 'c'] } },
    middleList: { type: 'array', meta: { default: ['a', 'b'] } },
    unsafeList: { type: 'array', meta: { default: [{ id: 'one', v: 1 }] } },
    dictField: { type: 'dict', meta: { default: { a: 1, b: { x: 2, y: 3 } } } },
    typeField: { type: 'object', meta: { default: { k: 1 } }, dict: { k: { type: 'number', meta: { default: 1 } } } },
  }
  const senderConfig = {
    items: [
      { name: 'a2', nested: { x: 5, y: 2 }, tags: ['t1', 't2', 't3'] },
      { name: 'b', tags: ['t3'] },
    ],
    primitiveList: ['a', 'b', 'c'],
    shrinkList: ['a', 'c'],
    middleList: ['a', 'x', 'b'],
    unsafeList: [{ id: 'one', v: 1 }, { id: 'two', v: 2 }],
    dictField: { a: 1, b: { x: 2, y: 9 } },
    typeField: ['now-array'],
  }
  const localConfig = {
    other: 'keep',
    items: [
      { name: 'local-a', extra: 'local-extra', nested: { x: 1, y: 7 }, tags: ['l1', 'l2'] },
      { name: 'local-b', tags: ['l3'] },
    ],
    primitiveList: ['l0', 'l1'],
    shrinkList: ['L0', 'L1', 'L2'],
    middleList: ['a', 'b'],
    unsafeList: [{ id: 'local', v: 9 }],
    dictField: { a: 99, b: { x: 8, y: 7 } },
    typeField: { k: 1, extra: 'local' },
  }
  const senderFixture = deltaFixture(senderConfig, { schema })
  const recipientFixture = deltaFixture(localConfig, { schema })
  const sender = makeService({ rows: senderFixture.rows, bundles: senderFixture.bundles })
  const recipient = makeService({ rows: recipientFixture.rows, bundles: recipientFixture.bundles })
  try {
    const exported = await sender.service.buildExport(['delta-plugin'], null, { mode: 'delta' })
    const item = exported.document.configs[0]
    assert.equal(item.exportMode, 'delta')
    // Object/dict key recursion and unsafe array/type changes stay in config.
    assert.deepEqual(item.config, {
      unsafeList: [{ id: 'one', v: 1 }, { id: 'two', v: 2 }],
      dictField: { b: { y: 9 } },
      typeField: ['now-array'],
    })
    // Safe arrays are element-level, including nested object/tags changes.
    assert.deepEqual(item.arrayDeltas, {
      items: {
        kind: 'array',
        baseLength: 2,
        length: 2,
        indices: {
          0: {
            kind: 'object',
            changes: {
              name: { kind: 'value', value: 'a2' },
              nested: { kind: 'object', changes: { x: { kind: 'value', value: 5 } } },
              tags: { kind: 'array', baseLength: 2, length: 3, indices: { 2: { kind: 'value', value: 't3' } } },
            },
          },
        },
      },
      primitiveList: { kind: 'array', baseLength: 2, length: 3, indices: { 2: { kind: 'value', value: 'c' } } },
      shrinkList: { kind: 'array', baseLength: 3, length: 2, indices: { 1: { kind: 'value', value: 'c' } } },
      middleList: { kind: 'array', baseLength: 2, length: 3, indices: { 1: { kind: 'value', value: 'x' }, 2: { kind: 'value', value: 'b' } } },
    })
    // Nested dict defaults produce nested removedPaths.
    assert.deepEqual(item.removedPaths.slice().sort(), ['dictField.a', 'dictField.b.x'].sort())
    assert.equal(exported.arrayDeltaCount, 4)
    assert.equal(exported.removedCount, 2)
    assert.deepEqual(parseShareText(JSON.stringify(exported.document)).configs[0].arrayDeltas, item.arrayDeltas)

    const previewed = await recipient.service.preview(JSON.stringify(exported.document))
    const previewItem = previewed.items[0]
    assert.equal(previewItem.status, 'ready')
    assert.equal(previewItem.importable, true)
    assert.deepEqual(previewItem.appliedRemovedPaths.slice().sort(), ['dictField.a', 'dictField.b.x'].sort())
    assert.deepEqual(previewItem.skippedArrayDeltas, [])

    const result = await recipient.service.importConfigs(JSON.stringify(exported.document))
    assert.equal(result.summary.imported, 1)
    const written = recipient.editor.entries.find((entry) => entry.id === 'delta-plugin').options.config
    assert.deepEqual(written, {
      other: 'keep',
      items: [
        { name: 'a2', extra: 'local-extra', nested: { x: 5, y: 7 }, tags: ['l1', 'l2', 't3'] },
        { name: 'local-b', tags: ['l3'] },
      ],
      primitiveList: ['l0', 'l1', 'c'],
      shrinkList: ['L0', 'c'],
      middleList: ['a', 'x', 'b'],
      unsafeList: [{ id: 'one', v: 1 }, { id: 'two', v: 2 }],
      dictField: { b: { y: 9 } },
      typeField: ['now-array'],
    })
    const backup = JSON.parse(recipient.service.readBackup(result.backup.filename).text)
    assert.deepEqual(backup.configs[0].config, localConfig)

    // Incompatible local arrays are preserved and reported instead of being corrupted.
    const incompatibleFixture = deltaFixture({ ...localConfig, items: [] }, { schema })
    const incompatible = makeService({ rows: incompatibleFixture.rows, bundles: incompatibleFixture.bundles })
    try {
      const incompatiblePreview = await incompatible.service.preview(JSON.stringify(exported.document))
      assert.equal(incompatiblePreview.items[0].status, 'ready')
      assert.deepEqual(incompatiblePreview.items[0].skippedArrayDeltas.map((entry) => entry.path), ['items'])
      const incompatibleResult = await incompatible.service.importConfigs(JSON.stringify(exported.document))
      assert.equal(incompatibleResult.summary.imported, 1)
      assert.deepEqual(incompatibleResult.results[0].skippedArrayDeltas.map((entry) => entry.reason), ['incompatible-array-structure'])
      const incompatibleWritten = incompatible.editor.entries.find((entry) => entry.id === 'delta-plugin').options.config
      assert.deepEqual(incompatibleWritten.items, [])
      assert.deepEqual(incompatibleWritten.primitiveList, ['l0', 'l1', 'c'])
    } finally {
      rmSync(incompatible.homeDir, { recursive: true, force: true })
    }
  } finally {
    rmSync(sender.homeDir, { recursive: true, force: true })
    rmSync(recipient.homeDir, { recursive: true, force: true })
  }
})

test('delta removedPaths classify applied, missing, unsupported and protected nested paths', async () => {
  const local = {
    theme: 'light',
    nested: { a: 1, b: 2, level: 1 },
    flags: ['x', 'y'],
    apiKey: 'local-key',
    deviceId: 'machine-1',
    keep: 1,
  }
  const { rows, bundles } = deltaFixture(local)
  const { service, editor, homeDir } = makeService({ rows, bundles })
  try {
    const base = {
      schema: 'dsh-config-share',
      formatVersion: 3,
      exportMode: 'delta',
      exportedAt: '2026-12-31T00:00:00.000Z',
      configs: [{
        id: 'delta-plugin',
        name: 'delta-plugin',
        title: '增量插件',
        config: { theme: 'dark' },
        exportMode: 'delta',
        removedPaths: ['nested.a', 'nested.missing', 'ghost.path', 'flags[0]', 'apiKey', 'deviceId'],
        redactedPaths: ['apiKey'],
        bundle: { name: 'delta-plugin', title: '增量插件', version: '1.0.0' },
      }],
    }
    // Old v3 documents without the new optional fields remain valid.
    const parsed = parseShareText(JSON.stringify(base))
    assert.deepEqual(parsed.configs[0].arrayDeltas, {})
    assert.equal(parsed.configs[0].fullExportReason, null)

    const previewed = await service.preview(JSON.stringify(base))
    const item = previewed.items[0]
    assert.equal(item.status, 'ready')
    assert.deepEqual(item.appliedRemovedPaths, ['nested.a'])
    assert.deepEqual(item.missingRemovedPaths.slice().sort(), ['ghost.path', 'nested.missing'].sort())
    assert.deepEqual(item.unsupportedRemovedPaths, ['flags[0]'])
    assert.deepEqual(item.skippedRemovedPaths.slice().sort(), ['apiKey', 'deviceId'].sort())
    assert.deepEqual(item.skippedArrayDeltas, [])
    const diffPaths = new Set(item.fieldDiffs.map((entry) => entry.path))
    assert.equal(diffPaths.has('nested.a'), true)
    assert.equal(diffPaths.has('flags'), false)
    assert.equal(diffPaths.has('apiKey'), false)
    assert.equal(diffPaths.has('deviceId'), false)

    const result = await service.importConfigs(JSON.stringify(base))
    assert.equal(result.summary.imported, 1)
    assert.deepEqual(result.results[0].appliedRemovedPaths, ['nested.a'])
    assert.deepEqual(result.results[0].missingRemovedPaths.slice().sort(), ['ghost.path', 'nested.missing'].sort())
    assert.deepEqual(result.results[0].unsupportedRemovedPaths, ['flags[0]'])
    assert.deepEqual(result.results[0].skippedRemovedPaths.slice().sort(), ['apiKey', 'deviceId'].sort())
    const written = editor.entries.find((entry) => entry.id === 'delta-plugin').options.config
    assert.deepEqual(written, {
      theme: 'dark',
      nested: { b: 2, level: 1 },
      flags: ['x', 'y'],
      apiKey: 'local-key',
      deviceId: 'machine-1',
      keep: 1,
    })

    // Missing-only removals leave the row unchanged and are still reported.
    const missingOnly = structuredClone(base)
    missingOnly.configs[0].config = {}
    missingOnly.configs[0].removedPaths = ['ghost.path', 'nested.missing']
    missingOnly.configs[0].redactedPaths = []
    const unchangedPreview = await service.preview(JSON.stringify(missingOnly))
    assert.equal(unchangedPreview.items[0].status, 'unchanged')
    assert.deepEqual(unchangedPreview.items[0].missingRemovedPaths.slice().sort(), ['ghost.path', 'nested.missing'].sort())
    const unchangedResult = await service.importConfigs(JSON.stringify(missingOnly))
    assert.equal(unchangedResult.summary.unchanged, 1)
    assert.equal(unchangedResult.backup, null)
    assert.deepEqual(unchangedResult.results[0].missingRemovedPaths.slice().sort(), ['ghost.path', 'nested.missing'].sort())
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('delta preview warns when the sender plugin version differs from the local version', async () => {
  const senderFixture = deltaFixture({ theme: 'dark' }, { version: '2.0.0' })
  const sender = makeService({ rows: senderFixture.rows, bundles: senderFixture.bundles })
  const localFixture = deltaFixture({ theme: 'light' }, { version: '1.0.0' })
  const local = makeService({ rows: localFixture.rows, bundles: localFixture.bundles })
  const sameFixture = deltaFixture({ theme: 'light' }, { version: '2.0.0' })
  const same = makeService({ rows: sameFixture.rows, bundles: sameFixture.bundles })
  try {
    const delta = await sender.service.buildExport(['delta-plugin'], null, { mode: 'delta' })
    const mismatch = await local.service.preview(JSON.stringify(delta.document))
    const mismatchItem = mismatch.items[0]
    assert.equal(mismatchItem.versionMismatch, true)
    assert.equal(mismatchItem.senderVersion, '2.0.0')
    assert.equal(mismatchItem.localVersion, '1.0.0')
    assert.equal(mismatch.document.versionMismatchCount, 1)

    const matching = await same.service.preview(JSON.stringify(delta.document))
    assert.equal(matching.items[0].versionMismatch, false)
    assert.equal(matching.document.versionMismatchCount, 0)

    const full = await sender.service.buildExport(['delta-plugin'])
    assert.equal(full.document.formatVersion, 2)
    const fullPreview = await local.service.preview(JSON.stringify(full.document))
    assert.equal(fullPreview.items[0].versionMismatch, false)
    assert.equal(fullPreview.document.versionMismatchCount, 0)
    assert.equal(fullPreview.document.exportMode, 'full')
  } finally {
    rmSync(sender.homeDir, { recursive: true, force: true })
    rmSync(local.homeDir, { recursive: true, force: true })
    rmSync(same.homeDir, { recursive: true, force: true })
  }
})

test('delta array deltas require the local array length to equal baseLength and skip safely', async () => {
  const local = {
    theme: 'light',
    grow: ['l0', 'l1', 'l2'],
    shrink: ['l0', 'l1', 'l2', 'l3'],
    same: ['l0'],
  }
  const arrayDeltas = {
    grow: { kind: 'array', baseLength: 2, length: 3, indices: { 2: { kind: 'value', value: 'c' } } },
    shrink: { kind: 'array', baseLength: 3, length: 2, indices: { 1: { kind: 'value', value: 'x' } } },
    same: { kind: 'array', baseLength: 3, length: 3, indices: { 1: { kind: 'value', value: 'x' } } },
    missing: { kind: 'array', baseLength: 1, length: 1, indices: { 0: { kind: 'value', value: 'x' } } },
    fresh: { kind: 'array', baseLength: 0, length: 2, indices: { 0: { kind: 'value', value: 'a' }, 1: { kind: 'value', value: 'b' } } },
  }
  const makeDoc = (config, deltas) => ({
    schema: 'dsh-config-share',
    formatVersion: 3,
    exportMode: 'delta',
    exportedAt: '2026-12-31T00:00:00.000Z',
    configs: [{
      id: 'delta-plugin',
      name: 'delta-plugin',
      title: '增量插件',
      config,
      exportMode: 'delta',
      arrayDeltas: deltas,
      bundle: { name: 'delta-plugin', title: '增量插件', version: '1.0.0' },
    }],
  })

  const fixture = deltaFixture(local)
  const first = makeService({ rows: fixture.rows, bundles: fixture.bundles })
  const secondFixture = deltaFixture(local)
  const second = makeService({ rows: secondFixture.rows, bundles: secondFixture.bundles })
  try {
    // Longer, shorter, and equal-base-length/different-local-length arrays are all skipped.
    // A missing local array with baseLength 0 is still treated as [] and applied.
    const document = makeDoc({ theme: 'dark' }, arrayDeltas)
    const previewed = await first.service.preview(JSON.stringify(document))
    const previewItem = previewed.items[0]
    assert.equal(previewItem.status, 'ready')
    const previewSkipped = new Map(previewItem.skippedArrayDeltas.map((entry) => [entry.path, entry.reason]))
    assert.equal(previewSkipped.get('grow'), 'incompatible-array-structure')
    assert.equal(previewSkipped.get('shrink'), 'incompatible-array-structure')
    assert.equal(previewSkipped.get('same'), 'incompatible-array-structure')
    assert.equal(previewSkipped.get('missing'), 'missing-local-array')
    assert.equal(previewSkipped.has('fresh'), false)
    assert.equal(previewItem.skippedArrayDeltas.length, 4)

    const result = await first.service.importConfigs(JSON.stringify(document))
    assert.equal(result.summary.imported, 1)
    const resultSkipped = new Map(result.results[0].skippedArrayDeltas.map((entry) => [entry.path, entry.reason]))
    assert.equal(resultSkipped.get('grow'), 'incompatible-array-structure')
    assert.equal(resultSkipped.get('shrink'), 'incompatible-array-structure')
    assert.equal(resultSkipped.get('same'), 'incompatible-array-structure')
    assert.equal(resultSkipped.get('missing'), 'missing-local-array')
    assert.equal(resultSkipped.has('fresh'), false)
    const written = first.editor.entries.find((entry) => entry.id === 'delta-plugin').options.config
    assert.deepEqual(written.grow, ['l0', 'l1', 'l2'])
    assert.deepEqual(written.shrink, ['l0', 'l1', 'l2', 'l3'])
    assert.deepEqual(written.same, ['l0'])
    assert.equal(Object.hasOwn(written, 'missing'), false)
    assert.deepEqual(written.fresh, ['a', 'b'])
    assert.equal(written.theme, 'dark')
    const backup = JSON.parse(first.service.readBackup(result.backup.filename).text)
    assert.deepEqual(backup.configs[0].config, local)

    // When the only changes are skipped array deltas, the row stays unchanged and is not written.
    const skippedOnly = makeDoc({}, {
      grow: arrayDeltas.grow,
      shrink: arrayDeltas.shrink,
      same: arrayDeltas.same,
    })
    const unchangedPreview = await second.service.preview(JSON.stringify(skippedOnly))
    const unchangedItem = unchangedPreview.items[0]
    assert.equal(unchangedItem.status, 'unchanged')
    assert.deepEqual(unchangedItem.skippedArrayDeltas.map((entry) => entry.path).sort(), ['grow', 'same', 'shrink'].sort())
    assert.equal(unchangedItem.skippedArrayDeltas.every((entry) => entry.reason === 'incompatible-array-structure'), true)
    const unchangedResult = await second.service.importConfigs(JSON.stringify(skippedOnly))
    assert.equal(unchangedResult.summary.unchanged, 1)
    assert.equal(unchangedResult.backup, null)
    assert.deepEqual(unchangedResult.results[0].skippedArrayDeltas.map((entry) => entry.path).sort(), ['grow', 'same', 'shrink'].sort())
    assert.equal(second.editor.entries.find((entry) => entry.id === 'delta-plugin').calls, 0)
    assert.deepEqual(second.editor.entries.find((entry) => entry.id === 'delta-plugin').options.config, local)
  } finally {
    rmSync(first.homeDir, { recursive: true, force: true })
    rmSync(second.homeDir, { recursive: true, force: true })
  }
})
