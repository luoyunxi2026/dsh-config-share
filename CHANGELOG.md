# Changelog

## 0.1.0 (unreleased)

### Features

- Export selected installed non-official DSH plugin configurations as a JSON share file, or as a `插件列表.txt` install list.
- Import preview with plugin/row matching, status filters, expand/collapse all, advanced row-level selection, field-level diffs, and schema preflight.
- Automatic redaction is on by default; supports schema `role('secret')` paths, value-shape scanning, adapter-declared `secretPaths`/`localOnlyPaths`/`omitPaths`, WorkBuddy local account fields, and per-plugin keep/redact rules.
- Pre-import backups under `$DSH_HOME/storages/config-share/backups/`, backup center with preview/restore, and automatic retention by count and size.
- Export presets, export review with per-path rule toggles, and an extensible `configShareAdapters` Host service with type declarations and an example.
- Local `localStorage` adapters for `dsh-notify-me` safe preferences, WorkBuddy icon style, and `dsh-session-manager` settings.
- Built-in support for `dsh-cost-meter`, `dsh-tweakeroo`, and `dsh-session-manager`.
- Optional experimental delta export (`formatVersion: 3`, `exportMode: "delta"`) with element-level arrays, nested `removedPaths`, fallback reasons, and version-mismatch warnings.

### Security and reliability

- Reject prototype-polluting keys and paths (`__proto__`, `constructor`, `prototype`) in share documents and adapters; path read/write/merge helpers only traverse own properties. Regression tests assert `Object.prototype` is untouched.
- Array elements now honor redaction, omission, value-shape scanning, and keep rules; `redactedPaths`/`omittedPaths` only record paths that were actually processed.
- Array deltas are only applied when the local array type and `baseLength` match; incompatible arrays are preserved and reported in `skippedArrayDeltas`.
- `localStorage` write failures and corrupt stored config are surfaced as failed rows instead of being reported as successful imports.
- Adapter read failures are shown on plugin cards and in export results.
- Plugin package metadata and cost-meter configuration are cached briefly to reduce repeated reads; cost-meter imports force a fresh read and invalidate the cache after writing.

### Known limitations

- Redaction is heuristic; it cannot guarantee detection of every secret. Exported files and unencrypted backups should be handled as credentials.
- Delta export is experimental and assumes compatible plugin/schema versions; `removedPaths` resets fields to the recipient's schema defaults.
- Object/array element arrays with length changes fall back to whole-value overwrite; direct array-index `removedPaths` are not supported.
- Plugin installation from `插件列表.txt` depends on the recipient DSH plugin manager and the availability/permissions of npm packages or repositories.
