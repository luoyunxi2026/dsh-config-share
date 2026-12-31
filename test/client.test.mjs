import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
let loaded
const storage = new Map()
const sandbox = {
  window: {
    __ModuleLoader__: {
      load(config) {
        loaded = config
      },
    },
    localStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null },
      setItem(key, value) { storage.set(key, String(value)) },
      removeItem(key) { storage.delete(key) },
    },
  },
  console,
  setTimeout,
  clearTimeout,
}
vm.runInNewContext(source, sandbox, { filename: 'client.js' })

const react = {
  Component: class Component {
    constructor(props) {
      this.props = props
    }
  },
  createElement() {},
  useState() {},
  useEffect() {},
  useMemo() {},
  useRef() {},
  useCallback() {},
}
const plugin = loaded.factory((name) => {
  if (name === 'react') return react
  return {}
})
const {
  sortPlugins,
  groupPreviewItems,
  formatDiffValue,
  flattenConfigPaths,
  deltaItemSummary,
  flattenDeltaNodePaths,
  fallbackReasonKey,
  fallbackReasonText,
  summarizeExportData,
  collectVersionMismatches,
  readNotifyMeLocalSettings,
  applyNotifyMeLocalSettings,
  readWorkbuddyLocalSettings,
  applyWorkbuddyLocalSettings,
  applySessionManagerLocalSettings,
  mergeLocalSettingsIntoPlugins,
  localSettingsPayload,
  defaultPluginListSelection,
  selectedGroupsFromRows,
  partialSelectedGroups,
  rowsForSelectedGroups,
} = plugin.apply.__test

test('default sort puts exportable plugins first and keeps directory order within groups', () => {
  const plugins = [
    { name: 'a', exportable: false, installedAt: '2026-12-30T03:00:00.000Z' },
    { name: 'b', exportable: true, installedAt: '2026-12-29T03:00:00.000Z' },
    { name: 'c', exportable: false, installedAt: '2026-12-28T03:00:00.000Z' },
    { name: 'd', exportable: true, installedAt: '2026-12-30T01:00:00.000Z' },
  ]
  const before = plugins.map((item) => item.name)
  assert.deepEqual(sortPlugins(plugins, 'exportable').map((item) => item.name), ['b', 'd', 'a', 'c'])
  assert.deepEqual(sortPlugins(plugins).map((item) => item.name), ['b', 'd', 'a', 'c'])
  assert.deepEqual(sortPlugins(plugins, 'unknown').map((item) => item.name), ['b', 'd', 'a', 'c'])
  assert.deepEqual(plugins.map((item) => item.name), before)
})

test('install time sort supports newest first and oldest first', () => {
  const plugins = [
    { name: 'a', exportable: false, installedAt: '2026-12-30T03:00:00.000Z' },
    { name: 'b', exportable: true, installedAt: '2026-12-29T03:00:00.000Z' },
    { name: 'c', exportable: false, installedAt: '2026-12-28T03:00:00.000Z' },
    { name: 'd', exportable: true, installedAt: '2026-12-30T01:00:00.000Z' },
  ]
  assert.deepEqual(sortPlugins(plugins, 'newest').map((item) => item.name), ['a', 'd', 'b', 'c'])
  assert.deepEqual(sortPlugins(plugins, 'oldest').map((item) => item.name), ['c', 'b', 'd', 'a'])
})

test('name sort orders by displayed title with numeric ordering and keeps ties stable', () => {
  const plugins = [
    { name: 'z', title: 'Zeta', exportable: true },
    { name: 'a', title: 'alpha', exportable: false },
    { name: 'b10', title: 'Beta 10', exportable: true },
    { name: 'b2', title: 'Beta 2', exportable: true },
    { name: 'b2-tie', title: 'Beta 2', exportable: false },
    { name: 'no-title', exportable: true },
  ]
  const names = sortPlugins(plugins, 'name').map((item) => item.name)
  assert.deepEqual(names, ['a', 'b2', 'b2-tie', 'b10', 'no-title', 'z'])
})

