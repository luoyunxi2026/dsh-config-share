window.__ModuleLoader__.load({
  id: 'dsh-config-share',
  factory(require) {
    const React = require('react')
    const { useState, useEffect, useMemo, useRef, useCallback } = React
    const h = React.createElement

    const NS = 'config-share'
    const BASE = '/plugins/dsh-config-share'
    const MAX_FILE_BYTES = 5 * 1024 * 1024

    const zh = {
      tabLabel: '配置分享',
      title: '插件配置分享',
      subtitle: '多选导出已安装插件的配置，或导入他人分享的配置文件。',
      modeLabel: '配置分享模式',
      exportTab: '导出配置',
      importTab: '导入配置',
      backupTab: '备份与恢复',
      pluginListTab: '插件列表',
      pluginListNote: '选择要导出的已安装插件，生成可直接拖入 DSH 会话的插件列表.txt。列表只包含包名、版本和来源信息，不包含配置值或密钥；对方默认先按 npm 安装，找不到时会尝试仓库地址。',
      pluginListSearchPlaceholder: '搜索插件标题、包名或版本',
      pluginListEmptyTitle: '没有已安装的插件',
      pluginListEmptyBody: '当前 profile 中没有找到可导出的已安装插件。',
      pluginListNoMatch: '没有匹配的插件',
      pluginListSelectedCount: '已选 {selected} 个插件 · 当前 {total} 个',
      pluginListPrivateBadge: '本地/私有',
      pluginListNoRepoBadge: '无公开仓库',
      pluginListUnavailableBadge: '来源信息不可用',
      pluginListDisabledBadge: '未启用',
      pluginListSelfBadge: '本插件',
      pluginListPrivateHint: '本地/私有插件可能无法从公共源安装；如有仓库地址请确认访问权限。',
      pluginListNoRepoHint: '没有读取到公开仓库地址，可能无法通过包名安装。',
      pluginListPreviewTitle: '插件列表预览',
      pluginListPreviewEmpty: '请选择至少一个插件。',
      pluginListDownload: '下载插件列表.txt',
      pluginListCopy: '复制列表内容',
      pluginListCopied: '插件列表已复制到剪贴板',
      pluginListCopyFailed: '复制失败',
      pluginListGenerateError: '无法生成插件列表',
      pluginListLoading: '正在生成插件列表…',
      pluginListDownloaded: '已生成插件列表：{filename}（{count} 个插件）',
      expandAll: '展开全部',
      collapseAll: '折叠全部',
      advancedMode: '高级：按配置行选择',
      badgePartialSelection: '部分选择',
      partialRowsHint: '部分选择：已选 {selected} / {total} 个可导入配置行',
      advancedToNormalNotice: '部分配置行已选择。普通模式将按整个插件导入，以下插件的未勾选配置行也会一并导入：{plugins}',
      selectRow: '选择配置行 {title}',
      importButtonRows: '导入所选的 {count} 个配置行',
      importSelectionCountRows: '已选 {selected} 个配置行 · {total} 个可导入',
      filterLabel: '按导入状态筛选',
      filterAll: '全部',
      filterImportable: '可导入',
      filterUnchanged: '配置相同',
      filterMissing: '未安装',
      filterIssues: '有问题',
      filterEmpty: '当前筛选下没有插件',
      sensitiveWarning: '导出的配置不会脱敏，可能包含 API Key、Token 等敏感信息，请只分享给信任的人。',
      redactNote: '默认会脱敏敏感字段；仍请检查普通命名的密钥后再分享。',
      redactToggle: '自动脱敏敏感字段',
      redactOnHint: '敏感字段将替换为占位符；导入时保留对方本机已有值。WorkBuddy 账号池成员/顺序 ID 始终不导出。',
      redactOffHint: '已关闭自动脱敏，导出文件会包含真实敏感值，请谨慎分享。WorkBuddy 账号池成员/顺序 ID 仍不导出。',
      deltaToggle: '仅导出非默认覆盖项（实验性）',
      deltaOnHint: '增量模式：只导出与 schema 默认值/继承值不同的字段；无法读取 schema 的配置行（费用计量、tweakeroo、本地设置、适配器）自动回退完整导出。',
      deltaOffHint: '默认完整导出：包含每个配置行的全部生效字段。',
      importNote: '导入会覆盖本机对应插件的现有配置；写入前会自动备份当前配置。',
      searchPlaceholder: '搜索插件名称、ID 或包名',
      searchLabel: '搜索可导出的插件配置',
      sortButton: '排序',
      sortHeading: '已安装列表排序',
      sortLabel: '排序方式',
      sortExportable: '导出状态（可导出优先）',
      sortDefault: '默认（可导出优先）',
      sortName: '名称',
      sortNewest: '安装时间：新→旧',
      sortOldest: '安装时间：旧→新',
      installedAt: '安装于 {date}',
      selectAllVisible: '全选当前列表',
      clearSelection: '清空选择',
      selectedCount: '已选 {selected} 个插件 · 当前 {total} 个',
      showEmpty: '显示空配置 ({count})',
      hideEmpty: '隐藏空配置',
      noNonEmptyTitle: '没有可导出的非空配置',
      noNonEmptyBody: '当前搜索只匹配到空配置项，可以显示它们或更换关键词。',
      showEmptyButton: '显示空配置',
      exportButton: '导出所选插件配置',
      exporting: '正在准备导出…',
      copyJson: '复制 JSON',
      copied: '已复制到剪贴板',
      copyFailed: '复制失败，请使用导出的文件',
      exportedNotice: '已导出 {count} 个插件的 {configCount} 项配置：{filename}',
      exportedNoticeRedacted: '已导出 {count} 个插件的 {configCount} 项配置，已脱敏 {redactedCount} 个字段：{filename}',
      exportedNoticeAdapterErrors: '已导出 {filename}，但有 {count} 个适配器读取失败，对应配置行未导出：{plugins}',
      adapterErrorsAfterExport: '本次导出有 {count} 个适配器读取失败，对应配置行未导出：{details}',
      exportedNoticeDelta: '已按增量模式导出 {count} 个插件的 {configCount} 项配置（{deltaCount} 项增量，{fallbackCount} 项完整回退）：{filename}',
      exportedNoticeDeltaRedacted: '已按增量模式导出 {count} 个插件的 {configCount} 项配置（{deltaCount} 项增量，{fallbackCount} 项完整回退），已脱敏 {redactedCount} 个字段：{filename}',
      reviewTitle: '导出前复核',
      reviewNote: '确认后才会下载文件；以下列出将脱敏、可切换和本机不导出的字段，其余字段按原值导出。',
      reviewNoteOff: '自动脱敏已关闭：除 WorkBuddy 账号池 ID 等本地字段外，其余敏感值会按原值导出。',
      reviewNoSensitive: '未识别到敏感字段，将按原值导出。',
      reviewRedactedPaths: '将脱敏 {count} 项：',
      reviewForcedPaths: '强制脱敏（schema 密钥 / 本机字段）：',
      reviewAutoPaths: '自动识别，可逐项切换：',
      reviewOmittedPaths: '本机字段，不导出：',
      reviewKeptHint: '取消勾选的自动识别字段将按原值导出。',
      reviewAddPathPlaceholder: '添加要强制脱敏的路径，如 nested.token',
      reviewAddPath: '添加路径',
      reviewRemove: '移除规则',
      reviewAutoOff: '自动脱敏已关闭，以下自动识别字段会按原值导出：{count} 项',
      reviewForcedLocked: 'schema 密钥 / 本机字段不可取消',
      reviewSaving: '正在保存规则…',
      reviewRetained: '其余字段按原值导出',
      reviewConfirm: '确认导出',
      reviewCancel: '取消',
      reviewDeltaMode: '当前为增量模式（exportMode=delta）：只导出非默认覆盖项；导入时会合并到本机生效配置，removedPaths 中的字段会恢复为 schema 默认值。',
      reviewDeltaLoading: '正在生成增量字段差异…',
      reviewDeltaError: '无法生成增量差异预览：{message}',
      reviewDeltaDiffTitle: '增量字段差异（相对 schema 默认值/继承值）',
      reviewDeltaOverrides: '导出覆盖字段 {count} 项：',
      reviewDeltaRemoved: '恢复默认值（导入时删除本机覆盖）{count} 项：',
      reviewDeltaNone: '没有非默认覆盖项；仅包含恢复默认的路径。',
      reviewDeltaFallback: '无法从 schema 推导默认值，已回退为完整导出。',
      reviewDeltaFallbackReason: '已回退为完整导出（{reason}）',
      reviewDeltaItem: '增量',
      reviewDeltaFull: '完整回退',
      refresh: '刷新',
      loading: '正在读取已安装插件…',
      loadErrorTitle: '无法读取插件配置',
      loadError: '无法读取插件配置：{message}',
      emptyTitle: '没有已安装的插件',
      emptyBody: '当前 profile 中没有找到可导出的已安装插件。',
      noMatchTitle: '没有匹配的插件',
      noMatchBody: '试试更换搜索关键词。',
      preview: '预览',
      hidePreview: '收起',
      badgeEmpty: '无配置',
      badgeDisabled: '未启用',
      badgeSelf: '本插件',
      badgeLegacy: '旧版单项',
      badgePartial: '部分导入',
      badgePartialImport: '部分可导入',
      badgePartialMissing: '部分未安装',
      rowsCount: '{count} 个配置项',
      details: '展开详情',
      collapse: '收起详情',
      rowEmptyNotExported: '空配置（不导出）',
      pluginDisabledHint: '插件未启用，无法读取配置；启用后可在插件页配置。',
      pluginEmptyHint: '这个插件当前没有可导出的配置。',
      pluginSelfHint: '本插件自身不参与导出和导入。',
      pluginNonJsonHint: '包含无法用 JSON 表示的值，整个插件已禁用导出。',
      pluginInactiveImportHint: '本机插件未启用或没有可用配置，无法写入。',
      legacyHint: '旧版分享文件中的单项配置，按原有规则匹配。',
      sourceCostMeter: '费用计量存储',
      sourceTweakeroo: 'tweakeroo.json',
      sourceLocalStorage: '浏览器本地设置',
      restartRequiredHint: 'dsh-tweakeroo 的设置已写入，重启 DSH 后生效。',
      restartRequiredBadge: '需重启',
      itemRestartRequired: '此配置行写入后需要重启 DSH 才能生效。',
      badgeSensitive: '疑似含密钥',
      badgeDynamic: '含动态表达式',
      badgeNonJson: '非 JSON 配置',
      badgeReady: '可导入',
      badgeUnchanged: '配置相同',
      badgeMissing: '未安装',
      badgeAmbiguous: '匹配不唯一',
      badgeBlocked: '不支持导入',
      badgeInvalid: '预检失败',
      badgeAdapterError: '适配器读取失败',
      badgeImported: '已导入',
      badgeFailed: '导入失败',
      badgeNotSelected: '未选择',
      badgeRedacted: '已脱敏',
      badgeDelta: '增量',
      badgeFullFallback: '完整回退',
      importDeltaNote: '增量模式（exportMode=delta）：非默认覆盖项会合并到本机当前生效配置，文件未包含的字段不会被删除；只有 removedPaths 中的字段会恢复为 schema 默认值或被删除。',
      deltaItemHint: '增量导入：仅合并非默认覆盖项，其余字段保持本机值。',
      deltaFallbackHint: '该配置行已回退为完整导出（按完整配置导入）。',
      deltaRemovedHint: '将恢复为默认值 / 删除本机覆盖 {count} 项：{paths}',
      deltaRemovedMissingHint: 'removedPaths 中有 {count} 项在本机不存在，已安全忽略：{paths}',
      deltaRemovedUnsupportedHint: 'removedPaths 中有 {count} 项无法安全应用（如直接删除数组元素或路径结构不匹配），已忽略：{paths}',
      deltaRemovedProtectedHint: '已跳过 {count} 项与脱敏 / omit / 本机字段冲突的 removedPaths：{paths}',
      deltaArraySkippedHint: '本机数组结构与发送方基线不兼容，已保留本机数组并跳过 {count} 项元素级增量：{paths}',
      deltaVersionMismatchHint: '发送方插件版本 {sender} 与本机 {local} 不一致：removedPaths 会让字段回到接收方 schema 的默认值。',
      importDeltaVersionWarn: '增量文档中有 {count} 个增量插件的发送方版本与本机不一致：removedPaths 会让字段回到接收方 schema 的默认值，请先核对字段差异。',
      fallbackReasonSchemaMissing: '该配置行没有可用的 schema，无法推导默认值。',
      fallbackReasonSchemaUnderivable: 'schema 缺少可推导的结构化默认值（如仅有校验函数）。',
      fallbackReasonSourceCostMeter: '费用计量存储使用独立写入接口。',
      fallbackReasonSourceTweakeroo: 'tweakeroo.json 使用独立文件写入。',
      fallbackReasonSourceLocalStorage: '浏览器 localStorage 设置使用独立写入接口。',
      fallbackReasonSourceAdapter: '扩展适配器使用独立读写接口。',
      fallbackReasonUnknown: '无法从 schema 推导默认值。',
      exportSummaryTitle: '本次导出结果',
      exportSummaryCounts: '共 {configCount} 项配置：增量 {deltaCount} 行 · 完整回退 {fallbackCount} 行 · 恢复默认 {removedCount} 项 · 数组元素增量 {arrayDeltaCount} 处 · 约 {size}',
      exportSummaryFallbacks: '以下配置行已回退为完整导出：',
      exportFallbackRow: '{title}：已回退为完整导出（{reason}）',
      preservedSecretsHint: '保留本机已有值 {count} 项：{paths}',
      missingSecretsHint: '本机没有这些脱敏字段，导入时不会写入占位符：{paths}',
      omittedHint: '本机字段不导出，导入时保留本机值：{paths}',
      preservedOmittedHint: '已保留本机不参与分享的字段：{paths}',
      legacyUnredactedHint: '旧版未脱敏文件：敏感字段会按文件中的原值覆盖本机。',
      unredactedSensitiveHint: '此文件包含未脱敏敏感字段，导入会按文件中的值覆盖本机已有值。',
      adapterSource: '扩展适配器',
      adapterErrorHint: '适配器 {adapter} 读取失败：{message}',
      matchedByPackage: '按插件匹配到本机配置行：{id}',
      changedFields: '将覆盖字段：{fields}',
      sensitiveNotSelectedHint: '含疑似密钥字段，默认不勾选；勾选即表示确认导入。',
      dynamicHint: '包含 YAML 动态表达式（!!js）。导出按 JSON 结构保留，导入时由 ConfigEditor 写回。',
      selectAllImportable: '全选可导入',
      clearImportable: '取消全选',
      importSelectionCount: '已选 {selected} 个插件 · {total} 个可导入',
      listSeparator: '、',
      fieldsCount: '{count} 个字段',
      selectEntry: '选择 {title}',
      nonJsonHint: '包含无法用 JSON 表示的值，已禁用导出。',
      nonJsonPaths: '非 JSON 位置：{paths}',
      sensitivePaths: '疑似敏感字段：{paths}',
      importDropTitle: '点击选择配置文件，或将文件拖到这里',
      importDropHint: '支持本插件导出的 .json 分享文件，最大 5 MB',
      chooseFile: '选择文件',
      pasteJson: '粘贴 JSON',
      hidePaste: '收起粘贴框',
      pastePlaceholder: '在此粘贴分享文件的 JSON 内容…',
      parseJson: '解析配置',
      parsing: '正在解析…',
      invalidFileType: '请选择 JSON 文件。',
      fileTooLarge: '文件超过 5 MB 限制。',
      fileReadError: '无法读取文件：{message}',
      previewErrorTitle: '无法解析配置',
      fileErrorTitle: '无法读取文件',
      pastedFileName: '粘贴的 JSON',
      replaceFile: '更换文件',
      clearFile: '清除',
      importSummaryTitle: '分享文件内容',
      importMeta: '{count} 项配置 · 导出于 {date}',
      importMetaNoDate: '{count} 项配置',
      sourceProfile: '来源 profile：{profile}',
      readyCount: '{count} 个可导入',
      unchangedCount: '{count} 个相同',
      missingCount: '{count} 个未安装',
      ambiguousCount: '{count} 个匹配不唯一',
      blockedCount: '{count} 个不支持',
      readyHint: '将用分享配置替换当前配置。',
      unchangedHint: '与当前配置一致，无需写入。',
      missingHint: '本机未安装这个插件，将跳过。',
      ambiguousHint: '本机有多个同名插件，无法确定导入目标。',
      blockedHint: '不支持导入本插件的配置。',
      preflightHint: '目标插件 schema 预检失败，不会写入。',
      preflightError: 'schema 预检失败：{message}',
      invalidCount: '{count} 个预检失败',
      diffTitle: '字段变化',
      diffAdded: '新增',
      diffRemoved: '删除',
      diffChanged: '修改',
      diffTruncated: '仅显示前 {shown} 项，共 {total} 项变化。',
      diffCount: '将变更 {count} 个字段',
      backupTitle: '本地备份中心',
      backupSubtitle: '每次导入前会自动保存当前配置；恢复前先预览，确认导入时会再次备份当前配置。',
      backupLoading: '正在读取备份…',
      backupEmptyTitle: '暂无导入前备份',
      backupEmptyBody: '执行一次导入后，这里会显示可恢复的备份。',
      backupPolicy: '自动保留最近 {count} 份，总大小上限 {size}。',
      backupFileMeta: '{configs} 项配置 · {plugins} 个插件 · {size}',
      backupModified: '保存于 {date}',
      backupRestore: '预览并恢复',
      backupRestoring: '正在读取备份…',
      backupInvalid: '{count} 个备份文件无法读取，已忽略。',
      backupTotal: '共 {count} 份 · {size}',
      presetLabel: '导出预设',
      presetPlaceholder: '选择已保存的预设',
      presetApply: '应用预设',
      presetSave: '保存当前选择',
      presetDelete: '删除预设',
      presetNamePlaceholder: '预设名称',
      presetNameRequired: '请输入预设名称。',
      presetSelectionRequired: '请先选择至少一个插件。',
      presetSaved: '已保存导出预设：{name}',
      presetDeleted: '已删除导出预设：{name}',
      presetApplied: '已应用导出预设：{name}（{count} 个插件）',
      presetsSaveFailed: '无法保存导出预设：{message}',
      restoreNote: '正在从备份预览恢复：{filename}。确认导入前仍会先备份当前配置。',
      rulesSaveFailed: '无法保存脱敏规则：{message}',
      invalidPath: '脱敏路径格式无效。',
      error_RULES_FAILED: '无法保存脱敏规则。',
      importButton: '导入所选的 {count} 个插件',
      importing: '正在导入…',
      noImportable: '没有可导入的插件',
      importDoneTitle: '导入完成',
      importDoneSummary: '已导入 {imported} 个插件，部分导入 {partial} 个，失败 {failed} 个，相同 {unchanged} 个，跳过 {skipped} 个',
      backupSaved: '导入前备份：{path}',
      copyPath: '复制路径',
      importFailedTitle: '导入请求失败',
      startOver: '导入其他配置',
      recheck: '重新检查',
      retry: '重试',
      dismiss: '关闭',
      error_INVALID_JSON: '文件不是有效的 JSON。',
      error_INVALID_FORMAT: '这不是有效的配置分享文件。',
      error_UNSUPPORTED_VERSION: '分享文件版本不受支持。',
      error_NO_CONFIGS: '分享文件里没有配置项。',
      error_TOO_MANY_CONFIGS: '配置项数量超过限制。',
      error_TOO_LARGE: '文件超过 5 MB 限制。',
      error_INVALID_CONFIG: '配置内容无效或嵌套过深。',
      error_ENTRY_NOT_FOUND: '找不到所选的插件配置。',
      error_UNSUPPORTED_CONFIG: '配置包含无法以 JSON 分享的值。',
      error_NO_SELECTION: '请至少选择一项。',
      error_BUSY: '另一个导入正在进行，请稍后再试。',
      error_BACKUP_FAILED: '无法创建导入前备份，未写入任何配置。',
      error_FORBIDDEN: '请求被拒绝。',
      error_NOT_FOUND: '接口不存在。',
      error_METHOD_NOT_ALLOWED: '请求方法不受支持。',
      error_UNSUPPORTED_MEDIA_TYPE: '请求格式不受支持。',
      error_INTERNAL: '插件内部错误。',
      error_BAD_REQUEST: '请求内容无效。',
      error_PLUGIN_MANAGER_UNAVAILABLE: '无法读取已安装插件列表。',
      error_NO_CONFIG: '所选插件没有可导出的配置。',
      error_INVALID_FILE_TYPE: '请选择 JSON 文件。',
      error_FILE_READ_ERROR: '无法读取文件。',
      error_NETWORK: '无法连接到 DSH 服务。',
      error_HTTP: '请求失败（HTTP {status}）。',
      error_UNKNOWN: '发生未知错误。',
      unknown: '未知错误',
    }

    const en = {
      tabLabel: 'Config share',
      title: 'Plugin config sharing',
      subtitle: 'Export configurations from installed plugins, or import a shared configuration file.',
      modeLabel: 'Config share mode',
      exportTab: 'Export',
      importTab: 'Import',
      backupTab: 'Backups',
      pluginListTab: 'Plugin list',
      pluginListNote: 'Select installed plugins to generate 插件列表.txt, ready to drag into a DSH session. The list contains only package names, versions, and source metadata — no config values or secrets. The recipient tries npm first, then falls back to the repository address.',
      pluginListSearchPlaceholder: 'Search by title, package, or version',
      pluginListEmptyTitle: 'No installed plugins',
      pluginListEmptyBody: 'No installed plugins were found in this profile.',
      pluginListNoMatch: 'No matching plugins',
      pluginListSelectedCount: 'Selected {selected} plugin(s) · {total} shown',
      pluginListPrivateBadge: 'Local/private',
      pluginListNoRepoBadge: 'No public repository',
      pluginListUnavailableBadge: 'Source metadata unavailable',
      pluginListDisabledBadge: 'Disabled',
      pluginListSelfBadge: 'This plugin',
      pluginListPrivateHint: 'Local/private plugins may not be installable from public sources; if a repository is listed, confirm access permissions.',
      pluginListNoRepoHint: 'No public repository address was found; installing by package name may fail.',
      pluginListPreviewTitle: 'Plugin list preview',
      pluginListPreviewEmpty: 'Select at least one plugin.',
      pluginListDownload: 'Download 插件列表.txt',
      pluginListCopy: 'Copy list',
      pluginListCopied: 'Plugin list copied to clipboard',
      pluginListCopyFailed: 'Copy failed',
      pluginListGenerateError: 'Could not generate the plugin list',
      pluginListLoading: 'Generating plugin list…',
      pluginListDownloaded: 'Generated plugin list: {filename} ({count} plugins)',
      expandAll: 'Expand all',
      collapseAll: 'Collapse all',
      advancedMode: 'Advanced: select individual rows',
      badgePartialSelection: 'Partially selected',
      partialRowsHint: 'Partial selection: {selected} of {total} importable rows selected',
      advancedToNormalNotice: 'Some configuration rows are selected. Normal mode imports whole plugins, so unselected rows of these plugins will also be imported: {plugins}',
      selectRow: 'Select configuration row {title}',
      importButtonRows: 'Import {count} selected row(s)',
      importSelectionCountRows: 'Selected {selected} row(s) · {total} importable',
      filterLabel: 'Filter by import status',
      filterAll: 'All',
      filterImportable: 'Importable',
      filterUnchanged: 'Unchanged',
      filterMissing: 'Not installed',
      filterIssues: 'Issues',
      filterEmpty: 'No plugins match this filter',
      sensitiveWarning: 'Exported configurations are not redacted and may contain API keys, tokens, or other secrets. Share them only with people you trust.',
      redactNote: 'Sensitive fields are redacted by default. Still review values stored under non-sensitive names before sharing.',
      redactToggle: 'Redact sensitive fields automatically',
      redactOnHint: 'Sensitive fields become placeholders; import keeps the recipient’s existing values. WorkBuddy pool member/order IDs are never exported.',
      redactOffHint: 'Automatic redaction is off. The export contains real secrets; share it carefully. WorkBuddy pool member/order IDs are still excluded.',
      deltaToggle: 'Export only non-default overrides (experimental)',
      deltaOnHint: 'Delta mode: only fields that differ from schema defaults or inherited values are exported. Rows without a readable schema (cost meter, tweakeroo, localStorage, adapters) fall back to full export.',
      deltaOffHint: 'Default full export: every effective field of each configuration row is included.',
      importNote: 'Importing overwrites the current configuration of matching plugins. The current configuration is backed up before anything is written.',
      searchPlaceholder: 'Search by plugin name, ID, or package',
      searchLabel: 'Search exportable plugin configurations',
      sortButton: 'Sort',
      sortHeading: 'Sort installed plugins',
      sortLabel: 'Sort by',
      sortExportable: 'Export status (exportable first)',
      sortDefault: 'Default (exportable first)',
      sortName: 'Name',
      sortNewest: 'Install time: newest → oldest',
      sortOldest: 'Install time: oldest → newest',
      installedAt: 'Installed {date}',
      selectAllVisible: 'Select visible',
      clearSelection: 'Clear',
      selectedCount: 'Selected {selected} plugin(s) · {total} shown',
      showEmpty: 'Show empty ({count})',
      hideEmpty: 'Hide empty',
      noNonEmptyTitle: 'No non-empty configurations to export',
      noNonEmptyBody: 'The current search only matches empty configuration entries. Show them or try another search term.',
      showEmptyButton: 'Show empty configs',
      exportButton: 'Export selected plugins',
      exporting: 'Preparing export…',
      copyJson: 'Copy JSON',
      copied: 'Copied to clipboard',
      copyFailed: 'Copy failed; use the exported file instead',
      exportedNotice: 'Exported {count} plugin(s), {configCount} configuration(s): {filename}',
      exportedNoticeRedacted: 'Exported {count} plugin(s), {configCount} configuration(s); redacted {redactedCount} field(s): {filename}',
      exportedNoticeAdapterErrors: 'Exported {filename}, but {count} adapter(s) failed to read and their rows were skipped: {plugins}',
      adapterErrorsAfterExport: '{count} adapter(s) failed to read during this export; their rows were skipped: {details}',
      exportedNoticeDelta: 'Exported {count} plugin(s), {configCount} configuration(s) in delta mode ({deltaCount} delta, {fallbackCount} full fallback): {filename}',
      exportedNoticeDeltaRedacted: 'Exported {count} plugin(s), {configCount} configuration(s) in delta mode ({deltaCount} delta, {fallbackCount} full fallback); redacted {redactedCount} field(s): {filename}',
      reviewTitle: 'Review before export',
      reviewNote: 'The file is downloaded only after you confirm. Below are fields to redact, toggle, or omit; all other fields are exported as-is.',
      reviewNoteOff: 'Automatic redaction is off: except for local fields such as WorkBuddy pool IDs, sensitive values are exported as-is.',
      reviewNoSensitive: 'No sensitive fields were identified; values will be exported as-is.',
      reviewRedactedPaths: 'Will redact {count} field(s):',
      reviewForcedPaths: 'Always redacted (schema secrets / local fields):',
      reviewAutoPaths: 'Detected automatically; toggle per field:',
      reviewOmittedPaths: 'Local fields, not exported:',
      reviewKeptHint: 'Unchecked auto-detected fields are exported as-is.',
      reviewAddPathPlaceholder: 'Add a path to always redact, e.g. nested.token',
      reviewAddPath: 'Add path',
      reviewRemove: 'Remove rule',
      reviewAutoOff: 'Automatic redaction is off; {count} auto-detected field(s) will be exported as-is.',
      reviewForcedLocked: 'Schema secrets / local fields cannot be toggled',
      reviewSaving: 'Saving rules…',
      reviewRetained: 'All other fields are exported as-is',
      reviewConfirm: 'Confirm export',
      reviewCancel: 'Cancel',
      reviewDeltaMode: 'Delta mode (exportMode=delta): only non-default overrides are exported. Import merges them into the local effective config; paths in removedPaths reset to schema defaults.',
      reviewDeltaLoading: 'Building delta field differences…',
      reviewDeltaError: 'Could not build the delta preview: {message}',
      reviewDeltaDiffTitle: 'Delta field differences (relative to schema defaults/inherited values)',
      reviewDeltaOverrides: 'Override fields exported ({count}):',
      reviewDeltaRemoved: 'Reset to default (local override deleted on import) ({count}):',
      reviewDeltaNone: 'No non-default overrides; only reset-to-default paths are included.',
      reviewDeltaFallback: 'Schema defaults could not be derived; this row falls back to full export.',
      reviewDeltaFallbackReason: 'Fell back to full export ({reason})',
      reviewDeltaItem: 'Delta',
      reviewDeltaFull: 'Full fallback',
      refresh: 'Refresh',
      loading: 'Loading installed plugins…',
      loadErrorTitle: 'Could not load plugin configurations',
      loadError: 'Could not load plugin configurations: {message}',
      emptyTitle: 'No installed plugins',
      emptyBody: 'No exportable installed plugins were found in this profile.',
      noMatchTitle: 'No matching plugins',
      noMatchBody: 'Try a different search term.',
      preview: 'Preview',
      hidePreview: 'Hide',
      badgeEmpty: 'No config',
      badgeDisabled: 'Disabled',
      badgeSelf: 'This plugin',
      badgeLegacy: 'Legacy single item',
      badgePartial: 'Partially imported',
      badgePartialImport: 'Partially importable',
      badgePartialMissing: 'Partially not installed',
      rowsCount: '{count} configuration(s)',
      details: 'Show details',
      collapse: 'Hide details',
      rowEmptyNotExported: 'Empty (not exported)',
      pluginDisabledHint: 'This plugin is disabled, so its configuration cannot be read. Enable it on the Plugins page first.',
      pluginEmptyHint: 'This plugin currently has no exportable configuration.',
      pluginSelfHint: 'The config-share plugin itself is not exported or imported.',
      pluginNonJsonHint: 'Contains values that cannot be represented as JSON; the whole plugin is disabled for export.',
      pluginInactiveImportHint: 'This plugin is disabled or has no active configuration on this machine, so it cannot be written.',
      legacyHint: 'Single-item configuration from a legacy share file; matched with the original rules.',
      sourceCostMeter: 'Cost-meter storage',
      sourceTweakeroo: 'tweakeroo.json',
      sourceLocalStorage: 'Browser localStorage',
      restartRequiredHint: 'dsh-tweakeroo settings were written and take effect after restarting DSH.',
      restartRequiredBadge: 'Restart needed',
      itemRestartRequired: 'This configuration row takes effect after restarting DSH.',
      badgeSensitive: 'May contain secrets',
      badgeDynamic: 'Dynamic expression',
      badgeNonJson: 'Non-JSON config',
      badgeReady: 'Ready',
      badgeUnchanged: 'Unchanged',
      badgeMissing: 'Not installed',
      badgeAmbiguous: 'Ambiguous',
      badgeBlocked: 'Not importable',
      badgeInvalid: 'Preflight failed',
      badgeAdapterError: 'Adapter read failed',
      badgeImported: 'Imported',
      badgeFailed: 'Failed',
      badgeNotSelected: 'Not selected',
      badgeRedacted: 'Redacted',
      badgeDelta: 'Delta',
      badgeFullFallback: 'Full fallback',
      importDeltaNote: 'Delta mode (exportMode=delta): non-default overrides merge into the local effective configuration. Fields absent from the file are not deleted; only paths in removedPaths reset to schema defaults or are deleted.',
      deltaItemHint: 'Delta import: only non-default overrides are merged; other fields keep their local values.',
      deltaFallbackHint: 'This configuration row fell back to full export (imported as a full configuration).',
      deltaRemovedHint: 'Will reset to default / delete local override ({count}): {paths}',
      deltaRemovedMissingHint: '{count} removedPaths entries do not exist locally and were safely ignored: {paths}',
      deltaRemovedUnsupportedHint: '{count} removedPaths entries cannot be applied safely (for example deleting an array element directly or a path shape mismatch) and were ignored: {paths}',
      deltaRemovedProtectedHint: 'Skipped {count} removedPaths entries that conflict with redacted / omitted / local-only fields: {paths}',
      deltaArraySkippedHint: 'The local array does not match the sender baseline; kept the local array and skipped {count} element-level delta(s): {paths}',
      deltaVersionMismatchHint: 'Sender plugin version {sender} differs from local version {local}: removedPaths will reset fields to the receiver’s schema defaults.',
      importDeltaVersionWarn: '{count} delta plugin(s) in this document were exported from a different plugin version: removedPaths will reset fields to the receiver’s schema defaults. Review the field differences first.',
      fallbackReasonSchemaMissing: 'The configuration row has no readable schema, so defaults cannot be derived.',
      fallbackReasonSchemaUnderivable: 'The schema does not expose structured defaults (for example, it is only a validator function).',
      fallbackReasonSourceCostMeter: 'Cost-meter storage uses its own write interface.',
      fallbackReasonSourceTweakeroo: 'tweakeroo.json uses its own file storage.',
      fallbackReasonSourceLocalStorage: 'Browser localStorage settings use their own write interface.',
      fallbackReasonSourceAdapter: 'Extension adapters use their own read/write interface.',
      fallbackReasonUnknown: 'Schema defaults cannot be derived.',
      exportSummaryTitle: 'Export result',
      exportSummaryCounts: '{configCount} configuration(s): {deltaCount} delta · {fallbackCount} full fallback · {removedCount} reset-to-default · {arrayDeltaCount} array delta(s) · about {size}',
      exportSummaryFallbacks: 'These configuration rows fell back to full export:',
      exportFallbackRow: '{title}: full export fallback ({reason})',
      preservedSecretsHint: 'Preserved {count} existing local value(s): {paths}',
      missingSecretsHint: 'These redacted fields are missing locally and will not be written as placeholders: {paths}',
      omittedHint: 'Local fields are not exported and keep their local values on import: {paths}',
      preservedOmittedHint: 'Preserved local fields that are not shared: {paths}',
      legacyUnredactedHint: 'Legacy unredacted file: sensitive fields overwrite local values with the values from the file.',
      unredactedSensitiveHint: 'This file contains unredacted sensitive fields; importing overwrites local values with the file values.',
      adapterSource: 'Extension adapter',
      adapterErrorHint: 'Adapter {adapter} failed to read: {message}',
      matchedByPackage: 'Matched by plugin to local configuration row: {id}',
      changedFields: 'Fields to overwrite: {fields}',
      sensitiveNotSelectedHint: 'Contains possible secret fields and is unselected by default. Selecting it confirms the import.',
      dynamicHint: 'Contains a YAML dynamic expression (!!js). Exported as its JSON shape and written back by ConfigEditor on import.',
      selectAllImportable: 'Select importable',
      clearImportable: 'Clear',
      importSelectionCount: 'Selected {selected} plugin(s) · {total} importable',
      listSeparator: ', ',
      fieldsCount: '{count} field(s)',
      selectEntry: 'Select {title}',
      nonJsonHint: 'Contains values that cannot be represented as JSON; export is disabled.',
      nonJsonPaths: 'Non-JSON paths: {paths}',
      sensitivePaths: 'Possible sensitive fields: {paths}',
      importDropTitle: 'Choose a configuration file, or drop it here',
      importDropHint: 'Supports .json share files exported by this plugin, up to 5 MB',
      chooseFile: 'Choose file',
      pasteJson: 'Paste JSON',
      hidePaste: 'Hide paste box',
      pastePlaceholder: 'Paste the share file JSON here…',
      parseJson: 'Parse configuration',
      parsing: 'Parsing…',
      invalidFileType: 'Please choose a JSON file.',
      fileTooLarge: 'The file exceeds the 5 MB limit.',
      fileReadError: 'Could not read the file: {message}',
      previewErrorTitle: 'Could not parse the configuration',
      fileErrorTitle: 'Could not read the file',
      pastedFileName: 'Pasted JSON',
      replaceFile: 'Replace file',
      clearFile: 'Clear',
      importSummaryTitle: 'Shared file contents',
      importMeta: '{count} configuration(s) · exported {date}',
      importMetaNoDate: '{count} configuration(s)',
      sourceProfile: 'Source profile: {profile}',
      readyCount: '{count} importable',
      unchangedCount: '{count} unchanged',
      missingCount: '{count} not installed',
      ambiguousCount: '{count} ambiguous',
      blockedCount: '{count} not importable',
      readyHint: 'Will replace the current configuration with the shared one.',
      unchangedHint: 'Matches the current configuration; nothing to write.',
      missingHint: 'This plugin is not installed here and will be skipped.',
      ambiguousHint: 'Multiple installed plugins share this package name; the target is ambiguous.',
      blockedHint: 'Importing the config-share plugin itself is not supported.',
      preflightHint: 'The target plugin schema preflight failed; nothing will be written.',
      preflightError: 'Schema preflight failed: {message}',
      invalidCount: '{count} preflight failure(s)',
      diffTitle: 'Field changes',
      diffAdded: 'Added',
      diffRemoved: 'Removed',
      diffChanged: 'Changed',
      diffTruncated: 'Showing the first {shown} of {total} changes.',
      diffCount: 'Will change {count} field(s)',
      backupTitle: 'Local backup center',
      backupSubtitle: 'The current configuration is backed up before every import. Restoring previews first and backs up the current configuration again on confirm.',
      backupLoading: 'Loading backups…',
      backupEmptyTitle: 'No pre-import backups yet',
      backupEmptyBody: 'Backups appear here after an import writes a configuration.',
      backupPolicy: 'Keeps the newest {count} backups, up to {size} total.',
      backupFileMeta: '{configs} configuration(s) · {plugins} plugin(s) · {size}',
      backupModified: 'Saved {date}',
      backupRestore: 'Preview and restore',
      backupRestoring: 'Reading backup…',
      backupInvalid: '{count} backup file(s) could not be read and were ignored.',
      backupTotal: '{count} backup(s) · {size}',
      presetLabel: 'Export presets',
      presetPlaceholder: 'Choose a saved preset',
      presetApply: 'Apply preset',
      presetSave: 'Save current selection',
      presetDelete: 'Delete preset',
      presetNamePlaceholder: 'Preset name',
      presetNameRequired: 'Enter a preset name.',
      presetSelectionRequired: 'Select at least one plugin first.',
      presetSaved: 'Saved export preset: {name}',
      presetDeleted: 'Deleted export preset: {name}',
      presetApplied: 'Applied export preset: {name} ({count} plugins)',
      presetsSaveFailed: 'Could not save export presets: {message}',
      restoreNote: 'Previewing a restore from backup: {filename}. The current configuration is backed up again before import.',
      rulesSaveFailed: 'Could not save redaction rules: {message}',
      invalidPath: 'Invalid redaction path.',
      error_RULES_FAILED: 'Could not save redaction rules.',
      importButton: 'Import {count} selected plugin(s)',
      importing: 'Importing…',
      noImportable: 'No importable plugins',
      importDoneTitle: 'Import complete',
      importDoneSummary: '{imported} plugin(s) imported, {partial} partially imported, {failed} failed, {unchanged} unchanged, {skipped} skipped',
      backupSaved: 'Pre-import backup: {path}',
      copyPath: 'Copy path',
      importFailedTitle: 'Import request failed',
      startOver: 'Import another file',
      recheck: 'Recheck',
      retry: 'Retry',
      dismiss: 'Dismiss',
      error_INVALID_JSON: 'The file is not valid JSON.',
      error_INVALID_FORMAT: 'This is not a valid configuration share file.',
      error_UNSUPPORTED_VERSION: 'This share file version is not supported.',
      error_NO_CONFIGS: 'The share file contains no configurations.',
      error_TOO_MANY_CONFIGS: 'The share file contains too many configurations.',
      error_TOO_LARGE: 'The file exceeds the 5 MB limit.',
      error_INVALID_CONFIG: 'A configuration is invalid or nested too deeply.',
      error_ENTRY_NOT_FOUND: 'A selected plugin configuration is unavailable.',
      error_UNSUPPORTED_CONFIG: 'A configuration contains values that cannot be shared as JSON.',
      error_NO_SELECTION: 'Select at least one item.',
      error_BUSY: 'Another import is running; try again shortly.',
      error_BACKUP_FAILED: 'Could not create the pre-import backup; nothing was written.',
      error_FORBIDDEN: 'The request was refused.',
      error_NOT_FOUND: 'Endpoint not found.',
      error_METHOD_NOT_ALLOWED: 'Method not allowed.',
      error_UNSUPPORTED_MEDIA_TYPE: 'Unsupported content type.',
      error_INTERNAL: 'Internal plugin error.',
      error_BAD_REQUEST: 'The request was invalid.',
      error_PLUGIN_MANAGER_UNAVAILABLE: 'Could not read the installed plugin list.',
      error_NO_CONFIG: 'The selected plugin has no exportable configuration.',
      error_INVALID_FILE_TYPE: 'Please choose a JSON file.',
      error_FILE_READ_ERROR: 'Could not read the file.',
      error_NETWORK: 'Could not reach the DSH service.',
      error_HTTP: 'Request failed (HTTP {status}).',
      error_UNKNOWN: 'Something went wrong.',
      unknown: 'Unknown error',
    }

    const CSS = `
.cs-page{display:flex;flex-direction:column;gap:20px;width:100%;max-width:920px;margin:0 auto;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:14px;line-height:1.5;box-sizing:border-box}
.cs-page *,.cs-page *::before,.cs-page *::after{box-sizing:border-box}
.cs-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap}
.cs-head-copy{min-width:0;flex:1 1 320px}
.cs-title{margin:0;font-size:20px;line-height:28px;font-weight:600;letter-spacing:-.01em;color:var(--dsw-alias-label-primary)}
.cs-sub{margin:5px 0 0;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.55}
.cs-modes{display:inline-flex;padding:3px;border-radius:10px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);gap:2px;flex:none}
.cs-mode{border:0;background:transparent;color:var(--dsw-alias-label-secondary);padding:7px 16px;border-radius:8px;font:inherit;font-size:13px;font-weight:500;line-height:1.4;cursor:pointer;white-space:nowrap}
.cs-mode:hover{color:var(--dsw-alias-label-primary)}
.cs-mode[aria-pressed="true"]{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:0 1px 2px color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent)}
.cs-mode:focus-visible,.cs-btn:focus-visible,.cs-input:focus-visible,.cs-textarea:focus-visible,.cs-check:focus-visible,.cs-linkbtn:focus-visible,.cs-drop:focus-visible,.cs-row-toggle:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.cs-note{display:flex;align-items:flex-start;gap:10px;padding:11px 14px;border-radius:10px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 34%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 9%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.55}
.cs-note-icon{color:var(--dsw-alias-state-warn-primary);flex:none;margin-top:1px}
.cs-note-info{border-color:var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2)}
.cs-note-info .cs-note-icon{color:var(--dsw-alias-label-secondary)}
.cs-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;overflow:hidden}
.cs-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.cs-search{position:relative;flex:1 1 200px;min-width:150px;max-width:320px}
.cs-search-icon{position:absolute;left:10px;top:50%;transform:translateY(-50%);color:var(--dsw-alias-label-secondary);pointer-events:none}
.cs-input{width:100%;height:34px;padding:0 10px 0 32px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;outline:none}
.cs-input::placeholder,.cs-textarea::placeholder{color:var(--dsw-alias-label-secondary);opacity:.8}
.cs-toolbar-spacer{flex:1 1 auto}
.cs-toolbar-actions{display:flex;align-items:center;gap:8px;flex:none;margin-left:auto}
.cs-toolbar-count{color:var(--dsw-alias-label-secondary);font-size:12px;white-space:nowrap;font-variant-numeric:tabular-nums}
.cs-options{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:9px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.cs-check-label{display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-primary);cursor:pointer;white-space:nowrap}
.cs-check-label .cs-check{margin-top:0}
.cs-options-hint{font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.cs-options-hint[data-warn="true"]{color:var(--dsw-alias-state-warn-primary)}
.cs-review{display:flex;flex-direction:column;gap:10px;padding:14px;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-1)}
.cs-review-head{display:flex;align-items:flex-start;gap:10px}
.cs-review-icon{display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;flex:none;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);color:var(--dsw-alias-brand-primary)}
.cs-review-title{font-size:13.5px;font-weight:600;color:var(--dsw-alias-label-primary)}
.cs-review-note{font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary);margin-top:1px}
.cs-review-list{display:flex;flex-direction:column;gap:8px}
.cs-review-item{padding:10px 12px;border-radius:10px;background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l1)}
.cs-review-item-head{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.cs-review-item-title{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary)}
.cs-review-paths{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}
.cs-review-path{font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:11px;line-height:18px;padding:1px 6px;border-radius:5px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.cs-review-empty{font-size:12px;color:var(--dsw-alias-label-secondary);margin-top:4px}
.cs-review-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap}
.cs-review-section{display:flex;flex-direction:column;gap:1px}
.cs-review-section-title{font-size:11.5px;font-weight:600;color:var(--dsw-alias-label-secondary);margin-top:6px}
.cs-review-chip{display:inline-flex;align-items:center;gap:3px}
.cs-review-chip-remove{border:none;background:transparent;color:var(--dsw-alias-state-error-primary);cursor:pointer;font-size:14px;line-height:1;padding:0 2px}
.cs-review-chip-remove:disabled{opacity:.45;cursor:default}
.cs-review-toggle{display:inline-flex;align-items:center;gap:4px;cursor:pointer}
.cs-review-toggle[data-kept="true"] .cs-review-path{opacity:.55;text-decoration:line-through}
.cs-review-omitted{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,var(--dsw-alias-bg-layer-2));color:var(--dsw-alias-label-secondary)}
.cs-review-add{display:flex;align-items:center;gap:6px;margin-top:8px}
.cs-review-input{flex:1;min-width:0;font-size:12px}
.cs-presets{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:10px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.cs-presets-label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary);flex:none}
.cs-presets-spacer{flex:1;min-width:8px}
.cs-select{height:30px;padding:0 8px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:12px;outline:none}
.cs-preset-input{width:160px;flex:none;height:30px;font-size:12px}
.cs-filterbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.cs-filter{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-secondary);font-size:12px;cursor:pointer}
.cs-filter:hover{border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}
.cs-filter-active{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-base))}
.cs-filter-count{font-size:11px;opacity:.75}
.cs-subrow-check{margin-right:2px;flex:none}
.cs-advanced-toggle{margin-left:4px}
.cs-result-item{margin-top:8px;padding-top:8px;border-top:1px solid var(--dsw-alias-border-l1)}
.cs-result-item-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:2px}
.cs-result-row-hint{font-size:12px;color:var(--dsw-alias-state-warn-primary);margin-top:2px}
.cs-diff{margin-top:8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base);overflow:hidden}
.cs-diff-title{font-size:11.5px;font-weight:600;color:var(--dsw-alias-label-secondary);padding:6px 10px;background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l1)}
.cs-diff-list{display:flex;flex-direction:column;max-height:240px;overflow:auto}
.cs-diff-row{display:flex;align-items:flex-start;gap:6px;padding:4px 10px;font-size:11px;line-height:1.5;flex-wrap:wrap}
.cs-diff-kind{flex:none;padding:0 5px;border-radius:4px;font-weight:600;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary)}
.cs-diff-row[data-kind="added"] .cs-diff-kind{color:var(--dsw-alias-state-success-primary)}
.cs-diff-row[data-kind="removed"] .cs-diff-kind{color:var(--dsw-alias-state-error-primary)}
.cs-diff-row[data-kind="changed"] .cs-diff-kind{color:var(--dsw-alias-state-warn-primary)}
.cs-diff-path{font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:11px;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.cs-diff-before,.cs-diff-after{font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:11px;overflow-wrap:anywhere;max-width:100%}
.cs-diff-before{color:var(--dsw-alias-state-error-primary)}
.cs-diff-after{color:var(--dsw-alias-state-success-primary)}
.cs-diff-arrow{color:var(--dsw-alias-label-secondary)}
.cs-diff-more{padding:4px 10px;font-size:11px;color:var(--dsw-alias-label-secondary);border-top:1px solid var(--dsw-alias-border-l1)}
.cs-sort{position:relative;flex:none}
.cs-btn-sort{gap:5px;padding:0 11px}
.cs-sort-menu{position:absolute;top:calc(100% + 6px);right:0;z-index:30;min-width:224px;padding:6px;border-radius:12px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay);box-shadow:0 10px 28px color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent)}
.cs-sort-heading{padding:6px 10px 5px;font-size:11.5px;line-height:1.4;color:var(--dsw-alias-label-secondary)}
.cs-sort-option{display:flex;align-items:center;justify-content:space-between;gap:18px;width:100%;padding:8px 10px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:1.4;text-align:left;cursor:pointer;white-space:nowrap}
.cs-sort-option:hover,.cs-sort-option:focus-visible{background:var(--dsw-alias-bg-layer-2);outline:none}
.cs-sort-option:focus-visible{box-shadow:inset 0 0 0 2px var(--dsw-alias-brand-primary)}
.cs-sort-option[data-selected="true"]{font-weight:600}
.cs-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:34px;padding:0 13px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;font-weight:500;line-height:1.4;cursor:pointer;white-space:nowrap}
.cs-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}
.cs-btn:disabled{opacity:.45;cursor:not-allowed}
.cs-btn-primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary-foreground)}
.cs-btn-primary:hover:not(:disabled){background:var(--dsw-alias-brand-primary);filter:brightness(1.06)}
.cs-btn-ghost{border-color:transparent;background:transparent;color:var(--dsw-alias-label-secondary)}
.cs-btn-ghost:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.cs-btn-danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 32%,var(--dsw-alias-border-l1))}
.cs-list{display:flex;flex-direction:column}
.cs-row{border-bottom:1px solid var(--dsw-alias-border-l1);transition:background .12s ease}
.cs-row:last-child{border-bottom:0}
.cs-row[data-selected="true"]{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,transparent);box-shadow:inset 2px 0 0 var(--dsw-alias-brand-primary)}
.cs-row:hover{background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 70%,transparent)}
.cs-row[data-selected="true"]:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,transparent)}
.cs-row-main{display:flex;align-items:flex-start;gap:12px;padding:12px 14px}
.cs-check{flex:none;width:16px;height:16px;margin:2px 0 0;accent-color:var(--dsw-alias-brand-primary);cursor:pointer}
.cs-check:disabled{cursor:not-allowed;opacity:.45}
.cs-row-body{flex:1;min-width:0}
.cs-row-titleline{display:flex;align-items:center;gap:7px;flex-wrap:wrap;min-width:0}
.cs-row-title{font-size:13.5px;line-height:1.45;font-weight:600;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.cs-row-icon{flex:none;width:24px;height:24px;border-radius:7px;object-fit:contain;background:var(--dsw-alias-bg-layer-2)}
.cs-row-version{color:var(--dsw-alias-label-secondary);font-size:11px;line-height:18px;white-space:nowrap}
.cs-code{font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:11.5px}
.cs-id{color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);padding:1px 6px;border-radius:5px;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.cs-row-module{margin-top:3px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.45;overflow-wrap:anywhere}
.cs-row-meta{display:flex;align-items:center;gap:6px 8px;flex-wrap:wrap;margin-top:6px}
.cs-row-meta-text{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.45}
.cs-row-side{display:flex;align-items:center;gap:4px;flex:none;margin-left:auto}
.cs-badge{display:inline-flex;align-items:center;gap:4px;padding:1px 7px;border-radius:999px;font-size:11px;line-height:18px;font-weight:500;white-space:nowrap;border:1px solid transparent;max-width:100%}
.cs-badge-muted{color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l1)}
.cs-badge-brand{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 28%,transparent)}
.cs-badge-warn{color:var(--dsw-alias-state-warn-primary);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,transparent)}
.cs-badge-success{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 11%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 28%,transparent)}
.cs-badge-error{color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 28%,transparent)}
.cs-linkbtn{display:inline-flex;align-items:center;gap:4px;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:1.4;padding:3px 6px;border-radius:6px;cursor:pointer;white-space:nowrap}
.cs-linkbtn:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}
.cs-row-toggle{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:1.4;padding:4px 7px;border-radius:6px;cursor:pointer;white-space:nowrap}
.cs-row-toggle:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}
.cs-json{margin:0 14px 14px 42px;padding:11px 12px;border-radius:8px;background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:11.5px;line-height:1.55;overflow:auto;max-height:240px;white-space:pre;tab-size:2}
.cs-row-hint{margin:6px 0 0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.5;overflow-wrap:anywhere}
.cs-row-hint-warn{color:var(--dsw-alias-state-warn-primary)}
.cs-plugin-rows{display:flex;flex-direction:column;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base)}
.cs-subrow{padding:10px 14px 10px 42px;border-bottom:1px solid var(--dsw-alias-border-l1);min-width:0}
.cs-subrow:last-child{border-bottom:0}
.cs-subrow-head{display:flex;align-items:center;gap:7px;flex-wrap:wrap;min-width:0}
.cs-subrow-title{font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.cs-subrow-meta{display:flex;align-items:center;gap:6px 8px;flex-wrap:wrap;margin-top:4px}
.cs-subrow-json{margin:8px 0 0;padding:10px 12px;border-radius:8px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:11.5px;line-height:1.55;overflow:auto;max-height:220px;white-space:pre;tab-size:2}
.cs-subrow-actions{display:flex;align-items:center;gap:4px;flex:none;margin-left:auto}
.cs-group-summary{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px}
.cs-group-hint{margin-top:5px}
.cs-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:42px 20px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:13px}
.cs-empty-icon{color:var(--dsw-alias-label-secondary);opacity:.65;margin-bottom:4px}
.cs-empty-title{color:var(--dsw-alias-label-primary);font-weight:600;font-size:14px}
.cs-empty .cs-btn{margin-top:8px}
.cs-errorbox{display:flex;align-items:flex-start;gap:10px;padding:13px 14px;border-radius:10px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 30%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.55}
.cs-errorbox-icon{color:var(--dsw-alias-state-error-primary);flex:none;margin-top:1px}
.cs-errorbox-body{flex:1;min-width:0}
.cs-errorbox-title{font-weight:600;margin-bottom:2px}
.cs-errorbox-detail{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.cs-notice{display:flex;align-items:flex-start;gap:9px;padding:10px 13px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.55}
.cs-notice[data-kind="success"]{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 30%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 9%,var(--dsw-alias-bg-layer-1))}
.cs-notice[data-kind="error"]{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 30%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,var(--dsw-alias-bg-layer-1))}
.cs-notice[data-kind="warn"]{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,var(--dsw-alias-bg-layer-1))}
.cs-notice-icon{flex:none;margin-top:2px;color:var(--dsw-alias-label-secondary)}
.cs-notice[data-kind="success"] .cs-notice-icon{color:var(--dsw-alias-state-success-primary)}
.cs-notice[data-kind="error"] .cs-notice-icon{color:var(--dsw-alias-state-error-primary)}
.cs-notice[data-kind="warn"] .cs-notice-icon{color:var(--dsw-alias-state-warn-primary)}
.cs-notice-text{flex:1;min-width:0;overflow-wrap:anywhere}
.cs-drop{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:30px 20px;border:1.5px dashed var(--dsw-alias-border-l2);border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 45%,transparent);text-align:center;cursor:pointer;transition:border-color .15s ease,background .15s ease}
.cs-drop:hover,.cs-drop[data-active="true"]{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.cs-drop-icon{display:flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);color:var(--dsw-alias-brand-primary);margin-bottom:3px}
.cs-drop-title{font-size:13.5px;font-weight:600;color:var(--dsw-alias-label-primary)}
.cs-drop-hint{font-size:12px;color:var(--dsw-alias-label-secondary)}
.cs-import-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cs-paste{margin-top:10px;display:flex;flex-direction:column;gap:8px}
.cs-textarea{width:100%;min-height:150px;resize:vertical;padding:10px 12px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:12px;line-height:1.55;outline:none}
.cs-paste-actions{display:flex;justify-content:flex-end;gap:8px}
.cs-filebar{display:flex;align-items:center;gap:10px;padding:11px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);min-width:0}
.cs-filebar-icon{display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);flex:none}
.cs-filebar-body{flex:1;min-width:0}
.cs-filebar-name{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cs-filebar-meta{font-size:12px;color:var(--dsw-alias-label-secondary);margin-top:1px;overflow-wrap:anywhere}
.cs-filebar-actions{display:flex;align-items:center;gap:4px;flex:none}
.cs-summary{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:10px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base)}
.cs-summary-label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary);margin-right:2px}
.cs-summary-actions{display:flex;align-items:center;gap:4px;margin-left:auto;flex-wrap:wrap}
.cs-import-footer{position:sticky;bottom:0;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:12px 14px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.cs-import-footer-text{font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.5}
.cs-import-footer-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-left:auto}
.cs-result{display:flex;flex-direction:column;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;overflow:hidden;background:var(--dsw-alias-bg-layer-1)}
.cs-result-head{display:flex;align-items:flex-start;gap:10px;padding:13px 14px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.cs-result-icon{display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;flex:none;background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent);color:var(--dsw-alias-state-success-primary)}
.cs-result[data-failed="true"] .cs-result-icon{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);color:var(--dsw-alias-state-warn-primary)}
.cs-result-title{font-size:13.5px;font-weight:600;color:var(--dsw-alias-label-primary)}
.cs-result-summary{font-size:12px;color:var(--dsw-alias-label-secondary);margin-top:1px;overflow-wrap:anywhere}
.cs-backup{display:flex;align-items:flex-start;gap:8px;padding:10px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary)}
.cs-backup-icon{color:var(--dsw-alias-state-success-primary);flex:none;margin-top:2px}
.cs-backup-body{flex:1;min-width:0}
.cs-backup-path{overflow-wrap:anywhere}
.cs-backup-heading{display:flex;flex-direction:column;gap:2px;min-width:0}
.cs-backup-list{display:flex;flex-direction:column}
.cs-backup-card{padding:12px 14px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.cs-backup-card:last-child{border-bottom:none}
.cs-backup-head{display:flex;align-items:flex-start;gap:10px;flex-wrap:wrap}
.cs-backup-head .cs-backup-body{flex:1;min-width:200px}
.cs-backup-title{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.cs-backup-meta{font-size:12px;color:var(--dsw-alias-label-secondary);margin-top:2px;line-height:1.5}
.cs-backup-head .cs-btn{flex:none}
.cs-plugin-list-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:11px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.cs-plugin-list-preview{margin:0;padding:12px 14px;max-height:340px;overflow:auto;font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:12px;line-height:1.6;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);white-space:pre-wrap;overflow-wrap:anywhere}
.cs-plugin-list-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;padding:10px 14px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.cs-result-row{display:flex;align-items:flex-start;gap:10px;padding:10px 14px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.cs-result-row:last-child{border-bottom:0}
.cs-result-row-body{flex:1;min-width:0}
.cs-result-row-error{margin-top:3px;color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:1.5;overflow-wrap:anywhere}
.cs-footer-note{font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.55}
.cs-spinner{width:13px;height:13px;border-radius:50%;border:2px solid color-mix(in srgb,var(--dsw-alias-label-secondary) 35%,transparent);border-top-color:var(--dsw-alias-label-secondary);animation:cs-spin .8s linear infinite;flex:none}
@keyframes cs-spin{to{transform:rotate(360deg)}}
@media (max-width:720px){
  .cs-head{align-items:stretch}
  .cs-modes{align-self:flex-start}
  .cs-toolbar{padding:10px 12px}
  .cs-row-main{padding:11px 12px;gap:10px}
  .cs-row-side{flex-wrap:wrap;justify-content:flex-end}
  .cs-json{margin:0 12px 12px 38px}
  .cs-import-footer{align-items:stretch}
  .cs-import-footer-actions{margin-left:0;width:100%}
  .cs-import-footer-actions .cs-btn{flex:1 1 auto}
  .cs-filebar{padding:10px 12px;flex-wrap:wrap}
  .cs-filebar-actions{margin-left:auto}
  .cs-sort-menu{left:0;right:auto}
}
@media (pointer: coarse){
  .cs-input,.cs-textarea{font-size:16px}
}
@media (prefers-reduced-motion:reduce){
  .cs-spinner{animation:none}
  .cs-row,.cs-drop{transition:none}
}
`

    function formatBytes(bytes) {
      const value = Number(bytes)
      if (!Number.isFinite(value) || value <= 0) return '0 B'
      if (value < 1024) return Math.round(value) + ' B'
      if (value < 1024 * 1024) {
        const kb = value / 1024
        return (kb < 10 ? kb.toFixed(1) : String(Math.round(kb))) + ' KB'
      }
      return (value / 1024 / 1024).toFixed(1) + ' MB'
    }

    function formatDate(value) {
      if (!value) return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return ''
      try {
        return date.toLocaleString()
      } catch (error) {
        return date.toISOString()
      }
    }

    function errorFrom(error) {
      if (error && error.api === true) {
        return { code: error.code || 'UNKNOWN', detail: error.detail || '', status: error.status || 0 }
      }
      return { code: 'NETWORK', detail: String((error && error.message) || error || ''), status: 0 }
    }

    function errorText(error, t) {
      if (!error) return ''
      const code = error.code || 'UNKNOWN'
      let text
      if (code === 'HTTP') text = t('error_HTTP', { status: String(error.status || '?') })
      else {
        const key = 'error_' + code
        const translated = t(key)
        text = translated === key ? t('error_UNKNOWN') : translated
      }
      return error.detail ? text + ' — ' + error.detail : text
    }

    class ApiError extends Error {
      constructor(code, detail, status) {
        super(detail || code)
        this.name = 'ApiError'
        this.api = true
        this.code = code || 'UNKNOWN'
        this.detail = detail || ''
        this.status = status || 0
      }
    }

    async function api(path, body) {
      let response
      try {
        response = await fetch(BASE + path, body === undefined
          ? { cache: 'no-store' }
          : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      } catch (error) {
        throw new ApiError('NETWORK', String((error && error.message) || error), 0)
      }
      let data = null
      try {
        data = await response.json()
      } catch (error) {}
      if (!response.ok || !data || data.ok !== true) {
        const failure = data && data.error
        if (failure) throw new ApiError(failure.code || 'HTTP', failure.message || '', response.status)
        throw new ApiError('HTTP', '', response.status)
      }
      return data
    }

    async function copyToClipboard(text) {
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(text)
          return true
        }
      } catch (error) {}
      try {
        if (typeof document === 'undefined') return false
        const area = document.createElement('textarea')
        area.value = text
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.top = '-1000px'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(area)
        return ok === true
      } catch (error) {
        return false
      }
    }

    function downloadJson(filename, value) {
      const blob = new Blob([JSON.stringify(value, null, 2) + '\n'], { type: 'application/json;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      link.style.display = 'none'
      link.click()
      setTimeout(function () { URL.revokeObjectURL(url) }, 5000)
    }

    function downloadText(filename, text) {
      const blob = new Blob([String(text)], { type: 'text/plain;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      link.style.display = 'none'
      link.click()
      setTimeout(function () { URL.revokeObjectURL(url) }, 5000)
    }

    function Icon(props) {
      const name = props.name
      const size = props.size || 16
      const common = {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        style: { flex: 'none', display: 'block' },
      }
      if (name === 'download') return h('svg', common, h('path', { d: 'M12 3v12' }), h('path', { d: 'm7 10 5 5 5-5' }), h('path', { d: 'M5 21h14' }))
      if (name === 'upload') return h('svg', common, h('path', { d: 'M12 16V4' }), h('path', { d: 'm7 9 5-5 5 5' }), h('path', { d: 'M5 21h14' }))
      if (name === 'search') return h('svg', common, h('circle', { cx: 11, cy: 11, r: 7 }), h('path', { d: 'm20 20-3.5-3.5' }))
      if (name === 'warning') return h('svg', common, h('path', { d: 'M12 3 2.5 20h19L12 3Z' }), h('path', { d: 'M12 9v5' }), h('path', { d: 'M12 17.5v.01' }))
      if (name === 'info') return h('svg', common, h('circle', { cx: 12, cy: 12, r: 9 }), h('path', { d: 'M12 11v5' }), h('path', { d: 'M12 8v.01' }))
      if (name === 'copy') return h('svg', common, h('rect', { x: 9, y: 9, width: 11, height: 11, rx: 2 }), h('path', { d: 'M5 15V5a2 2 0 0 1 2-2h10' }))
      if (name === 'check') return h('svg', common, h('path', { d: 'm4 12 5 5L20 6' }))
      if (name === 'close') return h('svg', common, h('path', { d: 'M6 6l12 12' }), h('path', { d: 'M18 6 6 18' }))
      if (name === 'file') return h('svg', common, h('path', { d: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Z' }), h('path', { d: 'M14 3v6h6' }))
      if (name === 'refresh') return h('svg', common, h('path', { d: 'M20 11a8 8 0 0 0-14.9-4L3 9' }), h('path', { d: 'M3 4v5h5' }), h('path', { d: 'M4 13a8 8 0 0 0 14.9 4L21 15' }), h('path', { d: 'M21 20v-5h-5' }))
      if (name === 'shield') return h('svg', common, h('path', { d: 'M12 3 4 6v6c0 5 3.5 7.5 8 9 4.5-1.5 8-4 8-9V6l-8-3Z' }), h('path', { d: 'm9 12 2 2 4-4' }))
      if (name === 'arrow-up') return h('svg', common, h('path', { d: 'M12 20V5' }), h('path', { d: 'm6 11 6-6 6 6' }))
      if (name === 'arrow-down') return h('svg', common, h('path', { d: 'M12 4v15' }), h('path', { d: 'm6 13 6 6 6-6' }))
      if (name === 'chevron') return h('svg', common, h('path', { d: 'm6 9 6 6 6-6' }))
      if (name === 'chevron-up') return h('svg', common, h('path', { d: 'm6 15 6-6 6 6' }))
      return h('svg', common, h('circle', { cx: 12, cy: 12, r: 9 }))
    }

    function Badge(props) {
      return h('span', { className: 'cs-badge cs-badge-' + (props.tone || 'muted') }, props.children)
    }

    function statusTone(status) {
      if (status === 'ready' || status === 'imported' || status === 'partial_importable') return 'brand'
      if (status === 'unchanged') return 'muted'
      if (status === 'missing' || status === 'not_selected' || status === 'partial' || status === 'partial_missing') return 'warn'
      return 'error'
    }

    function statusLabel(status, t) {
      const keys = {
        ready: 'badgeReady',
        unchanged: 'badgeUnchanged',
        missing: 'badgeMissing',
        ambiguous: 'badgeAmbiguous',
        blocked: 'badgeBlocked',
        invalid: 'badgeInvalid',
        imported: 'badgeImported',
        failed: 'badgeFailed',
        not_selected: 'badgeNotSelected',
        partial: 'badgePartial',
        partial_importable: 'badgePartialImport',
        partial_missing: 'badgePartialMissing',
      }
      return t(keys[status] || 'badgeFailed')
    }

    function statusHint(status, t) {
      if (status === 'ready') return t('readyHint')
      if (status === 'partial_importable') return t('readyHint')
      if (status === 'unchanged') return t('unchangedHint')
      if (status === 'missing' || status === 'partial_missing') return t('missingHint')
      if (status === 'ambiguous') return t('ambiguousHint')
      if (status === 'blocked') return t('blockedHint')
      if (status === 'invalid') return t('preflightHint')
      return ''
    }

    function sortPlugins(plugins, mode) {
      const indexed = (Array.isArray(plugins) ? plugins : []).map(function (plugin, index) {
        return { plugin: plugin, index: index }
      })
      function timeOf(plugin) {
        const raw = plugin && plugin.installedAt ? Date.parse(plugin.installedAt) : NaN
        return Number.isFinite(raw) ? raw : null
      }
      indexed.sort(function (left, right) {
        if (mode === 'name') {
          const leftName = String((left.plugin && (left.plugin.title || left.plugin.name)) || '')
          const rightName = String((right.plugin && (right.plugin.title || right.plugin.name)) || '')
          const byName = leftName.localeCompare(rightName, undefined, { numeric: true, sensitivity: 'base' })
          return byName !== 0 ? byName : left.index - right.index
        }
        if (mode === 'newest' || mode === 'oldest') {
          const leftTime = timeOf(left.plugin)
          const rightTime = timeOf(right.plugin)
          if (leftTime === null && rightTime !== null) return 1
          if (leftTime !== null && rightTime === null) return -1
          if (leftTime !== null && rightTime !== null && leftTime !== rightTime) {
            return mode === 'newest' ? rightTime - leftTime : leftTime - rightTime
          }
          return left.index - right.index
        }
        const leftRank = left.plugin && left.plugin.exportable === true ? 0 : 1
        const rightRank = right.plugin && right.plugin.exportable === true ? 0 : 1
        return leftRank - rightRank || left.index - right.index
      })
      return indexed.map(function (entry) { return entry.plugin })
    }

    function exportableRowsOf(plugin) {
      return (plugin.rows || []).filter(function (row) { return row.empty !== true && row.exportable !== false })
    }

    const SESSION_MANAGER_LOCAL_ID = 'session-manager-local'
    const SESSION_MANAGER_LOCAL_KEYS = [
      'dsh-session-manager-auto-check',
      'dsh-session-manager-registry',
      'dsh-session-manager-dialog-opacity',
      'dsh-session-manager-footer-icon-only',
      'dsh-session-manager-archive-shortcut',
      'dsh-session-manager-sidebar-marks',
      'dsh-session-manager.groups.v1',
      'dsh-session-manager.sidebar-hidden-groups.v1',
      'dsh-session-manager.sidebar-hidden-workspaces.v1',
    ]

    const NOTIFY_ME_LOCAL_ID = 'notify-me-local'
    const WORKBUDDY_LOCAL_ID = 'workbuddy-local'
    const NOTIFY_ME_STORAGE_KEY = 'dshNotifyMe.config'
    const WORKBUDDY_ICON_KEY = 'dsh-connect-workbuddy.icon-style'
    const NOTIFY_ME_SAFE_KEYS = [
      'enabled',
      'language',
      'attentionHiddenOnly',
      'currentHiddenOnly',
      'doneHiddenOnly',
      'donePolicy',
      'idleMinutes',
      'autoDismiss',
      'keepOnReturn',
      'dockBadge',
      'ignoreSubagent',
      'muteRowButton',
      'sound',
      'soundDone',
      'soundAttention',
      'volume',
      'autoFocus',
      'quickActions',
    ]
    const LOCAL_STORAGE_ADAPTERS = {
      'dsh-session-manager': { rowId: SESSION_MANAGER_LOCAL_ID, title: '界面设置' },
      'dsh-notify-me': { rowId: NOTIFY_ME_LOCAL_ID, title: '通知偏好' },
      'dsh-connect-workbuddy': { rowId: WORKBUDDY_LOCAL_ID, title: '界面图标设置' },
    }

    function isRecord(value) {
      return value !== null && typeof value === 'object' && !Array.isArray(value)
    }

    function readSessionManagerLocalSettings() {
      const config = {}
      try {
        if (typeof window === 'undefined' || !window.localStorage) return config
        for (const key of SESSION_MANAGER_LOCAL_KEYS) {
          const value = window.localStorage.getItem(key)
          if (value !== null) config[key] = value
        }
      } catch (error) {}
      return config
    }

    function readNotifyMeLocalSettings() {
      const config = {}
      try {
        if (typeof window === 'undefined' || !window.localStorage) return config
        const raw = window.localStorage.getItem(NOTIFY_ME_STORAGE_KEY)
        if (raw === null) return config
        const parsed = JSON.parse(raw)
        if (!isRecord(parsed)) return config
        for (const key of NOTIFY_ME_SAFE_KEYS) {
          if (Object.prototype.hasOwnProperty.call(parsed, key)) config[key] = parsed[key]
        }
      } catch (error) {}
      return config
    }

    function readWorkbuddyLocalSettings() {
      const config = {}
      try {
        if (typeof window === 'undefined' || !window.localStorage) return config
        const value = window.localStorage.getItem(WORKBUDDY_ICON_KEY)
        if (value === 'claude' || value === 'original') config.iconStyle = value
      } catch (error) {}
      return config
    }

    function localSettingsPayload() {
      return {
        [SESSION_MANAGER_LOCAL_ID]: readSessionManagerLocalSettings(),
        [NOTIFY_ME_LOCAL_ID]: readNotifyMeLocalSettings(),
        [WORKBUDDY_LOCAL_ID]: readWorkbuddyLocalSettings(),
      }
    }

    function requireLocalStorage() {
      if (typeof window === 'undefined' || !window.localStorage) throw new Error('localStorage is unavailable')
      return window.localStorage
    }

    function applySessionManagerLocalSettings(config) {
      if (!isRecord(config)) return
      const keys = SESSION_MANAGER_LOCAL_KEYS.filter(function (key) { return Object.prototype.hasOwnProperty.call(config, key) })
      if (keys.length === 0) return
      const storage = requireLocalStorage()
      for (const key of keys) {
        const value = config[key]
        if (value === null || value === undefined) storage.removeItem(key)
        else storage.setItem(key, String(value))
      }
    }

    function applyNotifyMeLocalSettings(config) {
      if (!isRecord(config)) return
      const storage = requireLocalStorage()
      let existing = {}
      const raw = storage.getItem(NOTIFY_ME_STORAGE_KEY)
      if (raw !== null) {
        let parsed
        try {
          parsed = JSON.parse(raw)
        } catch (error) {
          throw new Error('notify-me localStorage config is not valid JSON')
        }
        if (!isRecord(parsed)) throw new Error('notify-me localStorage config is not an object')
        existing = parsed
      }
      for (const key of NOTIFY_ME_SAFE_KEYS) {
        if (!Object.prototype.hasOwnProperty.call(config, key)) continue
        if (config[key] === null || config[key] === undefined) delete existing[key]
        else existing[key] = config[key]
      }
      storage.setItem(NOTIFY_ME_STORAGE_KEY, JSON.stringify(existing))
    }

    function applyWorkbuddyLocalSettings(config) {
      if (!isRecord(config)) return
      const storage = requireLocalStorage()
      const value = config.iconStyle
      if (value === 'claude' || value === 'original') storage.setItem(WORKBUDDY_ICON_KEY, value)
      else storage.removeItem(WORKBUDDY_ICON_KEY)
    }

    function applyLocalSettings(rowId, config) {
      if (rowId === SESSION_MANAGER_LOCAL_ID) applySessionManagerLocalSettings(config)
      else if (rowId === NOTIFY_ME_LOCAL_ID) applyNotifyMeLocalSettings(config)
      else if (rowId === WORKBUDDY_LOCAL_ID) applyWorkbuddyLocalSettings(config)
    }

    function mergeLocalSettingsIntoPlugins(plugins, localConfig) {
      const settings = isRecord(localConfig) ? localConfig : {}
      return (plugins || []).map(function (plugin) {
        const adapter = LOCAL_STORAGE_ADAPTERS[plugin.name]
        if (!adapter) return plugin
        const config = isRecord(settings[adapter.rowId]) ? settings[adapter.rowId] : {}
        const keys = Object.keys(config)
        let found = false
        const rows = (plugin.rows || []).map(function (row) {
          if (row.id !== adapter.rowId) return row
          found = true
          return {
            ...row,
            source: 'localStorage',
            config: config,
            empty: keys.length === 0,
            fieldCount: keys.length,
            size: keys.length === 0 ? 0 : JSON.stringify(config).length,
            exportable: true,
            nonJson: false,
            sensitive: [],
            hasSensitive: false,
            dynamic: false,
          }
        })
        if (!found) {
          rows.push({
            id: adapter.rowId,
            name: plugin.name,
            title: adapter.title,
            source: 'localStorage',
            config: config,
            empty: keys.length === 0,
            fieldCount: keys.length,
            size: keys.length === 0 ? 0 : JSON.stringify(config).length,
            exportable: true,
            nonJson: false,
            sensitive: [],
            hasSensitive: false,
            dynamic: false,
          })
        }
        const exportableRows = rows.filter(function (row) { return row.empty !== true && row.exportable !== false })
        return {
          ...plugin,
          rows: rows,
          exportable: plugin.isSelf !== true && exportableRows.length > 0 && plugin.hasNonJson !== true,
          empty: exportableRows.length === 0,
          hasSensitive: exportableRows.some(function (row) { return row.hasSensitive === true }),
          dynamic: exportableRows.some(function (row) { return row.dynamic === true }),
        }
      })
    }

    function sourceLabel(source, t) {
      if (source === 'cost-meter') return t('sourceCostMeter')
      if (source === 'tweakeroo-file') return t('sourceTweakeroo')
      if (source === 'localStorage') return t('sourceLocalStorage')
      if (source === 'adapter') return t('adapterSource')
      return ''
    }

    function aggregateSensitive(rows) {
      const paths = []
      for (const row of rows) {
        for (const path of row.sensitive || []) {
          if (!paths.includes(path)) paths.push(path)
        }
      }
      return paths.slice(0, 12)
    }

    function PluginSubrow(props) {
      const { row, showTitle, open, onToggle, t } = props
      const canPreview = row.nonJson !== true && row.empty !== true
      const hints = []
      if (row.nonJson) hints.push({
        key: 'nonjson',
        text: t('nonJsonHint') + (Array.isArray(row.nonJsonPaths) && row.nonJsonPaths.length > 0 ? ' ' + t('nonJsonPaths', { paths: row.nonJsonPaths.join(t('listSeparator')) }) : ''),
        warn: true,
      })
      if (row.hasSensitive) hints.push({ key: 'sensitive', text: t('sensitivePaths', { paths: row.sensitive.join(t('listSeparator')) }), warn: true })
      if (row.dynamic) hints.push({ key: 'dynamic', text: t('dynamicHint'), warn: false })
      return h('div', { className: 'cs-subrow' },
        h('div', { className: 'cs-subrow-head' },
          showTitle ? h('span', { className: 'cs-subrow-title' }, row.title) : null,
          h('code', { className: 'cs-code cs-id', title: row.id }, row.id),
          row.source && row.source !== 'config' ? h(Badge, { tone: 'muted' }, sourceLabel(row.source, t)) : null,
          row.empty ? h(Badge, { tone: 'muted' }, t('rowEmptyNotExported')) : null,
          row.nonJson ? h(Badge, { tone: 'error' }, t('badgeNonJson')) : null,
          row.hasSensitive ? h(Badge, { tone: 'warn' }, t('badgeSensitive')) : null,
          row.dynamic ? h(Badge, { tone: 'warn' }, t('badgeDynamic')) : null,
          canPreview ? h('div', { className: 'cs-subrow-actions' },
            h('button', {
              type: 'button',
              className: 'cs-row-toggle',
              onClick: onToggle,
              'aria-expanded': open ? 'true' : 'false',
            }, open ? t('hidePreview') : t('preview'))
          ) : null
        ),
        !row.empty ? h('div', { className: 'cs-subrow-meta' },
          h('span', { className: 'cs-row-meta-text' }, t('fieldsCount', { count: String(row.fieldCount) }) + ' · ' + formatBytes(row.size))
        ) : null,
        hints.map(function (line) {
          return h('div', { key: line.key, className: 'cs-row-hint' + (line.warn ? ' cs-row-hint-warn' : '') }, line.text)
        }),
        open && canPreview ? h('pre', { className: 'cs-subrow-json' }, JSON.stringify(row.config, null, 2)) : null
      )
    }

    function EntryRow(props) {
      const { plugin, selected, expanded, onToggle, onExpand, t } = props
      const [openRows, setOpenRows] = useState(function () { return new Set() })
      const disabled = plugin.exportable !== true
      const exportableRows = exportableRowsOf(plugin)
      const totalFields = exportableRows.reduce(function (sum, row) { return sum + Number(row.fieldCount || 0) }, 0)
      const totalSize = exportableRows.reduce(function (sum, row) { return sum + Number(row.size || 0) }, 0)
      const sensitivePaths = aggregateSensitive(exportableRows)

      function toggleRow(id) {
        setOpenRows(function (previous) {
          const next = new Set(previous)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        })
      }

      const badges = []
      if (plugin.isSelf) badges.push(h(Badge, { key: 'self', tone: 'muted' }, t('badgeSelf')))
      if (plugin.enabled === false) badges.push(h(Badge, { key: 'disabled', tone: 'warn' }, t('badgeDisabled')))
      if (plugin.empty && !plugin.isSelf) badges.push(h(Badge, { key: 'empty', tone: 'muted' }, t('badgeEmpty')))
      if (plugin.hasNonJson) badges.push(h(Badge, { key: 'nonjson', tone: 'error' }, t('badgeNonJson')))
      if (plugin.hasSensitive) badges.push(h(Badge, { key: 'sensitive', tone: 'warn' }, t('badgeSensitive')))
      if (plugin.dynamic) badges.push(h(Badge, { key: 'dynamic', tone: 'warn' }, t('badgeDynamic')))
      if (plugin.hasAdapterErrors) badges.push(h(Badge, { key: 'adapter-error', tone: 'error' }, t('badgeAdapterError')))

      const hints = []
      if (plugin.isSelf) hints.push({ key: 'self', text: t('pluginSelfHint'), warn: false })
      else if (plugin.enabled === false) hints.push({ key: 'disabled', text: t('pluginDisabledHint'), warn: true })
      else if (plugin.hasNonJson) hints.push({ key: 'nonjson', text: t('pluginNonJsonHint'), warn: true })
      else if (plugin.empty) hints.push({ key: 'empty', text: t('pluginEmptyHint'), warn: false })
      if (sensitivePaths.length > 0) hints.push({ key: 'sensitive', text: t('sensitivePaths', { paths: sensitivePaths.join(t('listSeparator')) }), warn: true })
      if (plugin.dynamic) hints.push({ key: 'dynamic', text: t('dynamicHint'), warn: false })
      for (const [index, failure] of (Array.isArray(plugin.adapterErrors) ? plugin.adapterErrors : []).entries()) {
        hints.push({
          key: 'adapter-error-' + index,
          text: t('adapterErrorHint', { adapter: failure.title || failure.adapterId || 'adapter', message: failure.message || '' }),
          warn: true,
        })
      }

      const metaBits = []
      if (plugin.rows.length > 0) {
        metaBits.push(t('rowsCount', { count: String(plugin.rows.length) }) + (exportableRows.length > 0 ? ' · ' + t('fieldsCount', { count: String(totalFields) }) + ' · ' + formatBytes(totalSize) : ''))
      }
      const installedText = plugin.installedAt ? formatDate(plugin.installedAt) : ''
      if (installedText) metaBits.push(t('installedAt', { date: installedText }))
      const metaText = metaBits.join(' · ')

      return h('div', { className: 'cs-row', 'data-selected': selected ? 'true' : undefined, 'data-plugin-name': plugin.name },
        h('div', { className: 'cs-row-main' },
          h('input', {
            type: 'checkbox',
            className: 'cs-check',
            checked: selected,
            disabled: disabled,
            onChange: function () { onToggle(plugin.name) },
            'aria-label': t('selectEntry', { title: plugin.title }),
          }),
          plugin.icon ? h('img', { className: 'cs-row-icon', src: plugin.icon, alt: '' }) : null,
          h('div', { className: 'cs-row-body' },
            h('div', { className: 'cs-row-titleline' },
              h('span', { className: 'cs-row-title' }, plugin.title),
              plugin.version ? h('span', { className: 'cs-row-version' }, 'v' + plugin.version) : null,
              badges
            ),
            h('div', { className: 'cs-row-module cs-code', title: plugin.name }, plugin.name),
            metaText !== '' ? h('div', { className: 'cs-row-meta' }, h('span', { className: 'cs-row-meta-text' }, metaText)) : null,
            hints.map(function (line) {
              return h('div', { key: line.key, className: 'cs-row-hint' + (line.warn ? ' cs-row-hint-warn' : '') }, line.text)
            })
          ),
          plugin.rows.length > 0 ? h('div', { className: 'cs-row-side' },
            h('button', {
              type: 'button',
              className: 'cs-row-toggle',
              onClick: function () { onExpand(plugin.name) },
              'aria-expanded': expanded ? 'true' : 'false',
            }, expanded ? t('collapse') : t('details'))
          ) : null
        ),
        expanded && plugin.rows.length > 0 ? h('div', { className: 'cs-plugin-rows' },
          plugin.rows.map(function (row) {
            return h(PluginSubrow, {
              key: row.id,
              row: row,
              showTitle: plugin.rows.length > 1 || row.title !== plugin.title,
              open: openRows.has(row.id),
              onToggle: function () { toggleRow(row.id) },
              t: t,
            })
          })
        ) : null
      )
    }

    function ReviewPanel(props) {
      const { plugins, redact, rules, t, busy, rulesBusy, onConfirm, onCancel, onSetRule, onAddRedact, exportMode, deltaDraft, deltaLoading, deltaError } = props
      const [drafts, setDrafts] = useState({})
      const isDelta = exportMode === 'delta'
      const draftConfigs = deltaDraft && deltaDraft.document && Array.isArray(deltaDraft.document.configs) ? deltaDraft.document.configs : []

      function submitDraft(name) {
        const value = String(drafts[name] || '').trim()
        if (value === '' || rulesBusy) return
        Promise.resolve(onAddRedact(name, value)).then(function (ok) {
          if (ok) {
            setDrafts(function (previous) {
              const next = { ...previous }
              delete next[name]
              return next
            })
          }
        })
      }

      function section(key, label, children) {
        return h('div', { key: key, className: 'cs-review-section' },
          h('div', { className: 'cs-review-section-title' }, label),
          h('div', { className: 'cs-review-paths' }, children)
        )
      }

      const items = (plugins || []).map(function (plugin) {
        const pluginRules = (rules && rules.plugins && rules.plugins[plugin.name]) || { redact: [], keep: [] }
        const forcedBase = []
        const forcedExtra = []
        const auto = []
        const omitted = []
        for (const row of plugin.rows || []) {
          for (const path of row.forcedPaths || []) if (!forcedBase.includes(path)) forcedBase.push(path)
          for (const path of row.autoSensitive || []) if (!auto.includes(path)) auto.push(path)
          for (const path of row.omittedPaths || []) if (!omitted.includes(path)) omitted.push(path)
        }
        for (const path of pluginRules.redact || []) if (!forcedBase.includes(path) && !forcedExtra.includes(path)) forcedExtra.push(path)
        const forcedAll = forcedBase.concat(forcedExtra)
        const autoEffective = auto.filter(function (path) {
          return !forcedAll.includes(path) && !omitted.includes(path)
        })
        const kept = autoEffective.filter(function (path) { return (pluginRules.keep || []).includes(path) })
        const redactAuto = autoEffective.filter(function (path) { return !(pluginRules.keep || []).includes(path) })
        return {
          name: plugin.name,
          title: plugin.title,
          version: plugin.version,
          forcedBase: forcedBase.filter(function (path) { return !omitted.includes(path) }),
          forcedExtra: forcedExtra.filter(function (path) { return !omitted.includes(path) }),
          forcedAll: forcedAll.filter(function (path) { return !omitted.includes(path) }),
          autoEffective: autoEffective,
          kept: kept,
          redactAuto: redactAuto,
          omitted: omitted,
        }
      })

      return h('div', { className: 'cs-review', role: 'region', 'aria-label': t('reviewTitle'), 'data-export-mode': isDelta ? 'delta' : 'full' },
        h('div', { className: 'cs-review-head' },
          h('span', { className: 'cs-review-icon' }, h(Icon, { name: 'shield', size: 16 })),
          h('div', null,
            h('div', { className: 'cs-review-title' }, t('reviewTitle')),
            h('div', { className: 'cs-review-note' }, redact ? t('reviewNote') : t('reviewNoteOff')),
            isDelta ? h('div', { className: 'cs-review-note', 'data-delta-mode': 'true' }, t('reviewDeltaMode')) : null,
            isDelta && deltaLoading ? h('div', { className: 'cs-review-note' }, t('reviewDeltaLoading')) : null,
            isDelta && deltaError ? h('div', { className: 'cs-review-note cs-row-hint-warn' }, t('reviewDeltaError', { message: deltaError })) : null,
            rulesBusy ? h('div', { className: 'cs-review-note' }, t('reviewSaving')) : null
          )
        ),
        h('div', { className: 'cs-review-list' },
          items.map(function (item) {
            const children = []
            if (item.forcedAll.length > 0) {
              children.push(section('forced', t('reviewForcedPaths'), item.forcedAll.map(function (path) {
                const extra = item.forcedExtra.includes(path)
                return h('span', { key: path, className: 'cs-review-chip' + (extra ? ' cs-review-chip-extra' : ''), title: extra ? '' : t('reviewForcedLocked') },
                  h('code', { className: 'cs-review-path' }, path),
                  extra ? h('button', {
                    type: 'button',
                    className: 'cs-review-chip-remove',
                    'aria-label': t('reviewRemove') + ': ' + path,
                    disabled: rulesBusy,
                    onClick: function () { onSetRule(item.name, path, 'clear') },
                  }, '×') : null
                )
              })))
            }
            if (redact && item.autoEffective.length > 0) {
              children.push(section('auto', t('reviewAutoPaths'), item.autoEffective.map(function (path) {
                const checked = !item.kept.includes(path)
                return h('label', { key: path, className: 'cs-review-toggle', 'data-kept': checked ? undefined : 'true' },
                  h('input', {
                    type: 'checkbox',
                    className: 'cs-check',
                    checked: checked,
                    disabled: rulesBusy,
                    onChange: function (event) { onSetRule(item.name, path, event.target.checked ? 'clear' : 'keep') },
                  }),
                  h('code', { className: 'cs-review-path' }, path)
                )
              })))
              if (item.kept.length > 0) children.push(h('div', { key: 'kept-hint', className: 'cs-review-empty' }, t('reviewKeptHint')))
            } else if (!redact && item.autoEffective.length > 0) {
              children.push(h('div', { key: 'auto-off', className: 'cs-review-empty' }, t('reviewAutoOff', { count: String(item.autoEffective.length) })))
            }
            if (item.omitted.length > 0) {
              children.push(section('omitted', t('reviewOmittedPaths'), item.omitted.map(function (path) {
                return h('code', { key: path, className: 'cs-review-path cs-review-omitted' }, path)
              })))
            }
            if (item.forcedAll.length === 0 && item.autoEffective.length === 0 && item.omitted.length === 0) {
              children.push(h('div', { key: 'empty', className: 'cs-review-empty' }, t('reviewNoSensitive')))
            }
            if (isDelta) {
              const matchedDraft = draftConfigs.filter(function (config) {
                return (config.bundle && config.bundle.name === item.name) || config.name === item.name
              })
              if (deltaLoading && matchedDraft.length === 0) {
                children.push(h('div', { key: 'delta-loading', className: 'cs-review-empty' }, t('reviewDeltaLoading')))
              } else {
                for (const config of matchedDraft) {
                  const summary = deltaItemSummary(config)
                  if (summary.exportMode !== 'delta') {
                    const reasonText = fallbackReasonText(summary.fallbackReason, t)
                    children.push(h('div', {
                      key: 'delta-fallback-' + config.id,
                      className: 'cs-review-empty',
                      'data-delta-item': 'fallback',
                      'data-fallback-reason': summary.fallbackReason && summary.fallbackReason.code ? summary.fallbackReason.code : 'unknown',
                    }, t('reviewDeltaFallbackReason', { reason: reasonText })))
                    continue
                  }
                  children.push(h('div', { key: 'delta-head-' + config.id, className: 'cs-review-section-title' },
                    t('reviewDeltaDiffTitle') + ' · ' + t('reviewDeltaItem') + ' · ' + config.id))
                  if (summary.overridePaths.length > 0) {
                    children.push(section('delta-overrides-' + config.id, t('reviewDeltaOverrides', { count: String(summary.overridePaths.length) }), summary.overridePaths.map(function (path) {
                      return h('code', { key: path, className: 'cs-review-path', 'data-delta-kind': 'override' }, path)
                    })))
                  }
                  if (summary.removedPaths.length > 0) {
                    children.push(section('delta-removed-' + config.id, t('reviewDeltaRemoved', { count: String(summary.removedPaths.length) }), summary.removedPaths.map(function (path) {
                      return h('code', { key: path, className: 'cs-review-path cs-review-omitted', 'data-delta-kind': 'removed' }, path)
                    })))
                  }
                  if (summary.overridePaths.length === 0 && summary.removedPaths.length === 0) {
                    children.push(h('div', { key: 'delta-none-' + config.id, className: 'cs-review-empty' }, t('reviewDeltaNone')))
                  }
                }
              }
            }
            children.push(h('div', { key: 'add', className: 'cs-review-add' },
              h('input', {
                type: 'text',
                className: 'cs-input cs-review-input',
                value: drafts[item.name] || '',
                placeholder: t('reviewAddPathPlaceholder'),
                'aria-label': t('reviewAddPathPlaceholder'),
                disabled: rulesBusy,
                onChange: function (event) {
                  const value = event.target.value
                  setDrafts(function (previous) { return { ...previous, [item.name]: value } })
                },
                onKeyDown: function (event) {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    submitDraft(item.name)
                  }
                },
              }),
              h('button', {
                type: 'button',
                className: 'cs-btn cs-btn-ghost',
                disabled: rulesBusy || String(drafts[item.name] || '').trim() === '',
                onClick: function () { submitDraft(item.name) },
              }, t('reviewAddPath'))
            ))
            return h('div', { key: item.name, className: 'cs-review-item' },
              h('div', { className: 'cs-review-item-head' },
                h('span', { className: 'cs-review-item-title' }, item.title),
                item.version ? h('span', { className: 'cs-row-version' }, 'v' + item.version) : null
              ),
              children
            )
          })
        ),
        h('div', { className: 'cs-review-actions' },
          h('button', { type: 'button', className: 'cs-btn cs-btn-ghost', onClick: onCancel, disabled: busy }, t('reviewCancel')),
          h('button', { type: 'button', className: 'cs-btn cs-btn-primary', onClick: onConfirm, disabled: busy || rulesBusy },
            h(Icon, { name: busy ? 'refresh' : 'download', size: 14 }),
            busy ? t('exporting') : t('reviewConfirm')
          )
        )
      )
    }

    function SortMenu(props) {
      const { sortMode, onChange, t } = props
      const [open, setOpen] = useState(false)
      const wrapRef = useRef(null)
      const buttonRef = useRef(null)

      useEffect(function () {
        if (!open) return undefined
        function onPointer(event) {
          if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false)
        }
        function onKey(event) {
          if (event.key === 'Escape') {
            setOpen(false)
            if (buttonRef.current) buttonRef.current.focus()
          }
        }
        document.addEventListener('mousedown', onPointer)
        document.addEventListener('keydown', onKey)
        return function () {
          document.removeEventListener('mousedown', onPointer)
          document.removeEventListener('keydown', onKey)
        }
      }, [open])

      const options = [
        { value: 'exportable', label: t('sortDefault') },
        { value: 'name', label: t('sortName') },
        { value: 'newest', label: t('sortNewest') },
        { value: 'oldest', label: t('sortOldest') },
      ]

      return h('div', { className: 'cs-sort', ref: wrapRef },
        h('button', {
          type: 'button',
          ref: buttonRef,
          className: 'cs-btn cs-btn-sort',
          'aria-haspopup': 'menu',
          'aria-expanded': open ? 'true' : 'false',
          onClick: function () { setOpen(!open) },
        }, h(Icon, { name: open ? 'chevron-up' : 'chevron', size: 14 }), t('sortButton')),
        open ? h('div', { className: 'cs-sort-menu', role: 'menu', 'aria-label': t('sortHeading') },
          h('div', { className: 'cs-sort-heading' }, t('sortHeading')),
          options.map(function (option) {
            const selected = sortMode === option.value
            return h('button', {
              key: option.value,
              type: 'button',
              role: 'menuitemradio',
              'aria-checked': selected ? 'true' : 'false',
              className: 'cs-sort-option',
              'data-selected': selected ? 'true' : undefined,
              onClick: function () {
                onChange(option.value)
                setOpen(false)
                if (buttonRef.current) buttonRef.current.focus()
              },
            },
              h('span', null, option.label),
              selected ? h(Icon, { name: 'check', size: 14 }) : null
            )
          })
        ) : null
      )
    }

    function ExportPanel(props) {
      const { t, notify } = props
      const [plugins, setPlugins] = useState([])
      const [loading, setLoading] = useState(true)
      const [error, setError] = useState(null)
      const [query, setQuery] = useState('')
      const [sortMode, setSortMode] = useState('exportable')
      const [selected, setSelected] = useState(function () { return new Set() })
      const [expanded, setExpanded] = useState(function () { return new Set() })
      const [busy, setBusy] = useState(false)
      const [lastExport, setLastExport] = useState(null)
      const [redact, setRedact] = useState(true)
      const [reviewOpen, setReviewOpen] = useState(false)
      const [rules, setRules] = useState({ version: 1, plugins: {} })
      const [rulesBusy, setRulesBusy] = useState(false)
      const [delta, setDelta] = useState(false)
      const [deltaDraft, setDeltaDraft] = useState(null)
      const [deltaLoading, setDeltaLoading] = useState(false)
      const [deltaError, setDeltaError] = useState(null)
      const [presets, setPresets] = useState({ version: 1, presets: {} })
      const [presetName, setPresetName] = useState('')
      const [presetInput, setPresetInput] = useState('')
      const [presetsBusy, setPresetsBusy] = useState(false)
      const draftTicket = useRef(0)

      const load = useCallback(async function () {
        setLoading(true)
        setError(null)
        try {
          const [data, rulesData, presetsData] = await Promise.all([api('/entries'), api('/rules'), api('/presets')])
          const next = Array.isArray(data.plugins) ? data.plugins : []
          const merged = mergeLocalSettingsIntoPlugins(next, localSettingsPayload())
          setPlugins(merged)
          setRules((data && data.rules) || (rulesData && rulesData.rules) || { version: 1, plugins: {} })
          setPresets((presetsData && presetsData.presets) || { version: 1, presets: {} })
          setLastExport(null)
          setSelected(function (previous) {
            const allowed = new Set(merged.filter(function (plugin) { return plugin.exportable === true }).map(function (plugin) { return plugin.name }))
            const kept = new Set()
            previous.forEach(function (name) { if (allowed.has(name)) kept.add(name) })
            return kept
          })
        } catch (failure) {
          setError(errorFrom(failure))
        } finally {
          setLoading(false)
        }
      }, [])

      useEffect(function () { load() }, [load])

      const searched = useMemo(function () {
        const needle = query.trim().toLowerCase()
        if (needle === '') return plugins
        return plugins.filter(function (plugin) {
          const fields = [plugin.title, plugin.name, plugin.description]
          for (const row of plugin.rows || []) fields.push(row.title, row.id, row.name)
          return fields.some(function (value) { return String(value || '').toLowerCase().includes(needle) })
        })
      }, [plugins, query])

      const filtered = useMemo(function () {
        return sortPlugins(searched, sortMode)
      }, [searched, sortMode])

      const selectableVisible = useMemo(function () {
        return filtered.filter(function (plugin) { return plugin.exportable === true })
      }, [filtered])

      function toggle(name) {
        setLastExport(null)
        setReviewOpen(false)
        setDeltaDraft(null)
        setDeltaError(null)
        setSelected(function (previous) {
          const next = new Set(previous)
          if (next.has(name)) next.delete(name)
          else next.add(name)
          return next
        })
      }

      function toggleExpanded(name) {
        setExpanded(function (previous) {
          const next = new Set(previous)
          if (next.has(name)) next.delete(name)
          else next.add(name)
          return next
        })
      }

      function selectVisible() {
        setLastExport(null)
        setReviewOpen(false)
        setDeltaDraft(null)
        setDeltaError(null)
        setSelected(function (previous) {
          const next = new Set(previous)
          selectableVisible.forEach(function (plugin) { next.add(plugin.name) })
          return next
        })
      }

      function clearSelection() {
        setLastExport(null)
        setReviewOpen(false)
        setDeltaDraft(null)
        setDeltaError(null)
        setSelected(function () { return new Set() })
      }

      async function loadDeltaDraft(namesArg, redactArg, rulesArg) {
        const names = Array.isArray(namesArg) ? namesArg : Array.from(selected)
        if (names.length === 0) {
          setDeltaDraft(null)
          setDeltaLoading(false)
          setDeltaError(null)
          return
        }
        const ticket = draftTicket.current + 1
        draftTicket.current = ticket
        setDeltaLoading(true)
        setDeltaError(null)
        try {
          const data = await api('/export', { plugins: names, localSettings: localSettingsPayload(), redact: redactArg, rules: rulesArg, mode: 'delta' })
          if (ticket === draftTicket.current) setDeltaDraft(data)
        } catch (failure) {
          if (ticket === draftTicket.current) {
            setDeltaDraft(null)
            setDeltaError(errorText(errorFrom(failure), t))
          }
        } finally {
          if (ticket === draftTicket.current) setDeltaLoading(false)
        }
      }

      function openReview() {
        if (selected.size === 0) return
        setReviewOpen(true)
        setLastExport(null)
        if (delta) {
          loadDeltaDraft(Array.from(selected), redact, rules)
        } else {
          setDeltaDraft(null)
          setDeltaLoading(false)
          setDeltaError(null)
        }
      }

      async function persistRules(nextRules) {
        setRulesBusy(true)
        try {
          const data = await api('/rules', { rules: nextRules })
          const savedRules = data.rules || nextRules
          setRules(savedRules)
          if (delta && reviewOpen && selected.size > 0) loadDeltaDraft(Array.from(selected), redact, savedRules)
          return true
        } catch (failure) {
          notify({ kind: 'error', text: t('rulesSaveFailed', { message: errorText(errorFrom(failure), t) }) })
          return false
        } finally {
          setRulesBusy(false)
        }
      }

      async function persistPresets(nextPresets, successText) {
        setPresetsBusy(true)
        try {
          const data = await api('/presets', { presets: nextPresets })
          setPresets(data.presets || nextPresets)
          if (successText) notify({ kind: 'success', text: successText })
          return true
        } catch (failure) {
          notify({ kind: 'error', text: t('presetsSaveFailed', { message: errorText(errorFrom(failure), t) }) })
          return false
        } finally {
          setPresetsBusy(false)
        }
      }

      async function savePreset() {
        const name = presetInput.trim()
        if (name === '') {
          notify({ kind: 'error', text: t('presetNameRequired') })
          return
        }
        if (selected.size === 0) {
          notify({ kind: 'error', text: t('presetSelectionRequired') })
          return
        }
        const next = {
          version: 1,
          presets: { ...((presets && presets.presets) || {}), [name]: { plugins: Array.from(selected) } },
        }
        if (await persistPresets(next, t('presetSaved', { name: name }))) {
          setPresetInput('')
          setPresetName(name)
        }
      }

      function applyPreset() {
        const preset = presets && presets.presets && presets.presets[presetName]
        if (!preset) return
        const allowed = new Set(plugins.filter(function (plugin) { return plugin.exportable === true }).map(function (plugin) { return plugin.name }))
        const next = new Set((preset.plugins || []).filter(function (name) { return allowed.has(name) }))
        setSelected(next)
        setLastExport(null)
        setReviewOpen(false)
        setDeltaDraft(null)
        setDeltaError(null)
        notify({ kind: 'success', text: t('presetApplied', { name: presetName, count: String(next.size) }) })
      }

      async function deletePreset() {
        if (presetName === '') return
        const nextMap = { ...((presets && presets.presets) || {}) }
        delete nextMap[presetName]
        if (await persistPresets({ version: 1, presets: nextMap }, t('presetDeleted', { name: presetName }))) {
          setPresetName('')
        }
      }

      function pluginRulesFor(name) {
        const existing = rules && rules.plugins && rules.plugins[name]
        return {
          redact: Array.isArray(existing && existing.redact) ? existing.redact.slice() : [],
          keep: Array.isArray(existing && existing.keep) ? existing.keep.slice() : [],
        }
      }

      function withPluginRules(name, value) {
        return {
          version: 1,
          plugins: { ...((rules && rules.plugins) || {}), [name]: value },
        }
      }

      async function setRule(name, path, action) {
        const current = pluginRulesFor(name)
        let redactPaths = current.redact
        let keepPaths = current.keep
        if (action === 'keep') {
          keepPaths = keepPaths.includes(path) ? keepPaths : keepPaths.concat([path])
          redactPaths = redactPaths.filter(function (item) { return item !== path })
        } else if (action === 'redact') {
          redactPaths = redactPaths.includes(path) ? redactPaths : redactPaths.concat([path])
          keepPaths = keepPaths.filter(function (item) { return item !== path })
        } else {
          redactPaths = redactPaths.filter(function (item) { return item !== path })
          keepPaths = keepPaths.filter(function (item) { return item !== path })
        }
        await persistRules(withPluginRules(name, { redact: redactPaths, keep: keepPaths }))
      }

      async function addRedact(name, rawPath) {
        const path = String(rawPath || '').trim()
        if (!/^[^.\s[\]]+(?:\[\d+\])?(?:\.[^.\s[\]]+(?:\[\d+\])?)*$/.test(path)) {
          notify({ kind: 'error', text: t('invalidPath') })
          return false
        }
        const current = pluginRulesFor(name)
        if (current.redact.includes(path)) return true
        return await persistRules(withPluginRules(name, {
          redact: current.redact.concat([path]),
          keep: current.keep.filter(function (item) { return item !== path; }),
        }))
      }

      async function exportSelected() {
        const names = Array.from(selected)
        if (names.length === 0) return
        setBusy(true)
        try {
          const data = await api('/export', { plugins: names, localSettings: localSettingsPayload(), redact: redact, rules: rules, mode: delta ? 'delta' : 'full' })
          downloadJson(data.filename, data.document)
          setLastExport(data)
          setReviewOpen(false)
          setDeltaDraft(null)
          setDeltaError(null)
          const isDeltaResult = data.mode === 'delta' || (data.document && data.document.exportMode === 'delta')
          const adapterErrors = Array.isArray(data.adapterErrors) ? data.adapterErrors : []
          if (adapterErrors.length > 0) {
            const pluginNames = []
            for (const failure of adapterErrors) {
              const label = failure.pluginTitle || failure.plugin || 'plugin'
              if (!pluginNames.includes(label)) pluginNames.push(label)
            }
            notify({
              kind: 'warn',
              text: t('exportedNoticeAdapterErrors', {
                count: String(adapterErrors.length),
                plugins: pluginNames.join(t('listSeparator')),
                filename: data.filename,
              }),
            })
          } else {
            notify({
              kind: 'success',
              text: isDeltaResult
                ? t(data.redactedCount > 0 ? 'exportedNoticeDeltaRedacted' : 'exportedNoticeDelta', {
                  count: String(data.count),
                  configCount: String(data.configCount || 0),
                  deltaCount: String(data.deltaCount || 0),
                  fallbackCount: String(data.fullFallbackCount || 0),
                  redactedCount: String(data.redactedCount || 0),
                  filename: data.filename,
                })
                : data.redactedCount > 0
                  ? t('exportedNoticeRedacted', {
                    count: String(data.count),
                    configCount: String(data.configCount || 0),
                    redactedCount: String(data.redactedCount),
                    filename: data.filename,
                  })
                  : t('exportedNotice', { count: String(data.count), configCount: String(data.configCount || 0), filename: data.filename }),
            })
          }
        } catch (failure) {
          notify({ kind: 'error', text: errorText(errorFrom(failure), t) })
        } finally {
          setBusy(false)
        }
      }

      async function copyLast() {
        if (!lastExport) return
        const ok = await copyToClipboard(JSON.stringify(lastExport.document, null, 2))
        notify(ok ? { kind: 'success', text: t('copied') } : { kind: 'error', text: t('copyFailed') })
      }

      if (loading) {
        return h('div', { className: 'cs-card' },
          h('div', { className: 'cs-empty', role: 'status' },
            h('span', { className: 'cs-spinner' }),
            h('div', null, t('loading'))
          )
        )
      }

      if (error) {
        return h('div', { className: 'cs-card' },
          h('div', { className: 'cs-errorbox', role: 'alert', style: { margin: '14px' } },
            h('span', { className: 'cs-errorbox-icon' }, h(Icon, { name: 'warning', size: 17 })),
            h('div', { className: 'cs-errorbox-body' },
              h('div', { className: 'cs-errorbox-title' }, t('loadErrorTitle')),
              h('div', { className: 'cs-errorbox-detail' }, errorText(error, t))
            ),
            h('button', { type: 'button', className: 'cs-btn', onClick: load }, h(Icon, { name: 'refresh', size: 14 }), t('retry'))
          )
        )
      }

      const listContent = filtered.length === 0
        ? h('div', { className: 'cs-empty' },
            h('span', { className: 'cs-empty-icon' }, h(Icon, { name: plugins.length === 0 ? 'file' : 'search', size: 28 })),
            h('div', { className: 'cs-empty-title' }, plugins.length === 0 ? t('emptyTitle') : t('noMatchTitle')),
            h('div', null, plugins.length === 0 ? t('emptyBody') : t('noMatchBody'))
          )
        : h('div', { className: 'cs-list', role: 'group', 'aria-label': t('searchLabel') },
            filtered.map(function (plugin) {
              return h(EntryRow, {
                key: plugin.name,
                plugin: plugin,
                selected: selected.has(plugin.name),
                expanded: expanded.has(plugin.name),
                onToggle: toggle,
                onExpand: toggleExpanded,
                t: t,
              })
            })
          )
      const exportSummary = lastExport ? summarizeExportData(lastExport) : null

      return h(React.Fragment, null,
        h('div', { className: 'cs-note', role: 'note' },
          h('span', { className: 'cs-note-icon' }, h(Icon, { name: 'warning', size: 17 })),
          h('span', null, t(redact ? 'redactNote' : 'sensitiveWarning'))
        ),
        lastExport && Array.isArray(lastExport.adapterErrors) && lastExport.adapterErrors.length > 0 ? h('div', { className: 'cs-note', role: 'note' },
          h('span', { className: 'cs-note-icon' }, h(Icon, { name: 'warning', size: 17 })),
          h('span', null, t('adapterErrorsAfterExport', {
            count: String(lastExport.adapterErrors.length),
            details: lastExport.adapterErrors.map(function (failure) {
              return (failure.pluginTitle || failure.plugin || 'plugin') + '（' + (failure.title || failure.adapterId || 'adapter') + '：' + (failure.message || '') + '）'
            }).join(t('listSeparator')),
          }))
        ) : null,
        reviewOpen ? h(ReviewPanel, {
          plugins: plugins.filter(function (plugin) { return selected.has(plugin.name) && plugin.exportable === true }),
          redact: redact,
          rules: rules,
          rulesBusy: rulesBusy,
          t: t,
          busy: busy,
          onSetRule: setRule,
          onAddRedact: addRedact,
          onConfirm: exportSelected,
          onCancel: function () { setReviewOpen(false) },
          exportMode: delta ? 'delta' : 'full',
          deltaDraft: deltaDraft,
          deltaLoading: deltaLoading,
          deltaError: deltaError,
        }) : null,
        exportSummary && exportSummary.mode === 'delta'
          ? h('div', { className: 'cs-card cs-export-summary', 'data-export-summary': 'delta', role: 'status', style: { padding: '12px 14px' } },
              h('div', { className: 'cs-review-title' }, t('exportSummaryTitle')),
              h('div', { className: 'cs-options-hint' }, t('exportSummaryCounts', {
                configCount: String(exportSummary.configCount),
                deltaCount: String(exportSummary.deltaCount),
                fallbackCount: String(exportSummary.fullFallbackCount),
                removedCount: String(exportSummary.removedCount),
                arrayDeltaCount: String(exportSummary.arrayDeltaCount),
                size: formatBytes(exportSummary.documentBytes),
              })),
              exportSummary.fallbackRows.length > 0
                ? h('div', { className: 'cs-review-section-title' }, t('exportSummaryFallbacks'))
                : null,
              exportSummary.fallbackRows.map(function (row) {
                return h('div', {
                  key: row.id,
                  className: 'cs-row-hint',
                  'data-fallback-row': row.id,
                  'data-fallback-reason': row.reason && row.reason.code ? row.reason.code : 'unknown',
                }, t('exportFallbackRow', { title: row.title, reason: fallbackReasonText(row.reason, t) }))
              })
            )
          : null,
        h('div', { className: 'cs-card' },
          h('div', { className: 'cs-toolbar' },
            h('div', { className: 'cs-search' },
              h('span', { className: 'cs-search-icon' }, h(Icon, { name: 'search', size: 15 })),
              h('input', {
                type: 'search',
                className: 'cs-input',
                value: query,
                placeholder: t('searchPlaceholder'),
                'aria-label': t('searchLabel'),
                onChange: function (event) { setQuery(event.target.value) },
              })
            ),
            h(SortMenu, { sortMode: sortMode, onChange: setSortMode, t: t }),
            h('button', { type: 'button', className: 'cs-btn cs-btn-ghost', onClick: selectVisible, disabled: selectableVisible.length === 0 }, t('selectAllVisible')),
            h('button', { type: 'button', className: 'cs-btn cs-btn-ghost', onClick: clearSelection, disabled: selected.size === 0 }, t('clearSelection')),
            h('span', { className: 'cs-toolbar-spacer' }),
            h('span', { className: 'cs-toolbar-count', 'aria-live': 'polite' }, t('selectedCount', { selected: String(selected.size), total: String(plugins.length) })),
            h('div', { className: 'cs-toolbar-actions' },
              lastExport ? h('button', { type: 'button', className: 'cs-btn', onClick: copyLast }, h(Icon, { name: 'copy', size: 14 }), t('copyJson')) : null,
              h('button', {
                type: 'button',
                className: 'cs-btn cs-btn-primary',
                onClick: openReview,
                disabled: busy || selected.size === 0,
              }, h(Icon, { name: busy ? 'refresh' : 'download', size: 14 }), busy ? t('exporting') : t('exportButton'))
            )
          ),
          h('div', { className: 'cs-options' },
            h('label', { className: 'cs-check-label' },
              h('input', {
                type: 'checkbox',
                className: 'cs-check',
                checked: redact,
                onChange: function (event) {
                  const next = event.target.checked
                  setRedact(next)
                  if (delta && reviewOpen && selected.size > 0) loadDeltaDraft(Array.from(selected), next, rules)
                },
              }),
              h('span', null, t('redactToggle'))
            ),
            h('span', { className: 'cs-options-hint', 'data-warn': redact ? undefined : 'true' }, t(redact ? 'redactOnHint' : 'redactOffHint')),
            h('label', { className: 'cs-check-label' },
              h('input', {
                type: 'checkbox',
                className: 'cs-check',
                checked: delta,
                'data-delta-toggle': 'true',
                onChange: function (event) {
                  setDelta(event.target.checked)
                  setReviewOpen(false)
                  setDeltaDraft(null)
                  setDeltaError(null)
                  setLastExport(null)
                },
              }),
              h('span', null, t('deltaToggle'))
            ),
            h('span', { className: 'cs-options-hint', 'data-delta-mode': delta ? 'true' : 'false' }, t(delta ? 'deltaOnHint' : 'deltaOffHint'))
          ),
          h('div', { className: 'cs-presets' },
            h('span', { className: 'cs-presets-label' }, t('presetLabel')),
            h('select', {
              className: 'cs-select',
              value: presetName,
              'aria-label': t('presetLabel'),
              onChange: function (event) { setPresetName(event.target.value) },
            },
              h('option', { value: '' }, t('presetPlaceholder')),
              Object.keys((presets && presets.presets) || {}).sort().map(function (name) {
                return h('option', { key: name, value: name }, name)
              })
            ),
            h('button', { type: 'button', className: 'cs-btn cs-btn-ghost', onClick: applyPreset, disabled: presetName === '' || presetsBusy }, t('presetApply')),
            h('button', { type: 'button', className: 'cs-btn cs-btn-ghost', onClick: deletePreset, disabled: presetName === '' || presetsBusy }, t('presetDelete')),
            h('span', { className: 'cs-presets-spacer' }),
            h('input', {
              type: 'text',
              className: 'cs-input cs-preset-input',
              value: presetInput,
              placeholder: t('presetNamePlaceholder'),
              'aria-label': t('presetNamePlaceholder'),
              onChange: function (event) { setPresetInput(event.target.value) },
              onKeyDown: function (event) {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  savePreset()
                }
              },
            }),
            h('button', { type: 'button', className: 'cs-btn cs-btn-ghost', onClick: savePreset, disabled: presetsBusy || selected.size === 0 }, t('presetSave'))
          ),
          listContent
        )
      )
    }

    function flattenConfigPaths(value, prefix, output) {
      const paths = output || []
      const base = prefix || ''
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        const keys = Object.keys(value)
        if (keys.length === 0) {
          if (base !== '') paths.push(base)
          return paths
        }
        for (const key of keys) flattenConfigPaths(value[key], base ? base + '.' + key : key, paths)
        return paths
      }
      if (base !== '') paths.push(base)
      return paths
    }

    function fallbackReasonKey(code) {
      switch (code) {
        case 'schema-missing': return 'fallbackReasonSchemaMissing'
        case 'schema-underivable': return 'fallbackReasonSchemaUnderivable'
        case 'source-cost-meter': return 'fallbackReasonSourceCostMeter'
        case 'source-tweakeroo-file': return 'fallbackReasonSourceTweakeroo'
        case 'source-localStorage': return 'fallbackReasonSourceLocalStorage'
        case 'source-adapter': return 'fallbackReasonSourceAdapter'
        default: return 'fallbackReasonUnknown'
      }
    }

    function fallbackReasonText(reason, t) {
      if (!reason) return t('fallbackReasonUnknown')
      const key = fallbackReasonKey(reason.code)
      if (key !== 'fallbackReasonUnknown') return t(key)
      return typeof reason.message === 'string' && reason.message !== '' ? reason.message : t('fallbackReasonUnknown')
    }

    function flattenDeltaNodePaths(path, node, output) {
      if (!node || typeof node !== 'object') return output
      if (node.kind === 'value') {
        output.push(path)
        return output
      }
      if (node.kind === 'object') {
        for (const [key, child] of Object.entries(node.changes || {})) {
          flattenDeltaNodePaths(path ? path + '.' + key : key, child, output)
        }
        return output
      }
      if (node.kind === 'array') {
        for (const [index, child] of Object.entries(node.indices || {})) {
          flattenDeltaNodePaths(path + '[' + index + ']', child, output)
        }
      }
      return output
    }

    function deltaItemSummary(item) {
      const isDelta = !!item && item.exportMode === 'delta'
      const overridePaths = flattenConfigPaths(item && item.config, '', [])
      const arrayDeltas = item && item.arrayDeltas && typeof item.arrayDeltas === 'object' ? item.arrayDeltas : {}
      for (const [path, node] of Object.entries(arrayDeltas)) {
        const before = overridePaths.length
        flattenDeltaNodePaths(path, node, overridePaths)
        if (overridePaths.length === before) overridePaths.push(path)
      }
      const fallbackReason = isDelta ? null : ((item && (item.fullExportReason || item.fallbackReason)) || null)
      return {
        exportMode: isDelta ? 'delta' : 'full',
        overridePaths: overridePaths,
        arrayDeltaPaths: Object.keys(arrayDeltas),
        removedPaths: item && Array.isArray(item.removedPaths) ? item.removedPaths.slice() : [],
        fallbackReason: fallbackReason,
      }
    }

    function summarizeExportData(data) {
      const document = data && data.document && typeof data.document === 'object' ? data.document : {}
      const configs = Array.isArray(document.configs) ? document.configs : []
      const fallbackRows = []
      let deltaCount = 0
      let fallbackCount = 0
      for (const config of configs) {
        if (config.exportMode === 'delta') deltaCount += 1
        else if (document.exportMode === 'delta') {
          fallbackCount += 1
          fallbackRows.push({
            id: config.id,
            title: config.title || config.id,
            reason: config.fullExportReason || null,
          })
        }
      }
      const summary = data && data.summary && typeof data.summary === 'object' ? data.summary : {}
      const pickNumber = function (name, fallback) {
        if (data && typeof data[name] === 'number') return data[name]
        if (typeof summary[name] === 'number') return summary[name]
        return fallback
      }
      return {
        mode: (data && data.mode) || document.exportMode || 'full',
        configCount: pickNumber('configCount', configs.length),
        deltaCount: pickNumber('deltaCount', deltaCount),
        fullFallbackCount: pickNumber('fullFallbackCount', fallbackCount),
        removedCount: pickNumber('removedCount', 0),
        arrayDeltaCount: pickNumber('arrayDeltaCount', 0),
        documentBytes: pickNumber('documentBytes', 0),
        fallbackRows: fallbackRows,
      }
    }

    function collectVersionMismatches(groups) {
      const list = []
      for (const group of Array.isArray(groups) ? groups : []) {
        for (const item of group.items || []) {
          if (item.versionMismatch !== true) continue
          list.push({
            key: item.key,
            id: item.id,
            title: item.title || item.id,
            senderVersion: item.senderVersion || null,
            localVersion: item.localVersion || null,
          })
        }
      }
      return list
    }

    function groupPreviewItems(items) {
      const groups = []
      const byKey = new Map()
      for (const item of Array.isArray(items) ? items : []) {
        const bundle = item.bundle && typeof item.bundle.name === 'string' && item.bundle.name !== '' ? item.bundle : null
        const key = bundle ? 'bundle:' + bundle.name : 'legacy:' + item.key
        let group = byKey.get(key)
        if (group === undefined) {
          group = {
            key: key,
            name: bundle ? bundle.name : null,
            title: (bundle && bundle.title) || item.title || item.id,
            version: (bundle && bundle.version) || null,
            legacy: bundle === null,
            items: [],
          }
          byKey.set(key, group)
          groups.push(group)
        }
        group.items.push(item)
        if (bundle && bundle.title && (!group.title || group.title === group.name)) group.title = bundle.title
        if (bundle && bundle.version && !group.version) group.version = bundle.version
      }
      return groups.map(function (group) {
        const counts = { ready: 0, unchanged: 0, missing: 0, ambiguous: 0, blocked: 0, invalid: 0 }
        const readyItems = []
        const preservedSecrets = []
        const missingSecrets = []
        const preservedOmitted = []
        const omittedPaths = []
        let fieldDiffTotal = 0
        let redactedCount = 0
        let hasUnredactedSensitive = false
        let deltaCount = 0
        let fullFallbackCount = 0
        const removedPaths = []
        const versionMismatches = []
        const missingRemovedPaths = []
        const unsupportedRemovedPaths = []
        const skippedRemovedPaths = []
        const skippedArrayDeltas = []
        for (const item of group.items) {
          if (Object.hasOwn(counts, item.status)) counts[item.status] += 1
          if (item.status === 'ready') readyItems.push(item)
          const itemOmitted = Array.isArray(item.omittedPaths) ? item.omittedPaths : []
          redactedCount += Array.isArray(item.redactedPaths) ? item.redactedPaths.filter(function (path) { return !itemOmitted.includes(path) }).length : 0
          for (const path of item.preservedSecrets || []) if (!preservedSecrets.includes(path)) preservedSecrets.push(path)
          for (const path of item.missingSecrets || []) if (!missingSecrets.includes(path)) missingSecrets.push(path)
          for (const path of item.preservedOmitted || []) if (!preservedOmitted.includes(path)) preservedOmitted.push(path)
          for (const path of itemOmitted) if (!omittedPaths.includes(path)) omittedPaths.push(path)
          fieldDiffTotal += Number(item.fieldDiffTotal) || 0
          if (item.unredactedSensitive === true) hasUnredactedSensitive = true
          if (item.exportMode === 'delta') deltaCount += 1
          else if (item.deltaFallback === true) fullFallbackCount += 1
          for (const path of item.removedPaths || []) if (!removedPaths.includes(path)) removedPaths.push(path)
          if (item.versionMismatch === true) {
            versionMismatches.push({
              key: item.key,
              id: item.id,
              title: item.title || item.id,
              senderVersion: item.senderVersion || null,
              localVersion: item.localVersion || null,
            })
          }
          for (const path of item.missingRemovedPaths || []) if (!missingRemovedPaths.includes(path)) missingRemovedPaths.push(path)
          for (const path of item.unsupportedRemovedPaths || []) if (!unsupportedRemovedPaths.includes(path)) unsupportedRemovedPaths.push(path)
          for (const path of item.skippedRemovedPaths || []) if (!skippedRemovedPaths.includes(path)) skippedRemovedPaths.push(path)
          for (const entry of item.skippedArrayDeltas || []) {
            const path = entry && typeof entry === 'object' ? entry.path : entry
            if (typeof path === 'string' && path !== '' && !skippedArrayDeltas.includes(path)) skippedArrayDeltas.push(path)
          }
        }
        let status = 'missing'
        if (counts.ready > 0) status = counts.ready === group.items.length ? 'ready' : 'partial_importable'
        else if (counts.blocked > 0) status = 'blocked'
        else if (counts.ambiguous > 0) status = 'ambiguous'
        else if (counts.invalid > 0) status = 'invalid'
        else if (counts.missing > 0) status = counts.unchanged > 0 ? 'partial_missing' : 'missing'
        else if (counts.unchanged > 0) status = 'unchanged'
        return {
          ...group,
          counts: counts,
          readyItems: readyItems,
          readyKeys: readyItems.map(function (item) { return item.key }),
          readyCount: counts.ready,
          selectable: counts.ready > 0,
          hasSensitive: readyItems.some(function (item) { return item.hasSensitive === true }),
          hasSensitiveAny: group.items.some(function (item) { return item.hasSensitive === true }),
          hasDynamic: group.items.some(function (item) { return item.dynamic === true }),
          redactedCount: redactedCount,
          preservedSecrets: preservedSecrets,
          missingSecrets: missingSecrets,
          preservedOmitted: preservedOmitted,
          omittedPaths: omittedPaths,
          fieldDiffTotal: fieldDiffTotal,
          hasUnredactedSensitive: hasUnredactedSensitive,
          deltaCount: deltaCount,
          fullFallbackCount: fullFallbackCount,
          hasDelta: deltaCount > 0,
          hasFullFallback: fullFallbackCount > 0,
          removedPaths: removedPaths,
          versionMismatches: versionMismatches,
          versionMismatchCount: versionMismatches.length,
          hasVersionMismatch: versionMismatches.length > 0,
          missingRemovedPaths: missingRemovedPaths,
          unsupportedRemovedPaths: unsupportedRemovedPaths,
          skippedRemovedPaths: skippedRemovedPaths,
          skippedArrayDeltas: skippedArrayDeltas,
          status: status,
        }
      })
    }

    function summarizePreviewGroups(groups) {
      const summary = { ready: 0, unchanged: 0, missing: 0, ambiguous: 0, blocked: 0, invalid: 0, selectable: 0 }
      for (const group of groups) {
        if (group.readyCount > 0) summary.ready += 1
        if (group.status === 'unchanged') summary.unchanged += 1
        if (group.status === 'missing' || group.status === 'partial_missing') summary.missing += 1
        if (group.status === 'ambiguous') summary.ambiguous += 1
        if (group.status === 'blocked') summary.blocked += 1
        if (group.status === 'invalid') summary.invalid += 1
        if (group.selectable) summary.selectable += 1
      }
      return summary
    }

    function formatDiffValue(value) {
      if (value === undefined) return ''
      let text
      try {
        text = value && typeof value === 'object' && value.__truncated === true
          ? String(value.preview || '…')
          : JSON.stringify(value)
      } catch (failure) {
        text = String(value)
      }
      if (text === undefined) text = String(value)
      return text.length > 260 ? text.slice(0, 257) + '…' : text
    }

    function FieldDiffList(props) {
      const { diffs, total, truncated, t } = props
      if (!Array.isArray(diffs) || diffs.length === 0) return null
      return h('div', { className: 'cs-diff' },
        h('div', { className: 'cs-diff-title' }, t('diffTitle')),
        h('div', { className: 'cs-diff-list' },
          diffs.map(function (entry) {
            const labelKey = entry.kind === 'added' ? 'diffAdded' : entry.kind === 'removed' ? 'diffRemoved' : 'diffChanged'
            return h('div', { key: entry.path, className: 'cs-diff-row', 'data-kind': entry.kind },
              h('span', { className: 'cs-diff-kind' }, t(labelKey)),
              h('code', { className: 'cs-diff-path' }, entry.path),
              entry.kind !== 'added' ? h('span', { className: 'cs-diff-before', title: formatDiffValue(entry.before) }, formatDiffValue(entry.before)) : null,
              entry.kind === 'changed' ? h('span', { className: 'cs-diff-arrow' }, '→') : null,
              entry.kind !== 'removed' ? h('span', { className: 'cs-diff-after', title: formatDiffValue(entry.after) }, formatDiffValue(entry.after)) : null
            )
          })
        ),
        truncated ? h('div', { className: 'cs-diff-more' }, t('diffTruncated', { shown: String(diffs.length), total: String(total || diffs.length) })) : null
      )
    }

    function PreviewSubrow(props) {
      const { item, showTitle, open, onToggle, t, advanced, selected, onToggleRow } = props
      const hints = []
      const statusMessage = statusHint(item.status, t)
      if (statusMessage) hints.push({ key: 'status', text: statusMessage, warn: item.status !== 'ready' && item.status !== 'unchanged' })
      if (item.status === 'invalid' && item.preflightError) {
        hints.push({ key: 'preflight', text: t('preflightError', { message: item.preflightError }), warn: true })
      }
      if (item.status === 'ready' && (item.matchedBy === 'bundle' || item.matchedBy === 'name')) {
        hints.push({ key: 'matched', text: t('matchedByPackage', { id: item.matchedId }), warn: true })
      }
      if (item.status === 'ready' && Array.isArray(item.changedFields) && item.changedFields.length > 0) {
        hints.push({ key: 'changed', text: t('changedFields', { fields: item.changedFields.join(t('listSeparator')) }), warn: false })
      }
      if (item.hasSensitive) {
        hints.push({ key: 'sensitive', text: t('sensitivePaths', { paths: item.sensitive.join(t('listSeparator')) }), warn: true })
      }
      if (item.dynamic) hints.push({ key: 'dynamic', text: t('dynamicHint'), warn: false })
      if (Array.isArray(item.preservedSecrets) && item.preservedSecrets.length > 0) {
        hints.push({ key: 'preserved', text: t('preservedSecretsHint', { count: String(item.preservedSecrets.length), paths: item.preservedSecrets.join(t('listSeparator')) }), warn: false })
      }
      if (Array.isArray(item.missingSecrets) && item.missingSecrets.length > 0) {
        hints.push({ key: 'missing-secrets', text: t('missingSecretsHint', { count: String(item.missingSecrets.length), paths: item.missingSecrets.join(t('listSeparator')) }), warn: true })
      }
      if (item.unredactedSensitive === true) {
        hints.push({ key: 'unredacted', text: t('unredactedSensitiveHint'), warn: true })
      }
      if (Array.isArray(item.omittedPaths) && item.omittedPaths.length > 0) {
        hints.push({ key: 'omitted', text: t('omittedHint', { paths: item.omittedPaths.join(t('listSeparator')) }), warn: false })
      }
      if (Array.isArray(item.preservedOmitted) && item.preservedOmitted.length > 0) {
        hints.push({ key: 'preserved-omitted', text: t('preservedOmittedHint', { paths: item.preservedOmitted.join(t('listSeparator')) }), warn: false })
      }
      if (item.exportMode === 'delta') {
        hints.push({ key: 'delta', text: t('deltaItemHint'), warn: false })
      } else if (item.deltaFallback === true) {
        const reason = item.fallbackReason ? ' ' + fallbackReasonText(item.fallbackReason, t) : ''
        hints.push({ key: 'delta-fallback', text: t('deltaFallbackHint') + reason, warn: false })
      }
      if (Array.isArray(item.removedPaths) && item.removedPaths.length > 0) {
        hints.push({ key: 'delta-removed', text: t('deltaRemovedHint', { count: String(item.removedPaths.length), paths: item.removedPaths.join(t('listSeparator')) }), warn: false })
      }
      if (Array.isArray(item.missingRemovedPaths) && item.missingRemovedPaths.length > 0) {
        hints.push({ key: 'delta-removed-missing', text: t('deltaRemovedMissingHint', { count: String(item.missingRemovedPaths.length), paths: item.missingRemovedPaths.join(t('listSeparator')) }), warn: false })
      }
      if (Array.isArray(item.unsupportedRemovedPaths) && item.unsupportedRemovedPaths.length > 0) {
        hints.push({ key: 'delta-removed-unsupported', text: t('deltaRemovedUnsupportedHint', { count: String(item.unsupportedRemovedPaths.length), paths: item.unsupportedRemovedPaths.join(t('listSeparator')) }), warn: true })
      }
      if (Array.isArray(item.skippedRemovedPaths) && item.skippedRemovedPaths.length > 0) {
        hints.push({ key: 'delta-removed-protected', text: t('deltaRemovedProtectedHint', { count: String(item.skippedRemovedPaths.length), paths: item.skippedRemovedPaths.join(t('listSeparator')) }), warn: false })
      }
      if (Array.isArray(item.skippedArrayDeltas) && item.skippedArrayDeltas.length > 0) {
        const paths = item.skippedArrayDeltas.map(function (entry) { return entry && typeof entry === 'object' ? entry.path : String(entry) })
        hints.push({ key: 'delta-array-skipped', text: t('deltaArraySkippedHint', { count: String(paths.length), paths: paths.join(t('listSeparator')) }), warn: true })
      }
      if (item.versionMismatch === true) {
        hints.push({ key: 'delta-version', text: t('deltaVersionMismatchHint', { sender: item.senderVersion || '?', local: item.localVersion || '?' }), warn: true })
      }
      return h('div', { className: 'cs-subrow' },
        h('div', { className: 'cs-subrow-head' },
          advanced && item.status === 'ready' && item.importable !== false ? h('input', {
            type: 'checkbox',
            className: 'cs-check cs-subrow-check',
            checked: selected === true,
            onChange: function () { onToggleRow(item.key) },
            'aria-label': t('selectRow', { title: item.title || item.id }),
          }) : null,
          showTitle ? h('span', { className: 'cs-subrow-title' }, item.title || item.id) : null,
          h('code', { className: 'cs-code cs-id', title: item.id }, item.id),
          h(Badge, { tone: statusTone(item.status) }, statusLabel(item.status, t)),
          item.source && item.source !== 'config' ? h(Badge, { tone: 'muted' }, sourceLabel(item.source, t)) : null,
          item.hasSensitive ? h(Badge, { tone: 'warn' }, t('badgeSensitive')) : null,
          item.dynamic ? h(Badge, { tone: 'warn' }, t('badgeDynamic')) : null,
          Array.isArray(item.redactedPaths) && item.redactedPaths.length > 0 ? h(Badge, { tone: 'muted' }, t('badgeRedacted')) : null,
          item.exportMode === 'delta' ? h(Badge, { tone: 'brand' }, t('badgeDelta')) : null,
          item.deltaFallback === true ? h(Badge, { tone: 'muted' }, t('badgeFullFallback')) : null,
          h('div', { className: 'cs-subrow-actions' },
            h('button', {
              type: 'button',
              className: 'cs-row-toggle',
              onClick: onToggle,
              'aria-expanded': open ? 'true' : 'false',
            }, open ? t('hidePreview') : t('preview'))
          )
        ),
        h('div', { className: 'cs-subrow-meta' },
          h('span', { className: 'cs-code cs-row-meta-text' }, item.name)
        ),
        hints.map(function (line) {
          return h('div', { key: line.key, className: 'cs-row-hint' + (line.warn ? ' cs-row-hint-warn' : '') }, line.text)
        }),
        open ? h(React.Fragment, null,
          h(FieldDiffList, { diffs: item.fieldDiffs, total: item.fieldDiffTotal, truncated: item.fieldDiffTruncated, t: t }),
          h('pre', { className: 'cs-subrow-json' }, JSON.stringify(item.config, null, 2))
        ) : null
      )
    }

    function PreviewGroupCard(props) {
      const { group, checked, onToggle, expanded, onExpand, t, advanced, selectedRows, partiallySelected, selectedInGroup, onToggleRow } = props
      const [openRows, setOpenRows] = useState(function () { return new Set() })
      const canSelect = group.selectable === true
      const hints = []
      const inactive = group.items.some(function (item) { return item.reason === 'plugin-inactive' })
      if (group.legacy) hints.push({ key: 'legacy', text: t('legacyHint'), warn: false })
      if (group.status === 'missing' && inactive) {
        hints.push({ key: 'inactive', text: t('pluginInactiveImportHint'), warn: true })
      }
      const groupMessage = group.status === 'missing' && inactive ? '' : statusHint(group.status, t)
      if (groupMessage) hints.push({ key: 'status', text: groupMessage, warn: group.status === 'missing' || group.status === 'ambiguous' || group.status === 'blocked' || group.status === 'partial_missing' })
      const matchedItem = group.items.find(function (item) {
        return item.status === 'ready' && (item.matchedBy === 'bundle' || item.matchedBy === 'name')
      })
      if (matchedItem) hints.push({ key: 'matched', text: t('matchedByPackage', { id: matchedItem.matchedId }), warn: true })
      if (group.hasSensitive && !checked) hints.push({ key: 'sensitive-hint', text: t('sensitiveNotSelectedHint'), warn: true })
      if (partiallySelected) {
        hints.push({ key: 'partial-selection', text: t('partialRowsHint', { selected: String(selectedInGroup || 0), total: String(group.readyKeys.length) }), warn: false })
      }
      if (group.preservedSecrets.length > 0) {
        hints.push({ key: 'preserved', text: t('preservedSecretsHint', { count: String(group.preservedSecrets.length), paths: group.preservedSecrets.join(t('listSeparator')) }), warn: false })
      }
      if (group.missingSecrets.length > 0) {
        hints.push({ key: 'missing-secrets', text: t('missingSecretsHint', { count: String(group.missingSecrets.length), paths: group.missingSecrets.join(t('listSeparator')) }), warn: true })
      }
      if (group.preservedOmitted && group.preservedOmitted.length > 0) {
        hints.push({ key: 'preserved-omitted', text: t('preservedOmittedHint', { paths: group.preservedOmitted.join(t('listSeparator')) }), warn: false })
      }
      if (group.omittedPaths && group.omittedPaths.length > 0) {
        hints.push({ key: 'omitted', text: t('omittedHint', { paths: group.omittedPaths.join(t('listSeparator')) }), warn: false })
      }
      if (group.fieldDiffTotal > 0 && group.selectable) {
        hints.push({ key: 'diff-count', text: t('diffCount', { count: String(group.fieldDiffTotal) }), warn: false })
      }
      if (group.hasUnredactedSensitive) {
        hints.push({ key: 'unredacted', text: t('unredactedSensitiveHint'), warn: true })
      }
      if (group.hasSensitiveAny) {
        const paths = aggregateSensitive(group.items.filter(function (item) { return item.hasSensitive === true }))
        if (paths.length > 0) hints.push({ key: 'sensitive', text: t('sensitivePaths', { paths: paths.join(t('listSeparator')) }), warn: true })
      }
      if (group.hasDynamic) hints.push({ key: 'dynamic', text: t('dynamicHint'), warn: false })
      if (group.hasFullFallback) {
        const fallbackItem = group.items.find(function (item) { return item.deltaFallback === true && item.fallbackReason })
        const reason = fallbackItem ? ' ' + fallbackReasonText(fallbackItem.fallbackReason, t) : ''
        hints.push({ key: 'delta-fallback', text: t('deltaFallbackHint') + reason, warn: false })
      }
      if (Array.isArray(group.removedPaths) && group.removedPaths.length > 0) {
        hints.push({ key: 'delta-removed', text: t('deltaRemovedHint', { count: String(group.removedPaths.length), paths: group.removedPaths.join(t('listSeparator')) }), warn: false })
      }
      if (Array.isArray(group.missingRemovedPaths) && group.missingRemovedPaths.length > 0) {
        hints.push({ key: 'delta-removed-missing', text: t('deltaRemovedMissingHint', { count: String(group.missingRemovedPaths.length), paths: group.missingRemovedPaths.join(t('listSeparator')) }), warn: false })
      }
      if (Array.isArray(group.unsupportedRemovedPaths) && group.unsupportedRemovedPaths.length > 0) {
        hints.push({ key: 'delta-removed-unsupported', text: t('deltaRemovedUnsupportedHint', { count: String(group.unsupportedRemovedPaths.length), paths: group.unsupportedRemovedPaths.join(t('listSeparator')) }), warn: true })
      }
      if (Array.isArray(group.skippedRemovedPaths) && group.skippedRemovedPaths.length > 0) {
        hints.push({ key: 'delta-removed-protected', text: t('deltaRemovedProtectedHint', { count: String(group.skippedRemovedPaths.length), paths: group.skippedRemovedPaths.join(t('listSeparator')) }), warn: false })
      }
      if (Array.isArray(group.skippedArrayDeltas) && group.skippedArrayDeltas.length > 0) {
        hints.push({ key: 'delta-array-skipped', text: t('deltaArraySkippedHint', { count: String(group.skippedArrayDeltas.length), paths: group.skippedArrayDeltas.join(t('listSeparator')) }), warn: true })
      }
      if (group.hasVersionMismatch) {
        const first = group.versionMismatches && group.versionMismatches[0]
        if (first) hints.push({ key: 'delta-version', text: t('deltaVersionMismatchHint', { sender: first.senderVersion || '?', local: first.localVersion || '?' }), warn: true })
      }

      function toggleRow(key) {
        setOpenRows(function (previous) {
          const next = new Set(previous)
          if (next.has(key)) next.delete(key)
          else next.add(key)
          return next
        })
      }

      const summaryBadges = []
      if (group.items.length > 1) {
        if (group.counts.ready > 0) summaryBadges.push(h(Badge, { key: 'ready', tone: 'brand' }, t('readyCount', { count: String(group.counts.ready) })))
        if (group.counts.unchanged > 0) summaryBadges.push(h(Badge, { key: 'unchanged', tone: 'muted' }, t('unchangedCount', { count: String(group.counts.unchanged) })))
        if (group.counts.missing > 0) summaryBadges.push(h(Badge, { key: 'missing', tone: 'warn' }, t('missingCount', { count: String(group.counts.missing) })))
        if (group.counts.ambiguous > 0) summaryBadges.push(h(Badge, { key: 'ambiguous', tone: 'error' }, t('ambiguousCount', { count: String(group.counts.ambiguous) })))
        if (group.counts.blocked > 0) summaryBadges.push(h(Badge, { key: 'blocked', tone: 'error' }, t('blockedCount', { count: String(group.counts.blocked) })))
        if (group.counts.invalid > 0) summaryBadges.push(h(Badge, { key: 'invalid', tone: 'error' }, t('invalidCount', { count: String(group.counts.invalid) })))
      }

      return h('div', { className: 'cs-row', 'data-selected': checked ? 'true' : undefined, 'data-preview-plugin': group.name || group.key },
        h('div', { className: 'cs-row-main' },
          canSelect ? h('input', {
            type: 'checkbox',
            className: 'cs-check',
            checked: checked,
            onChange: function () { onToggle(group.key) },
            'aria-label': t('selectEntry', { title: group.title }),
          }) : null,
          h('div', { className: 'cs-row-body' },
            h('div', { className: 'cs-row-titleline' },
              h('span', { className: 'cs-row-title' }, group.title),
              group.version ? h('span', { className: 'cs-row-version' }, 'v' + group.version) : null,
              h(Badge, { tone: statusTone(group.status) }, statusLabel(group.status, t)),
              group.legacy ? h(Badge, { tone: 'muted' }, t('badgeLegacy')) : null,
              group.hasSensitiveAny ? h(Badge, { tone: 'warn' }, t('badgeSensitive')) : null,
              group.hasDynamic ? h(Badge, { tone: 'warn' }, t('badgeDynamic')) : null,
              group.redactedCount > 0 ? h(Badge, { tone: 'muted' }, t('badgeRedacted')) : null,
              group.hasDelta ? h(Badge, { tone: 'brand' }, t('badgeDelta')) : null,
              group.hasFullFallback ? h(Badge, { tone: 'muted' }, t('badgeFullFallback')) : null,
              partiallySelected ? h(Badge, { tone: 'warn' }, t('badgePartialSelection')) : null
            ),
            group.name ? h('div', { className: 'cs-row-module cs-code', title: group.name }, group.name) : null,
            group.items.length > 1 ? h('div', { className: 'cs-group-summary' },
              h('span', { className: 'cs-row-meta-text' }, t('rowsCount', { count: String(group.items.length) })),
              summaryBadges
            ) : null,
            hints.map(function (line) {
              return h('div', { key: line.key, className: 'cs-row-hint' + (line.warn ? ' cs-row-hint-warn' : '') }, line.text)
            })
          ),
          h('div', { className: 'cs-row-side' },
            h('button', {
              type: 'button',
              className: 'cs-row-toggle',
              onClick: function () { onExpand(group.key) },
              'aria-expanded': expanded ? 'true' : 'false',
            }, expanded ? t('collapse') : t('details'))
          )
        ),
        expanded ? h('div', { className: 'cs-plugin-rows' },
          group.items.map(function (item) {
            return h(PreviewSubrow, {
              key: item.key,
              item: item,
              showTitle: group.items.length > 1 || item.title !== group.title,
              open: openRows.has(item.key),
              onToggle: function () { toggleRow(item.key) },
              advanced: advanced === true,
              selected: selectedRows instanceof Set ? selectedRows.has(item.key) : false,
              onToggleRow: onToggleRow ? function (itemKey) { onToggleRow(group.key, itemKey) } : undefined,
              t: t,
            })
          })
        ) : null
      )
    }

    function groupImportResults(results) {
      const groups = []
      const byKey = new Map()
      for (const item of Array.isArray(results) ? results : []) {
        const bundle = item.bundle && typeof item.bundle.name === 'string' && item.bundle.name !== '' ? item.bundle : null
        const key = bundle ? 'bundle:' + bundle.name : 'legacy:' + item.key
        let group = byKey.get(key)
        if (group === undefined) {
          group = {
            key: key,
            name: bundle ? bundle.name : null,
            title: (bundle && bundle.title) || item.title || item.id,
            version: (bundle && bundle.version) || null,
            legacy: bundle === null,
            items: [],
          }
          byKey.set(key, group)
          groups.push(group)
        }
        group.items.push(item)
      }
      return groups.map(function (group) {
        const counts = { imported: 0, failed: 0, unchanged: 0, missing: 0, ambiguous: 0, blocked: 0, not_selected: 0 }
        const preservedSecrets = []
        const missingSecrets = []
        const missingRemovedPaths = []
        const unsupportedRemovedPaths = []
        const skippedRemovedPaths = []
        const skippedArrayDeltas = []
        let redactedCount = 0
        for (const item of group.items) {
          if (Object.hasOwn(counts, item.status)) counts[item.status] += 1
          redactedCount += Array.isArray(item.redactedPaths) ? item.redactedPaths.length : 0
          for (const path of item.preservedSecrets || []) if (!preservedSecrets.includes(path)) preservedSecrets.push(path)
          for (const path of item.missingSecrets || []) if (!missingSecrets.includes(path)) missingSecrets.push(path)
          for (const path of item.missingRemovedPaths || []) if (!missingRemovedPaths.includes(path)) missingRemovedPaths.push(path)
          for (const path of item.unsupportedRemovedPaths || []) if (!unsupportedRemovedPaths.includes(path)) unsupportedRemovedPaths.push(path)
          for (const path of item.skippedRemovedPaths || []) if (!skippedRemovedPaths.includes(path)) skippedRemovedPaths.push(path)
          for (const entry of item.skippedArrayDeltas || []) {
            const path = entry && typeof entry === 'object' ? entry.path : entry
            if (typeof path === 'string' && path !== '' && !skippedArrayDeltas.includes(path)) skippedArrayDeltas.push(path)
          }
        }
        let status = 'missing'
        if (counts.imported > 0 && counts.failed > 0) status = 'partial'
        else if (counts.imported > 0) status = 'imported'
        else if (counts.failed > 0) status = 'failed'
        else if (counts.unchanged > 0 && counts.missing === 0 && counts.ambiguous === 0 && counts.blocked === 0) status = 'unchanged'
        else if (counts.blocked > 0) status = 'blocked'
        else if (counts.ambiguous > 0) status = 'ambiguous'
        else if (counts.not_selected > 0) status = 'not_selected'
        else if (counts.missing > 0) status = 'missing'
        return {
          ...group,
          counts: counts,
          status: status,
          redactedCount: redactedCount,
          preservedSecrets: preservedSecrets,
          missingSecrets: missingSecrets,
          missingRemovedPaths: missingRemovedPaths,
          unsupportedRemovedPaths: unsupportedRemovedPaths,
          skippedRemovedPaths: skippedRemovedPaths,
          skippedArrayDeltas: skippedArrayDeltas,
        }
      })
    }

    function summarizeResultGroups(groups) {
      const summary = { imported: 0, partial: 0, failed: 0, unchanged: 0, skipped: 0 }
      for (const group of groups) {
        if (group.status === 'imported') summary.imported += 1
        else if (group.status === 'partial') summary.partial += 1
        else if (group.status === 'failed') summary.failed += 1
        else if (group.status === 'unchanged') summary.unchanged += 1
        else summary.skipped += 1
      }
      return summary
    }

    function ResultView(props) {
      const { t, result, notify } = props
      const groups = groupImportResults(result.results)
      const summary = summarizeResultGroups(groups)
      const hasProblems = summary.failed > 0 || summary.partial > 0
      const needsRestart = groups.some(function (group) { return group.items.some(function (item) { return item.requiresRestart === true }) })
      const preservedSecrets = []
      const missingSecrets = []
      const missingRemovedPaths = []
      const unsupportedRemovedPaths = []
      const skippedRemovedPaths = []
      const skippedArrayDeltas = []
      for (const group of groups) {
        for (const path of group.preservedSecrets || []) if (!preservedSecrets.includes(path)) preservedSecrets.push(path)
        for (const path of group.missingSecrets || []) if (!missingSecrets.includes(path)) missingSecrets.push(path)
        for (const path of group.missingRemovedPaths || []) if (!missingRemovedPaths.includes(path)) missingRemovedPaths.push(path)
        for (const path of group.unsupportedRemovedPaths || []) if (!unsupportedRemovedPaths.includes(path)) unsupportedRemovedPaths.push(path)
        for (const path of group.skippedRemovedPaths || []) if (!skippedRemovedPaths.includes(path)) skippedRemovedPaths.push(path)
        for (const path of group.skippedArrayDeltas || []) if (!skippedArrayDeltas.includes(path)) skippedArrayDeltas.push(path)
      }
      async function copyPath() {
        if (!result.backup || !result.backup.path) return
        const ok = await copyToClipboard(result.backup.path)
        notify(ok ? { kind: 'success', text: t('copied') } : { kind: 'error', text: t('copyFailed') })
      }
      return h('div', { className: 'cs-result', 'data-failed': hasProblems ? 'true' : 'false', role: 'region', 'aria-label': t('importDoneTitle') },
        h('div', { className: 'cs-result-head' },
          h('span', { className: 'cs-result-icon' }, h(Icon, { name: hasProblems ? 'warning' : 'check', size: 16 })),
          h('div', { className: 'cs-result-row-body' },
            h('div', { className: 'cs-result-title' }, t('importDoneTitle')),
            h('div', { className: 'cs-result-summary', 'aria-live': 'polite' }, t('importDoneSummary', {
              imported: String(summary.imported),
              partial: String(summary.partial),
              failed: String(summary.failed),
              unchanged: String(summary.unchanged),
              skipped: String(summary.skipped),
            }))
          )
        ),
        result.backup ? h('div', { className: 'cs-backup' },
          h('span', { className: 'cs-backup-icon' }, h(Icon, { name: 'shield', size: 15 })),
          h('div', { className: 'cs-backup-body' },
            h('div', { className: 'cs-backup-path' }, t('backupSaved', { path: result.backup.path })),
            h('button', { type: 'button', className: 'cs-linkbtn', onClick: copyPath }, h(Icon, { name: 'copy', size: 12 }), t('copyPath'))
          )
        ) : null,
        needsRestart ? h('div', { className: 'cs-backup' },
          h('span', { className: 'cs-backup-icon' }, h(Icon, { name: 'info', size: 15 })),
          h('div', { className: 'cs-backup-body' }, t('restartRequiredHint'))
        ) : null,
        preservedSecrets.length > 0 ? h('div', { className: 'cs-backup' },
          h('span', { className: 'cs-backup-icon' }, h(Icon, { name: 'shield', size: 15 })),
          h('div', { className: 'cs-backup-body' }, t('preservedSecretsHint', { count: String(preservedSecrets.length), paths: preservedSecrets.join(t('listSeparator')) }))
        ) : null,
        missingSecrets.length > 0 ? h('div', { className: 'cs-backup' },
          h('span', { className: 'cs-backup-icon' }, h(Icon, { name: 'warning', size: 15 })),
          h('div', { className: 'cs-backup-body' }, t('missingSecretsHint', { count: String(missingSecrets.length), paths: missingSecrets.join(t('listSeparator')) }))
        ) : null,
        missingRemovedPaths.length > 0 ? h('div', { className: 'cs-backup', 'data-result-removed': 'missing' },
          h('span', { className: 'cs-backup-icon' }, h(Icon, { name: 'info', size: 15 })),
          h('div', { className: 'cs-backup-body' }, t('deltaRemovedMissingHint', { count: String(missingRemovedPaths.length), paths: missingRemovedPaths.join(t('listSeparator')) }))
        ) : null,
        unsupportedRemovedPaths.length > 0 ? h('div', { className: 'cs-backup', 'data-result-removed': 'unsupported' },
          h('span', { className: 'cs-backup-icon' }, h(Icon, { name: 'warning', size: 15 })),
          h('div', { className: 'cs-backup-body' }, t('deltaRemovedUnsupportedHint', { count: String(unsupportedRemovedPaths.length), paths: unsupportedRemovedPaths.join(t('listSeparator')) }))
        ) : null,
        skippedRemovedPaths.length > 0 ? h('div', { className: 'cs-backup', 'data-result-removed': 'protected' },
          h('span', { className: 'cs-backup-icon' }, h(Icon, { name: 'shield', size: 15 })),
          h('div', { className: 'cs-backup-body' }, t('deltaRemovedProtectedHint', { count: String(skippedRemovedPaths.length), paths: skippedRemovedPaths.join(t('listSeparator')) }))
        ) : null,
        skippedArrayDeltas.length > 0 ? h('div', { className: 'cs-backup', 'data-result-array-delta': 'skipped' },
          h('span', { className: 'cs-backup-icon' }, h(Icon, { name: 'warning', size: 15 })),
          h('div', { className: 'cs-backup-body' }, t('deltaArraySkippedHint', { count: String(skippedArrayDeltas.length), paths: skippedArrayDeltas.join(t('listSeparator')) }))
        ) : null,
        h('div', { className: 'cs-list' },
          groups.map(function (group) {
            return h('div', { key: group.key, className: 'cs-result-row' },
              h('div', { className: 'cs-result-row-body' },
                h('div', { className: 'cs-row-titleline' },
                  h('span', { className: 'cs-row-title' }, group.title),
                  group.version ? h('span', { className: 'cs-row-version' }, 'v' + group.version) : null,
                  h(Badge, { tone: statusTone(group.status) }, statusLabel(group.status, t)),
                  group.legacy ? h(Badge, { tone: 'muted' }, t('badgeLegacy')) : null
                ),
                group.name ? h('div', { className: 'cs-row-module cs-code' }, group.name) : null,
                group.items.map(function (item) {
                  const hasDiff = Array.isArray(item.fieldDiffs) && item.fieldDiffs.length > 0
                  if (!hasDiff && !item.requiresRestart && !(typeof item.error === 'string' && item.error !== '')) return null
                  return h('div', { key: 'detail-' + item.key, className: 'cs-result-item' },
                    group.items.length > 1 || item.requiresRestart ? h('div', { className: 'cs-result-item-head' },
                      group.items.length > 1 ? h('code', { className: 'cs-code cs-id' }, item.id) : null,
                      item.requiresRestart ? h(Badge, { key: 'restart', tone: 'warn' }, t('restartRequiredBadge')) : null
                    ) : null,
                    typeof item.error === 'string' && item.error !== '' ? h('div', { className: 'cs-result-row-error' }, (group.items.length > 1 ? (item.title || item.id) + '：' : '') + item.error) : null,
                    item.requiresRestart ? h('div', { className: 'cs-result-row-hint' }, t('itemRestartRequired')) : null,
                    hasDiff ? h(FieldDiffList, { diffs: item.fieldDiffs, total: item.fieldDiffTotal, truncated: item.fieldDiffTruncated, t: t }) : null
                  )
                })
              )
            )
          })
        )
      )
    }

    function selectedGroupsFromRows(groups, selectedRows) {
      return new Set((groups || []).filter(function (group) {
        return (group.readyKeys || []).some(function (key) { return selectedRows.has(key) })
      }).map(function (group) { return group.key }))
    }

    function partialSelectedGroups(groups, selectedRows) {
      return (groups || []).filter(function (group) {
        const readyKeys = group.readyKeys || []
        if (readyKeys.length === 0) return false
        let selected = 0
        for (const key of readyKeys) if (selectedRows.has(key)) selected += 1
        return selected > 0 && selected < readyKeys.length
      })
    }

    function rowsForSelectedGroups(groups, selectedGroups) {
      const rows = new Set()
      for (const group of groups || []) {
        if (!group.selectable || !selectedGroups.has(group.key)) continue
        for (const key of group.readyKeys || []) rows.add(key)
      }
      return rows
    }

    function ImportPanel(props) {
      const { t, notify, initialImport, onInitialConsumed } = props
      const [text, setText] = useState('')
      const [filename, setFilename] = useState('')
      const [preview, setPreview] = useState(null)
      const [busy, setBusy] = useState(false)
      const [importing, setImporting] = useState(false)
      const [error, setError] = useState(null)
      const [result, setResult] = useState(null)
      const [selected, setSelected] = useState(function () { return new Set() })
      const [expanded, setExpanded] = useState(function () { return new Set() })
      const [selectedRows, setSelectedRows] = useState(function () { return new Set() })
      const [statusFilter, setStatusFilter] = useState('all')
      const [advanced, setAdvanced] = useState(false)
      const [partialNotice, setPartialNotice] = useState(null)
      const [pasteOpen, setPasteOpen] = useState(false)
      const [dragActive, setDragActive] = useState(false)
      const fileRef = useRef(null)
      const dragDepth = useRef(0)

      function defaultSelection(list) {
        const chosen = list.filter(function (group) { return group.selectable && !group.hasSensitive })
        const rows = new Set()
        for (const group of chosen) for (const key of group.readyKeys) rows.add(key)
        return { groups: new Set(chosen.map(function (group) { return group.key })), rows: rows }
      }

      useEffect(function () {
        if (initialImport && typeof initialImport.text === 'string') {
          runPreview(initialImport.text, initialImport.filename || '')
          if (onInitialConsumed) onInitialConsumed()
        }
      }, [])

      async function runPreview(nextText, nextFilename) {
        if (typeof nextText !== 'string' || nextText.trim() === '') {
          setPreview(null)
          setError({ code: 'INVALID_JSON', detail: '' })
          return
        }
        setBusy(true)
        setError(null)
        setResult(null)
        try {
          const data = await api('/preview', { text: nextText, localSettings: localSettingsPayload() })
          const groups = groupPreviewItems(data.items)
          setPreview({ ...data, groups: groups })
          const initial = defaultSelection(groups)
          setSelected(initial.groups)
          setSelectedRows(initial.rows)
          setStatusFilter('all')
          setPartialNotice(null)
          setText(nextText)
          setFilename(nextFilename || '')
          setExpanded(function () { return new Set() })
        } catch (failure) {
          setPreview(null)
          setError(errorFrom(failure))
        } finally {
          setBusy(false)
        }
      }

      function handleFile(file) {
        if (!file) return
        const isJsonName = /\.json$/i.test(file.name || '')
        const isJsonType = file.type === 'application/json' || file.type === 'text/json'
        if (!isJsonName && !isJsonType) {
          setPreview(null)
          setError({ code: 'INVALID_FILE_TYPE', detail: '' })
          return
        }
        if (Number(file.size) > MAX_FILE_BYTES) {
          setPreview(null)
          setError({ code: 'TOO_LARGE', detail: '' })
          return
        }
        setError(null)
        setResult(null)
        file.text().then(function (value) {
          return runPreview(value, file.name || t('pastedFileName'))
        }).catch(function (failure) {
          setError({ code: 'FILE_READ_ERROR', detail: String((failure && failure.message) || failure) })
        })
      }

      function clearFile() {
        setText('')
        setFilename('')
        setPreview(null)
        setSelected(new Set())
        setSelectedRows(new Set())
        setExpanded(new Set())
        setStatusFilter('all')
        setPartialNotice(null)
        setError(null)
        setResult(null)
        setPasteOpen(false)
      }

      function onDrop(event) {
        event.preventDefault()
        dragDepth.current = 0
        setDragActive(false)
        const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]
        if (file) handleFile(file)
      }

      function onDragEnter(event) {
        event.preventDefault()
        dragDepth.current += 1
        setDragActive(true)
      }

      function onDragOver(event) {
        event.preventDefault()
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
      }

      function onDragLeave(event) {
        event.preventDefault()
        dragDepth.current = Math.max(0, dragDepth.current - 1)
        if (dragDepth.current === 0) setDragActive(false)
      }

      function toggleGroup(key) {
        setResult(null)
        setPartialNotice(null)
        const group = groups.find(function (item) { return item.key === key })
        const allRowsSelected = group !== undefined && group.readyKeys.length > 0 && group.readyKeys.every(function (itemKey) { return selectedRows.has(itemKey) })
        const willSelect = group !== undefined && (advanced ? !allRowsSelected : !selected.has(key))
        setSelected(function (previous) {
          const next = new Set(previous)
          if (willSelect) next.add(key)
          else next.delete(key)
          return next
        })
        if (group !== undefined) {
          setSelectedRows(function (previous) {
            const next = new Set(previous)
            for (const itemKey of group.readyKeys) {
              if (willSelect) next.add(itemKey)
              else next.delete(itemKey)
            }
            return next
          })
        }
      }

      function toggleRow(groupKey, itemKey) {
        setResult(null)
        setPartialNotice(null)
        const group = groups.find(function (item) { return item.key === groupKey })
        if (group === undefined) return
        const nextRows = new Set(selectedRows)
        if (nextRows.has(itemKey)) nextRows.delete(itemKey)
        else nextRows.add(itemKey)
        setSelectedRows(nextRows)
        const all = group.readyKeys.length > 0 && group.readyKeys.every(function (key) { return nextRows.has(key) })
        setSelected(function (previous) {
          const next = new Set(previous)
          if (all) next.add(groupKey)
          else next.delete(groupKey)
          return next
        })
      }

      function toggleExpanded(key) {
        setExpanded(function (previous) {
          const next = new Set(previous)
          if (next.has(key)) next.delete(key)
          else next.add(key)
          return next
        })
      }

      function selectAllReady() {
        setResult(null)
        setPartialNotice(null)
        const readyGroups = groups.filter(function (group) { return group.selectable })
        const rows = new Set()
        for (const group of readyGroups) for (const key of group.readyKeys) rows.add(key)
        setSelected(new Set(readyGroups.map(function (group) { return group.key })))
        setSelectedRows(rows)
      }

      function clearSelected() {
        setResult(null)
        setPartialNotice(null)
        setSelected(new Set())
        setSelectedRows(new Set())
      }

      async function doImport() {
        const selectedGroups = groups.filter(function (group) { return selected.has(group.key) && group.selectable })
        const ids = advanced
          ? groups.flatMap(function (group) { return group.readyKeys.filter(function (key) { return selectedRows.has(key) }) })
          : selectedGroups.flatMap(function (group) { return group.readyKeys })
        if (ids.length === 0 || !preview) return
        setImporting(true)
        setError(null)
        try {
          const data = await api('/import', { text: text, ids: ids, localSettings: localSettingsPayload() })
          const itemByKey = new Map((preview.items || []).map(function (item) { return [item.key, item] }))
          for (const result of data.results || []) {
            if (result.source !== 'localStorage' || result.status !== 'imported') continue
            const item = itemByKey.get(result.key)
            if (!item) continue
            try {
              applyLocalSettings(result.id || item.id, result.effectiveConfig || item.config)
            } catch (failure) {
              result.status = 'failed'
              result.error = String((failure && failure.message) || failure)
            }
          }
          setResult(data)
          try {
            const fresh = await api('/preview', { text: text, localSettings: localSettingsPayload() })
            const freshGroups = groupPreviewItems(fresh.items)
            setPreview({ ...fresh, groups: freshGroups })
            const initial = defaultSelection(freshGroups)
            setSelected(initial.groups)
            setSelectedRows(initial.rows)
          } catch (refreshFailure) {}
          const resultSummary = summarizeResultGroups(groupImportResults(data.results))
          notify({
            kind: resultSummary.failed > 0 || resultSummary.partial > 0 ? 'warn' : 'success',
            text: t('importDoneSummary', {
              imported: String(resultSummary.imported),
              partial: String(resultSummary.partial),
              failed: String(resultSummary.failed),
              unchanged: String(resultSummary.unchanged),
              skipped: String(resultSummary.skipped),
            }),
          })
        } catch (failure) {
          const info = errorFrom(failure)
          setError(info)
          notify({ kind: 'error', text: t('importFailedTitle') + ': ' + errorText(info, t) })
        } finally {
          setImporting(false)
        }
      }

      function startOver() {
        clearFile()
      }

      const groups = preview && Array.isArray(preview.groups) ? preview.groups : []
      const summary = summarizePreviewGroups(groups)
      const filterMatch = function (group) {
        if (statusFilter === 'importable') return group.selectable === true
        if (statusFilter === 'unchanged') return group.status === 'unchanged'
        if (statusFilter === 'missing') return group.status === 'missing' || group.status === 'partial_missing'
        if (statusFilter === 'issues') return group.status === 'ambiguous' || group.status === 'blocked' || group.status === 'invalid'
        return true
      }
      const visibleGroups = groups.filter(filterMatch)
      const readyRowCount = groups.reduce(function (sum, group) { return sum + group.readyKeys.length }, 0)
      const selectedRowCount = groups.reduce(function (sum, group) {
        return sum + group.readyKeys.filter(function (key) { return selectedRows.has(key) }).length
      }, 0)
      const selectedCount = groups.filter(function (group) { return selected.has(group.key) }).length
      const selectableCount = groups.filter(function (group) { return group.selectable }).length
      const effectiveSelectedCount = advanced ? selectedRowCount : selectedCount
      const effectiveSelectableCount = advanced ? readyRowCount : selectableCount
      const allExpanded = visibleGroups.length > 0 && visibleGroups.every(function (group) { return expanded.has(group.key) })
      const doc = preview && preview.document ? preview.document : null
      const metaDate = doc && doc.exportedAt ? formatDate(doc.exportedAt) : ''
      const metaLine = doc ? (metaDate ? t('importMeta', { count: String(doc.configCount), date: metaDate }) : t('importMetaNoDate', { count: String(doc.configCount) })) : ''
      const sourceBits = []
      if (doc && doc.source && doc.source.profile) sourceBits.push(t('sourceProfile', { profile: doc.source.profile }))
      if (doc && doc.dshVersion) sourceBits.push('DSH ' + doc.dshVersion)
      const legacyUnredacted = doc && doc.formatVersion < 2 && groups.some(function (group) {
        return group.items.some(function (item) { return item.hasSensitive === true })
      })
      const restoringBackup = typeof filename === 'string' && filename.indexOf('import-backup-') === 0
      const deltaDocument = doc !== null && doc.exportMode === 'delta'

      return h(React.Fragment, null,
        h('div', { className: 'cs-note cs-note-info', role: 'note' },
          h('span', { className: 'cs-note-icon' }, h(Icon, { name: 'info', size: 17 })),
          h('span', null, t('importNote'))
        ),
        !preview ? h('div', { className: 'cs-card', style: { padding: '14px' } },
          h('input', {
            ref: fileRef,
            type: 'file',
            accept: '.json,application/json',
            style: { display: 'none' },
            onChange: function (event) {
              const file = event.target.files && event.target.files[0]
              handleFile(file)
              event.target.value = ''
            },
          }),
          h('div', {
            className: 'cs-drop',
            role: 'button',
            tabIndex: 0,
            'data-active': dragActive ? 'true' : undefined,
            'aria-disabled': busy ? 'true' : undefined,
            'aria-label': t('importDropTitle'),
            onClick: function () { if (!busy) fileRef.current && fileRef.current.click() },
            onKeyDown: function (event) {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                if (!busy) fileRef.current && fileRef.current.click()
              }
            },
            onDragEnter: onDragEnter,
            onDragOver: onDragOver,
            onDragLeave: onDragLeave,
            onDrop: onDrop,
          },
            h('span', { className: 'cs-drop-icon' }, busy ? h('span', { className: 'cs-spinner' }) : h(Icon, { name: 'upload', size: 21 })),
            h('div', { className: 'cs-drop-title' }, busy ? t('parsing') : t('importDropTitle')),
            h('div', { className: 'cs-drop-hint' }, t('importDropHint'))
          ),
          h('div', { className: 'cs-import-actions', style: { marginTop: '12px' } },
            h('button', { type: 'button', className: 'cs-btn', onClick: function () { if (!busy) fileRef.current && fileRef.current.click() }, disabled: busy }, h(Icon, { name: 'file', size: 14 }), t('chooseFile')),
            h('button', {
              type: 'button',
              className: 'cs-btn cs-btn-ghost',
              onClick: function () { setPasteOpen(!pasteOpen) },
              'aria-expanded': pasteOpen ? 'true' : 'false',
              disabled: busy,
            }, h(Icon, { name: 'copy', size: 14 }), pasteOpen ? t('hidePaste') : t('pasteJson'))
          ),
          pasteOpen ? h('div', { className: 'cs-paste' },
            h('textarea', {
              className: 'cs-textarea',
              value: text,
              placeholder: t('pastePlaceholder'),
              'aria-label': t('pastePlaceholder'),
              spellCheck: false,
              onChange: function (event) {
                setText(event.target.value)
                setFilename('')
                setPreview(null)
                setSelected(new Set())
                setResult(null)
                setError(null)
              },
            }),
            h('div', { className: 'cs-paste-actions' },
              h('button', { type: 'button', className: 'cs-btn cs-btn-ghost', onClick: clearFile, disabled: text === '' }, t('clearFile')),
              h('button', {
                type: 'button',
                className: 'cs-btn cs-btn-primary',
                onClick: function () { runPreview(text, '') },
                disabled: busy || text.trim() === '',
              }, busy ? t('parsing') : t('parseJson'))
            )
          ) : null,
          error ? h('div', { className: 'cs-errorbox', role: 'alert', style: { marginTop: '12px' } },
            h('span', { className: 'cs-errorbox-icon' }, h(Icon, { name: 'warning', size: 17 })),
            h('div', { className: 'cs-errorbox-body' },
              h('div', { className: 'cs-errorbox-title' }, t(error && (error.code === 'INVALID_FILE_TYPE' || error.code === 'TOO_LARGE' || error.code === 'FILE_READ_ERROR') ? 'fileErrorTitle' : 'previewErrorTitle')),
              h('div', { className: 'cs-errorbox-detail' }, errorText(error, t))
            )
          ) : null
        ) : null,
        preview ? h('div', { className: 'cs-card' },
          h('div', { className: 'cs-filebar' },
            h('span', { className: 'cs-filebar-icon' }, h(Icon, { name: 'file', size: 16 })),
            h('div', { className: 'cs-filebar-body' },
              h('div', { className: 'cs-filebar-name', title: filename || t('pastedFileName') }, filename || t('pastedFileName')),
              h('div', { className: 'cs-filebar-meta' }, metaLine + (sourceBits.length > 0 ? ' · ' + sourceBits.join(' · ') : ''))
            ),
            h('div', { className: 'cs-filebar-actions' },
              h('button', { type: 'button', className: 'cs-btn cs-btn-ghost', onClick: clearFile }, t('replaceFile'))
            )
          ),
          legacyUnredacted ? h('div', { className: 'cs-note', role: 'note', style: { margin: '12px 14px' } },
            h('span', { className: 'cs-note-icon' }, h(Icon, { name: 'warning', size: 17 })),
            h('span', null, t('legacyUnredactedHint'))
          ) : null,
          deltaDocument ? h('div', { className: 'cs-note cs-note-info', role: 'note', 'data-delta-mode': 'true', style: { margin: '12px 14px' } },
            h('span', { className: 'cs-note-icon' }, h(Icon, { name: 'info', size: 17 })),
            h('span', null, t('importDeltaNote'))
          ) : null,
          deltaDocument && doc.versionMismatchCount > 0 ? h('div', { className: 'cs-note', role: 'note', 'data-delta-version-mismatch': 'true', style: { margin: '12px 14px' } },
            h('span', { className: 'cs-note-icon' }, h(Icon, { name: 'warning', size: 17 })),
            h('span', null, t('importDeltaVersionWarn', { count: String(doc.versionMismatchCount) }))
          ) : null,
          restoringBackup ? h('div', { className: 'cs-note cs-note-info', role: 'note', style: { margin: '12px 14px' } },
            h('span', { className: 'cs-note-icon' }, h(Icon, { name: 'info', size: 17 })),
            h('span', null, t('restoreNote', { filename: filename }))
          ) : null,
          !advanced && partialNotice && partialNotice.length > 0 ? h('div', { className: 'cs-note cs-note-info', role: 'note', 'data-partial-selection': 'true', style: { margin: '12px 14px' } },
            h('span', { className: 'cs-note-icon' }, h(Icon, { name: 'info', size: 17 })),
            h('span', null, t('advancedToNormalNotice', { plugins: partialNotice.join(t('listSeparator')) }))
          ) : null,
          h('div', { className: 'cs-summary', 'aria-live': 'polite' },
            h('span', { className: 'cs-summary-label' }, t('importSummaryTitle')),
            summary.ready > 0 ? h(Badge, { tone: 'brand' }, t('readyCount', { count: String(summary.ready) })) : null,
            summary.unchanged > 0 ? h(Badge, { tone: 'muted' }, t('unchangedCount', { count: String(summary.unchanged) })) : null,
            summary.missing > 0 ? h(Badge, { tone: 'warn' }, t('missingCount', { count: String(summary.missing) })) : null,
            summary.ambiguous > 0 ? h(Badge, { tone: 'error' }, t('ambiguousCount', { count: String(summary.ambiguous) })) : null,
            summary.blocked > 0 ? h(Badge, { tone: 'error' }, t('blockedCount', { count: String(summary.blocked) })) : null,
            summary.invalid > 0 ? h(Badge, { tone: 'error' }, t('invalidCount', { count: String(summary.invalid) })) : null,
            !result ? h('div', { className: 'cs-summary-actions' },
              h('button', { type: 'button', className: 'cs-linkbtn', onClick: selectAllReady, disabled: effectiveSelectableCount === 0 || effectiveSelectedCount === effectiveSelectableCount }, t('selectAllImportable')),
              h('button', { type: 'button', className: 'cs-linkbtn', onClick: clearSelected, disabled: effectiveSelectedCount === 0 }, t('clearImportable')),
              h('button', { type: 'button', className: 'cs-linkbtn', onClick: function () { setExpanded(new Set(visibleGroups.map(function (group) { return group.key }))) }, disabled: visibleGroups.length === 0 || allExpanded }, t('expandAll')),
              h('button', { type: 'button', className: 'cs-linkbtn', onClick: function () { setExpanded(new Set()) }, disabled: expanded.size === 0 }, t('collapseAll')),
              h('label', { className: 'cs-check-label cs-advanced-toggle' },
                h('input', {
                  type: 'checkbox',
                  className: 'cs-check',
                  checked: advanced,
                  onChange: function (event) {
                    const next = event.target.checked
                    setAdvanced(next)
                    setPartialNotice(null)
                    if (next) {
                      if (selectedRows.size === 0 && selected.size > 0) {
                        setSelectedRows(rowsForSelectedGroups(groups, selected))
                      }
                    } else {
                      setSelected(selectedGroupsFromRows(groups, selectedRows))
                      const partial = partialSelectedGroups(groups, selectedRows)
                      if (partial.length > 0) {
                        setPartialNotice(partial.map(function (group) { return group.title || group.key }))
                      }
                    }
                  },
                }),
                h('span', null, t('advancedMode'))
              )
            ) : null
          ),
          !result ? h('div', { className: 'cs-filterbar', role: 'group', 'aria-label': t('filterLabel') },
            [
              { value: 'all', label: t('filterAll'), count: groups.length },
              { value: 'importable', label: t('filterImportable'), count: groups.filter(function (group) { return group.selectable === true }).length },
              { value: 'unchanged', label: t('filterUnchanged'), count: groups.filter(function (group) { return group.status === 'unchanged' }).length },
              { value: 'missing', label: t('filterMissing'), count: groups.filter(function (group) { return group.status === 'missing' || group.status === 'partial_missing' }).length },
              { value: 'issues', label: t('filterIssues'), count: groups.filter(function (group) { return group.status === 'ambiguous' || group.status === 'blocked' || group.status === 'invalid' }).length },
            ].map(function (option) {
              const active = statusFilter === option.value
              return h('button', {
                key: option.value,
                type: 'button',
                className: 'cs-filter' + (active ? ' cs-filter-active' : ''),
                'aria-pressed': active ? 'true' : 'false',
                onClick: function () { setStatusFilter(option.value) },
              }, h('span', null, option.label), h('span', { className: 'cs-filter-count' }, String(option.count)))
            })
          ) : null,
          visibleGroups.length === 0 ? h('div', { className: 'cs-empty' },
            h('span', { className: 'cs-empty-icon' }, h(Icon, { name: 'search', size: 24 })),
            h('div', { className: 'cs-empty-title' }, t('filterEmpty'))
          ) : h('div', { className: 'cs-list', role: 'group', 'aria-label': t('importSummaryTitle') },
            visibleGroups.map(function (group) {
              const groupChecked = advanced
                ? group.readyKeys.length > 0 && group.readyKeys.every(function (key) { return selectedRows.has(key) })
                : selected.has(group.key)
              const selectedInGroup = group.readyKeys.filter(function (key) { return selectedRows.has(key) }).length
              const partiallySelected = advanced && selectedInGroup > 0 && group.readyKeys.length > 0 && selectedInGroup < group.readyKeys.length
              return h(PreviewGroupCard, {
                key: group.key,
                group: group,
                checked: groupChecked,
                onToggle: toggleGroup,
                expanded: expanded.has(group.key),
                onExpand: toggleExpanded,
                advanced: advanced,
                selectedRows: selectedRows,
                partiallySelected: partiallySelected,
                selectedInGroup: selectedInGroup,
                onToggleRow: toggleRow,
                t: t,
              })
            })
          ),
          error ? h('div', { className: 'cs-errorbox', role: 'alert', style: { margin: '12px 14px' } },
            h('span', { className: 'cs-errorbox-icon' }, h(Icon, { name: 'warning', size: 17 })),
            h('div', { className: 'cs-errorbox-body' },
              h('div', { className: 'cs-errorbox-title' }, t('importFailedTitle')),
              h('div', { className: 'cs-errorbox-detail' }, errorText(error, t))
            )
          ) : null,
          h('div', { className: 'cs-import-footer' },
            h('div', { className: 'cs-import-footer-text' },
              advanced
                ? (readyRowCount > 0 ? t('importSelectionCountRows', { selected: String(selectedRowCount), total: String(readyRowCount) }) : t('noImportable'))
                : (selectableCount > 0 ? t('importSelectionCount', { selected: String(selectedCount), total: String(selectableCount) }) : t('noImportable'))
            ),
            h('div', { className: 'cs-import-footer-actions' },
              result ? h('button', { type: 'button', className: 'cs-btn', onClick: startOver }, t('startOver')) : null,
              !result ? h('button', {
                type: 'button',
                className: 'cs-btn cs-btn-primary',
                onClick: doImport,
                disabled: importing || busy || effectiveSelectedCount === 0,
              }, h(Icon, { name: importing ? 'refresh' : 'upload', size: 14 }), importing ? t('importing') : t(advanced ? 'importButtonRows' : 'importButton', { count: String(effectiveSelectedCount) })) : null
            )
          )
        ) : null,
        result ? h(ResultView, { t: t, result: result, notify: notify }) : null
      )
    }

    function defaultPluginListSelection(plugins) {
      return new Set((plugins || []).filter(function (plugin) { return plugin.hasPublicSource === true }).map(function (plugin) { return plugin.name }))
    }

    function PluginListPanel(props) {
      const { t, notify } = props
      const [plugins, setPlugins] = useState([])
      const [loading, setLoading] = useState(true)
      const [error, setError] = useState(null)
      const [query, setQuery] = useState('')
      const [selected, setSelected] = useState(function () { return new Set() })
      const [preview, setPreview] = useState(null)
      const [previewError, setPreviewError] = useState(null)
      const [previewLoading, setPreviewLoading] = useState(false)
      const ticket = useRef(0)

      const load = useCallback(async function () {
        setLoading(true)
        setError(null)
        try {
          const data = await api('/entries')
          const list = Array.isArray(data.plugins) ? data.plugins : []
          setPlugins(list)
          setSelected(defaultPluginListSelection(list))
        } catch (failure) {
          setError(errorFrom(failure))
        } finally {
          setLoading(false)
        }
      }, [])

      useEffect(function () { load() }, [load])

      useEffect(function () {
        const names = Array.from(selected)
        const current = ticket.current + 1
        ticket.current = current
        if (names.length === 0) {
          setPreview(null)
          setPreviewError(null)
          setPreviewLoading(false)
          return
        }
        setPreviewLoading(true)
        setPreviewError(null)
        api('/plugin-list', { plugins: names }).then(function (data) {
          if (ticket.current !== current) return
          setPreview(data)
          setPreviewLoading(false)
        }).catch(function (failure) {
          if (ticket.current !== current) return
          setPreview(null)
          setPreviewError(errorFrom(failure))
          setPreviewLoading(false)
        })
      }, [selected])

      const filtered = useMemo(function () {
        const needle = query.trim().toLowerCase()
        if (needle === '') return plugins
        return plugins.filter(function (plugin) {
          return [plugin.title, plugin.name, plugin.version].some(function (value) {
            return String(value || '').toLowerCase().includes(needle)
          })
        })
      }, [plugins, query])

      function toggle(name) {
        setSelected(function (previous) {
          const next = new Set(previous)
          if (next.has(name)) next.delete(name)
          else next.add(name)
          return next
        })
      }

      function selectVisible() {
        setSelected(function (previous) {
          const next = new Set(previous)
          filtered.forEach(function (plugin) { next.add(plugin.name) })
          return next
        })
      }

      function clearSelection() {
        setSelected(new Set())
      }

      async function copyList() {
        if (!preview) return
        const ok = await copyToClipboard(preview.text)
        notify(ok ? { kind: 'success', text: t('pluginListCopied') } : { kind: 'error', text: t('pluginListCopyFailed') })
      }

      function downloadList() {
        if (!preview) return
        downloadText(preview.filename, preview.text)
        notify({ kind: 'success', text: t('pluginListDownloaded', { filename: preview.filename, count: String(preview.count) }) })
      }

      if (loading) {
        return h('div', { className: 'cs-card' },
          h('div', { className: 'cs-empty', role: 'status' },
            h('span', { className: 'cs-spinner' }),
            h('div', null, t('loading'))
          )
        )
      }

      if (error) {
        return h('div', { className: 'cs-card' },
          h('div', { className: 'cs-errorbox', role: 'alert', style: { margin: '14px' } },
            h('span', { className: 'cs-errorbox-icon' }, h(Icon, { name: 'warning', size: 17 })),
            h('div', { className: 'cs-errorbox-body' },
              h('div', { className: 'cs-errorbox-title' }, t('loadErrorTitle')),
              h('div', { className: 'cs-errorbox-detail' }, errorText(error, t))
            ),
            h('button', { type: 'button', className: 'cs-btn', onClick: load }, h(Icon, { name: 'refresh', size: 14 }), t('retry'))
          )
        )
      }

      const listContent = filtered.length === 0
        ? h('div', { className: 'cs-empty' },
            h('span', { className: 'cs-empty-icon' }, h(Icon, { name: plugins.length === 0 ? 'file' : 'search', size: 28 })),
            h('div', { className: 'cs-empty-title' }, plugins.length === 0 ? t('pluginListEmptyTitle') : t('pluginListNoMatch')),
            h('div', null, plugins.length === 0 ? t('pluginListEmptyBody') : t('noMatchBody'))
          )
        : h('div', { className: 'cs-list', role: 'group', 'aria-label': t('pluginListTab') },
            filtered.map(function (plugin) {
              const badges = []
              if (plugin.isSelf) badges.push(h(Badge, { key: 'self', tone: 'muted' }, t('pluginListSelfBadge')))
              if (plugin.enabled === false) badges.push(h(Badge, { key: 'disabled', tone: 'warn' }, t('pluginListDisabledBadge')))
              if (plugin.isPrivate) badges.push(h(Badge, { key: 'private', tone: 'warn' }, t('pluginListPrivateBadge')))
              else if (plugin.packageFound === false) badges.push(h(Badge, { key: 'unavailable', tone: 'warn' }, t('pluginListUnavailableBadge')))
              else if (!plugin.hasPublicSource) badges.push(h(Badge, { key: 'norepo', tone: 'warn' }, t('pluginListNoRepoBadge')))
              const hints = []
              if (plugin.isPrivate) hints.push(h('div', { key: 'private', className: 'cs-row-hint cs-row-hint-warn' }, t('pluginListPrivateHint')))
              else if (!plugin.hasPublicSource) hints.push(h('div', { key: 'norepo', className: 'cs-row-hint cs-row-hint-warn' }, t('pluginListNoRepoHint')))
              return h('div', { key: plugin.name, className: 'cs-row', 'data-selected': selected.has(plugin.name) ? 'true' : undefined, 'data-plugin-list-name': plugin.name },
                h('div', { className: 'cs-row-main' },
                  h('input', {
                    type: 'checkbox',
                    className: 'cs-check',
                    checked: selected.has(plugin.name),
                    onChange: function () { toggle(plugin.name) },
                    'aria-label': t('selectEntry', { title: plugin.title }),
                  }),
                  plugin.icon ? h('img', { className: 'cs-row-icon', src: plugin.icon, alt: '' }) : null,
                  h('div', { className: 'cs-row-body' },
                    h('div', { className: 'cs-row-titleline' },
                      h('span', { className: 'cs-row-title' }, plugin.title),
                      plugin.version ? h('span', { className: 'cs-row-version' }, 'v' + plugin.version) : null,
                      badges
                    ),
                    h('div', { className: 'cs-row-module cs-code', title: plugin.name }, plugin.name),
                    hints
                  )
                )
              )
            })
          )

      return h(React.Fragment, null,
        h('div', { className: 'cs-note cs-note-info', role: 'note' },
          h('span', { className: 'cs-note-icon' }, h(Icon, { name: 'info', size: 17 })),
          h('span', null, t('pluginListNote'))
        ),
        h('div', { className: 'cs-card' },
          h('div', { className: 'cs-toolbar' },
            h('div', { className: 'cs-search' },
              h('span', { className: 'cs-search-icon' }, h(Icon, { name: 'search', size: 15 })),
              h('input', {
                type: 'search',
                className: 'cs-input',
                value: query,
                placeholder: t('pluginListSearchPlaceholder'),
                'aria-label': t('pluginListSearchPlaceholder'),
                onChange: function (event) { setQuery(event.target.value) },
              })
            ),
            h('button', { type: 'button', className: 'cs-btn cs-btn-ghost', onClick: selectVisible, disabled: filtered.length === 0 }, t('selectAllVisible')),
            h('button', { type: 'button', className: 'cs-btn cs-btn-ghost', onClick: clearSelection, disabled: selected.size === 0 }, t('clearSelection')),
            h('span', { className: 'cs-toolbar-spacer' }),
            h('span', { className: 'cs-toolbar-count', 'aria-live': 'polite' }, t('pluginListSelectedCount', { selected: String(selected.size), total: String(plugins.length) }))
          ),
          listContent
        ),
        h('div', { className: 'cs-card' },
          h('div', { className: 'cs-plugin-list-head' },
            h('span', { className: 'cs-review-title' }, t('pluginListPreviewTitle')),
            previewLoading ? h('span', { className: 'cs-row-meta-text' }, t('pluginListLoading')) : null
          ),
          previewError ? h('div', { className: 'cs-errorbox', role: 'alert', style: { margin: '12px 14px' } },
            h('span', { className: 'cs-errorbox-icon' }, h(Icon, { name: 'warning', size: 17 })),
            h('div', { className: 'cs-errorbox-body' },
              h('div', { className: 'cs-errorbox-title' }, t('pluginListGenerateError')),
              h('div', { className: 'cs-errorbox-detail' }, errorText(previewError, t))
            )
          ) : preview
            ? h('pre', { className: 'cs-plugin-list-preview' }, preview.text)
            : h('div', { className: 'cs-empty' }, h('div', null, t('pluginListPreviewEmpty'))),
          h('div', { className: 'cs-plugin-list-actions' },
            h('button', { type: 'button', className: 'cs-btn cs-btn-ghost', onClick: copyList, disabled: !preview || previewLoading }, h(Icon, { name: 'copy', size: 14 }), t('pluginListCopy')),
            h('button', { type: 'button', className: 'cs-btn cs-btn-primary', onClick: downloadList, disabled: !preview || previewLoading }, h(Icon, { name: 'download', size: 14 }), t('pluginListDownload'))
          )
        )
      )
    }

    function BackupPanel(props) {
      const { t, notify, onRestore } = props
      const [data, setData] = useState(null)
      const [loading, setLoading] = useState(true)
      const [error, setError] = useState(null)
      const [busyName, setBusyName] = useState(null)

      const load = useCallback(async function () {
        setLoading(true)
        setError(null)
        try {
          const result = await api('/backups')
          setData(result)
        } catch (failure) {
          setError(errorFrom(failure))
        } finally {
          setLoading(false)
        }
      }, [])

      useEffect(function () { load() }, [load])

      async function restore(backup) {
        if (!backup || busyName !== null) return
        setBusyName(backup.filename)
        try {
          const result = await api('/backup?name=' + encodeURIComponent(backup.filename))
          if (onRestore) onRestore({ text: result.text, filename: result.filename })
        } catch (failure) {
          const info = errorFrom(failure)
          setError(info)
          notify({ kind: 'error', text: errorText(info, t) })
        } finally {
          setBusyName(null)
        }
      }

      if (loading) {
        return h('div', { className: 'cs-card' },
          h('div', { className: 'cs-empty', role: 'status' },
            h('span', { className: 'cs-spinner' }),
            h('div', null, t('backupLoading'))
          )
        )
      }

      if (error && !data) {
        return h('div', { className: 'cs-card' },
          h('div', { className: 'cs-errorbox', role: 'alert', style: { margin: '14px' } },
            h('span', { className: 'cs-errorbox-icon' }, h(Icon, { name: 'warning', size: 17 })),
            h('div', { className: 'cs-errorbox-body' },
              h('div', { className: 'cs-errorbox-title' }, t('loadErrorTitle')),
              h('div', { className: 'cs-errorbox-detail' }, errorText(error, t))
            ),
            h('button', { type: 'button', className: 'cs-btn', onClick: load }, h(Icon, { name: 'refresh', size: 14 }), t('retry'))
          )
        )
      }

      const backups = data && Array.isArray(data.backups) ? data.backups : []
      const invalid = data && Array.isArray(data.invalid) ? data.invalid : []
      const policy = data && data.policy ? data.policy : { keepCount: 50, maxBytes: 100 * 1024 * 1024 }
      const totalSize = data && typeof data.totalSize === 'number' ? data.totalSize : 0

      return h(React.Fragment, null,
        h('div', { className: 'cs-note cs-note-info', role: 'note' },
          h('span', { className: 'cs-note-icon' }, h(Icon, { name: 'info', size: 17 })),
          h('span', null, t('backupSubtitle'))
        ),
        h('div', { className: 'cs-card' },
          h('div', { className: 'cs-toolbar' },
            h('div', { className: 'cs-backup-heading' },
              h('div', { className: 'cs-review-title' }, t('backupTitle')),
              h('div', { className: 'cs-review-note' }, t('backupPolicy', { count: String(policy.keepCount), size: formatBytes(policy.maxBytes) }))
            ),
            h('span', { className: 'cs-toolbar-spacer' }),
            h('span', { className: 'cs-toolbar-count' }, t('backupTotal', { count: String(backups.length), size: formatBytes(totalSize) })),
            h('button', { type: 'button', className: 'cs-btn cs-btn-ghost', onClick: load, disabled: loading || busyName !== null },
              h(Icon, { name: 'refresh', size: 14 }), t('refresh'))
          ),
          invalid.length > 0 ? h('div', { className: 'cs-note', role: 'note', style: { margin: '12px 14px' } },
            h('span', { className: 'cs-note-icon' }, h(Icon, { name: 'warning', size: 17 })),
            h('span', null, t('backupInvalid', { count: String(invalid.length) }))
          ) : null,
          error ? h('div', { className: 'cs-errorbox', role: 'alert', style: { margin: '12px 14px' } },
            h('span', { className: 'cs-errorbox-icon' }, h(Icon, { name: 'warning', size: 17 })),
            h('div', { className: 'cs-errorbox-body' },
              h('div', { className: 'cs-errorbox-title' }, t('loadErrorTitle')),
              h('div', { className: 'cs-errorbox-detail' }, errorText(error, t))
            )
          ) : null,
          backups.length === 0
            ? h('div', { className: 'cs-empty' },
                h('span', { className: 'cs-empty-icon' }, h(Icon, { name: 'shield', size: 28 })),
                h('div', { className: 'cs-empty-title' }, t('backupEmptyTitle')),
                h('div', null, t('backupEmptyBody'))
              )
            : h('div', { className: 'cs-backup-list', role: 'list', 'aria-label': t('backupTitle') },
                backups.map(function (backup) {
                  const plugins = Array.isArray(backup.plugins) ? backup.plugins : []
                  const working = busyName === backup.filename
                  return h('div', { key: backup.filename, className: 'cs-backup-card', role: 'listitem' },
                    h('div', { className: 'cs-backup-head' },
                      h('span', { className: 'cs-backup-icon' }, h(Icon, { name: 'shield', size: 16 })),
                      h('div', { className: 'cs-backup-body' },
                        h('div', { className: 'cs-backup-title' }, backup.filename),
                        h('div', { className: 'cs-backup-meta' },
                          t('backupFileMeta', { configs: String(backup.configCount || 0), plugins: String(plugins.length), size: formatBytes(backup.size || 0) })
                          + ' · ' + t('backupModified', { date: formatDate(backup.modifiedAt) })
                        ),
                        plugins.length > 0 ? h('div', { className: 'cs-review-paths' },
                          plugins.map(function (plugin) {
                            return h('span', { key: plugin.name, className: 'cs-review-path', title: plugin.name },
                              (plugin.title || plugin.name) + (plugin.rowCount > 1 ? ' ×' + plugin.rowCount : '')
                            )
                          })
                        ) : null
                      ),
                      h('button', {
                        type: 'button',
                        className: 'cs-btn cs-btn-primary',
                        disabled: busyName !== null,
                        onClick: function () { restore(backup) },
                      }, h(Icon, { name: working ? 'refresh' : 'upload', size: 14 }), working ? t('backupRestoring') : t('backupRestore'))
                    )
                  )
                })
              )
        )
      )
    }

    class PageErrorBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: null }
      }

      static getDerivedStateFromError(error) {
        return { error: error }
      }

      render() {
        if (this.state.error) {
          return h('div', { className: 'cs-page' },
            h('style', null, CSS),
            h('div', { className: 'cs-errorbox', role: 'alert' },
              h('span', { className: 'cs-errorbox-icon' }, h(Icon, { name: 'warning', size: 17 })),
              h('div', { className: 'cs-errorbox-body' },
                h('div', { className: 'cs-errorbox-title' }, String((this.state.error && this.state.error.message) || this.state.error || 'render error'))
              )
            )
          )
        }
        return this.props.children
      }
    }

    function ConfigSharePage(props) {
      const t = props.t
      const [mode, setMode] = useState('export')
      const [pendingImport, setPendingImport] = useState(null)
      const [notice, setNotice] = useState(null)
      const timerRef = useRef(null)
      const notify = useCallback(function (next) {
        setNotice(next)
        if (timerRef.current !== null) {
          clearTimeout(timerRef.current)
          timerRef.current = null
        }
        if (next && next.kind !== 'error') {
          timerRef.current = setTimeout(function () {
            timerRef.current = null
            setNotice(null)
          }, 5000)
        }
      }, [])

      useEffect(function () {
        return function () {
          if (timerRef.current !== null) clearTimeout(timerRef.current)
        }
      }, [])

      return h(PageErrorBoundary, null, h('div', { className: 'cs-page', 'data-config-share': 'true' },
        h('style', null, CSS),
        h('div', { className: 'cs-head' },
          h('div', { className: 'cs-head-copy' },
            h('h2', { className: 'cs-title' }, t('title')),
            h('p', { className: 'cs-sub' }, t('subtitle'))
          ),
          h('div', { className: 'cs-modes', role: 'group', 'aria-label': t('modeLabel') },
            h('button', {
              type: 'button',
              className: 'cs-mode',
              'aria-pressed': mode === 'export' ? 'true' : 'false',
              onClick: function () { setMode('export') },
            }, t('exportTab')),
            h('button', {
              type: 'button',
              className: 'cs-mode',
              'aria-pressed': mode === 'import' ? 'true' : 'false',
              onClick: function () { setMode('import') },
            }, t('importTab')),
            h('button', {
              type: 'button',
              className: 'cs-mode',
              'aria-pressed': mode === 'plugins' ? 'true' : 'false',
              onClick: function () { setMode('plugins') },
            }, t('pluginListTab')),
            h('button', {
              type: 'button',
              className: 'cs-mode',
              'aria-pressed': mode === 'backups' ? 'true' : 'false',
              onClick: function () { setMode('backups') },
            }, t('backupTab'))
          )
        ),
        notice ? h('div', { className: 'cs-notice', 'data-kind': notice.kind || 'info', role: notice.kind === 'error' ? 'alert' : 'status' },
          h('span', { className: 'cs-notice-icon' }, h(Icon, { name: notice.kind === 'success' ? 'check' : notice.kind === 'warn' || notice.kind === 'error' ? 'warning' : 'info', size: 16 })),
          h('span', { className: 'cs-notice-text' }, notice.text),
          h('button', { type: 'button', className: 'cs-linkbtn', 'aria-label': t('dismiss'), onClick: function () { setNotice(null) } }, h(Icon, { name: 'close', size: 14 }))
        ) : null,
        mode === 'export'
          ? h(ExportPanel, { t: t, notify: notify })
          : mode === 'plugins'
            ? h(PluginListPanel, { t: t, notify: notify })
            : mode === 'backups'
              ? h(BackupPanel, {
                  t: t,
                  notify: notify,
                  onRestore: function (payload) {
                    setPendingImport(payload)
                    setMode('import')
                  },
                })
              : h(ImportPanel, {
                  t: t,
                  notify: notify,
                  initialImport: pendingImport,
                  onInitialConsumed: function () { setPendingImport(null) },
                })
      ))
    }

    const plugin = {
      inject: ['slots', 'locale'],
      apply(ctx) {
        if (ctx.locale && typeof ctx.locale.register === 'function' && typeof ctx.locale.bind === 'function') {
          if (typeof ctx.effect === 'function') {
            ctx.effect(function () { return ctx.locale.register(NS, { zh: zh, en: en }) }, 'config-share: dictionaries')
          } else {
            ctx.locale.register(NS, { zh: zh, en: en })
          }
        }
        const t = ctx.locale && typeof ctx.locale.bind === 'function'
          ? ctx.locale.bind(NS)
          : function (key, vars) {
              let template = zh[key] || key
              if (vars) {
                template = template.replace(/\{(\w+)\}/g, function (_, name) {
                  return vars[name] === undefined ? '' : String(vars[name])
                })
              }
              return template
            }
        ctx.slots.inject('plugins.tab', function () {
          return ctx.slots.register({
            name: 'plugins.tab',
            id: NS,
            order: 35,
            label: function () { return t('tabLabel') },
            locale: NS,
            inject: function () { return { t: t } },
          }, function (ownerProps) {
            return h(ConfigSharePage, ownerProps)
          })
        })
      },
    }
    plugin.apply.__test = {
      sortPlugins: sortPlugins,
      groupPreviewItems: groupPreviewItems,
      formatDiffValue: formatDiffValue,
      flattenConfigPaths: flattenConfigPaths,
      deltaItemSummary: deltaItemSummary,
      flattenDeltaNodePaths: flattenDeltaNodePaths,
      fallbackReasonKey: fallbackReasonKey,
      fallbackReasonText: fallbackReasonText,
      summarizeExportData: summarizeExportData,
      collectVersionMismatches: collectVersionMismatches,
      readNotifyMeLocalSettings: readNotifyMeLocalSettings,
      applyNotifyMeLocalSettings: applyNotifyMeLocalSettings,
      readWorkbuddyLocalSettings: readWorkbuddyLocalSettings,
      applyWorkbuddyLocalSettings: applyWorkbuddyLocalSettings,
      applySessionManagerLocalSettings: applySessionManagerLocalSettings,
      mergeLocalSettingsIntoPlugins: mergeLocalSettingsIntoPlugins,
      localSettingsPayload: localSettingsPayload,
      defaultPluginListSelection: defaultPluginListSelection,
      selectedGroupsFromRows: selectedGroupsFromRows,
      partialSelectedGroups: partialSelectedGroups,
      rowsForSelectedGroups: rowsForSelectedGroups,
    }
    return plugin
  },
})
