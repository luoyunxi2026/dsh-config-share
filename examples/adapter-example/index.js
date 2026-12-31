/**
 * Example adapter plugin for dsh-config-share.
 *
 * It is illustrative and not installed automatically. Copy the registration
 * into a plugin that owns its settings file, or use it as a reference for
 * your own adapter.
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

export const name = 'my-plugin-config-share-adapter'

function settingsPath() {
  const home = process.env.DSH_HOME && process.env.DSH_HOME.trim() !== ''
    ? process.env.DSH_HOME
    : join(homedir(), '.dsh')
  return join(home, 'storages', 'my-plugin', 'settings.json')
}

export function apply(ctx) {
  ctx.inject(['configShareAdapters'], (inner) => {
    const adapter = {
      id: 'my-plugin-settings',
      plugin: 'my-plugin-package',
      title: '我的设置',
      secretPaths: ['auth.token'],
      localOnlyPaths: ['accountId'],
      omitPaths: ['cache'],
      requiresRestart: false,
      async read() {
        try {
          const text = await readFile(settingsPath(), 'utf8')
          const parsed = JSON.parse(text)
          return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
        } catch (error) {
          if (error?.code === 'ENOENT') return {}
          throw error
        }
      },
      async write({ config }) {
        const path = settingsPath()
        await mkdir(dirname(path), { recursive: true, mode: 0o700 })
        const temporary = `${path}.tmp-${process.pid}-${Date.now()}`
        await writeFile(temporary, `${JSON.stringify(config, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
        await rename(temporary, path)
      },
    }
    inner.effect(() => inner.configShareAdapters.register(adapter))
  })
}