test('install time sort puts unknown timestamps last and keeps ties stable', () => {
  const plugins = [
    { name: 'missing', exportable: true, installedAt: null },
    { name: 'new', exportable: true, installedAt: '2026-12-30T00:00:00.000Z' },
    { name: 'invalid', exportable: true, installedAt: 'not-a-date' },
    { name: 'old', exportable: true, installedAt: '2026-12-28T00:00:00.000Z' },
    { name: 'tie-new', exportable: true, installedAt: '2026-12-30T00:00:00.000Z' },
  ]
  assert.deepEqual(sortPlugins(plugins, 'newest').map((item) => item.name), ['new', 'tie-new', 'old', 'missing', 'invalid'])
  assert.deepEqual(sortPlugins(plugins, 'oldest').map((item) => item.name), ['old', 'new', 'tie-new', 'missing', 'invalid'])
})

test('preview groups count preflight failures and aggregate field diffs and omitted paths', () => {
  const items = [
    {
      key: 'a',
      id: 'a',
      name: 'plugin-a',
      title: 'Plugin A',
      status: 'ready',
      bundle: { name: 'plugin-a', title: 'Plugin A', version: '1.0.0' },
      redactedPaths: ['keep', 'cache'],
      omittedPaths: ['cache'],
      preservedSecrets: ['keep'],
      preservedOmitted: ['cache'],
      fieldDiffTotal: 3,
      fieldDiffs: [],
    },
    {
      key: 'b',
      id: 'b',
      name: 'plugin-a',
      title: 'Plugin A',
      status: 'invalid',
      bundle: { name: 'plugin-a', title: 'Plugin A', version: '1.0.0' },
      preflightError: 'bad value',
      fieldDiffTotal: 2,
    },
  ]
  const [group] = groupPreviewItems(items)
  assert.equal(group.counts.ready, 1)
  assert.equal(group.counts.invalid, 1)
  assert.equal(group.status, 'partial_importable')
  assert.equal(group.fieldDiffTotal, 5)
  assert.equal(group.redactedCount, 1)
  assert.deepEqual(Array.from(group.omittedPaths), ['cache'])
  assert.deepEqual(Array.from(group.preservedOmitted), ['cache'])
  assert.equal(group.selectable, true)
})

test('diff value formatting keeps strings quoted and truncates long values', () => {
  assert.equal(formatDiffValue('hello'), '"hello"')
  assert.equal(formatDiffValue(42), '42')
  assert.equal(formatDiffValue({ a: 1 }), '{"a":1}')
  assert.equal(formatDiffValue(undefined), '')
  const long = formatDiffValue('x'.repeat(500))
  assert.equal(long.length, 258)
  assert.equal(long.endsWith('…'), true)
})

test('delta item summary flattens override leaf paths and keeps removed paths', () => {
  const summary = deltaItemSummary({
    exportMode: 'delta',
    config: { theme: 'dark', nested: { a: 1, b: 2 }, flags: [1, 2], empty: {} },
    removedPaths: ['keep', 'nested.b'],
  })
  assert.equal(summary.exportMode, 'delta')
  assert.deepEqual(Array.from(summary.overridePaths).sort(), ['empty', 'flags', 'nested.a', 'nested.b', 'theme'].sort())
  assert.deepEqual(Array.from(summary.removedPaths), ['keep', 'nested.b'])
  assert.deepEqual(Array.from(flattenConfigPaths({ a: { b: [{ c: 1 }] } }, '', [])), ['a.b'])

  const legacy = deltaItemSummary({ config: { x: 1 } })
  assert.equal(legacy.exportMode, 'full')
  assert.deepEqual(Array.from(legacy.overridePaths), ['x'])
  assert.deepEqual(Array.from(legacy.removedPaths), [])
  assert.deepEqual(Array.from(deltaItemSummary(null).overridePaths), [])
})

