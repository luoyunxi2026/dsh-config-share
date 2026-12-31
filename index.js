/**
 * Host half of dsh-config-share.
 *
 * Reads the active profile's configurable plugin rows through ConfigEditor,
 * builds a portable JSON share document, and writes selected entries back with
 * ConfigEditor.editRow(). Every import that writes at least one entry first
 * stores the current values under $DSH_HOME/storages/config-share/backups.
 *
 * No configuration values are logged, and no profile file is edited directly.
 */
import { lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'

export const name = 'config-share'

const NS = 'dsh-config-share'
const BASE = '/plugins/dsh-config-share'
const SCHEMA = 'dsh-config-share'
const FORMAT_VERSION = 2
const DELTA_FORMAT_VERSION = 3
const SUPPORTED_FORMAT_VERSIONS = new Set([1, 2, 3])
const REDACTION_VERSION = 1
const REDACTED_SENTINEL = '__DSH_CONFIG_SHARE_REDACTED__'
const SELF_PACKAGE = 'dsh-config-share'
const MAX_BODY_BYTES = 6 * 1024 * 1024
const MAX_TEXT_BYTES = 5 * 1024 * 1024
const MAX_CONFIGS = 300
const MAX_CONFIG_BYTES = 512 * 1024
const MAX_DEPTH = 64
const MAX_DIFF_ENTRIES = 200
const DEFAULT_BACKUP_KEEP = 50
const DEFAULT_BACKUP_MAX_BYTES = 100 * 1024 * 1024
const MAX_RULE_PATHS = 1000
const MAX_REMOVED_PATHS = 2000
const MAX_ARRAY_DELTAS = 2000
const MAX_DELTA_KEYS = 5000
const MAX_ARRAY_DELTA_INDICES = 5000
const MAX_ARRAY_DELTA_LENGTH = 100000
const RULES_VERSION = 1
const PRESETS_VERSION = 1
const MAX_PRESETS = 50
const COST_METER_ROW_ID = 'cost-meter-config'
const TWEAKEROO_ROW_ID = 'tweakeroo-settings'
const SESSION_MANAGER_LOCAL_ID = 'session-manager-local'
const NOTIFY_ME_LOCAL_ID = 'notify-me-local'
const WORKBUDDY_LOCAL_ID = 'workbuddy-local'
const ADAPTER_SOURCES = new Set(['config', 'cost-meter', 'tweakeroo-file', 'localStorage', 'adapter'])

const SENSITIVE_SEGMENTED = /(?:^|[._-])(api[_-]?key|apikey|secret|client[_-]?secret|password|passwd|authorization|cookie|private[_-]?key|access[_-]?key|refresh[_-]?token|access[_-]?token|auth[_-]?token|bearer[_-]?token|token)$/i
const SENSITIVE_CAMEL = /(?:apiKey|accessToken|refreshToken|authToken|bearerToken|clientSecret|privateKey|accessKey|secretKey|password)$/i
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

function isForbiddenKey(key) {
  return typeof key === 'string' && FORBIDDEN_KEYS.has(key)
}

function assignOwn(target, key, value) {
  if (typeof key === 'string' && isForbiddenKey(key)) fail('INVALID_CONFIG', 'Configuration contains a forbidden key')
  if (key === '__proto__') {
    Object.defineProperty(target, key, { value, writable: true, enumerable: true, configurable: true })
    return
  }
  target[key] = value
}

function containsForbiddenKey(value, depth = 0) {
  if (depth > MAX_DEPTH) return true
  if (value === null || typeof value !== 'object') return false
  if (Array.isArray(value)) return value.some(item => containsForbiddenKey(item, depth + 1))
  for (const key of Object.keys(value)) {
    if (isForbiddenKey(key)) return true
    if (containsForbiddenKey(value[key], depth + 1)) return true
  }
  return false
}

class ShareError extends Error {
  constructor(code, message, status = 400, details) {
    super(message)
    this.name = 'ShareError'
    this.code = code
    this.status = status
    this.details = details
  }
}

function fail(code, message, status = 400, details) {
  throw new ShareError(code, message, status, details)
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function dshHome() {
  const configured = process.env.DSH_HOME
  return configured && configured.trim() !== '' ? configured : join(homedir(), '.dsh')
}

function profileNameFromEditor(editor) {
  const configured = process.env.DSH_PROFILE
  if (configured && configured.trim() !== '') return configured.trim()
  try {
    const patchPath = editor?.documentPath
    if (typeof patchPath === 'string' && patchPath !== '') return basename(dirname(patchPath))
  } catch {}
  return null
}

function profileDirFromEditor(editor) {
  try {
    const patchPath = editor?.documentPath
    if (typeof patchPath === 'string' && patchPath !== '') return dirname(patchPath)
  } catch {}
  return null
}

function installedAtFromDirectory(profileDir, bundleName) {
  if (!profileDir || typeof bundleName !== 'string' || bundleName === '') return null
  try {
    const target = join(profileDir, 'node_modules', ...bundleName.split('/'))
    const stat = lstatSync(target)
    const ms = Number(stat.birthtimeMs) || Number(stat.ctimeMs) || Number(stat.mtimeMs)
    return Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString() : null
  } catch {
    return null
  }
}

function defaultTweakerooPath() {
  return join(homedir(), '.dsh', 'tweakeroo.json')
}

function readTweakerooConfig(filePath) {
  try {
    const value = JSON.parse(readFileSync(filePath, 'utf8'))
    return isPlainObject(value) ? value : null
  } catch {
    return null
  }
}

function writeTweakerooConfig(filePath, config) {
  try {
    mkdirSync(dirname(filePath), { recursive: true })
    const temporary = `${filePath}.tmp-${process.pid}-${Date.now()}`
    writeFileSync(temporary, `${JSON.stringify(config, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
    renameSync(temporary, filePath)
  } catch (error) {
    fail('ADAPTER_WRITE_FAILED', `Could not write tweakeroo settings: ${error?.message || error}`, 500)
  }
}

const VOLATILE_WRITE = Symbol.for('cosmokit.volatile.write')

function unwrapVolatile(value) {
  let current = value
  for (let depth = 0; depth < 8 && current && typeof current === 'object' && VOLATILE_WRITE in current && typeof current.get === 'function'; depth++) {
    current = current.get()
  }
  return current
}

function normalizeVolatile(value, seen = new Map(), depth = 0) {
  if (depth > MAX_DEPTH || value === null || typeof value !== 'object') return value
  if (VOLATILE_WRITE in value && typeof value.get === 'function') {
    return normalizeVolatile(value.get(), seen, depth + 1)
  }
  if (Array.isArray(value)) {
    return value.map((item) => {
      const normalized = normalizeVolatile(item, seen, depth + 1)
      return normalized === undefined ? null : normalized
    })
  }
  if (!isPlainObject(value)) return value
  if (seen.has(value)) return seen.get(value)
  const output = {}
  seen.set(value, output)
  for (const [key, child] of Object.entries(value)) {
    if (isForbiddenKey(key)) continue
    const normalized = normalizeVolatile(child, seen, depth + 1)
    if (normalized !== undefined) assignOwn(output, key, normalized)
  }
  return output
}

function effectiveConfigOf(entry) {
  const fiber = entry?.fiber
  if (fiber && fiber.effectiveConfig !== undefined) return normalizeVolatile(unwrapVolatile(fiber.effectiveConfig)) ?? {}
  if (fiber && fiber.config !== undefined) return normalizeVolatile(unwrapVolatile(fiber.config)) ?? {}
  return entry?.options?.config ?? {}
}

function pad(value, length = 2) {
  return String(value).padStart(length, '0')
}

function stamp(date) {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}-${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}-${pad(date.getUTCMilliseconds(), 3)}`
}

function exportFilename(date) {
  return `dsh-config-${stamp(date)}.dsh-config.json`
}

function pickLocalized(value) {
  if (typeof value === 'string') return value
  if (!isPlainObject(value)) return ''
  for (const key of ['zh', 'zh-CN', 'zh-Hans', 'en', 'en-US']) {
    if (typeof value[key] === 'string' && value[key].trim() !== '') return value[key]
  }
  for (const candidate of Object.values(value)) {
    if (typeof candidate === 'string' && candidate.trim() !== '') return candidate
  }
  return ''
}

/**
 * Inspect a configuration for sensitive-looking field names, dynamic YAML
 * expressions, and values that cannot round-trip through JSON.
 */
function analyzeConfig(value) {
  const sensitive = []
  let dynamic = false
  let nonJson = false
  const nonJsonPaths = []
  const active = new Set()
  function markNonJson(path) {
    nonJson = true
    const label = path || '(root)'
    if (nonJsonPaths.length < 8 && !nonJsonPaths.includes(label)) nonJsonPaths.push(label)
  }

  function walk(current, path, depth) {
    if (depth > MAX_DEPTH) fail('INVALID_CONFIG', 'Configuration is nested too deeply')
    if (current === null) return
    const type = typeof current
    if (type === 'string' || type === 'boolean') return
    if (type === 'number') {
      if (!Number.isFinite(current)) markNonJson(path)
      return
    }
    if (type !== 'object') {
      markNonJson(path)
      return
    }
    if (active.has(current)) {
      markNonJson(path)
      return
    }
    active.add(current)
    if (Array.isArray(current)) {
      for (let index = 0; index < current.length; index++) {
        walk(current[index], path ? `${path}[${index}]` : `[${index}]`, depth + 1)
      }
    } else {
      const proto = Object.getPrototypeOf(current)
      if (proto !== Object.prototype && proto !== null) markNonJson(path)
      const keys = Object.keys(current)
      if (keys.length === 1 && keys[0] === '__jsExpr' && typeof current.__jsExpr === 'string') dynamic = true
      for (const key of keys) {
        const nextPath = path ? `${path}.${key}` : key
        if (SENSITIVE_SEGMENTED.test(key) || SENSITIVE_CAMEL.test(key)) {
          if (sensitive.length < 8) sensitive.push(nextPath)
        }
        walk(current[key], nextPath, depth + 1)
      }
    }
    active.delete(current)
  }

  walk(value, '', 0)
  return { sensitive, dynamic, nonJson, nonJsonPaths }
}

function jsonClone(value) {
  try {
    const text = JSON.stringify(value)
    if (text === undefined) fail('INVALID_CONFIG', 'Configuration cannot be represented as JSON')
    return JSON.parse(text)
  } catch (error) {
    if (error instanceof ShareError) throw error
    fail('INVALID_CONFIG', 'Configuration cannot be represented as JSON')
  }
}

function isDeltaNodeKey(key) {
  return typeof key === 'string' && key !== '' && key.length <= 200 && !isForbiddenKey(key) && !/[.[\]]/.test(key)
}

/**
 * Validate and normalize a recursive element-level delta node. Only plain JSON
 * values are accepted so that an untrusted share file cannot smuggle
 * non-serializable values into a merged configuration.
 */
function validateDeltaNode(node, depth = 0) {
  if (depth > MAX_DEPTH || !isPlainObject(node)) return null
  if (node.kind === 'value') {
    if (!Object.hasOwn(node, 'value')) return null
    try {
      const value = jsonClone(node.value)
      if (containsForbiddenKey(value)) return null
      return { kind: 'value', value }
    } catch {
      return null
    }
  }
  if (node.kind === 'object') {
    if (!isPlainObject(node.changes)) return null
    const entries = Object.entries(node.changes)
    if (entries.length === 0 || entries.length > MAX_DELTA_KEYS) return null
    const changes = {}
    for (const [key, child] of entries) {
      if (!isDeltaNodeKey(key)) return null
      const normalized = validateDeltaNode(child, depth + 1)
      if (normalized === null) return null
      changes[key] = normalized
    }
    return { kind: 'object', changes }
  }
  if (node.kind === 'array') {
    if (!Number.isInteger(node.baseLength) || node.baseLength < 0 || node.baseLength > MAX_ARRAY_DELTA_LENGTH) return null
    if (!Number.isInteger(node.length) || node.length < 0 || node.length > MAX_ARRAY_DELTA_LENGTH) return null
    if (!isPlainObject(node.indices)) return null
    const entries = Object.entries(node.indices)
    if (entries.length > MAX_ARRAY_DELTA_INDICES) return null
    const indices = {}
    for (const [rawIndex, child] of entries) {
      if (!/^\d+$/.test(rawIndex)) return null
      const index = Number(rawIndex)
      if (!Number.isSafeInteger(index) || index < 0 || index >= node.length) return null
      const normalized = validateDeltaNode(child, depth + 1)
      if (normalized === null) return null
      indices[String(index)] = normalized
    }
    return { kind: 'array', baseLength: node.baseLength, length: node.length, indices }
  }
  return null
}

/**
 * Validate and normalize a parsed share document. The normalized shape is the
 * only shape the preview and import paths consume.
 */
export function validateDocument(raw) {
  if (!isPlainObject(raw)) fail('INVALID_FORMAT', 'The share file must contain a JSON object')
  if (raw.schema !== SCHEMA) fail('INVALID_FORMAT', 'The file is not a dsh-config-share document')
  if (!SUPPORTED_FORMAT_VERSIONS.has(raw.formatVersion)) {
    fail('UNSUPPORTED_VERSION', `Unsupported share format version: ${String(raw.formatVersion)}`)
  }
  const formatVersion = raw.formatVersion
  let exportMode = 'full'
  if (raw.exportMode !== undefined && raw.exportMode !== null) {
    if (raw.exportMode !== 'full' && raw.exportMode !== 'delta') {
      fail('INVALID_FORMAT', 'The share file has an invalid exportMode')
    }
    if (raw.exportMode === 'delta') {
      if (formatVersion < DELTA_FORMAT_VERSION) {
        fail('INVALID_FORMAT', 'exportMode "delta" requires formatVersion 3')
      }
      exportMode = 'delta'
    }
  }
  if (formatVersion >= DELTA_FORMAT_VERSION && exportMode !== 'delta') {
    fail('INVALID_FORMAT', `formatVersion ${formatVersion} requires exportMode "delta"`)
  }
  if (!Array.isArray(raw.configs) || raw.configs.length === 0) {
    fail('NO_CONFIGS', 'The share file contains no configurations')
  }
  if (raw.configs.length > MAX_CONFIGS) {
    fail('TOO_MANY_CONFIGS', `The share file contains more than ${MAX_CONFIGS} configurations`)
  }

  const seenIds = new Set()
  const configs = raw.configs.map((item, index) => {
    if (!isPlainObject(item)) fail('INVALID_FORMAT', `Configuration item ${index + 1} is not an object`)
    const id = typeof item.id === 'string' ? item.id.trim() : ''
    const packageName = typeof item.name === 'string' ? item.name.trim() : ''
    if (id === '' || id.length > 200) fail('INVALID_FORMAT', `Configuration item ${index + 1} has an invalid plugin id`)
    if (packageName === '' || packageName.length > 200) fail('INVALID_FORMAT', `Configuration item ${index + 1} has an invalid package name`)
    if (seenIds.has(id)) fail('INVALID_FORMAT', `Duplicate plugin id: ${id}`)
    seenIds.add(id)
    if (!isPlainObject(item.config)) fail('INVALID_CONFIG', `Configuration for "${id}" must be a JSON object`)

    const config = jsonClone(item.config)
    if (containsForbiddenKey(config)) {
      fail('INVALID_CONFIG', `Configuration for "${id}" contains a forbidden key`)
    }
    const analysis = analyzeConfig(config)
    if (analysis.nonJson) fail('INVALID_CONFIG', `Configuration for "${id}" cannot be represented as JSON`)
    const valueSensitive = findValueSecretPaths(config)
    const bytes = Buffer.byteLength(JSON.stringify(config))
    if (bytes > MAX_CONFIG_BYTES) fail('TOO_LARGE', `Configuration for "${id}" exceeds 512 KB`)

    let bundle = null
    if (item.bundle !== undefined && item.bundle !== null) {
      if (!isPlainObject(item.bundle)) fail('INVALID_FORMAT', `Configuration item ${index + 1} has an invalid bundle`)
      const bundleName = typeof item.bundle.name === 'string' ? item.bundle.name.trim() : ''
      if (bundleName === '' || bundleName.length > 200) fail('INVALID_FORMAT', `Configuration item ${index + 1} has an invalid bundle name`)
      bundle = {
        name: bundleName,
        title: typeof item.bundle.title === 'string' && item.bundle.title.trim() !== '' ? item.bundle.title.trim().slice(0, 200) : bundleName,
        version: typeof item.bundle.version === 'string' && item.bundle.version.trim() !== '' ? item.bundle.version.trim().slice(0, 80) : null,
      }
    }
    const sourceKind = item.source === undefined || item.source === null ? 'config' : String(item.source)
    if (!ADAPTER_SOURCES.has(sourceKind)) fail('INVALID_FORMAT', `Configuration item ${index + 1} has an unsupported source`)
    let adapterId = null
    if (sourceKind === 'adapter') {
      adapterId = typeof item.adapterId === 'string' ? item.adapterId.trim() : ''
      if (adapterId === '' || adapterId.length > 120) fail('INVALID_FORMAT', `Configuration item ${index + 1} has an invalid adapter id`)
    }
    let itemExportMode = item.exportMode === undefined || item.exportMode === null ? 'full' : item.exportMode
    if (itemExportMode !== 'delta' && itemExportMode !== 'full') {
      fail('INVALID_FORMAT', `Configuration item ${index + 1} has an invalid exportMode`)
    }
    if (formatVersion >= DELTA_FORMAT_VERSION && (item.exportMode !== 'delta' && item.exportMode !== 'full')) {
      fail('INVALID_FORMAT', `Configuration item ${index + 1} requires an explicit exportMode in format version ${formatVersion}`)
    }
    if (itemExportMode === 'delta') {
      if (formatVersion < DELTA_FORMAT_VERSION) {
        fail('INVALID_FORMAT', `Configuration item ${index + 1} uses exportMode "delta" with an older format`)
      }
      if (sourceKind !== 'config') {
        fail('INVALID_FORMAT', `Configuration item ${index + 1} uses delta export for an unsupported source`)
      }
    }
    let redactedPaths = []
    if (item.redactedPaths !== undefined && item.redactedPaths !== null) {
      if (formatVersion < 2) fail('INVALID_FORMAT', `Configuration item ${index + 1} uses redactedPaths with an older format`)
      if (!Array.isArray(item.redactedPaths) || item.redactedPaths.length > 500) {
        fail('INVALID_FORMAT', `Configuration item ${index + 1} has invalid redactedPaths`)
      }
      for (const path of item.redactedPaths) {
        if (typeof path !== 'string' || parsePath(path) === null) {
          fail('INVALID_FORMAT', `Configuration item ${index + 1} has an invalid redacted path`)
        }
      }
      redactedPaths = [...new Set(item.redactedPaths)]
    }
    let omittedPaths = []
    if (item.omittedPaths !== undefined && item.omittedPaths !== null) {
      if (formatVersion < 2) fail('INVALID_FORMAT', `Configuration item ${index + 1} uses omittedPaths with an older format`)
      if (!Array.isArray(item.omittedPaths) || item.omittedPaths.length > 500) {
        fail('INVALID_FORMAT', `Configuration item ${index + 1} has invalid omittedPaths`)
      }
      for (const path of item.omittedPaths) {
        if (typeof path !== 'string' || parsePath(path) === null) {
          fail('INVALID_FORMAT', `Configuration item ${index + 1} has an invalid omitted path`)
        }
        if (!redactedPaths.includes(path)) {
          fail('INVALID_FORMAT', `Configuration item ${index + 1} has an omitted path that is not listed in redactedPaths`)
        }
      }
      omittedPaths = [...new Set(item.omittedPaths)]
    }
    let removedPaths = []
    if (item.removedPaths !== undefined && item.removedPaths !== null) {
      if (formatVersion < DELTA_FORMAT_VERSION || itemExportMode !== 'delta') {
        fail('INVALID_FORMAT', `Configuration item ${index + 1} uses removedPaths without delta export`)
      }
      if (!Array.isArray(item.removedPaths) || item.removedPaths.length > MAX_REMOVED_PATHS) {
        fail('INVALID_FORMAT', `Configuration item ${index + 1} has invalid removedPaths`)
      }
      for (const path of item.removedPaths) {
        if (typeof path !== 'string' || path.length > 300 || parsePath(path) === null) {
          fail('INVALID_FORMAT', `Configuration item ${index + 1} has an invalid removed path`)
        }
      }
      removedPaths = [...new Set(item.removedPaths)]
    }
    let arrayDeltas = {}
    if (item.arrayDeltas !== undefined && item.arrayDeltas !== null) {
      if (formatVersion < DELTA_FORMAT_VERSION || itemExportMode !== 'delta') {
        fail('INVALID_FORMAT', `Configuration item ${index + 1} uses arrayDeltas without delta export`)
      }
      if (!isPlainObject(item.arrayDeltas)) {
        fail('INVALID_FORMAT', `Configuration item ${index + 1} has invalid arrayDeltas`)
      }
      const entries = Object.entries(item.arrayDeltas)
      if (entries.length > MAX_ARRAY_DELTAS) {
        fail('INVALID_FORMAT', `Configuration item ${index + 1} has too many arrayDeltas`)
      }
      for (const [path, node] of entries) {
        if (typeof path !== 'string' || path.length > 300 || parsePath(path) === null) {
          fail('INVALID_FORMAT', `Configuration item ${index + 1} has an invalid array delta path`)
        }
        const normalized = validateDeltaNode(node)
        if (normalized === null || normalized.kind !== 'array') {
          fail('INVALID_FORMAT', `Configuration item ${index + 1} has an invalid array delta node`)
        }
        arrayDeltas[path] = normalized
      }
    }
    let fullExportReason = null
    if (item.fullExportReason !== undefined && item.fullExportReason !== null) {
      if (formatVersion < DELTA_FORMAT_VERSION || itemExportMode !== 'full') {
        fail('INVALID_FORMAT', `Configuration item ${index + 1} uses fullExportReason without a full fallback row`)
      }
      if (!isPlainObject(item.fullExportReason)) {
        fail('INVALID_FORMAT', `Configuration item ${index + 1} has an invalid fullExportReason`)
      }
      const code = typeof item.fullExportReason.code === 'string' ? item.fullExportReason.code.trim() : ''
      if (code === '' || code.length > 80) {
        fail('INVALID_FORMAT', `Configuration item ${index + 1} has an invalid fullExportReason code`)
      }
      fullExportReason = {
        code,
        message: typeof item.fullExportReason.message === 'string' ? item.fullExportReason.message.slice(0, 300) : '',
      }
    }
    if (Buffer.byteLength(JSON.stringify({ config, arrayDeltas })) > MAX_CONFIG_BYTES) {
      fail('TOO_LARGE', `Configuration for "${id}" exceeds 512 KB including array deltas`)
    }

    return {
      key: `${id}\u0000${packageName}`,
      id,
      name: packageName,
      title: typeof item.title === 'string' && item.title.trim() !== '' ? item.title.trim().slice(0, 200) : id,
      config,
      sensitive: [...new Set([...analysis.sensitive, ...valueSensitive])],
      dynamic: analysis.dynamic,
      bundle,
      source: sourceKind,
      adapterId,
      exportMode: itemExportMode,
      redactedPaths,
      omittedPaths,
      removedPaths,
      arrayDeltas,
      fullExportReason,
    }
  })

  const source = isPlainObject(raw.source)
    ? { profile: typeof raw.source.profile === 'string' ? raw.source.profile.slice(0, 120) : null }
    : typeof raw.source === 'string'
      ? { profile: raw.source.slice(0, 120) }
      : { profile: null }

  return {
    schema: SCHEMA,
    formatVersion,
    exportMode,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : null,
    dshVersion: typeof raw.dshVersion === 'string' ? raw.dshVersion : null,
    source,
    configs,
  }
}

export function parseShareText(text) {
  if (typeof text !== 'string') fail('INVALID_FORMAT', 'Import data must be a JSON string')
  if (Buffer.byteLength(text) > MAX_TEXT_BYTES) fail('TOO_LARGE', 'The share file exceeds 5 MB', 413)
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    fail('INVALID_JSON', 'The share file is not valid JSON')
  }
  return validateDocument(raw)
}

/**
 * Match one shared configuration to a local entry. Row ids are preferred; a
 * unique package name is accepted when the row id changed between profiles.
 */
function findLegacyMatch(rows, item) {
  const exact = rows.find(row => row.id === item.id && row.name === item.name)
  if (exact !== undefined) return { status: 'matched', row: exact, matchedBy: 'id' }
  const sameName = rows.filter(row => row.name === item.name)
  if (sameName.length === 1) return { status: 'matched', row: sameName[0], matchedBy: 'name' }
  if (sameName.length > 1) return { status: 'ambiguous', candidates: sameName.map(row => row.id) }
  return { status: 'missing' }
}

function bundleSummary(bundle) {
  return {
    name: String(bundle?.name ?? ''),
    title: pickLocalized(bundle?.meta?.title) || String(bundle?.name ?? ''),
    description: pickLocalized(bundle?.meta?.description) || (typeof bundle?.description === 'string' ? bundle.description : ''),
    version: typeof bundle?.version === 'string' && bundle.version !== '' ? bundle.version : null,
    icon: typeof bundle?.meta?.icon === 'string' && bundle.meta.icon !== '' ? bundle.meta.icon : null,
    enabled: bundle?.enabled === true,
    installed: bundle?.installed === true,
  }
}

function cleanPluginText(value, limit = 300) {
  if (typeof value !== 'string') return null
  const text = value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (text === '') return null
  return text.slice(0, limit)
}

function normalizePluginRepository(value) {
  let raw = typeof value === 'string' ? value : isPlainObject(value) && typeof value.url === 'string' ? value.url : null
  raw = cleanPluginText(raw, 500)
  if (raw === null) return null
  if (raw.startsWith('git+')) raw = raw.slice(4)
  if (raw.startsWith('git://')) raw = `https://${raw.slice(6)}`
  if (raw.endsWith('.git')) raw = raw.slice(0, -4)
  return cleanPluginText(raw, 300)
}

function shortPluginName(name) {
  const unscoped = name.startsWith('@') ? name.slice(name.indexOf('/') + 1) : name
  return unscoped.replace(/^dsh-(?:host-|client-)?/, '')
}

function changedTopLevelKeys(current, next) {
  if (!isPlainObject(current) || !isPlainObject(next)) return []
  const keys = new Set([...Object.keys(current), ...Object.keys(next)])
  const changed = []
  for (const key of keys) {
    if (!isDeepStrictEqual(current[key], next[key])) changed.push(key)
  }
  return changed.slice(0, 20)
}

function parsePath(path) {
  if (typeof path !== 'string' || path === '') return null
  const tokens = []
  let index = 0
  while (index < path.length) {
    if (path[index] === '.') return null
    const keyStart = index
    while (index < path.length && path[index] !== '.' && path[index] !== '[') index++
    if (index === keyStart) return null
    const key = path.slice(keyStart, index)
    if (isForbiddenKey(key)) return null
    tokens.push(key)
    while (path[index] === '[') {
      const end = path.indexOf(']', index + 1)
      if (end < 0) return null
      const raw = path.slice(index + 1, end)
      if (!/^\d+$/.test(raw)) return null
      const number = Number(raw)
      if (!Number.isSafeInteger(number)) return null
      tokens.push(number)
      index = end + 1
    }
    if (index < path.length) {
      if (path[index] !== '.') return null
      index++
      if (index >= path.length) return null
    }
  }
  return tokens
}

function isSafePathToken(token) {
  if (typeof token === 'number') return Number.isSafeInteger(token) && token >= 0
  return typeof token === 'string' && token !== '' && !isForbiddenKey(token)
}

function pathExists(root, tokens) {
  if (!Array.isArray(tokens) || tokens.length === 0) return false
  let node = root
  for (const token of tokens) {
    if (!isSafePathToken(token)) return false
    if (node === null || typeof node !== 'object') return false
    if (Array.isArray(node) && typeof token !== 'number') return false
    if (!Object.hasOwn(node, token)) return false
    node = node[token]
  }
  return node !== undefined
}

function readPath(root, tokens) {
  if (!Array.isArray(tokens) || tokens.length === 0) return undefined
  let node = root
  for (const token of tokens) {
    if (!isSafePathToken(token)) return undefined
    if (node === null || typeof node !== 'object') return undefined
    if (Array.isArray(node) && typeof token !== 'number') return undefined
    if (!Object.hasOwn(node, token)) return undefined
    node = node[token]
  }
  return node
}

function writePath(root, tokens, value) {
  if (!Array.isArray(tokens) || tokens.length === 0 || !tokens.every(isSafePathToken)) {
    fail('INVALID_CONFIG', 'Unsafe configuration path')
  }
  let node = root
  for (let index = 0; index < tokens.length - 1; index++) {
    const token = tokens[index]
    const next = tokens[index + 1]
    if (Array.isArray(node) && typeof token !== 'number') fail('INVALID_CONFIG', 'Unsafe configuration path')
    if (node === null || typeof node !== 'object') fail('INVALID_CONFIG', 'Unsafe configuration path')
    if (!Object.hasOwn(node, token) || node[token] === null || typeof node[token] !== 'object') {
      assignOwn(node, token, typeof next === 'number' ? [] : {})
    }
    node = node[token]
  }
  const last = tokens[tokens.length - 1]
  if (Array.isArray(node) && typeof last !== 'number') fail('INVALID_CONFIG', 'Unsafe configuration path')
  if (node === null || typeof node !== 'object') fail('INVALID_CONFIG', 'Unsafe configuration path')
  assignOwn(node, last, value)
}

function deletePath(root, tokens) {
  if (!Array.isArray(tokens) || tokens.length === 0 || !tokens.every(isSafePathToken)) return
  const parents = []
  let node = root
  for (let index = 0; index < tokens.length - 1; index++) {
    const token = tokens[index]
    if (node === null || typeof node !== 'object') return
    if (Array.isArray(node) && typeof token !== 'number') return
    if (!Object.hasOwn(node, token)) return
    parents.push({ parent: node, token })
    node = node[token]
  }
  if (node === null || typeof node !== 'object') return
  const last = tokens[tokens.length - 1]
  if (Array.isArray(node) && typeof last === 'number') {
    if (last < node.length) node.splice(last, 1)
  } else {
    if (Array.isArray(node)) return
    if (Object.hasOwn(node, last)) delete node[last]
  }
  for (let index = parents.length - 1; index >= 0; index--) {
    const { parent, token } = parents[index]
    if (!Object.hasOwn(parent, token)) break
    const child = parent[token]
    if (child !== null && typeof child === 'object' && !Array.isArray(child) && Object.keys(child).length === 0) {
      if (Array.isArray(parent) && typeof token !== 'number') break
      delete parent[token]
    } else {
      break
    }
  }
}

const VALUE_SECRET_PATTERNS = [
  /\bsk-[A-Za-z0-9_-]{16,}\b/,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
  /\bAIza[0-9A-Za-z_-]{30,}\b/,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}\b/i,
  /\b[a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:[^/\s@]+@[^/\s]+/i,
]

function shannonEntropy(text) {
  if (text.length === 0) return 0
  const counts = new Map()
  for (const char of text) counts.set(char, (counts.get(char) || 0) + 1)
  let entropy = 0
  for (const count of counts.values()) {
    const probability = count / text.length
    entropy -= probability * Math.log2(probability)
  }
  return entropy
}

function looksLikeHighEntropySecret(text) {
  if (text.length < 32 || text.length > 256) return false
  if (!/^[A-Za-z0-9+/=_-]+$/.test(text)) return false
  if (/^[0-9a-fA-F-]+$/.test(text)) return false
  if (!/[a-z]/.test(text) || !/[A-Z]/.test(text) || !/[0-9]/.test(text)) return false
  return shannonEntropy(text) >= 4.8
}

function looksLikeSecretValue(text) {
  if (typeof text !== 'string' || text.length < 8) return false
  return VALUE_SECRET_PATTERNS.some(pattern => pattern.test(text)) || looksLikeHighEntropySecret(text)
}

function findValueSecretPaths(value) {
  const paths = []
  function walk(current, path) {
    if (typeof current === 'string') {
      if (path !== '' && looksLikeSecretValue(current)) paths.push(path)
      return
    }
    if (current === null || typeof current !== 'object') return
    if (Array.isArray(current)) {
      current.forEach((item, index) => walk(item, `${path}[${index}]`))
      return
    }
    for (const [key, child] of Object.entries(current)) {
      walk(child, path ? `${path}.${key}` : key)
    }
  }
  walk(value, '')
  return paths
}

function findLocalOnlyPaths(value) {
  const paths = []
  const localOnlyPattern = /^regions\.[^.[\]]+\.pool\.(memberAccountIds|orderAccountIds)$/
  function walk(current, path) {
    if (current === null || typeof current !== 'object') return
    if (Array.isArray(current)) {
      current.forEach((item, index) => walk(item, `${path}[${index}]`))
      return
    }
    for (const [key, child] of Object.entries(current)) {
      const nextPath = path ? `${path}.${key}` : key
      if (localOnlyPattern.test(nextPath)) paths.push(nextPath)
      else walk(child, nextPath)
    }
  }
  walk(value, '')
  return paths
}

const BUILTIN_OMIT_PATTERN = /^regions\.[^.[\]]+\.lastCatalog$/
const MACHINE_LOCAL_KEY = /^(?:deviceId|machineId|installationId|workspaceId|hostname)$/i
const WINDOWS_LOCAL_PATH = /^(?:[A-Za-z]:[\\/]|\\\\[^\\]+\\)/
const POSIX_LOCAL_PATH = /^\/(?:home|Users|root|tmp|var|opt|etc|mnt|Volumes)\//
const LOCAL_URL = /^(?:https?|wss?|ftp):\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)(?::\d+)?(?:[\/?#]|$)/i
const LOCAL_FILE_URL = /^file:\/\//i

function findBuiltinOmittedPaths(value) {
  const paths = []
  function walk(current, path) {
    if (current === null || typeof current !== 'object') return
    if (Array.isArray(current)) {
      current.forEach((item, index) => walk(item, `${path}[${index}]`))
      return
    }
    for (const [key, child] of Object.entries(current)) {
      const nextPath = path ? `${path}.${key}` : key
      if (BUILTIN_OMIT_PATTERN.test(nextPath)) paths.push(nextPath)
      else walk(child, nextPath)
    }
  }
  walk(value, '')
  return paths
}

function findMachineLocalPaths(value) {
  const paths = []
  function walk(current, path) {
    if (current === null || typeof current !== 'object') return
    if (Array.isArray(current)) {
      current.forEach((item, index) => walk(item, `${path}[${index}]`))
      return
    }
    for (const [key, child] of Object.entries(current)) {
      const nextPath = path ? `${path}.${key}` : key
      const localKey = MACHINE_LOCAL_KEY.test(key)
      const localString = typeof child === 'string' && (
        WINDOWS_LOCAL_PATH.test(child)
        || POSIX_LOCAL_PATH.test(child)
        || LOCAL_URL.test(child)
        || LOCAL_FILE_URL.test(child)
      )
      if (localKey || localString) {
        paths.push(nextPath)
        continue
      }
      walk(child, nextPath)
    }
  }
  walk(value, '')
  return paths
}

function findOmittedPaths(value) {
  return [...new Set([...findBuiltinOmittedPaths(value), ...findMachineLocalPaths(value)])]
}

function diffConfig(current, next, limit = MAX_DIFF_ENTRIES) {
  const diffs = []
  let total = 0
  function compact(value) {
    let text
    try {
      text = JSON.stringify(value)
    } catch {
      return String(value)
    }
    if (text !== undefined && text.length > 4000) {
      return { __truncated: true, length: text.length, preview: `${text.slice(0, 3200)}…${text.slice(-600)}` }
    }
    return jsonClone(value)
  }
  function add(path, kind, before, after) {
    total += 1
    if (diffs.length >= limit) return
    const entry = { path: path || '(root)', kind }
    if (kind !== 'added') entry.before = compact(before)
    if (kind !== 'removed') entry.after = compact(after)
    diffs.push(entry)
  }
  function walk(before, after, path) {
    if (isDeepStrictEqual(before, after)) return
    if (isPlainObject(before) && isPlainObject(after)) {
      const keys = new Set([...Object.keys(before), ...Object.keys(after)])
      for (const key of keys) {
        const nextPath = path ? `${path}.${key}` : key
        if (!Object.hasOwn(before, key)) add(nextPath, 'added', undefined, after[key])
        else if (!Object.hasOwn(after, key)) add(nextPath, 'removed', before[key], undefined)
        else walk(before[key], after[key], nextPath)
      }
      return
    }
    add(path, 'changed', before, after)
  }
  walk(current, next, '')
  return { diffs, total, truncated: total > diffs.length }
}

function preflightConfig(schema, config) {
  if (schema === null || schema === undefined) return { checked: false, ok: true }
  try {
    if (typeof schema === 'function') {
      schema(jsonClone(config))
      return { checked: true, ok: true }
    }
    if (typeof schema.validate === 'function') {
      schema.validate(jsonClone(config))
      return { checked: true, ok: true }
    }
  } catch (error) {
    return { checked: true, ok: false, error: String(error?.message || error).slice(0, 500) }
  }
  return { checked: false, ok: true }
}

function normalizeRules(raw) {
  if (raw === undefined || raw === null) return { version: RULES_VERSION, plugins: {} }
  if (!isPlainObject(raw)) fail('BAD_REQUEST', 'Redaction rules must be an object')
  const source = raw.plugins === undefined || raw.plugins === null ? {} : raw.plugins
  if (!isPlainObject(source)) fail('BAD_REQUEST', 'Redaction rules plugins must be an object')
  const plugins = {}
  let total = 0
  for (const [plugin, value] of Object.entries(source)) {
    if (plugin === '' || plugin.length > 200 || plugin === '__proto__' || plugin === 'constructor' || plugin === 'prototype') {
      fail('BAD_REQUEST', 'Redaction rules contain an invalid plugin name')
    }
    if (!isPlainObject(value)) fail('BAD_REQUEST', `Redaction rules for "${plugin}" must be an object`)
    const normalized = {}
    for (const key of ['redact', 'keep']) {
      const list = value[key] === undefined || value[key] === null ? [] : value[key]
      if (!Array.isArray(list)) fail('BAD_REQUEST', `Redaction rules "${key}" for "${plugin}" must be an array`)
      const paths = []
      for (const path of list) {
        if (typeof path !== 'string' || parsePath(path) === null) {
          fail('BAD_REQUEST', `Redaction rules for "${plugin}" contain an invalid path`)
        }
        if (!paths.includes(path)) paths.push(path)
      }
      total += paths.length
      normalized[key] = paths
    }
    plugins[plugin] = normalized
  }
  if (total > MAX_RULE_PATHS) fail('BAD_REQUEST', `Redaction rules exceed ${MAX_RULE_PATHS} paths`)
  return { version: RULES_VERSION, plugins }
}

function normalizePresets(raw) {
  if (raw === undefined || raw === null) return { version: PRESETS_VERSION, presets: {} }
  if (!isPlainObject(raw)) fail('BAD_REQUEST', 'Export presets must be an object')
  const source = raw.presets === undefined || raw.presets === null ? {} : raw.presets
  if (!isPlainObject(source)) fail('BAD_REQUEST', 'Export presets must be a map')
  const names = Object.keys(source)
  if (names.length > MAX_PRESETS) fail('BAD_REQUEST', `Export presets exceed ${MAX_PRESETS} entries`)
  const presets = {}
  for (const rawName of names) {
    const name = String(rawName).trim()
    if (name === '' || name.length > 80 || name === '__proto__' || name === 'constructor' || name === 'prototype') {
      fail('BAD_REQUEST', 'Export preset names must be 1 to 80 characters')
    }
    const value = source[rawName]
    if (!isPlainObject(value)) fail('BAD_REQUEST', `Export preset "${name}" must be an object`)
    if (!Array.isArray(value.plugins)) fail('BAD_REQUEST', `Export preset "${name}" plugins must be an array`)
    const plugins = []
    for (const item of value.plugins) {
      const plugin = typeof item === 'string' ? item.trim() : ''
      if (plugin === '' || plugin.length > 200) fail('BAD_REQUEST', `Export preset "${name}" contains an invalid plugin name`)
      if (!plugins.includes(plugin)) plugins.push(plugin)
    }
    if (plugins.length > MAX_CONFIGS) fail('BAD_REQUEST', `Export preset "${name}" contains too many plugins`)
    presets[name] = { plugins }
  }
  return { version: PRESETS_VERSION, presets }
}

function schemaSecretPaths(schema, value) {
  const paths = []
  function walk(node, current, path) {
    if (!node || typeof node !== 'object') return
    if (node.meta && node.meta.role === 'secret') {
      if (path !== '') paths.push(path)
      return
    }
    switch (node.type) {
      case 'object':
        for (const [key, child] of Object.entries(node.dict || {})) {
          if (isForbiddenKey(key)) continue
          walk(child, current && typeof current === 'object' ? current[key] : undefined, path ? `${path}.${key}` : key)
        }
        break
      case 'dict':
        if (current && typeof current === 'object' && !Array.isArray(current)) {
          for (const [key, child] of Object.entries(current)) {
            if (isForbiddenKey(key)) continue
            walk(node.inner, child, path ? `${path}.${key}` : key)
          }
        }
        break
      case 'array':
        if (Array.isArray(current)) {
          current.forEach((item, index) => walk(node.inner, item, `${path}[${index}]`))
        }
        break
      case 'union':
      case 'intersect':
        for (const child of node.list || []) walk(child, current, path)
        break
      case 'transform':
        walk(node.inner, current, path)
        break
      default:
        break
    }
  }
  walk(schema, value, '')
  return [...new Set(paths)]
}

function redactConfig(value, options = {}) {
  const includeSensitive = options?.includeSensitive !== false
  const forcedPaths = new Set([...(options?.secretPaths || []), ...(options?.localOnlyPaths || []), ...(options?.extraRedactPaths || [])])
  const keepPaths = new Set(options?.keepPaths || [])
  const omittedPaths = new Set([
    ...(options?.omitPaths || []),
    ...findBuiltinOmittedPaths(value),
    ...findMachineLocalPaths(value),
  ])
  const valuePaths = new Set(includeSensitive ? findValueSecretPaths(value) : [])
  const localOnlyPattern = /^regions\.[^.[\]]+\.pool\.(memberAccountIds|orderAccountIds)$/
  const redactedPaths = []
  const omitted = []
  const seen = new Set()
  const seenOmitted = new Set()
  function addPath(path) {
    if (path === '' || seen.has(path)) return
    seen.add(path)
    redactedPaths.push(path)
  }
  function addOmitted(path) {
    if (path === '' || seenOmitted.has(path)) return
    seenOmitted.add(path)
    omitted.push(path)
    addPath(path)
  }
  function walk(current, path) {
    if (current === null || typeof current !== 'object') return current
    if (Array.isArray(current)) {
      const output = []
      current.forEach((item, index) => {
        const itemPath = `${path}[${index}]`
        const localOnly = forcedPaths.has(itemPath) || localOnlyPattern.test(itemPath)
        const omit = omittedPaths.has(itemPath)
        if (omit) {
          addOmitted(itemPath)
          return
        }
        if (localOnly) {
          addPath(itemPath)
          output.push(REDACTED_SENTINEL)
          return
        }
        if (includeSensitive && !keepPaths.has(itemPath) && valuePaths.has(itemPath)) {
          addPath(itemPath)
          output.push(REDACTED_SENTINEL)
          return
        }
        output.push(walk(item, itemPath))
      })
      return output
    }
    const output = {}
    for (const [key, child] of Object.entries(current)) {
      if (isForbiddenKey(key)) continue
      const nextPath = path ? `${path}.${key}` : key
      const localOnly = forcedPaths.has(nextPath) || localOnlyPattern.test(nextPath)
      const omit = omittedPaths.has(nextPath)
      const sensitive = includeSensitive && !keepPaths.has(nextPath) && (SENSITIVE_SEGMENTED.test(key) || SENSITIVE_CAMEL.test(key) || valuePaths.has(nextPath))
      if (omit) {
        addOmitted(nextPath)
      } else if (localOnly || sensitive) {
        assignOwn(output, key, REDACTED_SENTINEL)
        addPath(nextPath)
      } else {
        assignOwn(output, key, walk(child, nextPath))
      }
    }
    return output
  }
  const config = walk(value, '')
  return { config, redactedPaths, omittedPaths: omitted }
}

function mergeRedactedConfig(importedConfig, localConfig, redactedPaths) {
  const merged = jsonClone(importedConfig)
  const preservedSecrets = []
  const missingSecrets = []
  for (const path of redactedPaths) {
    const tokens = parsePath(path)
    if (tokens === null) fail('INVALID_CONFIG', `Invalid redacted path: ${path}`)
    if (pathExists(localConfig, tokens)) {
      writePath(merged, tokens, jsonClone(readPath(localConfig, tokens)))
      preservedSecrets.push(path)
    } else {
      deletePath(merged, tokens)
      missingSecrets.push(path)
    }
  }
  return { config: merged, preservedSecrets, missingSecrets }
}

/**
 * Derive the schema defaults for a Cordis configuration row. Only structured
 * schemas (schemastery-style `type` / `dict` / `inner` / `meta.default`) can be
 * inspected safely; opaque validator functions yield `known: false`, which
 * makes the export fall back to a full configuration row.
 */
function defaultTreeFromValue(value, depth = 0) {
  const result = { known: true, has: true, value: jsonClone(value) }
  if (depth < MAX_DEPTH && isPlainObject(value)) {
    const children = {}
    for (const [key, child] of Object.entries(value)) {
      if (isForbiddenKey(key)) continue
      assignOwn(children, key, defaultTreeFromValue(child, depth + 1))
    }
    result.children = children
  }
  return result
}

function schemaDefaultsOf(schema, depth = 0, active = new Set()) {
  const unknown = { known: false, has: false }
  if (depth > MAX_DEPTH) return unknown
  if (!schema || (typeof schema !== 'object' && typeof schema !== 'function')) return unknown
  if (active.has(schema)) return unknown
  active.add(schema)
  try {
    const type = typeof schema.type === 'string' ? schema.type : null
    const meta = schema.meta && typeof schema.meta === 'object' ? schema.meta : null
    const hasExplicit = meta !== null && meta.default !== undefined && meta.default !== null
    switch (type) {
      case 'object': {
        const dict = isPlainObject(schema.dict) ? schema.dict : null
        if (dict === null) {
          if (hasExplicit && isPlainObject(meta.default)) return { known: true, has: true, value: jsonClone(meta.default) }
          return { known: true, has: true, value: {} }
        }
        const value = hasExplicit && isPlainObject(meta.default) ? jsonClone(meta.default) : {}
        const children = {}
        for (const [key, child] of Object.entries(dict)) {
          if (isForbiddenKey(key)) continue
          const result = schemaDefaultsOf(child, depth + 1, active)
          assignOwn(children, key, result)
          if (result.known && result.has && !Object.hasOwn(value, key)) assignOwn(value, key, jsonClone(result.value))
        }
        return { known: true, has: true, value, children }
      }
      case 'dict':
        if (hasExplicit && isPlainObject(meta.default)) {
          const value = jsonClone(meta.default)
          const tree = defaultTreeFromValue(value)
          return { known: true, has: true, value, ...(tree.children ? { children: tree.children } : {}) }
        }
        return { known: true, has: true, value: {} }
      case 'array':
      case 'tuple':
        if (hasExplicit && Array.isArray(meta.default)) return { known: true, has: true, value: jsonClone(meta.default) }
        return { known: true, has: true, value: [] }
      case 'intersect': {
        const list = Array.isArray(schema.list) ? schema.list : []
        if (list.length === 0) return unknown
        // Schemastery resolves an empty intersect from the first member's default.
        const first = schemaDefaultsOf(list[0], depth + 1, active)
        if (!first.known || !first.has || first.value === undefined || first.value === null) return unknown
        const value = jsonClone(first.value)
        let children = first.children ? { ...first.children } : undefined
        for (let index = 1; index < list.length; index++) {
          const member = schemaDefaultsOf(list[index], depth + 1, active)
          if (!member.known || !member.has) continue
          if (isPlainObject(member.value) && isPlainObject(value)) {
            for (const [key, childValue] of Object.entries(member.value)) {
              if (isForbiddenKey(key)) continue
              if (!Object.hasOwn(value, key)) assignOwn(value, key, jsonClone(childValue))
            }
            if (member.children) {
              children = children || {}
              for (const [key, childNode] of Object.entries(member.children)) {
                if (isForbiddenKey(key)) continue
                if (!Object.hasOwn(children, key)) assignOwn(children, key, childNode)
              }
            }
          }
        }
        return { known: true, has: true, value, ...(children ? { children } : {}) }
      }
      case 'union':
      case 'transform':
      case 'lazy':
        if (hasExplicit) return { known: true, has: true, value: jsonClone(meta.default) }
        return unknown
      default:
        if (hasExplicit) return { known: true, has: true, value: jsonClone(meta.default) }
        return unknown
    }
  } catch {
    return unknown
  } finally {
    active.delete(schema)
  }
}

function mergeDefaultsWithInherited(defaults, inherited, depth = 0) {
  const base = isPlainObject(defaults) ? jsonClone(defaults) : {}
  if (!isPlainObject(inherited) || depth > MAX_DEPTH) return base
  for (const [key, child] of Object.entries(inherited)) {
    if (isForbiddenKey(key)) continue
    if (child === undefined) continue
    const existing = Object.hasOwn(base, key) ? base[key] : undefined
    if (isPlainObject(child) && isPlainObject(existing)) {
      assignOwn(base, key, mergeDefaultsWithInherited(existing, child, depth + 1))
      continue
    }
    try {
      assignOwn(base, key, jsonClone(child))
    } catch {}
  }
  return base
}

/**
 * Element-level arrays are compared by index only when indices are stable:
 * same length, or a positional primitive array whose length changes. Object or
 * array elements with a length change are index-unstable and stay a whole-value
 * override.
 */
function arraysAreIndexStable(base, full) {
  if (!Array.isArray(base) || !Array.isArray(full)) return false
  if (base.length === full.length) return true
  for (const item of base) if (item !== null && typeof item === 'object') return false
  for (const item of full) if (item !== null && typeof item === 'object') return false
  return true
}

function buildRecursiveDelta(full, base, depth = 0) {
  if (depth > MAX_DEPTH) return { kind: 'value', value: jsonClone(full) }
  if (isDeepStrictEqual(full, base)) return undefined
  if (isPlainObject(full) && isPlainObject(base)) {
    const changes = {}
    for (const key of Object.keys(full)) {
      if (isForbiddenKey(key)) continue
      if (!isDeltaNodeKey(key)) {
        assignOwn(changes, key, { kind: 'value', value: jsonClone(full[key]) })
        continue
      }
      if (!Object.hasOwn(base, key)) {
        assignOwn(changes, key, { kind: 'value', value: jsonClone(full[key]) })
        continue
      }
      const child = buildRecursiveDelta(full[key], base[key], depth + 1)
      if (child !== undefined) assignOwn(changes, key, child)
    }
    return Object.keys(changes).length > 0 ? { kind: 'object', changes } : undefined
  }
  if (Array.isArray(full) && Array.isArray(base)) {
    if (!arraysAreIndexStable(base, full)) return { kind: 'value', value: jsonClone(full) }
    const indices = {}
    for (let index = 0; index < full.length; index++) {
      if (index >= base.length) {
        indices[String(index)] = { kind: 'value', value: jsonClone(full[index]) }
        continue
      }
      const child = buildRecursiveDelta(full[index], base[index], depth + 1)
      if (child !== undefined) indices[String(index)] = child
    }
    return { kind: 'array', baseLength: base.length, length: full.length, indices }
  }
  return { kind: 'value', value: jsonClone(full) }
}

function collectNodeOverridePaths(node, path, output, depth = 0) {
  if (depth > MAX_DEPTH || !node) return
  if (node.kind === 'value') {
    output.push(path)
    return
  }
  if (node.kind === 'object') {
    for (const [key, child] of Object.entries(node.changes || {})) {
      collectNodeOverridePaths(child, path ? `${path}.${key}` : key, output, depth + 1)
    }
    return
  }
  if (node.kind === 'array') {
    for (const [index, child] of Object.entries(node.indices || {})) {
      collectNodeOverridePaths(child, `${path}[${index}]`, output, depth + 1)
    }
  }
}

function splitDeltaObject(changes, path, configOut, arrayDeltas, overridePaths, depth = 0) {
  if (depth > MAX_DEPTH) return
  for (const [key, child] of Object.entries(changes || {})) {
    if (isForbiddenKey(key)) continue
    const childPath = path ? `${path}.${key}` : key
    if (child.kind === 'object') {
      const nested = {}
      splitDeltaObject(child.changes, childPath, nested, arrayDeltas, overridePaths, depth + 1)
      if (Object.keys(nested).length > 0) assignOwn(configOut, key, nested)
    } else if (child.kind === 'array') {
      assignOwn(arrayDeltas, childPath, child)
      collectNodeOverridePaths(child, childPath, overridePaths)
    } else if (child.kind === 'value') {
      assignOwn(configOut, key, jsonClone(child.value))
      overridePaths.push(childPath)
    }
  }
}

function collectResetCandidates(full, tree, path, output, depth = 0) {
  if (depth > MAX_DEPTH || !tree || !tree.known || !tree.has) return
  if (tree.children !== undefined && isPlainObject(full)) {
    for (const [key, child] of Object.entries(full)) {
      if (!Object.hasOwn(tree.children, key)) continue
      collectResetCandidates(child, tree.children[key], path ? `${path}.${key}` : key, output, depth + 1)
    }
    return
  }
  if (path !== '' && isDeepStrictEqual(full, tree.value)) output.push(path)
}

function tokensAreRelated(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right) || left.length === 0 || right.length === 0) return false
  const length = Math.min(left.length, right.length)
  for (let index = 0; index < length; index++) {
    if (left[index] !== right[index]) return false
  }
  return true
}

function tokensStartWith(tokens, prefix) {
  if (!Array.isArray(tokens) || !Array.isArray(prefix) || prefix.length > tokens.length) return false
  for (let index = 0; index < prefix.length; index++) {
    if (tokens[index] !== prefix[index]) return false
  }
  return true
}

function pathIsWithin(childPath, ancestorPath) {
  const child = parsePath(childPath)
  const ancestor = parsePath(ancestorPath)
  if (child === null || ancestor === null || ancestor.length > child.length) return false
  return tokensStartWith(child, ancestor)
}

function pathsAreRelated(leftPath, rightPath) {
  const left = parsePath(leftPath)
  const right = parsePath(rightPath)
  if (left === null || right === null) return true
  return tokensAreRelated(left, right)
}

function isProtectedByPaths(path, protectedPaths) {
  const tokens = parsePath(path)
  if (tokens === null) return true
  for (const candidate of protectedPaths || []) {
    const other = parsePath(candidate)
    if (other !== null && tokensAreRelated(tokens, other)) return true
  }
  return false
}

function applyDeltaRedaction(config, redactedPaths, omittedPaths) {
  const output = jsonClone(config)
  const omittedSet = new Set(omittedPaths)
  for (const path of omittedPaths) {
    const tokens = parsePath(path)
    if (tokens !== null) deletePath(output, tokens)
  }
  for (const path of redactedPaths) {
    if (omittedSet.has(path)) continue
    const tokens = parsePath(path)
    if (tokens === null) continue
    if (pathExists(output, tokens)) writePath(output, tokens, REDACTED_SENTINEL)
  }
  return output
}

function sanitizeDeltaValue(value, absolutePath, redactedPaths, omittedPaths) {
  const absolute = parsePath(absolutePath)
  if (absolute === null) return jsonClone(value)
  const output = jsonClone(value)
  const omittedSet = new Set(omittedPaths)
  for (const path of omittedPaths) {
    const tokens = parsePath(path)
    if (tokens === null || tokens.length <= absolute.length || !tokensStartWith(tokens, absolute)) continue
    deletePath(output, tokens.slice(absolute.length))
  }
  for (const path of redactedPaths) {
    if (omittedSet.has(path)) continue
    const tokens = parsePath(path)
    if (tokens === null || tokens.length <= absolute.length || !tokensStartWith(tokens, absolute)) continue
    const relative = tokens.slice(absolute.length)
    if (pathExists(output, relative)) writePath(output, relative, REDACTED_SENTINEL)
  }
  return output
}

function sanitizeDeltaNode(node, path, redactedPaths, omittedPaths, depth = 0) {
  if (depth > MAX_DEPTH || !node) return null
  if (omittedPaths.some(protectedPath => pathIsWithin(path, protectedPath))) return null
  if (redactedPaths.some(protectedPath => pathIsWithin(path, protectedPath))) return { kind: 'value', value: REDACTED_SENTINEL }
  if (node.kind === 'value') {
    return { kind: 'value', value: sanitizeDeltaValue(node.value, path, redactedPaths, omittedPaths) }
  }
  if (node.kind === 'object') {
    const changes = {}
    for (const [key, child] of Object.entries(node.changes || {})) {
      const clean = sanitizeDeltaNode(child, path ? `${path}.${key}` : key, redactedPaths, omittedPaths, depth + 1)
      if (clean !== null) changes[key] = clean
    }
    return Object.keys(changes).length > 0 ? { kind: 'object', changes } : null
  }
  if (node.kind === 'array') {
    const indices = {}
    for (const [index, child] of Object.entries(node.indices || {})) {
      const clean = sanitizeDeltaNode(child, `${path}[${index}]`, redactedPaths, omittedPaths, depth + 1)
      if (clean !== null) indices[index] = clean
    }
    return { kind: 'array', baseLength: node.baseLength, length: node.length, indices }
  }
  return null
}

/**
 * Produce the field-minimal delta for one Cordis row. Returns null when the
 * schema cannot yield defaults, in which case the caller exports the row in
 * full. Paths whose effective value equals the schema default are omitted from
 * `config` and recorded in `removedPaths` so that importing can reset the local
 * override explicitly instead of guessing from the absence of a key.
 */
function deriveDeltaConfig(fullConfig, schema, inherited, redactedPaths, omittedPaths) {
  const defaults = schemaDefaultsOf(schema)
  if (!defaults.known || !defaults.has || !isPlainObject(defaults.value)) return null
  let baseline
  try {
    baseline = mergeDefaultsWithInherited(defaults.value, inherited)
  } catch {
    return null
  }
  let rootNode
  try {
    rootNode = buildRecursiveDelta(fullConfig, baseline)
  } catch {
    return null
  }
  if (rootNode !== undefined && rootNode.kind !== 'object') return null
  const overrides = {}
  const rawArrayDeltas = {}
  const overridePaths = []
  if (rootNode !== undefined) splitDeltaObject(rootNode.changes, '', overrides, rawArrayDeltas, overridePaths)
  const arrayDeltas = {}
  for (const [path, node] of Object.entries(rawArrayDeltas)) {
    const clean = sanitizeDeltaNode(node, path, redactedPaths, omittedPaths)
    if (clean === null || clean.kind !== 'array') continue
    if (Object.keys(clean.indices).length === 0 && clean.length === clean.baseLength) continue
    arrayDeltas[path] = clean
  }
  const resetCandidates = []
  try {
    collectResetCandidates(fullConfig, defaults, '', resetCandidates)
  } catch {
    // A reset list is optional metadata; failing to compute it must not drop overrides.
  }
  const protectedPaths = [...redactedPaths, ...omittedPaths]
  const removedPaths = []
  for (const path of resetCandidates) {
    const tokens = parsePath(path)
    if (tokens === null || typeof tokens[tokens.length - 1] === 'number') continue
    if (isProtectedByPaths(path, protectedPaths)) continue
    if (overridePaths.some(other => pathsAreRelated(path, other))) continue
    if (!removedPaths.includes(path)) removedPaths.push(path)
  }
  return { config: applyDeltaRedaction(overrides, redactedPaths, omittedPaths), arrayDeltas, removedPaths }
}

function mergeDeltaInto(target, delta, depth = 0) {
  if (!isPlainObject(delta) || depth > MAX_DEPTH) return target
  for (const [key, value] of Object.entries(delta)) {
    if (isForbiddenKey(key)) fail('INVALID_CONFIG', 'Configuration contains a forbidden key')
    const existing = Object.hasOwn(target, key) ? target[key] : undefined
    if (isPlainObject(value) && isPlainObject(existing) && depth < MAX_DEPTH) {
      mergeDeltaInto(existing, value, depth + 1)
    } else {
      assignOwn(target, key, jsonClone(value))
    }
  }
  return target
}

function applyDeltaNode(current, node, depth = 0) {
  if (depth > MAX_DEPTH || !node || typeof node !== 'object') return { ok: false, value: current }
  if (node.kind === 'value') {
    if (containsForbiddenKey(node.value)) return { ok: false, value: current }
    return { ok: true, value: jsonClone(node.value) }
  }
  if (node.kind === 'object') {
    if (!isPlainObject(current)) return { ok: false, value: current }
    const output = jsonClone(current)
    for (const [key, child] of Object.entries(node.changes || {})) {
      if (isForbiddenKey(key)) return { ok: false, value: current }
      const existing = Object.hasOwn(output, key) ? output[key] : undefined
      const result = applyDeltaNode(existing, child, depth + 1)
      if (!result.ok) return { ok: false, value: current }
      assignOwn(output, key, result.value)
    }
    return { ok: true, value: output }
  }
  if (node.kind === 'array') {
    if (!Array.isArray(current) || current.length !== node.baseLength) return { ok: false, value: current }
    const output = jsonClone(current)
    const indices = Object.keys(node.indices || {}).map(Number).filter(index => Number.isInteger(index) && index >= 0).sort((left, right) => left - right)
    for (const index of indices) {
      if (index >= node.length || index > output.length) return { ok: false, value: current }
      const child = node.indices[String(index)]
      if (index === output.length) {
        if (!child || child.kind !== 'value') return { ok: false, value: current }
        output.push(jsonClone(child.value))
      } else {
        const result = applyDeltaNode(output[index], child, depth + 1)
        if (!result.ok) return { ok: false, value: current }
        output[index] = result.value
      }
    }
    if (node.length !== node.baseLength) {
      if (output.length < node.length) return { ok: false, value: current }
      output.length = node.length
    }
    return { ok: true, value: output }
  }
  return { ok: false, value: current }
}

function applyArrayDeltasInto(merged, arrayDeltas) {
  const skipped = []
  for (const [path, node] of Object.entries(arrayDeltas || {})) {
    const tokens = parsePath(path)
    if (tokens === null) {
      skipped.push({ path, reason: 'invalid-path' })
      continue
    }
    let current = readPath(merged, tokens)
    if (current === undefined && node && node.kind === 'array' && node.baseLength === 0) current = []
    const result = applyDeltaNode(current, node)
    if (!result.ok) {
      const reason = current === undefined
        ? 'missing-local-array'
        : Array.isArray(current) ? 'incompatible-array-structure' : 'local-type-mismatch'
      skipped.push({ path, reason })
      continue
    }
    writePath(merged, tokens, result.value)
  }
  return skipped
}

function pathSupport(root, tokens) {
  let node = root
  for (const token of tokens) {
    if (node === null || typeof node !== 'object') return 'unsupported'
    if (Array.isArray(node)) {
      if (typeof token !== 'number') return 'unsupported'
      if (token >= node.length) return 'missing'
      node = node[token]
    } else {
      if (typeof token === 'number') return 'unsupported'
      if (!Object.hasOwn(node, token)) return 'missing'
      node = node[token]
    }
  }
  return 'exists'
}

/**
 * Merge a delta configuration into the local effective full configuration.
 * Keys absent from the delta stay untouched; array deltas are applied only on
 * compatible local arrays; only explicit `removedPaths` delete local overrides.
 * Redacted/omitted/local-protected paths are never removed and keep their local
 * values. Missing or unsupported removed paths are ignored and reported.
 */
function mergeDeltaRedactedConfig(deltaConfig, localConfig, removedPaths, redactedPaths, extraProtectedPaths = [], arrayDeltas = {}) {
  const local = isPlainObject(localConfig) ? jsonClone(localConfig) : {}
  const merged = mergeDeltaInto(jsonClone(local), deltaConfig)
  const skippedArrayDeltas = applyArrayDeltasInto(merged, arrayDeltas)
  const protectedPaths = [...redactedPaths, ...extraProtectedPaths]
  const appliedRemovedPaths = []
  const missingRemovedPaths = []
  const unsupportedRemovedPaths = []
  const skippedRemovedPaths = []
  for (const path of removedPaths || []) {
    const tokens = parsePath(path)
    if (tokens === null) {
      unsupportedRemovedPaths.push(path)
      continue
    }
    if (isProtectedByPaths(path, protectedPaths)) {
      skippedRemovedPaths.push(path)
      continue
    }
    if (typeof tokens[tokens.length - 1] === 'number') {
      unsupportedRemovedPaths.push(path)
      continue
    }
    const support = pathSupport(merged, tokens)
    if (support === 'missing') {
      missingRemovedPaths.push(path)
      continue
    }
    if (support !== 'exists') {
      unsupportedRemovedPaths.push(path)
      continue
    }
    deletePath(merged, tokens)
    appliedRemovedPaths.push(path)
  }
  const restored = mergeRedactedConfig(merged, local, redactedPaths)
  return {
    ...restored,
    appliedRemovedPaths,
    missingRemovedPaths,
    unsupportedRemovedPaths,
    skippedRemovedPaths,
    skippedArrayDeltas,
  }
}

function fullFallbackReason(source, hasSchema) {
  if (source !== 'config') {
    const code = `source-${source}`
    const messages = {
      'source-cost-meter': 'Cost-meter rows use their own storage and are always exported in full.',
      'source-tweakeroo-file': 'tweakeroo.json rows use their own file storage and are always exported in full.',
      'source-localStorage': 'Browser localStorage rows use their own storage and are always exported in full.',
      'source-adapter': 'Extension adapter rows use their own read/write interface and are always exported in full.',
    }
    return { code, message: messages[code] || 'This row uses its own storage and is always exported in full.' }
  }
  if (!hasSchema) {
    return { code: 'schema-missing', message: 'The configuration row has no readable schema, so its defaults cannot be derived.' }
  }
  return { code: 'schema-underivable', message: 'The schema does not expose structured defaults, so its defaults cannot be derived.' }
}

function previewSummary(items) {
  const summary = { total: items.length, ready: 0, unchanged: 0, missing: 0, ambiguous: 0, blocked: 0, invalid: 0 }
  for (const item of items) {
    if (Object.hasOwn(summary, item.status)) summary[item.status] += 1
  }
  return summary
}

function importSummary(results) {
  const summary = {
    total: results.length,
    imported: 0,
    unchanged: 0,
    failed: 0,
    missing: 0,
    ambiguous: 0,
    blocked: 0,
    notSelected: 0,
  }
  for (const item of results) {
    const key = item.status === 'not_selected' ? 'notSelected' : item.status
    if (Object.hasOwn(summary, key)) summary[key] += 1
  }
  return summary
}

function normalizeAdapterPaths(value, label) {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw new Error(`${label} must be an array of paths`)
  const paths = []
  for (const path of value) {
    if (typeof path !== 'string' || parsePath(path) === null) throw new Error(`${label} contains an invalid path`)
    if (!paths.includes(path)) paths.push(path)
  }
  return paths
}

/**
 * Registry exposed as the `configShareAdapters` Host service. Other plugins can
 * register an adapter to declare secret/local-only paths or add their own
 * read/write settings storage.
 */
export function createAdapterRegistry() {
  const adapters = new Map()
  return {
    register(adapter) {
      if (!isPlainObject(adapter)) throw new Error('Adapter must be an object')
      const id = typeof adapter.id === 'string' ? adapter.id.trim() : ''
      const plugin = typeof adapter.plugin === 'string' ? adapter.plugin.trim() : ''
      if (id === '' || id.length > 120) throw new Error('Adapter id must be a non-empty string of at most 120 characters')
      if (plugin === '' || plugin.length > 200) throw new Error('Adapter plugin must be a package name')
      if (adapters.has(id)) throw new Error(`Adapter "${id}" is already registered`)
      const read = adapter.read
      const write = adapter.write
      if (read !== undefined && typeof read !== 'function') throw new Error('Adapter read must be a function')
      if (write !== undefined && typeof write !== 'function') throw new Error('Adapter write must be a function')
      if (typeof read === 'function' && typeof write !== 'function') throw new Error('An adapter with read() must also provide write()')
      if (typeof write === 'function' && typeof read !== 'function') throw new Error('An adapter with write() must also provide read()')
      const normalized = {
        id,
        plugin,
        title: typeof adapter.title === 'string' && adapter.title.trim() !== '' ? adapter.title.trim().slice(0, 200) : id,
        secretPaths: normalizeAdapterPaths(adapter.secretPaths, 'secretPaths'),
        localOnlyPaths: normalizeAdapterPaths(adapter.localOnlyPaths, 'localOnlyPaths'),
        omitPaths: normalizeAdapterPaths(adapter.omitPaths, 'omitPaths'),
        requiresRestart: adapter.requiresRestart === true,
        ...(typeof read === 'function' ? { read, write } : {}),
      }
      adapters.set(id, normalized)
      return () => {
        if (adapters.get(id) === normalized) adapters.delete(id)
      }
    },
    list() {
      return [...adapters.values()]
    },
    forPlugin(plugin) {
      return [...adapters.values()].filter(adapter => adapter.plugin === plugin)
    },
    get(id) {
      return adapters.get(id)
    },
  }
}

/**
 * Build the service used by both the HTTP route and direct tests.
 */
export function createConfigShare(options) {
  const {
    editor,
    pluginManager,
    costMeter = null,
    tweakerooPath = defaultTweakerooPath(),
    adapterRegistry = null,
    hostCtx = null,
    runtimeVersion = null,
    profile = null,
    profileDir = null,
    installTimes = null,
    homeDir = dshHome(),
    now = () => Date.now(),
    log = () => {},
    infoCacheMs = 2000,
    packageCacheMs = 5000,
    costMeterCacheMs = 2000,
    backupKeepCount = DEFAULT_BACKUP_KEEP,
    backupMaxBytes = DEFAULT_BACKUP_MAX_BYTES,
  } = options ?? {}
  if (!editor || typeof editor.configuration !== 'function' || typeof editor.editRow !== 'function') {
    throw new Error('configEditor service is unavailable')
  }
  const backupKeepLimit = Math.max(1, Math.min(1000, Number.isFinite(Number(backupKeepCount)) ? Math.floor(Number(backupKeepCount)) : DEFAULT_BACKUP_KEEP))
  const backupByteLimit = Math.max(1024, Number.isFinite(Number(backupMaxBytes)) ? Math.floor(Number(backupMaxBytes)) : DEFAULT_BACKUP_MAX_BYTES)

  let importing = false
  let infoCache = { at: -Infinity, value: [] }
  const packageCache = new Map()
  let costMeterCache = { at: -Infinity, value: null }

  async function pluginInfos() {
    if (!pluginManager || typeof pluginManager.listPlugins !== 'function') return []
    if (now() - infoCache.at < infoCacheMs) return infoCache.value
    try {
      const list = await pluginManager.listPlugins()
      infoCache = { at: now(), value: Array.isArray(list) ? list : [] }
    } catch (error) {
      log(`plugin metadata unavailable: ${error?.message || error}`)
      infoCache = { at: now(), value: [] }
    }
    return infoCache.value
  }

  function rawRows() {
    const rows = editor.configuration()
    return rows.map(({ entry, inserted, inherited: rawInherited }) => {
      const config = effectiveConfigOf(entry)
      const schema = entry?.fiber?.runtime?.Config
      let inherited = null
      if (isPlainObject(rawInherited)) {
        try {
          inherited = jsonClone(normalizeVolatile(unwrapVolatile(rawInherited)))
        } catch {
          inherited = null
        }
      }
      return {
        entry,
        entryId: entry?.id ?? entry?.options?.id ?? null,
        id: String(entry?.options?.id ?? ''),
        name: String(entry?.options?.name ?? ''),
        config,
        schema,
        inherited,
        source: 'config',
        secretPaths: schema ? schemaSecretPaths(schema, config) : [],
        localOnlyPaths: [],
        omittedPaths: [],
        inserted: Boolean(inserted),
      }
    })
  }

  function installedAtFor(bundleName) {
    if (installTimes !== null && installTimes !== undefined) {
      let value
      if (installTimes instanceof Map) value = installTimes.get(bundleName)
      else if (typeof installTimes === 'object' && Object.hasOwn(installTimes, bundleName)) value = installTimes[bundleName]
      if (value === null) return null
      if (value !== undefined) {
        const date = new Date(value)
        return Number.isNaN(date.getTime()) ? null : date.toISOString()
      }
    }
    return installedAtFromDirectory(profileDir, bundleName)
  }

  function readPluginPackage(pluginName) {
    if (typeof pluginName !== 'string' || pluginName === '' || !profileDir) return null
    if (packageCacheMs > 0) {
      const cached = packageCache.get(pluginName)
      if (cached !== undefined && now() - cached.at < packageCacheMs) return cached.value
    }
    let parsed = null
    try {
      const file = join(profileDir, 'node_modules', ...pluginName.split('/'), 'package.json')
      const raw = JSON.parse(readFileSync(file, 'utf8'))
      parsed = isPlainObject(raw) ? raw : null
    } catch {
      parsed = null
    }
    if (packageCacheMs > 0) packageCache.set(pluginName, { at: now(), value: parsed })
    return parsed
  }

  function pluginPackageInfo(pluginName) {
    const pkg = readPluginPackage(pluginName)
    const repository = normalizePluginRepository(pkg?.repository) || normalizePluginRepository(pkg?.homepage)
    const isPrivate = pkg?.private === true
    return {
      packageFound: pkg !== null,
      version: cleanPluginText(pkg?.version, 80),
      repository,
      isPrivate,
      hasPublicSource: !isPrivate && repository !== null,
    }
  }

  async function visibleInstalledBundles() {
    if (!pluginManager || typeof pluginManager.listBundles !== 'function') {
      fail('PLUGIN_MANAGER_UNAVAILABLE', 'Plugin manager service is unavailable', 503)
    }
    let bundles
    try {
      bundles = await pluginManager.listBundles()
    } catch (error) {
      fail('PLUGIN_MANAGER_UNAVAILABLE', `Could not list installed plugins: ${error?.message || error}`, 503)
    }
    if (!Array.isArray(bundles)) fail('PLUGIN_MANAGER_UNAVAILABLE', 'Plugin manager returned an invalid plugin list', 503)
    return bundles
      .filter(bundle => bundle && bundle.installed === true && bundle.official !== true)
      .sort((left, right) => shortPluginName(left.name).localeCompare(shortPluginName(right.name)))
  }

  function describeRow(row, title) {
    const isObject = isPlainObject(row.config)
    let analysis = { sensitive: [], dynamic: false, nonJson: !isObject, nonJsonPaths: isObject ? [] : ['(root)'] }
    if (isObject) {
      try {
        analysis = analyzeConfig(row.config)
      } catch {
        analysis = { sensitive: [], dynamic: false, nonJson: true, nonJsonPaths: [] }
      }
    }
    const config = analysis.nonJson ? null : jsonClone(row.config)
    const size = config === null ? 0 : Buffer.byteLength(JSON.stringify(config))
    const fieldCount = isObject ? Object.keys(row.config).length : 0
    const valueSecrets = isObject ? findValueSecretPaths(row.config) : []
    const localOnlyPaths = [...new Set([...(row.localOnlyPaths || []), ...(isObject ? findLocalOnlyPaths(row.config) : [])])]
    const omittedPaths = [...new Set([...(row.omittedPaths || []), ...(isObject ? findOmittedPaths(row.config) : [])])]
    const secretPaths = [...new Set(row.secretPaths || [])]
    const autoSensitive = [...new Set([...(analysis.sensitive || []), ...valueSecrets])].filter(path => !secretPaths.includes(path) && !localOnlyPaths.includes(path) && !omittedPaths.includes(path))
    const sensitive = [...new Set([...autoSensitive, ...secretPaths, ...localOnlyPaths])]
    const forcedPaths = [...new Set([...secretPaths, ...localOnlyPaths])]
    return {
      id: row.id,
      name: row.name,
      title: row.title || title || row.id,
      source: row.source || 'config',
      ...(row.adapterId ? { adapterId: row.adapterId } : {}),
      config,
      empty: fieldCount === 0,
      fieldCount,
      size,
      sensitive,
      autoSensitive,
      forcedPaths,
      secretPaths,
      localOnlyPaths,
      omittedPaths,
      hasSensitive: sensitive.length > 0,
      dynamic: analysis.dynamic,
      nonJson: analysis.nonJson,
      nonJsonPaths: analysis.nonJsonPaths || [],
      exportable: !analysis.nonJson,
      inserted: row.inserted,
    }
  }

  async function readCostMeterConfig(options = {}) {
    if (!costMeter || typeof costMeter.getState !== 'function') return null
    if (!options.fresh && costMeterCacheMs > 0 && now() - costMeterCache.at < costMeterCacheMs) return costMeterCache.value
    try {
      const state = await costMeter.getState()
      const value = isPlainObject(state?.config) ? state.config : null
      costMeterCache = { at: now(), value }
      return value
    } catch {
      return null
    }
  }

  function rulesPath() {
    return join(homeDir, 'storages', 'config-share', 'redaction-rules.json')
  }

  function getRules() {
    try {
      const raw = JSON.parse(readFileSync(rulesPath(), 'utf8'))
      return normalizeRules(raw)
    } catch (error) {
      if (error?.code !== 'ENOENT') log(`redaction rules could not be read: ${error?.message || error}`)
      return { version: RULES_VERSION, plugins: {} }
    }
  }

  function saveRules(raw) {
    const rules = normalizeRules(raw)
    const path = rulesPath()
    try {
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
      const temporary = `${path}.tmp-${process.pid}-${Date.now()}`
      writeFileSync(temporary, `${JSON.stringify(rules, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
      renameSync(temporary, path)
    } catch (error) {
      fail('RULES_FAILED', `Could not save redaction rules: ${error?.message || error}`, 500)
    }
    return rules
  }

  function presetsPath() {
    return join(homeDir, 'storages', 'config-share', 'export-presets.json')
  }

  function getPresets() {
    try {
      return normalizePresets(JSON.parse(readFileSync(presetsPath(), 'utf8')))
    } catch (error) {
      if (error?.code !== 'ENOENT') log(`export presets could not be read: ${error?.message || error}`)
      return { version: PRESETS_VERSION, presets: {} }
    }
  }

  function savePresets(raw) {
    const presets = normalizePresets(raw)
    const path = presetsPath()
    try {
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
      const temporary = `${path}.tmp-${process.pid}-${Date.now()}`
      writeFileSync(temporary, `${JSON.stringify(presets, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
      renameSync(temporary, path)
    } catch (error) {
      fail('PRESETS_FAILED', `Could not save export presets: ${error?.message || error}`, 500)
    }
    return presets
  }

  function backupDirectory() {
    return join(homeDir, 'storages', 'config-share', 'backups')
  }

  function backupEntries() {
    const directory = backupDirectory()
    let names
    try {
      names = readdirSync(directory)
    } catch (error) {
      if (error?.code === 'ENOENT') return []
      throw error
    }
    const entries = []
    for (const filename of names) {
      if (!/^import-backup-[A-Za-z0-9._-]+\.dsh-config\.json$/.test(filename)) continue
      try {
        const path = join(directory, filename)
        const stats = statSync(path)
        if (!stats.isFile()) continue
        entries.push({ filename, path, size: stats.size, modifiedAt: stats.mtime.toISOString(), mtimeMs: stats.mtimeMs })
      } catch (error) {
        log(`backup ${filename} could not be inspected: ${error?.message || error}`)
      }
    }
    entries.sort((left, right) => right.mtimeMs - left.mtimeMs || right.filename.localeCompare(left.filename))
    return entries
  }

  function pruneBackups(keepFilename) {
    let entries
    try {
      entries = backupEntries()
    } catch (error) {
      log(`backup cleanup skipped: ${error?.message || error}`)
      return []
    }
    let kept = 0
    let keptBytes = 0
    const removed = []
    for (const entry of entries) {
      const mustKeep = entry.filename === keepFilename || kept === 0
      const withinCount = kept < backupKeepLimit
      const withinBytes = keptBytes + entry.size <= backupByteLimit
      if (mustKeep || (withinCount && withinBytes)) {
        kept += 1
        keptBytes += entry.size
      } else {
        try {
          unlinkSync(entry.path)
          removed.push(entry.filename)
        } catch (error) {
          log(`backup ${entry.filename} could not be pruned: ${error?.message || error}`)
        }
      }
    }
    return removed
  }

  function listBackups() {
    const backups = []
    const invalid = []
    let totalSize = 0
    for (const entry of backupEntries()) {
      totalSize += entry.size
      try {
        const text = readFileSync(entry.path, 'utf8')
        const document = parseShareText(text)
        const pluginMap = new Map()
        for (const item of document.configs) {
          const name = item.bundle?.name || item.name
          let plugin = pluginMap.get(name)
          if (plugin === undefined) {
            plugin = { name, title: item.bundle?.title || item.title || name, version: item.bundle?.version || null, rowCount: 0 }
            pluginMap.set(name, plugin)
          }
          plugin.rowCount += 1
        }
        backups.push({
          filename: entry.filename,
          size: entry.size,
          modifiedAt: entry.modifiedAt,
          exportedAt: document.exportedAt,
          dshVersion: document.dshVersion,
          profile: document.source?.profile ?? null,
          configCount: document.configs.length,
          plugins: [...pluginMap.values()],
        })
      } catch (error) {
        invalid.push({ filename: entry.filename, size: entry.size, modifiedAt: entry.modifiedAt, error: String(error?.message || error) })
      }
    }
    return {
      ok: true,
      backups,
      invalid,
      totalSize,
      policy: { keepCount: backupKeepLimit, maxBytes: backupByteLimit },
    }
  }

  function readBackup(filename) {
    if (typeof filename !== 'string' || !/^import-backup-[A-Za-z0-9._-]+\.dsh-config\.json$/.test(filename)) {
      fail('BAD_REQUEST', 'Invalid backup filename')
    }
    const path = join(backupDirectory(), filename)
    let text
    try {
      text = readFileSync(path, 'utf8')
    } catch (error) {
      if (error?.code === 'ENOENT') fail('NOT_FOUND', 'Backup file not found', 404)
      fail('BACKUP_FAILED', `Could not read backup: ${error?.message || error}`, 500)
    }
    return { ok: true, filename, text, size: Buffer.byteLength(text) }
  }

  async function buildCatalog(localSettings = null) {
    const bundles = await visibleInstalledBundles()
    const infos = await pluginInfos()
    const rows = rawRows()
    const rawById = new Map(rows.map(row => [row.id, row]))
    const rawByEntryId = new Map(rows.filter(row => row.entryId !== null).map(row => [row.entryId, row]))
    const meterConfig = await readCostMeterConfig()
    const tweakerooConfig = readTweakerooConfig(tweakerooPath)
    const adapters = adapterRegistry?.list?.() ?? []

    const plugins = await Promise.all(bundles.map(async (bundle) => {
      const meta = bundleSummary(bundle)
      const packageInfo = pluginPackageInfo(bundle.name)
      const rawForBundle = []
      const adapterErrors = []
      const addExtra = (raw) => {
        if (rawForBundle.some(row => row.id === raw.id)) return
        rawForBundle.push(raw)
        rawById.set(raw.id, raw)
      }
      for (const bundleRow of Array.isArray(bundle.rows) ? bundle.rows : []) {
        const raw = (bundleRow.rowId && rawById.get(bundleRow.rowId)) || (bundleRow.entryId && rawByEntryId.get(bundleRow.entryId)) || null
        if (raw === null || rawForBundle.some(row => row.id === raw.id)) continue
        rawForBundle.push(raw)
      }
      if (bundle.name === 'dsh-cost-meter' && isPlainObject(meterConfig) && Object.keys(meterConfig).length > 0) {
        addExtra({ id: COST_METER_ROW_ID, name: 'dsh-cost-meter', title: '费用计量设置', config: meterConfig, source: 'cost-meter', entry: null, entryId: null, inserted: false })
      }
      if (bundle.name === 'dsh-tweakeroo' && isPlainObject(tweakerooConfig) && Object.keys(tweakerooConfig).length > 0) {
        addExtra({ id: TWEAKEROO_ROW_ID, name: 'dsh-tweakeroo', title: '更多设置', config: tweakerooConfig, source: 'tweakeroo-file', entry: null, entryId: null, inserted: false })
      }
      if (bundle.name === 'dsh-session-manager') {
        const local = isPlainObject(localSettings) && isPlainObject(localSettings[SESSION_MANAGER_LOCAL_ID])
          ? localSettings[SESSION_MANAGER_LOCAL_ID]
          : {}
        addExtra({ id: SESSION_MANAGER_LOCAL_ID, name: 'dsh-session-manager', title: '界面设置', config: local, source: 'localStorage', entry: null, entryId: null, inserted: false })
      }
      if (bundle.name === 'dsh-notify-me') {
        const local = isPlainObject(localSettings) && isPlainObject(localSettings[NOTIFY_ME_LOCAL_ID])
          ? localSettings[NOTIFY_ME_LOCAL_ID]
          : {}
        addExtra({ id: NOTIFY_ME_LOCAL_ID, name: 'dsh-notify-me', title: '通知偏好', config: local, source: 'localStorage', entry: null, entryId: null, inserted: false })
      }
      if (bundle.name === 'dsh-connect-workbuddy') {
        const local = isPlainObject(localSettings) && isPlainObject(localSettings[WORKBUDDY_LOCAL_ID])
          ? localSettings[WORKBUDDY_LOCAL_ID]
          : {}
        addExtra({ id: WORKBUDDY_LOCAL_ID, name: 'dsh-connect-workbuddy', title: '界面图标设置', config: local, source: 'localStorage', entry: null, entryId: null, inserted: false })
      }
      for (const adapter of adapters) {
        if (adapter.plugin !== bundle.name) continue
        if (typeof adapter.read === 'function') {
          let readOk = false
          try {
            const config = await adapter.read({ ctx: hostCtx, plugin: bundle.name, bundle })
            if (isPlainObject(config)) {
              readOk = true
              addExtra({
                id: adapter.id,
                name: bundle.name,
                title: adapter.title,
                config,
                source: 'adapter',
                adapterId: adapter.id,
                secretPaths: adapter.secretPaths,
                localOnlyPaths: adapter.localOnlyPaths,
                omitPaths: adapter.omitPaths,
                entry: null,
                entryId: null,
                inserted: false,
              })
            }
          } catch (error) {
            const message = String(error?.message || error)
            adapterErrors.push({ adapterId: adapter.id, title: adapter.title, message })
            log(`adapter ${adapter.id} read failed: ${message}`)
          }
          if (!readOk && !adapterErrors.some(item => item.adapterId === adapter.id)) {
            // A read that resolves without an object is treated as an adapter error too.
            const message = 'Adapter read() did not return a JSON object'
            adapterErrors.push({ adapterId: adapter.id, title: adapter.title, message })
            log(`adapter ${adapter.id} read failed: ${message}`)
          }
        } else {
          for (const raw of rawForBundle) {
            raw.secretPaths = [...new Set([...(raw.secretPaths || []), ...adapter.secretPaths])]
            raw.localOnlyPaths = [...new Set([...(raw.localOnlyPaths || []), ...adapter.localOnlyPaths])]
            raw.omittedPaths = [...new Set([...(raw.omittedPaths || []), ...adapter.omitPaths])]
          }
        }
      }
      const infoFor = row => (row.entryId !== null ? infos.find(item => item.entryId === row.entryId) : undefined)
        ?? infos.find(item => item.patchId === row.id)
        ?? infos.find(item => item.entryId === row.id)
      const described = rawForBundle.map(row => describeRow(
        row,
        rawForBundle.length === 1 ? meta.title : (row.title || pickLocalized(infoFor(row)?.meta?.title) || row.id),
      ))
      const exportableRows = described.filter(row => !row.empty && row.exportable)
      const hasNonJson = described.some(row => row.nonJson)
      const isSelf = bundle.name === SELF_PACKAGE
      return {
        ...meta,
        installedAt: installedAtFor(bundle.name),
        isSelf,
        rows: described,
        exportable: !isSelf && exportableRows.length > 0 && !hasNonJson,
        empty: exportableRows.length === 0,
        hasNonJson,
        hasSensitive: exportableRows.some(row => row.hasSensitive),
        dynamic: exportableRows.some(row => row.dynamic),
        adapterErrors,
        hasAdapterErrors: adapterErrors.length > 0,
        repository: packageInfo.repository,
        isPrivate: packageInfo.isPrivate,
        hasPublicSource: packageInfo.hasPublicSource,
        packageFound: packageInfo.packageFound,
      }
    }))

    return {
      plugins,
      rawRows: rows,
      rawById,
      describedById: new Map(plugins.flatMap(plugin => plugin.rows.map(row => [row.id, row]))),
    }
  }

  function matchItem(item, catalog) {
    if (item.bundle !== null) {
      if (item.bundle.name === SELF_PACKAGE) {
        const plugin = catalog.plugins.find(entry => entry.name === item.bundle.name)
        return {
          status: 'blocked',
          reason: 'self',
          bundle: plugin === undefined ? item.bundle : { name: plugin.name, title: plugin.title, version: plugin.version },
        }
      }
      const plugin = catalog.plugins.find(entry => entry.name === item.bundle.name)
      if (plugin === undefined) return { status: 'missing', reason: 'bundle-missing', bundle: item.bundle }
      const bundle = { name: plugin.name, title: plugin.title, version: plugin.version }
      if (!plugin.enabled || plugin.rows.length === 0) return { status: 'missing', reason: 'plugin-inactive', bundle }
      const exact = plugin.rows.find(row => row.id === item.id && row.name === item.name)
      if (exact !== undefined) {
        return { status: 'matched', row: exact, raw: catalog.rawById.get(exact.id), matchedBy: 'id', bundle }
      }
      if (plugin.rows.length === 1) {
        const row = plugin.rows[0]
        return { status: 'matched', row, raw: catalog.rawById.get(row.id), matchedBy: 'bundle', bundle }
      }
      return { status: 'ambiguous', reason: 'row-ambiguous', candidates: plugin.rows.map(row => row.id), bundle }
    }

    if (item.name === SELF_PACKAGE) return { status: 'blocked', reason: 'self', bundle: null, legacy: true }
    const legacy = findLegacyMatch(catalog.rawRows, item)
    if (legacy.status !== 'matched') return { ...legacy, bundle: null, legacy: true }
    const owner = catalog.plugins.find(plugin => plugin.rows.some(row => row.id === legacy.row.id))
    const bundle = owner === undefined ? null : { name: owner.name, title: owner.title, version: owner.version }
    return { ...legacy, raw: legacy.row, bundle, legacy: true }
  }

  async function listEntries() {
    const catalog = await buildCatalog()
    return { ok: true, dshVersion: runtimeVersion, profile, plugins: catalog.plugins, rules: getRules() }
  }

  async function buildPluginList(pluginNames) {
    if (!Array.isArray(pluginNames) || pluginNames.length === 0) fail('NO_SELECTION', 'Select at least one plugin')
    if (pluginNames.length > MAX_CONFIGS) fail('TOO_MANY_CONFIGS', `Select at most ${MAX_CONFIGS} plugins`)
    const unique = []
    for (const value of pluginNames) {
      const name = typeof value === 'string' ? value.trim() : ''
      if (name === '' || name.length > 200) fail('BAD_REQUEST', 'Plugin names must be non-empty strings')
      if (!unique.includes(name)) unique.push(name)
    }
    const catalog = await buildCatalog()
    const byName = new Map(catalog.plugins.map(plugin => [plugin.name, plugin]))
    const entries = unique.map((name) => {
      const plugin = byName.get(name)
      if (plugin === undefined) fail('ENTRY_NOT_FOUND', `Installed plugin "${name}" is not available`, 404, { plugin: name })
      const info = pluginPackageInfo(name)
      const version = info.version || cleanPluginText(plugin.version, 80)
      const title = cleanPluginText(plugin.title, 200) || name
      const installSpec = version ? `${name}@${version}` : name
      let warning = null
      if (info.isPrivate) {
        warning = info.repository
          ? '本地/私有插件，可能无法从公共源安装；已提供仓库地址，请确认访问权限。'
          : '本地/私有插件，未提供仓库地址，可能无法从公共源安装，请先确认来源。'
      } else if (!info.repository) {
        warning = info.packageFound
          ? '来源信息不可用：没有读取到公开仓库地址，可能无法从 npm 或 Git 安装，请先确认来源。'
          : '来源信息不可用：没有读取到插件的 package.json，可能无法从 npm 或 Git 安装，请先确认来源。'
      }
      return {
        name,
        title,
        version,
        installSpec,
        repository: info.repository,
        private: info.isPrivate,
        hasPublicSource: info.hasPublicSource,
        packageFound: info.packageFound,
        enabled: plugin.enabled !== false,
        warning,
      }
    })
    const date = new Date(now())
    const lines = [
      '请帮我安装下面列出的 DSH 插件。',
      '要求：',
      '- 优先使用 DSH 插件管理器按“安装标识”安装（默认按 npm 包名@版本）。',
      '- npm 找不到该包时，可尝试清单里的仓库地址；两者都不可用时请跳过并告诉我原因。',
      '- 已经安装且版本相同的插件可以跳过；需要升级时先告诉我。',
      '- 不要卸载其他插件，也不要修改或清空我现有的插件配置。',
      '- 某个插件不兼容或无法安装时，请跳过它并告诉我原因，不要强行安装。',
      '',
      `DSH 版本：${cleanPluginText(runtimeVersion, 80) || '未知'}`,
      `生成时间：${date.toISOString()}`,
      `插件数量：${entries.length}`,
      '',
    ]
    entries.forEach((entry, index) => {
      lines.push(`${index + 1}. ${entry.title}`)
      lines.push(`   包名：${entry.name}`)
      lines.push(`   版本：${entry.version || '未提供'}`)
      lines.push(`   安装标识：${entry.installSpec}`)
      if (entry.repository) lines.push(`   仓库：${entry.repository}`)
      if (entry.warning) lines.push(`   注意：${entry.warning}`)
      lines.push('')
    })
    if (entries.some(entry => entry.warning)) {
      lines.push('说明：带“本地/私有插件”或“来源信息不可用”标记的条目无法保证在另一台机器安装成功，请勿强行覆盖现有插件。')
      lines.push('')
    }
    return {
      ok: true,
      filename: '插件列表.txt',
      text: lines.join('\n'),
      count: entries.length,
      plugins: entries,
    }
  }

  async function buildExport(pluginNames, localSettings = null, options = {}) {
    const mode = options?.mode === undefined || options?.mode === null ? 'full' : String(options.mode)
    if (mode !== 'full' && mode !== 'delta') fail('BAD_REQUEST', `Unsupported export mode: ${mode}`)
    const redact = options?.redact !== false
    const rules = options?.rules === undefined ? getRules() : normalizeRules(options.rules)
    if (!Array.isArray(pluginNames) || pluginNames.length === 0) fail('NO_SELECTION', 'Select at least one plugin')
    if (pluginNames.length > MAX_CONFIGS) fail('TOO_MANY_CONFIGS', `Select at most ${MAX_CONFIGS} plugins`)
    const unique = [...new Set(pluginNames.map(value => String(value)))]
    const catalog = await buildCatalog(localSettings)
    const byName = new Map(catalog.plugins.map(plugin => [plugin.name, plugin]))
    const selected = []
    let redactedCount = 0
    let redactedConfigCount = 0
    let omittedCount = 0
    let deltaCount = 0
    let fullFallbackCount = 0
    let removedCount = 0
    let arrayDeltaCount = 0
    const adapterErrors = []

    for (const name of unique) {
      const plugin = byName.get(name)
      if (plugin === undefined) fail('ENTRY_NOT_FOUND', `Installed plugin "${name}" is not available`, 404, { plugin: name })
      if (!plugin.exportable) {
        if (plugin.isSelf) fail('UNSUPPORTED_CONFIG', 'The config-share plugin itself is not exported', 400, { plugin: name })
        if (plugin.hasNonJson) fail('UNSUPPORTED_CONFIG', `Plugin "${name}" contains non-JSON configuration`, 400, { plugin: name })
        fail('UNSUPPORTED_CONFIG', `Plugin "${name}" has no exportable configuration`, 400, { plugin: name })
      }
      for (const failure of plugin.adapterErrors || []) {
        adapterErrors.push({
          plugin: plugin.name,
          pluginTitle: plugin.title,
          adapterId: failure.adapterId,
          title: failure.title,
          message: failure.message,
        })
      }
      const bundle = { name: plugin.name, title: plugin.title, version: plugin.version }
      const pluginRules = rules.plugins?.[plugin.name] ?? { redact: [], keep: [] }
      for (const row of plugin.rows) {
        if (row.empty || !row.exportable) continue
        const originalConfig = jsonClone(row.config)
        const redaction = redactConfig(originalConfig, {
          includeSensitive: redact,
          secretPaths: row.secretPaths || [],
          localOnlyPaths: row.localOnlyPaths || [],
          extraRedactPaths: pluginRules.redact || [],
          keepPaths: pluginRules.keep || [],
          omitPaths: row.omittedPaths || [],
        })
        let config = redaction.config
        const redactedPaths = redaction.redactedPaths
        const omittedPaths = redaction.omittedPaths
        const exported = { id: row.id, name: row.name, title: row.title, config, bundle }
        if (row.source !== 'config') exported.source = row.source
        if (row.adapterId) exported.adapterId = row.adapterId
        if (redactedPaths.length > 0) exported.redactedPaths = redactedPaths
        if (omittedPaths.length > 0) exported.omittedPaths = omittedPaths
        if (mode === 'delta') {
          const raw = catalog.rawById.get(row.id)
          const delta = row.source === 'config' && raw && raw.schema
            ? deriveDeltaConfig(originalConfig, raw.schema, raw.inherited, redactedPaths, omittedPaths)
            : null
          if (delta !== null) {
            config = delta.config
            exported.config = config
            exported.exportMode = 'delta'
            if (delta.removedPaths.length > 0) exported.removedPaths = delta.removedPaths
            if (Object.keys(delta.arrayDeltas).length > 0) exported.arrayDeltas = delta.arrayDeltas
            deltaCount += 1
            removedCount += delta.removedPaths.length
            arrayDeltaCount += Object.keys(delta.arrayDeltas).length
          } else {
            exported.exportMode = 'full'
            exported.fullExportReason = fullFallbackReason(row.source, Boolean(raw && raw.schema))
            fullFallbackCount += 1
          }
        }
        const redactedOnlyCount = redactedPaths.filter(path => {
          if (omittedPaths.includes(path)) return false
          const tokens = parsePath(path)
          return tokens !== null && pathExists(config, tokens)
        }).length
        if (redactedOnlyCount > 0) {
          redactedCount += redactedOnlyCount
          redactedConfigCount += 1
        }
        omittedCount += omittedPaths.filter(path => {
          const tokens = parsePath(path)
          return tokens !== null && pathExists(originalConfig, tokens)
        }).length
        selected.push(exported)
      }
    }
    if (selected.length === 0) fail('NO_CONFIG', 'No configuration rows to export')
    if (selected.length > MAX_CONFIGS) fail('TOO_MANY_CONFIGS', `The selection exceeds ${MAX_CONFIGS} configuration rows`)

    const date = new Date(now())
    const deltaMode = mode === 'delta'
    const document = {
      schema: SCHEMA,
      formatVersion: deltaMode ? DELTA_FORMAT_VERSION : FORMAT_VERSION,
      ...(deltaMode ? { exportMode: 'delta' } : {}),
      exportedAt: date.toISOString(),
      dshVersion: runtimeVersion,
      source: { profile },
      configs: selected,
    }
    if (redactedCount > 0) {
      document.redacted = true
      document.redactionVersion = REDACTION_VERSION
    }
    const documentBytes = Buffer.byteLength(JSON.stringify(document))
    return {
      ok: true,
      document,
      filename: exportFilename(date),
      count: unique.length,
      configCount: selected.length,
      redactedCount,
      redactedConfigCount,
      omittedCount,
      mode,
      deltaCount,
      fullFallbackCount,
      removedCount,
      arrayDeltaCount,
      documentBytes,
      adapterErrors,
      adapterErrorCount: adapterErrors.length,
      summary: {
        configCount: selected.length,
        deltaCount,
        fullFallbackCount,
        removedCount,
        arrayDeltaCount,
        documentBytes,
        adapterErrorCount: adapterErrors.length,
      },
    }
  }

  function localDeltaProtectedPaths(match) {
    const paths = new Set()
    const described = match?.row && Array.isArray(match.row.omittedPaths) ? match.row : null
    if (described) {
      for (const path of [...(described.omittedPaths || []), ...(described.secretPaths || []), ...(described.localOnlyPaths || [])]) paths.add(path)
    }
    const raw = match?.raw
    if (raw) {
      for (const path of [...(raw.omittedPaths || []), ...(raw.secretPaths || []), ...(raw.localOnlyPaths || [])]) paths.add(path)
      if (isPlainObject(raw.config)) {
        for (const path of [...findOmittedPaths(raw.config), ...findLocalOnlyPaths(raw.config)]) paths.add(path)
      }
    }
    return [...paths]
  }

  async function preview(text, localSettings = null) {
    const document = parseShareText(text)
    const catalog = await buildCatalog(localSettings)
    const items = document.configs.map((item) => {
      const match = matchItem(item, catalog)
      const senderVersion = item.bundle?.version ?? null
      const localVersion = match.bundle?.version ?? null
      const versionMismatch = document.exportMode === 'delta' && item.exportMode === 'delta'
        && match.status === 'matched' && senderVersion !== null && localVersion !== null && senderVersion !== localVersion
      const fallbackReason = document.exportMode === 'delta' && item.exportMode !== 'delta'
        ? (item.fullExportReason || (match.raw
            ? fullFallbackReason(match.row?.source ?? match.raw.source ?? 'config', Boolean(match.raw.schema))
            : null))
        : null
      const base = {
        key: item.key,
        id: item.id,
        name: item.name,
        title: item.title,
        config: item.config,
        sensitive: item.sensitive,
        hasSensitive: item.sensitive.length > 0,
        dynamic: item.dynamic,
        bundle: match.bundle ?? item.bundle ?? null,
        legacy: item.bundle === null || match.legacy === true,
        source: item.source,
        ...(item.adapterId ? { adapterId: item.adapterId } : {}),
        redacted: item.redactedPaths.some(path => !item.omittedPaths.includes(path)),
        unredactedSensitive: item.sensitive.length > 0 && item.redactedPaths.length === 0,
        redactedPaths: item.redactedPaths,
        omittedPaths: item.omittedPaths,
        exportMode: item.exportMode,
        removedPaths: item.removedPaths,
        arrayDeltas: item.arrayDeltas,
        deltaFallback: document.exportMode === 'delta' && item.exportMode !== 'delta',
        fallbackReason,
        senderVersion,
        localVersion,
        versionMismatch,
      }
      if (match.status !== 'matched') {
        return {
          ...base,
          status: match.status,
          importable: false,
          candidates: match.candidates ?? null,
          reason: match.reason ?? null,
          preservedSecrets: [],
          missingSecrets: [],
        }
      }
      const merge = item.exportMode === 'delta'
        ? mergeDeltaRedactedConfig(item.config, match.raw.config, item.removedPaths, item.redactedPaths, localDeltaProtectedPaths(match), item.arrayDeltas)
        : mergeRedactedConfig(item.config, match.raw.config, item.redactedPaths)
      const current = jsonClone(match.raw.config)
      const same = isDeepStrictEqual(current, merge.config)
      const omittedSet = new Set(item.omittedPaths)
      const diff = same ? { diffs: [], total: 0, truncated: false } : diffConfig(current, merge.config)
      const preflight = same ? { checked: false, ok: true } : preflightConfig(match.raw.entry?.fiber?.runtime?.Config, merge.config)
      const invalid = preflight.checked && !preflight.ok
      return {
        ...base,
        status: same ? 'unchanged' : invalid ? 'invalid' : 'ready',
        importable: !same && !invalid,
        matchedId: match.raw.id,
        matchedName: match.raw.name,
        matchedBy: match.matchedBy,
        changedFields: same ? [] : changedTopLevelKeys(current, merge.config),
        fieldDiffs: diff.diffs,
        fieldDiffTotal: diff.total,
        fieldDiffTruncated: diff.truncated,
        preservedSecrets: merge.preservedSecrets.filter(path => !omittedSet.has(path)),
        missingSecrets: merge.missingSecrets.filter(path => !omittedSet.has(path)),
        preservedOmitted: merge.preservedSecrets.filter(path => omittedSet.has(path)),
        missingOmitted: merge.missingSecrets.filter(path => omittedSet.has(path)),
        preflight: preflight.checked ? { ok: preflight.ok, checked: true, ...(preflight.error ? { error: preflight.error } : {}) } : { ok: true, checked: false },
        ...(invalid ? { preflightError: preflight.error } : {}),
        ...(item.source === 'localStorage' ? { effectiveConfig: merge.config } : {}),
        ...(item.exportMode === 'delta' ? {
          removedPaths: item.removedPaths,
          appliedRemovedPaths: merge.appliedRemovedPaths,
          missingRemovedPaths: merge.missingRemovedPaths,
          unsupportedRemovedPaths: merge.unsupportedRemovedPaths,
          skippedRemovedPaths: merge.skippedRemovedPaths,
          skippedArrayDeltas: merge.skippedArrayDeltas,
        } : {}),
      }
    })
    return {
      ok: true,
      document: {
        schema: document.schema,
        formatVersion: document.formatVersion,
        exportedAt: document.exportedAt,
        dshVersion: document.dshVersion,
        source: document.source,
        exportMode: document.exportMode,
        configCount: document.configs.length,
        deltaCount: document.configs.filter(item => item.exportMode === 'delta').length,
        fullFallbackCount: document.configs.filter(item => item.exportMode === 'full').length,
        versionMismatchCount: items.filter(item => item.versionMismatch === true).length,
        redacted: document.redacted === true,
        redactionVersion: document.redactionVersion ?? null,
      },
      items,
      summary: previewSummary(items),
    }
  }

  function writeBackup(configs) {
    const date = new Date(now())
    const directory = join(homeDir, 'storages', 'config-share', 'backups')
    const filename = `import-backup-${stamp(date)}.dsh-config.json`
    const path = join(directory, filename)
    const document = {
      schema: SCHEMA,
      formatVersion: FORMAT_VERSION,
      kind: 'backup',
      exportedAt: date.toISOString(),
      dshVersion: runtimeVersion,
      source: { profile },
      configs,
    }
    try {
      mkdirSync(directory, { recursive: true, mode: 0o700 })
      const temporary = `${path}.tmp-${process.pid}-${Date.now()}`
      writeFileSync(temporary, `${JSON.stringify(document, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
      renameSync(temporary, path)
      pruneBackups(filename)
    } catch (error) {
      fail('BACKUP_FAILED', `Could not write the pre-import backup: ${error?.message || error}`, 500)
    }
    return { path, filename, count: configs.length }
  }

  async function importConfigs(text, ids, localSettings = null) {
    if (importing) fail('BUSY', 'Another import is already running', 409)
    let selected = null
    if (ids !== undefined) {
      if (!Array.isArray(ids)) fail('BAD_REQUEST', 'ids must be an array')
      selected = new Set(ids.map(value => String(value)))
      if (selected.size === 0) fail('NO_SELECTION', 'Select at least one configuration to import')
    }

    importing = true
    try {
      const document = parseShareText(text)
      const catalog = await buildCatalog(localSettings)
      const planned = document.configs.map((item) => {
        const match = matchItem(item, catalog)
        let status = match.status
        let merge = null
        let preflight = { checked: false, ok: true }
        let fieldDiffs = { diffs: [], total: 0, truncated: false }
        if (match.status === 'matched') {
          merge = item.exportMode === 'delta'
            ? mergeDeltaRedactedConfig(item.config, match.raw.config, item.removedPaths, item.redactedPaths, localDeltaProtectedPaths(match), item.arrayDeltas)
            : mergeRedactedConfig(item.config, match.raw.config, item.redactedPaths)
          status = isDeepStrictEqual(jsonClone(match.raw.config), merge.config) ? 'unchanged' : 'ready'
          if (status === 'ready') {
            fieldDiffs = diffConfig(match.raw.config, merge.config)
            preflight = preflightConfig(match.raw.entry?.fiber?.runtime?.Config, merge.config)
            if (preflight.checked && !preflight.ok) status = 'invalid'
          }
        }
        return { item, match, status, merge, preflight, fieldDiffs }
      })

      const targets = planned.filter(plan => plan.status === 'ready' && (selected === null || selected.has(plan.item.key)))
      const resultsByKey = new Map()
      const resultFor = (item, status, match, extra = {}) => ({
        key: item.key,
        id: item.id,
        name: item.name,
        title: item.title,
        status,
        bundle: match?.bundle ?? item.bundle ?? null,
        legacy: item.bundle === null || match?.legacy === true,
        source: match?.raw?.source ?? item.source ?? 'config',
        ...((match?.raw?.adapterId || item.adapterId) ? { adapterId: match?.raw?.adapterId || item.adapterId } : {}),
        redacted: item.redactedPaths.some(path => !(item.omittedPaths || []).includes(path)),
        redactedPaths: item.redactedPaths,
        exportMode: item.exportMode,
        ...(item.removedPaths && item.removedPaths.length > 0 ? { removedPaths: item.removedPaths } : {}),
        versionMismatch: document.exportMode === 'delta' && item.exportMode === 'delta'
          && match?.status === 'matched'
          && typeof item.bundle?.version === 'string' && item.bundle.version !== ''
          && typeof match?.bundle?.version === 'string' && match.bundle.version !== ''
          && item.bundle.version !== match.bundle.version,
        ...extra,
      })
      const mergeResult = (item, merge, extra = {}) => {
        const omittedSet = new Set(item?.omittedPaths || [])
        return {
          preservedSecrets: (merge?.preservedSecrets ?? []).filter(path => !omittedSet.has(path)),
          missingSecrets: (merge?.missingSecrets ?? []).filter(path => !omittedSet.has(path)),
          preservedOmitted: (merge?.preservedSecrets ?? []).filter(path => omittedSet.has(path)),
          missingOmitted: (merge?.missingSecrets ?? []).filter(path => omittedSet.has(path)),
          ...(item?.exportMode === 'delta' ? {
            appliedRemovedPaths: merge?.appliedRemovedPaths ?? [],
            missingRemovedPaths: merge?.missingRemovedPaths ?? [],
            unsupportedRemovedPaths: merge?.unsupportedRemovedPaths ?? [],
            skippedRemovedPaths: merge?.skippedRemovedPaths ?? [],
            skippedArrayDeltas: merge?.skippedArrayDeltas ?? [],
          } : {}),
          ...extra,
        }
      }
      const appliedDiff = (before, after) => {
        const diff = diffConfig(before, after)
        return {
          fieldDiffs: diff.diffs,
          fieldDiffTotal: diff.total,
          fieldDiffTruncated: diff.truncated,
          changedFields: changedTopLevelKeys(before, after),
        }
      }

      for (const plan of planned) {
        const { item, status, match } = plan
        if (status === 'missing') {
          resultsByKey.set(item.key, resultFor(item, 'missing', match, {
            error: match.reason === 'plugin-inactive'
              ? 'The plugin is not enabled or has no active configuration'
              : 'The plugin is not installed',
          }))
        }
        else if (status === 'ambiguous') {
          resultsByKey.set(item.key, resultFor(item, 'ambiguous', match, {
            error: 'Multiple configuration rows match this plugin',
            candidates: match.candidates ?? null,
          }))
        } else if (status === 'blocked') resultsByKey.set(item.key, resultFor(item, 'blocked', match, { error: 'Importing the config-share plugin itself is not supported' }))
        else if (status === 'invalid') resultsByKey.set(item.key, resultFor(item, 'failed', match, {
          error: `Schema preflight failed: ${plan.preflight.error || 'invalid configuration'}`,
          preflightError: plan.preflight.error || 'invalid configuration',
          fieldDiffs: plan.fieldDiffs.diffs,
          fieldDiffTotal: plan.fieldDiffs.total,
          fieldDiffTruncated: plan.fieldDiffs.truncated,
        }))
        else if (status === 'unchanged') resultsByKey.set(item.key, resultFor(item, 'unchanged', match, mergeResult(item, plan.merge)))
        else if (selected !== null && !selected.has(item.key)) resultsByKey.set(item.key, resultFor(item, 'not_selected', match, mergeResult(item, plan.merge)))
      }

      let backup = null
      if (targets.length > 0) {
        const current = targets.map((plan) => {
          const config = {
            id: plan.match.raw.id,
            name: plan.match.raw.name,
            title: plan.item.title,
            config: jsonClone(plan.match.raw.config),
          }
          if (plan.match.bundle) config.bundle = plan.match.bundle
          if (plan.match.raw.source !== 'config') config.source = plan.match.raw.source
          if (plan.match.raw.adapterId) config.adapterId = plan.match.raw.adapterId
          return config
        })
        backup = writeBackup(current)
      }

      for (const plan of targets) {
        const { item, match } = plan
        const source = match.raw.source || 'config'
        const adapterId = match.raw.adapterId || item.adapterId
        if (adapterId) {
          const adapter = adapterRegistry?.get?.(adapterId)
          if (!adapter || typeof adapter.write !== 'function') {
            resultsByKey.set(item.key, resultFor(item, 'failed', match, { error: `Adapter "${adapterId}" is not available` }))
            continue
          }
          try {
            let current = match.raw.config ?? {}
            try {
              const fresh = await adapter.read({ ctx: hostCtx, plugin: match.raw.name, rowId: match.raw.id })
              if (isPlainObject(fresh)) current = fresh
            } catch {}
            const merge = mergeRedactedConfig(item.config, current, item.redactedPaths)
            if (isDeepStrictEqual(jsonClone(current), merge.config)) {
              resultsByKey.set(item.key, resultFor(item, 'unchanged', match, mergeResult(item, merge)))
            } else {
              await adapter.write({
                ctx: hostCtx,
                plugin: match.raw.name,
                rowId: match.raw.id,
                config: jsonClone(merge.config),
              })
              resultsByKey.set(item.key, resultFor(item, 'imported', match, mergeResult(item, merge, {
                ...appliedDiff(current, merge.config),
                ...(adapter.requiresRestart ? { requiresRestart: true } : {}),
              })))
            }
          } catch (error) {
            resultsByKey.set(item.key, resultFor(item, 'failed', match, { error: String(error?.message || error) }))
          }
          continue
        }
        if (source === 'localStorage') {
          const current = localSettings && isPlainObject(localSettings[match.raw.id])
            ? localSettings[match.raw.id]
            : (match.raw.config ?? {})
          const merge = mergeRedactedConfig(item.config, current, item.redactedPaths)
          if (isDeepStrictEqual(jsonClone(current), merge.config)) {
            resultsByKey.set(item.key, resultFor(item, 'unchanged', match, mergeResult(item, merge)))
          } else {
            resultsByKey.set(item.key, resultFor(item, 'imported', match, mergeResult(item, merge, { effectiveConfig: merge.config, ...appliedDiff(current, merge.config) })))
          }
          continue
        }
        if (source === 'cost-meter') {
          if (!costMeter || typeof costMeter.updateConfig !== 'function') {
            resultsByKey.set(item.key, resultFor(item, 'failed', match, { error: 'The cost-meter service is unavailable' }))
            continue
          }
          try {
            const current = (await readCostMeterConfig({ fresh: true })) ?? match.raw.config ?? {}
            const merge = mergeRedactedConfig(item.config, current, item.redactedPaths)
            if (isDeepStrictEqual(jsonClone(current), merge.config)) {
              resultsByKey.set(item.key, resultFor(item, 'unchanged', match, mergeResult(item, merge)))
            } else {
              await costMeter.updateConfig(jsonClone(merge.config))
              costMeterCache = { at: -Infinity, value: null }
              resultsByKey.set(item.key, resultFor(item, 'imported', match, mergeResult(item, merge, appliedDiff(current, merge.config))))
            }
          } catch (error) {
            resultsByKey.set(item.key, resultFor(item, 'failed', match, { error: String(error?.message || error) }))
          }
          continue
        }
        if (source === 'tweakeroo-file') {
          try {
            const current = readTweakerooConfig(tweakerooPath) ?? match.raw.config ?? {}
            const merge = mergeRedactedConfig(item.config, current, item.redactedPaths)
            if (isDeepStrictEqual(jsonClone(current), merge.config)) {
              resultsByKey.set(item.key, resultFor(item, 'unchanged', match, mergeResult(item, merge)))
            } else {
              writeTweakerooConfig(tweakerooPath, jsonClone(merge.config))
              resultsByKey.set(item.key, resultFor(item, 'imported', match, mergeResult(item, merge, { requiresRestart: true, ...appliedDiff(current, merge.config) })))
            }
          } catch (error) {
            resultsByKey.set(item.key, resultFor(item, 'failed', match, { error: String(error?.message || error) }))
          }
          continue
        }
        const liveRows = rawRows()
        const live = new Map(liveRows.map(row => [row.id, row])).get(match.raw.id)
        if (live === undefined) {
          resultsByKey.set(item.key, resultFor(item, 'missing', match, {
            error: 'The plugin configuration row is no longer available',
          }))
          continue
        }
        const merge = item.exportMode === 'delta'
          ? mergeDeltaRedactedConfig(item.config, live.config, item.removedPaths, item.redactedPaths, localDeltaProtectedPaths({ raw: live, row: match.row }), item.arrayDeltas)
          : mergeRedactedConfig(item.config, live.config, item.redactedPaths)
        if (isDeepStrictEqual(jsonClone(live.config), merge.config)) {
          resultsByKey.set(item.key, resultFor(item, 'unchanged', match, mergeResult(item, merge)))
          continue
        }
        try {
          await editor.editRow(live.entry, () => jsonClone(merge.config))
          resultsByKey.set(item.key, resultFor(item, 'imported', match, mergeResult(item, merge, appliedDiff(live.config, merge.config))))
        } catch (error) {
          resultsByKey.set(item.key, resultFor(item, 'failed', match, { error: String(error?.message || error) }))
        }
      }

      const results = document.configs.map((item, index) => resultsByKey.get(item.key) ?? resultFor(item, 'not_selected', planned[index].match))
      return { ok: true, results, summary: importSummary(results), backup }
    } finally {
      importing = false
    }
  }

  return { listEntries, buildPluginList, buildExport, preview, importConfigs, getRules, saveRules, getPresets, savePresets, listBackups, readBackup }
}

function errorBody(code, message, details) {
  return { ok: false, error: { code, message, ...(details === undefined ? {} : { details }) } }
}

function sendJson(res, status, payload) {
  if (res.headersSent) return
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': Buffer.byteLength(body),
  })
  res.end(body)
}

function readJsonBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0
    let tooLarge = false
    const chunks = []
    req.on('data', (chunk) => {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buffer.length
      if (size > limit) {
        tooLarge = true
        chunks.length = 0
      } else if (!tooLarge) {
        chunks.push(buffer)
      }
    })
    req.on('end', () => {
      if (tooLarge) return reject(new ShareError('TOO_LARGE', 'Request body exceeds the size limit', 413))
      try {
        const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        if (!isPlainObject(value)) return reject(new ShareError('BAD_REQUEST', 'Request body must be a JSON object'))
        resolve(value)
      } catch {
        reject(new ShareError('INVALID_JSON', 'Request body is not valid JSON'))
      }
    })
    req.on('error', reject)
  })
}

function sameOrigin(req) {
  const headers = req.headers ?? {}
  const origin = headers.origin
  if (typeof origin === 'string' && origin !== '') {
    try {
      if (!headers.host || new URL(origin).host !== headers.host) return false
    } catch {
      return false
    }
  }
  const site = headers['sec-fetch-site']
  return !(typeof site === 'string' && site !== '' && site !== 'same-origin' && site !== 'none')
}

function isJsonContentType(req) {
  const raw = req.headers?.['content-type']
  return typeof raw === 'string' && raw.split(';', 1)[0].trim().toLowerCase() === 'application/json'
}

/**
 * Build the Node HTTP handler for the plugin's authenticated prefix route.
 */
export function createHttpHandler(service, log = () => {}) {
  return async function handle(req, res) {
    try {
      const method = String(req.method || '').toUpperCase()
      const url = new URL(req.url || '/', 'http://127.0.0.1')
      const pathname = url.pathname.replace(/\/+$/, '') || '/'
      const sub = pathname === BASE
        ? ''
        : pathname.startsWith(`${BASE}/`)
          ? pathname.slice(BASE.length + 1)
          : null
      if (sub === null) return sendJson(res, 404, errorBody('NOT_FOUND', 'Not found'))

      if (sub === 'entries') {
        if (method !== 'GET') return sendJson(res, 405, errorBody('METHOD_NOT_ALLOWED', 'Method not allowed'))
        return sendJson(res, 200, await service.listEntries())
      }

      if (sub === 'backups') {
        if (method !== 'GET') return sendJson(res, 405, errorBody('METHOD_NOT_ALLOWED', 'Method not allowed'))
        return sendJson(res, 200, service.listBackups())
      }

      if (sub === 'backup') {
        if (method !== 'GET') return sendJson(res, 405, errorBody('METHOD_NOT_ALLOWED', 'Method not allowed'))
        return sendJson(res, 200, service.readBackup(url.searchParams.get('name')))
      }

      if (sub === 'rules') {
        if (method === 'GET') return sendJson(res, 200, { ok: true, rules: service.getRules() })
        if (method !== 'POST') return sendJson(res, 405, errorBody('METHOD_NOT_ALLOWED', 'Method not allowed'))
        if (!sameOrigin(req)) return sendJson(res, 403, errorBody('FORBIDDEN', 'Cross-origin requests are not allowed'))
        if (!isJsonContentType(req)) return sendJson(res, 415, errorBody('UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/json'))
        const body = await readJsonBody(req, MAX_BODY_BYTES)
        return sendJson(res, 200, { ok: true, rules: service.saveRules(body.rules) })
      }

      if (sub === 'presets') {
        if (method === 'GET') return sendJson(res, 200, { ok: true, presets: service.getPresets() })
        if (method !== 'POST') return sendJson(res, 405, errorBody('METHOD_NOT_ALLOWED', 'Method not allowed'))
        if (!sameOrigin(req)) return sendJson(res, 403, errorBody('FORBIDDEN', 'Cross-origin requests are not allowed'))
        if (!isJsonContentType(req)) return sendJson(res, 415, errorBody('UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/json'))
        const body = await readJsonBody(req, MAX_BODY_BYTES)
        return sendJson(res, 200, { ok: true, presets: service.savePresets(body.presets) })
      }

      if (sub === 'plugin-list') {
        if (method !== 'POST') return sendJson(res, 405, errorBody('METHOD_NOT_ALLOWED', 'Method not allowed'))
        if (!sameOrigin(req)) return sendJson(res, 403, errorBody('FORBIDDEN', 'Cross-origin requests are not allowed'))
        if (!isJsonContentType(req)) return sendJson(res, 415, errorBody('UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/json'))
        const body = await readJsonBody(req, MAX_BODY_BYTES)
        return sendJson(res, 200, await service.buildPluginList(body.plugins))
      }

      if (sub === 'export' || sub === 'preview' || sub === 'import') {
        if (method !== 'POST') return sendJson(res, 405, errorBody('METHOD_NOT_ALLOWED', 'Method not allowed'))
        if (!sameOrigin(req)) return sendJson(res, 403, errorBody('FORBIDDEN', 'Cross-origin requests are not allowed'))
        if (!isJsonContentType(req)) return sendJson(res, 415, errorBody('UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/json'))
        const body = await readJsonBody(req, MAX_BODY_BYTES)
        if (sub === 'export') return sendJson(res, 200, await service.buildExport(body.plugins ?? body.ids, body.localSettings, { redact: body.redact !== false, rules: body.rules, mode: body.mode }))
        if (sub === 'preview') return sendJson(res, 200, await service.preview(body.text, body.localSettings))
        return sendJson(res, 200, await service.importConfigs(body.text, body.ids, body.localSettings))
      }

      return sendJson(res, 404, errorBody('NOT_FOUND', 'Not found'))
    } catch (error) {
      if (error instanceof ShareError) {
        return sendJson(res, error.status, errorBody(error.code, error.message, error.details))
      }
      log(`unexpected request error: ${error?.stack || error}`)
      return sendJson(res, 500, errorBody('INTERNAL', 'Internal plugin error'))
    }
  }
}

export function apply(ctx) {
  const adapterRegistry = createAdapterRegistry()
  if (typeof ctx.provide === 'function') {
    try {
      ctx.provide('configShareAdapters', adapterRegistry)
    } catch (error) {
      try { console.warn(`[${NS}] could not provide configShareAdapters: ${error?.message || error}`) } catch {}
    }
  }
  ctx.inject(['webServer', 'configEditor', 'pluginManager'], (inner) => {
    const editor = inner.get?.('configEditor') ?? inner.configEditor
    const service = createConfigShare({
      editor,
      pluginManager: inner.get?.('pluginManager') ?? inner.pluginManager,
      costMeter: inner.get?.('costMeter'),
      tweakerooPath: defaultTweakerooPath(),
      adapterRegistry,
      hostCtx: ctx,
      runtimeVersion: inner.get?.('profileContext')?.runtimeVersion ?? null,
      profile: profileNameFromEditor(editor),
      profileDir: profileDirFromEditor(editor),
      homeDir: dshHome(),
      log: message => {
        try {
          console.warn(`[${NS}] ${message}`)
        } catch {}
      },
    })
    const handler = createHttpHandler(service, message => {
      try {
        console.warn(`[${NS}] ${message}`)
      } catch {}
    })
    inner.effect(() => inner.webServer.register({
      kind: 'prefix',
      path: BASE,
      handler,
    }), `${NS}: routes`)
  })
}

export const __test = {
  ShareError,
  analyzeConfig,
  findLegacyMatch,
  findSensitive: value => analyzeConfig(value).sensitive,
  pickLocalized,
  profileNameFromEditor,
  profileDirFromEditor,
  installedAtFromDirectory,
  effectiveConfigOf,
  readTweakerooConfig,
  writeTweakerooConfig,
  defaultTweakerooPath,
  redactConfig,
  mergeRedactedConfig,
  mergeDeltaRedactedConfig,
  deriveDeltaConfig,
  schemaDefaultsOf,
  validateDeltaNode,
  applyDeltaNode,
  fullFallbackReason,
  parsePath,
  createAdapterRegistry,
  findValueSecretPaths,
  findMachineLocalPaths,
  findOmittedPaths,
  schemaSecretPaths,
  looksLikeSecretValue,
  diffConfig,
  preflightConfig,
  normalizeRules,
  REDACTED_SENTINEL,
  SELF_PACKAGE,
}
