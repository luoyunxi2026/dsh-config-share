/**
 * Type declarations for the `configShareAdapters` Host service provided by
 * dsh-config-share. Import these types from another plugin to register an
 * adapter without depending on the plugin's implementation.
 */

export interface ConfigShareAdapterReadInput {
  /** Host context supplied by dsh-config-share. */
  ctx: unknown
  /** Target plugin package name. */
  plugin: string
  /** Installed bundle metadata, when available. */
  bundle?: unknown
  /** Row id when re-reading before an import. */
  rowId?: string
}

export interface ConfigShareAdapterWriteInput {
  ctx: unknown
  plugin: string
  rowId: string
  /** Complete merged configuration to write to the adapter's own storage. */
  config: Record<string, unknown>
}

export interface ConfigShareAdapter {
  /** Globally unique adapter id, 1-120 characters. */
  id: string
  /** Target plugin package name. */
  plugin: string
  /** Optional display title for the generated configuration row. */
  title?: string
  /** Paths that are always redacted and preserved locally on import. */
  secretPaths?: string[]
  /** Machine-local paths that are always redacted and preserved locally. */
  localOnlyPaths?: string[]
  /** Paths omitted entirely from exports and preserved locally on import. */
  omitPaths?: string[]
  /** Show a restart hint after this adapter's row is imported. */
  requiresRestart?: boolean
  /** Must be paired with write(). Return a plain JSON object. */
  read?: (input: ConfigShareAdapterReadInput) => unknown | Promise<unknown>
  /** Must be paired with read(). */
  write?: (input: ConfigShareAdapterWriteInput) => void | Promise<void>
}

export interface ConfigShareAdapterRegistry {
  /** Register an adapter and return a disposer that removes it. */
  register(adapter: ConfigShareAdapter): () => void
  list(): ConfigShareAdapter[]
  forPlugin(plugin: string): ConfigShareAdapter[]
  get(id: string): ConfigShareAdapter | undefined
}

/** Paths use dot-separated keys and optional array indexes, e.g. `items[0].token`. */
export type ConfigSharePath = string