test('preview groups aggregate delta mode counts and removed paths', () => {
  const bundle = { name: 'plugin-a', title: 'Plugin A', version: '1.0.0' }
  const items = [
    { key: 'a', id: 'a', name: 'plugin-a', title: 'A', status: 'ready', bundle, exportMode: 'delta', removedPaths: ['old', 'nested.b'], fieldDiffTotal: 2 },
    { key: 'b', id: 'b', name: 'plugin-a', title: 'B', status: 'ready', bundle, exportMode: 'full', deltaFallback: true, fieldDiffTotal: 1 },
    { key: 'c', id: 'c', name: 'plugin-a', title: 'C', status: 'unchanged', bundle },
  ]
  const [group] = groupPreviewItems(items)
  assert.equal(group.deltaCount, 1)
  assert.equal(group.fullFallbackCount, 1)
  assert.equal(group.hasDelta, true)
  assert.equal(group.hasFullFallback, true)
  assert.deepEqual(Array.from(group.removedPaths), ['old', 'nested.b'])
  assert.equal(group.fieldDiffTotal, 3)

  // Documents without delta metadata stay on the original full-export semantics.
  const [legacyGroup] = groupPreviewItems([{ key: 'x', id: 'x', name: 'p', title: 'P', status: 'unchanged', bundle: null }])
  assert.equal(legacyGroup.hasDelta, false)
  assert.equal(legacyGroup.hasFullFallback, false)
  assert.deepEqual(Array.from(legacyGroup.removedPaths), [])
})

test('localStorage adapter write failures are thrown instead of silently succeeding', () => {
  const localStorage = sandbox.window.localStorage
  const originalSetItem = localStorage.setItem
  const originalRemoveItem = localStorage.removeItem
  localStorage.setItem = () => { throw new Error('quota exceeded') }
  localStorage.removeItem = () => { throw new Error('quota exceeded') }
  try {
    assert.throws(() => applyNotifyMeLocalSettings({ enabled: true }), /quota exceeded/)
    assert.throws(() => applyWorkbuddyLocalSettings({ iconStyle: 'claude' }), /quota exceeded/)
    assert.throws(() => applySessionManagerLocalSettings({ 'dsh-session-manager-auto-check': '1' }), /quota exceeded/)
  } finally {
    localStorage.setItem = originalSetItem
    localStorage.removeItem = originalRemoveItem
  }

  storage.clear()
  storage.set('dshNotifyMe.config', 'not-json')
  assert.throws(() => applyNotifyMeLocalSettings({ enabled: true }), /not valid JSON/)
  storage.clear()

  const saved = sandbox.window.localStorage
  sandbox.window.localStorage = null
  try {
    assert.throws(() => applyWorkbuddyLocalSettings({ iconStyle: 'claude' }), /localStorage is unavailable/)
  } finally {
    sandbox.window.localStorage = saved
  }
})

test('notify-me local adapter only reads and writes safe notification preferences', () => {
  storage.clear()
  storage.set('dshNotifyMe.config', JSON.stringify({
    enabled: false,
    language: 'en',
    soundDone: 'custom',
    hostEnv: 'desktop',
    mutedSessions: ['session-local'],
    externalTargets: [{ id: 't1', type: 'custom', token: 'secret-token' }],
  }))
  const read = readNotifyMeLocalSettings()
  assert.equal(read.enabled, false)
  assert.equal(read.language, 'en')
  assert.equal(read.soundDone, 'custom')
  assert.equal(Object.hasOwn(read, 'hostEnv'), false)
  assert.equal(Object.hasOwn(read, 'mutedSessions'), false)
  assert.equal(Object.hasOwn(read, 'externalTargets'), false)

  applyNotifyMeLocalSettings({ enabled: true, volume: 0.8 })
  const stored = JSON.parse(storage.get('dshNotifyMe.config'))
  assert.equal(stored.enabled, true)
  assert.equal(stored.volume, 0.8)
  assert.equal(stored.language, 'en')
  assert.equal(stored.soundDone, 'custom')
  assert.equal(stored.hostEnv, 'desktop')
  assert.deepEqual(stored.mutedSessions, ['session-local'])
  assert.deepEqual(stored.externalTargets, [{ id: 't1', type: 'custom', token: 'secret-token' }])

  applyNotifyMeLocalSettings({ language: null })
  const afterDelete = JSON.parse(storage.get('dshNotifyMe.config'))
  assert.equal(Object.hasOwn(afterDelete, 'language'), false)
  assert.equal(afterDelete.enabled, true)
  assert.equal(afterDelete.soundDone, 'custom')
  assert.deepEqual(afterDelete.externalTargets, [{ id: 't1', type: 'custom', token: 'secret-token' }])
})

test('WorkBuddy icon style adapter reads and writes only its own localStorage key', () => {
  storage.clear()
  storage.set('dsh-connect-workbuddy.icon-style', 'claude')
  assert.deepEqual({ ...readWorkbuddyLocalSettings() }, { iconStyle: 'claude' })
  applyWorkbuddyLocalSettings({ iconStyle: 'original' })
  assert.equal(storage.get('dsh-connect-workbuddy.icon-style'), 'original')
  applyWorkbuddyLocalSettings({})
  assert.equal(storage.has('dsh-connect-workbuddy.icon-style'), false)
  assert.deepEqual({ ...readWorkbuddyLocalSettings() }, {})
})

test('local settings payload merges notify-me and WorkBuddy rows into plugin catalogs', () => {
  storage.clear()
  storage.set('dshNotifyMe.config', JSON.stringify({ enabled: true, mutedSessions: ['x'] }))
  storage.set('dsh-connect-workbuddy.icon-style', 'claude')
  const plugins = [
    { name: 'dsh-notify-me', rows: [], exportable: false, empty: true },
    { name: 'dsh-connect-workbuddy', rows: [], exportable: false, empty: true },
  ]
  const merged = mergeLocalSettingsIntoPlugins(plugins, localSettingsPayload())
  const notify = merged.find((plugin) => plugin.name === 'dsh-notify-me')
  const workbuddy = merged.find((plugin) => plugin.name === 'dsh-connect-workbuddy')
  assert.equal(notify.rows[0].id, 'notify-me-local')
  assert.deepEqual({ ...notify.rows[0].config }, { enabled: true })
  assert.equal(notify.exportable, true)
  assert.equal(workbuddy.rows[0].id, 'workbuddy-local')
  assert.deepEqual({ ...workbuddy.rows[0].config }, { iconStyle: 'claude' })
  assert.equal(workbuddy.exportable, true)
})

test('plugin list default selection includes only plugins with a public source', () => {
  const selected = defaultPluginListSelection([
    { name: 'public-plugin', hasPublicSource: true },
    { name: 'private-plugin', isPrivate: true, hasPublicSource: false },
    { name: 'unknown-plugin', hasPublicSource: false },
  ])
  assert.deepEqual(Array.from(selected), ['public-plugin'])
})

test('advanced row selection maps partial rows back to selected groups and preserves rows', () => {
  const groups = [
    { key: 'group:a', selectable: true, readyKeys: ['a1', 'a2'] },
    { key: 'group:b', selectable: true, readyKeys: ['b1'] },
    { key: 'group:c', selectable: false, readyKeys: [] },
  ]
  const rows = new Set(['a1'])
  assert.deepEqual(Array.from(selectedGroupsFromRows(groups, rows)), ['group:a'])
  assert.deepEqual(partialSelectedGroups(groups, rows).map((group) => group.key), ['group:a'])
  assert.deepEqual(Array.from(rowsForSelectedGroups(groups, new Set(['group:a', 'group:c']))), ['a1', 'a2'])
  assert.deepEqual(Array.from(rowsForSelectedGroups(groups, new Set(['group:b']))), ['b1'])

  const none = new Set()
  assert.equal(selectedGroupsFromRows(groups, none).size, 0)
  assert.equal(partialSelectedGroups(groups, none).length, 0)

  const allA = new Set(['a1', 'a2'])
  assert.equal(partialSelectedGroups(groups, allA).length, 0)
  assert.deepEqual(Array.from(selectedGroupsFromRows(groups, allA)), ['group:a'])
})

test('delta item summary includes element-level array paths and fallback reasons', () => {
  const summary = deltaItemSummary({
    exportMode: 'delta',
    config: { theme: 'dark' },
    arrayDeltas: {
      items: {
        kind: 'array',
        baseLength: 2,
        length: 2,
        indices: {
          0: {
            kind: 'object',
            changes: {
              name: { kind: 'value', value: 'a2' },
              tags: { kind: 'array', baseLength: 1, length: 2, indices: { 1: { kind: 'value', value: 't' } } },
            },
          },
        },
      },
      flags: { kind: 'array', baseLength: 3, length: 1, indices: {} },
    },
    removedPaths: ['nested.a'],
  })
  assert.equal(summary.exportMode, 'delta')
  assert.deepEqual(Array.from(summary.overridePaths).sort(), ['flags', 'items[0].name', 'items[0].tags[1]', 'theme'].sort())
  assert.deepEqual(Array.from(summary.arrayDeltaPaths), ['items', 'flags'])
  assert.deepEqual(Array.from(summary.removedPaths), ['nested.a'])
  assert.equal(summary.fallbackReason, null)
  assert.deepEqual(Array.from(flattenDeltaNodePaths('x', { kind: 'array', indices: { 0: { kind: 'value', value: 1 } } }, [])), ['x[0]'])

  const fallback = deltaItemSummary({
    exportMode: 'full',
    config: { currency: 'USD' },
    fullExportReason: { code: 'source-cost-meter', message: 'Cost-meter rows use their own storage.' },
  })
  assert.equal(fallback.exportMode, 'full')
  assert.equal(fallback.fallbackReason.code, 'source-cost-meter')
  const previewFallback = deltaItemSummary({
    exportMode: 'full',
    config: {},
    deltaFallback: true,
    fallbackReason: { code: 'schema-missing' },
  })
  assert.equal(previewFallback.fallbackReason.code, 'schema-missing')
})

test('fallback reason codes map to localized keys and keep unknown messages', () => {
  assert.equal(fallbackReasonKey('schema-missing'), 'fallbackReasonSchemaMissing')
  assert.equal(fallbackReasonKey('schema-underivable'), 'fallbackReasonSchemaUnderivable')
  assert.equal(fallbackReasonKey('source-cost-meter'), 'fallbackReasonSourceCostMeter')
  assert.equal(fallbackReasonKey('source-tweakeroo-file'), 'fallbackReasonSourceTweakeroo')
  assert.equal(fallbackReasonKey('source-localStorage'), 'fallbackReasonSourceLocalStorage')
  assert.equal(fallbackReasonKey('source-adapter'), 'fallbackReasonSourceAdapter')
  assert.equal(fallbackReasonKey('something-new'), 'fallbackReasonUnknown')
  const t = (key, vars) => 'T:' + key + (vars ? ':' + JSON.stringify(vars) : '')
  assert.equal(fallbackReasonText({ code: 'source-cost-meter' }, t), 'T:fallbackReasonSourceCostMeter')
  assert.equal(fallbackReasonText({ code: 'something-new', message: 'custom reason' }, t), 'custom reason')
  assert.equal(fallbackReasonText({ code: 'something-new' }, t), 'T:fallbackReasonUnknown')
  assert.equal(fallbackReasonText(null, t), 'T:fallbackReasonUnknown')
})

test('export summary counts delta rows, full fallback rows and fallback reasons', () => {
  const data = {
    mode: 'delta',
    configCount: 3,
    deltaCount: 1,
    fullFallbackCount: 2,
    removedCount: 3,
    arrayDeltaCount: 2,
    documentBytes: 1234,
    document: {
      exportMode: 'delta',
      configs: [
        { id: 'a', title: 'A', exportMode: 'delta', config: {} },
        { id: 'b', title: 'B', exportMode: 'full', config: {}, fullExportReason: { code: 'schema-missing' } },
        { id: 'c', title: 'C', exportMode: 'full', config: {}, fullExportReason: { code: 'source-cost-meter' } },
      ],
    },
  }
  const summary = summarizeExportData(data)
  assert.equal(summary.mode, 'delta')
  assert.equal(summary.configCount, 3)
  assert.equal(summary.deltaCount, 1)
  assert.equal(summary.fullFallbackCount, 2)
  assert.equal(summary.removedCount, 3)
  assert.equal(summary.arrayDeltaCount, 2)
  assert.equal(summary.documentBytes, 1234)
  assert.deepEqual(Array.from(summary.fallbackRows.map((row) => row.id)), ['b', 'c'])
  assert.deepEqual(Array.from(summary.fallbackRows.map((row) => row.reason.code)), ['schema-missing', 'source-cost-meter'])

  // Counts are also derived from the document when the response has no summary fields.
  const derived = summarizeExportData({ document: data.document })
  assert.equal(derived.deltaCount, 1)
  assert.equal(derived.fullFallbackCount, 2)
  assert.equal(derived.configCount, 3)
  assert.equal(derived.removedCount, 0)
  assert.equal(derived.mode, 'delta')
})

test('preview groups aggregate version mismatch warnings and removed path classifications', () => {
  const bundle = { name: 'plugin-a', title: 'Plugin A', version: '1.0.0' }
  const items = [
    {
      key: 'a', id: 'a', name: 'plugin-a', title: 'A', status: 'ready', bundle, exportMode: 'delta',
      versionMismatch: true, senderVersion: '2.0.0', localVersion: '1.0.0',
      removedPaths: ['old'], missingRemovedPaths: ['ghost'], unsupportedRemovedPaths: ['flags[0]'],
      skippedRemovedPaths: ['apiKey'], skippedArrayDeltas: [{ path: 'items', reason: 'incompatible-array-structure' }], fieldDiffTotal: 1,
    },
    {
      key: 'b', id: 'b', name: 'plugin-a', title: 'B', status: 'ready', bundle, exportMode: 'delta',
      missingRemovedPaths: ['ghost', 'other'], skippedArrayDeltas: [{ path: 'items' }, { path: 'nested.list' }], fieldDiffTotal: 2,
    },
  ]
  const [group] = groupPreviewItems(items)
  assert.equal(group.hasVersionMismatch, true)
  assert.equal(group.versionMismatchCount, 1)
  assert.equal(group.versionMismatches[0].senderVersion, '2.0.0')
  assert.equal(group.versionMismatches[0].localVersion, '1.0.0')
  assert.deepEqual(Array.from(group.missingRemovedPaths), ['ghost', 'other'])
  assert.deepEqual(Array.from(group.unsupportedRemovedPaths), ['flags[0]'])
  assert.deepEqual(Array.from(group.skippedRemovedPaths), ['apiKey'])
  assert.deepEqual(Array.from(group.skippedArrayDeltas), ['items', 'nested.list'])

  const mismatches = collectVersionMismatches([group])
  assert.equal(mismatches.length, 1)
  assert.equal(mismatches[0].senderVersion, '2.0.0')
  assert.equal(mismatches[0].localVersion, '1.0.0')
  assert.equal(collectVersionMismatches([]).length, 0)
})
