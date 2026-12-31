# dsh-config-share

在 DSH 的 **插件** 页面增加一个 **配置分享** 标签页，用来在装有本插件的 DSH 之间导出、分享和导入插件配置。

## 目录口径

“配置分享”的导出/导入目录与 **插件 → 我的 → 已安装** 保持同一口径：

- 只列出 `pluginManager.listBundles()` 中 `installed === true && official !== true` 的已安装非官方插件，并按与插件页相同的短包名顺序排列。
- 每个插件只占一张卡，不再把 `hmr`、`tool-todo`、`desktop-product-telemetry`、`session-telemetry-otel` 这类内部配置行单独列出。
- 列表数量随当前 profile 已安装的非官方插件而变化（含本插件自身）。
- 插件未启用、无配置、含非 JSON 配置或为本插件自身时，卡片仍显示在目录中，但会标记原因并禁用勾选。

## 功能

- **按插件多选导出**：搜索插件标题、包名或配置行名称，勾选任意多个插件后导出为 `.dsh-config.json` 分享文件；也可以直接复制 JSON。导出时自动包含该插件下所有非空且可导出的配置行。
- **展开查看详情**：点击“展开详情”查看该插件包含的配置行、行 ID、字段数、大小和 JSON 预览；选择、导出、导入始终以插件为单位，不在主列表中拆成细碎配置行。
- **排序菜单**：工具栏的“排序”按钮提供“默认（可导出优先）”“名称”“安装时间：新→旧”“安装时间：旧→新”四种方式；默认可导出插件排在前，同组内保持插件目录顺序。安装时间取 profile 的 `node_modules` 中该插件目录/链接的创建时间，无法读取时间的插件排在最后。
- **界面内导入**：在同一个标签页选择分享文件、拖入文件，或粘贴 JSON；解析后按插件分组展示预览，再写入配置。
- **导入前预览**：每张插件卡显示「可导入」「配置相同」「未安装」「匹配不唯一」「不支持导入」等插件级状态，展开后显示每个配置行的状态、将覆盖的顶层字段、敏感字段路径和 JSON 预览；支持一键全选/取消全选可导入插件。
- **敏感配置保护**：只要插件下存在含疑似密钥字段的可导入配置行，该插件默认不勾选；勾选插件即表示确认导入。
- **自动备份**：任何会写入配置的导入，在写入前都会把目标配置行的当前值保存到 `$DSH_HOME/storages/config-share/backups/`，备份文件本身可再次导入恢复。
- **自动脱敏**：默认开启“自动脱敏敏感字段”，导出文件用占位符替换 API Key、Token、密码等值。
- **导出前复核**：点击导出后不会立即下载，先在页面顶部列出每个选中插件将被脱敏、可切换和本机不导出的字段路径；确认后才生成并下载文件，取消则留在当前页面。
- **精细脱敏规则**：复核时可逐项取消自动识别字段的脱敏，也可手动添加始终脱敏的路径；规则按插件 + 路径保存在本地并自动用于后续导出。
- **字段级差异与 schema 预检**：导入预览和结果会显示每个字段的新增/修改/删除及前后值；对能拿到 schema 的 Cordis 配置行，在写入前做预检，失败项不会写入。
- **增量/精简导出（实验性）**：导出视图可勾选“仅导出非默认覆盖项（实验性）”（默认关闭）。开启后，能推导 schema 默认值的 Cordis 配置行只导出与默认值/继承值不同的字段；其余配置行自动回退为完整导出。导入时会合并到本机当前生效配置，并按 `removedPaths` 把指定字段恢复为默认值。
- **本地备份中心**：新增“备份与恢复”视图，列出导入前备份的插件、配置项、大小和时间；点击“预览并恢复”载入导入预览，确认导入时仍会先备份当前配置。备份按数量和总大小自动清理。
- **导出预设**：可把当前选中的插件组合保存为命名预设，下次一键应用或删除；预设保存在 `$DSH_HOME/storages/config-share/export-presets.json`，只包含插件包名，不包含配置值。
- **导入预览筛选与批量操作**：按“全部 / 可导入 / 配置相同 / 未安装 / 有问题”筛选插件卡，支持展开全部、折叠全部。
- **高级逐行选择**：默认仍按插件选择；勾选“高级：按配置行选择”后，可只导入插件下部分可导入配置行，按钮和计数会切换为配置行口径。部分选择时插件卡显示“部分选择”徽标和已选行数；切回普通模式时保留这些插件为已选，并提示“普通模式将按整个插件导入”，再次开启高级模式会恢复之前的部分行选择。
- **导入结果明细**：按配置行显示错误、字段级变化以及是否需要重启；顶部保留备份路径、保留密钥和缺失脱敏字段提示。
- **适配器错误可见**：适配器 `read()` 抛错或未返回 JSON 对象时，插件卡显示“适配器读取失败”徽标和具体错误，不再只写日志；导出响应也会返回 `adapterErrors`，导出完成提示和导出视图会说明哪些插件的适配器行被跳过。
- **更多内置适配器**：新增 `dsh-notify-me` 的安全通知偏好和 `dsh-connect-workbuddy` 的界面图标样式两个浏览器 `localStorage` 适配器。
- **插件列表导出**：新增“插件列表”标签页，可勾选任意已安装的非官方插件，生成并下载 `插件列表.txt`；文件可直接拖入 DSH 会话，让对方按包名和版本安装插件。列表只包含插件元数据，不包含配置值或密钥。

## 自动脱敏与密钥保留

- 导出视图默认勾选“自动脱敏敏感字段”。取消勾选后才会导出真实敏感值。
- 脱敏字段在分享文件中写成 `__DSH_CONFIG_SHARE_REDACTED__`，并在该配置项的 `redactedPaths` 中记录路径；导入逻辑只信任 `redactedPaths`，不凭占位符字符串判断。
- 导入时逐路径处理：
  - 本机已有值：保留本机值，不覆盖；
  - 本机没有值：删除该路径，不写入占位符，并在预览/结果中提示缺失。
- 非敏感字段仍按正常导入更新；如果只有脱敏字段不同，预览会显示「配置相同」。
- 自动备份始终保存本机真实值，不脱敏，便于回滚；导入备份会按真实值覆盖。
- 增量模式同样执行自动脱敏、`omitPaths`、本机字段检测和用户规则：敏感/本机字段不会因为“恢复默认”而被删除；脱敏字段在增量导入时仍保留本机值或保持缺失。
- **WorkBuddy 账号池**：`regions.*.pool.memberAccountIds` 与 `orderAccountIds` 是本机账号 ID 引用，始终不导出；即使关闭自动脱敏，它们也会以占位符和 `redactedPaths` 标记。导入时保留本机账号池成员与顺序，`pool.enabled`、`cascadeGuard`、`targetModelId` 等可移植设置仍正常导入。
- **omitPaths（完全不导出）**：WorkBuddy 的 `regions.*.lastCatalog` 运行态缓存、插件声明的 `omitPaths`，以及检测到的本机字段会被直接从导出配置中省略，不写占位符、不计入已脱敏字段；导入时保留本机对应值。
- **本机字段检测**：字段名为 `deviceId`、`machineId`、`installationId`、`workspaceId`、`hostname`，或值为 Windows/常见 POSIX 绝对路径、`file://`、`localhost`/`127.0.0.1`/内网地址时，标记为本机字段并默认不导出；公网 URL 不会被误判。可用适配器 `omitPaths` 或手动脱敏规则进一步精确控制。
- **规则优先级**：schema `role('secret')`、`localOnlyPaths`、适配器 `secretPaths`/`omitPaths` 和用户手动添加的强制脱敏路径不可通过“保留”规则取消；自动字段名/值特征识别可按插件 + 路径设为保留。
- 完整导出使用 `formatVersion: 2`，旧版配置分享插件会因版本不支持而拒绝，避免误把占位符写成密钥；增量导出使用 `formatVersion: 3`（见“增量/精简导出模式”章节）；本插件同时兼容 `1`、`2` 和 `3`。
- 敏感识别见下节，按字段名、字段值特征、schema 元数据和适配器声明分层进行；仍无法保证 100% 识别任意插件的任意内容。

## 敏感识别层次

1. **字段名规则**：`apiKey`、`token`、`secret`、`password`、`authorization`、`cookie`、`privateKey`、`accessKey` 等；`maxTokens`、`tokenCount` 等计数类字段不会误判。命中后可在导出前复核中逐项改为保留。
2. **字段值特征扫描**（自动脱敏开启时生效）：即使字段名是 `value`、`auth`、`data` 等普通名称，只要值符合以下特征也会被脱敏：`sk-...`、GitHub `ghp_`/`github_pat_`、AWS `AKIA...`、Slack `xox...`、Google `AIza...`、JWT、`Bearer ...`、PEM 私钥块、URL 中的 `user:password@host`，以及 32–256 位且包含大小写字母和数字的高熵随机串。普通文本、纯十六进制串不会被高熵规则命中。
3. **schema `role('secret')` 元数据**：读取插件 Config schema（object、dict、array、union、intersect、transform），把标记为 `meta.role = 'secret'` 的字段路径加入强制脱敏列表。这类字段即使关闭自动脱敏也会被脱敏，导入时始终保留本机值。
4. **内置本地字段规则**：WorkBuddy 账号池 `regions.*.pool.memberAccountIds` 与 `orderAccountIds` 始终不导出、导入保留本机；`regions.*.lastCatalog` 作为运行态缓存完全省略。
5. **适配器声明**：其他插件可通过 `configShareAdapters` 服务声明自己的 `secretPaths`、`localOnlyPaths`、`omitPaths`，或提供自有存储的读写接口（见下节）。声明路径与 schema 密钥一样强制脱敏或省略。
6. **导入未脱敏警告**：导入文件若命中字段名或值特征、但没有对应 `redactedPaths`，预览会提示「此文件包含未脱敏敏感字段，导入会按文件中的值覆盖本机已有值」。

值特征扫描用于补充字段名的漏识别，不会递归解析字符串内部的 JSON、自由文本语义或非标准密钥格式；插件私有存储仍需适配器才能读取。

## 字段级差异与 schema 预检

- 预览中的每个可匹配配置行会计算 `fieldDiffs`：对象递归比较，数组或类型变化作为整体一项；每项包含 `path`、`kind`（`added` / `removed` / `changed`）以及存在的 `before` / `after`。
- 差异只针对脱敏/省略合并后的最终配置，因此被保留的本机值不会显示为变化；默认最多展示 200 项，超出时 `fieldDiffTruncated` 为 `true` 并提示总数。
- 预览卡和导入结果卡都会展示字段级差异；导入结果额外包含实际写入后的 `fieldDiffs`、`fieldDiffTotal`、`changedFields`。
- 对 Cordis 配置行，如果 `entry.fiber.runtime.Config` 是可调用的 schema（或提供 `validate()`），预览和导入前都会用合并后的配置调用它做校验。校验失败时状态为 `invalid`、不可勾选、不进入写入队列，并在导入结果中作为失败项报告错误；其他配置行仍继续。
- 预检只覆盖能拿到 schema 的 Cordis 配置行；费用计量、tweakeroo、localStorage 和扩展适配器仍由各自写入接口校验。
- 增量文档的预检对象是“增量合并到本机配置后的完整配置”，不是增量片段本身。

## 增量/精简导出模式（实验性）

- 默认仍是完整导出：不传 `mode` 或传 `mode: "full"` 时，请求/响应与原有 v2 文件完全一致。导出视图中的“仅导出非默认覆盖项（实验性）”默认不勾选；勾选后请求 `/export` 会带 `mode: "delta"`，文档写入 `exportMode: "delta"`。
- 仅对 Cordis 配置行（`source: "config"`）且能从 schema 结构推导默认值时启用增量。当前支持 schemastery 风格 schema：`type`、`dict`、`inner`、`list`、`meta.default` 等；只有可调用校验函数、没有结构化元数据的 schema 无法推导默认值，会像其他行一样回退完整导出。
- 基线 = schema 默认值叠加 `editor.configuration()` 提供的 `inherited` 值。元素级比较与合并规则如下：
  - 普通对象和 `dict` 按对象键递归，只导出/合并真正变化的子键；`dict` 的显式默认值会生成嵌套默认树。
  - 数组在**索引稳定**时按索引递归：长度相同则逐索引比较（对象元素继续按对象键递归，可继续包含嵌套数组）；原始值数组（元素均为 string/number/boolean/null）发生长度变化时，用 `arrayDeltas` 的“索引覆盖 + 目标长度”节点表达元素新增、删除、中间插入与截断。
  - **回退为整体值覆盖的边界**：任何节点类型变化（对象↔数组、原始值↔对象/数组、`null` 等）在该节点整体覆盖；含对象/数组元素的数组若长度发生变化（索引不稳定，按索引无法保证元素对应），整个数组整体覆盖；超过最大深度或包含不可安全表达的键名时也整体覆盖。
  - 安全数组的增量节点写入 v3 项的可选字段 `arrayDeltas`（路径 → 递归节点，节点类型为 `value` / `object` / `array`），对应路径不再出现在 `config` 中。这样旧版 v3 读取端会忽略 `arrayDeltas` 并保留本机数组，不会写坏配置；本插件同时兼容不含 `arrayDeltas` 的旧 v3 文档。
  - 导入时数组节点要求本地容器是数组且 `当前长度 === node.baseLength`（发送方基线长度）；缺失的数组仅在 `baseLength: 0` 时按空数组处理。本地数组比基线长、比基线短、与目标长度相同但与基线长度不同，或容器类型不符/缺失无法补位时，都**保留本机数组并跳过该数组增量**，在预览/结果中通过 `skippedArrayDeltas` 提示（结构或长度不匹配为 `incompatible-array-structure`，缺失且基线非空为 `missing-local-array`），不会用猜测的索引覆盖或截断本机数组。
- `config` 只保留与基线不同的对象键覆盖（或整体值回退）；与 schema 默认值相同且未被覆盖的路径会进入 `removedPaths`，用于导入时把对方本机覆盖恢复为默认值。`removedPaths` 支持嵌套路径：schema 对象子键（如 `nested.b`）、`dict` 显式默认值下的子键（如 `dictField.b.x`），以及数组元素对象内的键（如 `items[0].name`）；直接指向数组下标（如 `flags[0]`）的删除路径不被支持，导出时不会生成，导入时安全忽略。
- 字段缺失不等于删除：未出现在 `config`/`arrayDeltas` 且不在 `removedPaths` 中的路径，导入时保持本机值不变。脱敏、`omitPaths`、本机字段和用户规则命中的路径不会进入 `removedPaths`（数组增量中的值同样会按路径脱敏为占位符或移除省略项）；导入时也会跳过与受保护路径（脱敏/省略/本机字段）相同、为祖先或为后代的删除指令。
- `removedPaths` 在预览和结果中逐路径分类并提示：`appliedRemovedPaths`（已删除本机覆盖）、`missingRemovedPaths`（本机不存在，安全忽略）、`unsupportedRemovedPaths`（语义不支持，如直接删除数组下标或路径结构不匹配，安全忽略）、`skippedRemovedPaths`（与脱敏/omit/本机字段冲突，跳过以保护本机值）。
- 以下配置行在增量模式下自动回退为完整导出，并在文档中标记 `exportMode: "full"` 与 `fullExportReason: { code, message }`：费用计量（`source-cost-meter`）、tweakeroo（`source-tweakeroo-file`）、localStorage（`source-localStorage`）、扩展适配器（`source-adapter`）、无 schema 的 Cordis 行（`schema-missing`）以及 schema 无法推导默认值的 Cordis 行（`schema-underivable`）。导出复核面板逐项显示“已回退为完整导出（原因）”；导出完成后的结果摘要显示增量行数、完整回退行数、恢复默认项数、数组元素增量处数与文件大小，并列出回退行及原因。
- 增量导入预览会将增量项的发送方 `bundle.version` 与本机已安装插件版本比较：版本不一致时给出文档级警告与项级警告，明确提示 `removedPaths` 会让字段回到**接收方 schema 的默认值**；完整模式文件不做该警告。
- 增量导入以本机当前生效的完整配置为底，深度合并文档中的 `config`，应用兼容的 `arrayDeltas`，再按 `removedPaths` 删除对应覆盖（删除后由 schema 默认值接管），最后按 `redactedPaths` 保留本机已有值或保持缺失。合并结果就是写入值：仍通过 `ConfigEditor.editRow()` 写回，不直接改写 `cordis.patch.yml`。
- 增量导入前备份保持原样：备份文件是 `formatVersion: 2` 的完整文档，保存目标配置行本机完整真实值（含敏感值、本机字段），不因增量而只备份差异。
- 导入预览会显示增量模式横幅、版本不一致警告、逐项「增量 / 完整回退」标记、回退原因、将被恢复默认的路径、removedPaths 分类提示、数组增量跳过提示，以及“增量合并到本机配置后”的字段差异；导出复核面板会显示当前模式，并在打开时用一次只读 draft 导出列出每个插件将被覆盖的字段（含 `items[0].name`、`tags[2]` 这类元素级路径）与将被恢复默认的字段。
- **格式版本**：增量文档使用 `formatVersion: 3`，完整导出与备份继续使用 `formatVersion: 2`。提升版本的理由是旧版插件只接受 `1`/`2`，会直接拒绝 v3 增量文档，避免旧导入端忽略 `exportMode`、把精简后的 `config` 误当完整配置覆盖本机。新版导入端同时接受 `1`/`2`/`3`；v3 必须带文档级 `exportMode: "delta"`，且每一项必须显式标记 `exportMode: "delta"` 或 `"full"`；`removedPaths`、`arrayDeltas` 仅允许出现在 `exportMode: "delta"` 的 `source: "config"` 项上，`fullExportReason` 仅允许出现在 v3 的 `"full"` 项上。`arrayDeltas` 与 `fullExportReason` 是向后兼容的可选字段，旧 v3 文件缺少它们时按原行为处理。
- 已知取舍：增量模式假设收发双方使用同一插件及其 schema 版本；继承来的非默认值不导出也不加入 `removedPaths`（对方保留本机值）；schema 默认值本身发生变化时，`removedPaths` 会使对方回到其本地 schema 的默认值；`removedPaths` 只表达对象键/数组元素内对象键的删除，不能用删除数组元素的方式重置整段数组（直接数组下标路径会被安全忽略）；无法安全增量的数组/类型变化会以整体值覆盖，可能使该字段体积不变小。该模式标记为实验性，重要配置建议仍用完整导出备份。

## 脱敏规则存储

- 规则文件位于 `$DSH_HOME/storages/config-share/redaction-rules.json`，格式为：

```json
{
  "version": 1,
  "plugins": {
    "dsh-cost-meter": {
      "redact": ["codingPlans.opendesign.baseUrl"],
      "keep": ["codingPlans.opendesign.apiKey"]
    }
  }
}
```

- `redact` 是用户手动添加的强制脱敏路径，即使关闭“自动脱敏”也会脱敏；`keep` 只取消自动字段名/值特征识别，不覆盖 schema 密钥、本机字段、适配器强制路径。
- 规则通过 `GET /rules` 读取、`POST /rules` 保存（同源 `application/json`）；导出请求也可以携带 `rules` 临时覆盖。
- 路径数量上限 1000；非法路径、非数组或非法插件名会被拒绝。规则文件损坏时回退为空规则并记录日志。

## 备份中心与恢复

- 备份目录仍为 `$DSH_HOME/storages/config-share/backups/`；备份文件包含真实本机值，不脱敏，请按凭据级别保管。
- 默认保留最近 50 份且总大小不超过 100 MB；写入新备份后按修改时间从新到旧清理，始终保留最新一份（即使单份超过大小上限）。可通过 `createConfigShare` 选项 `backupKeepCount`、`backupMaxBytes` 调整。
- “备份与恢复”视图列出有效备份的插件、配置行数、文件大小和保存时间；无法解析的备份文件单独提示并忽略。
- 点击“预览并恢复”会读取备份原文并切换到导入预览，显示恢复提示和字段级差异；用户确认导入时仍会先为当前配置创建新的备份。
- 本地路由：`GET /backups` 列表、`GET /backup?name=...` 读取指定备份（文件名严格校验，防目录穿越）。

## 插件列表导出

- “插件列表”标签页列出当前 profile 中所有已安装的非官方插件，包括没有配置行、不能导出配置的插件，以及 `dsh-config-share` 自身；配置导出的选择逻辑不受影响。
- 默认勾选有公开来源的插件（非 `private` 且 package.json 提供 repository/homepage）；本地/私有插件、无公开仓库或读取不到 package.json 的插件默认不勾选，并显示警告徽标。
- 点击“下载插件列表.txt”生成 UTF-8 纯文本文件；文件名固定为 `插件列表.txt`，也可复制列表内容。
- 文本开头是安装要求（默认先按 npm `包名@版本` 安装，npm 找不到时再尝试仓库地址），随后每个插件包含标题、包名、版本、安装标识（`包名@版本`）和可用的仓库地址；本地/私有插件、无仓库或读取不到 package.json 的条目会附加对应警告（private 插件即使有仓库也会提示确认访问权限）。
- 示例：

```text
请帮我安装下面列出的 DSH 插件。
要求：
- 优先使用 DSH 插件管理器按“安装标识”安装（默认按 npm 包名@版本）。
- npm 找不到该包时，可尝试清单里的仓库地址；两者都不可用时请跳过并告诉我原因。
- 已经安装且版本相同的插件可以跳过；需要升级时先告诉我。
- 不要卸载其他插件，也不要修改或清空我现有的插件配置。
- 某个插件不兼容或无法安装时，请跳过它并告诉我原因，不要强行安装。

DSH 版本：0.4.0-rc.2
生成时间：2026-12-31T12:00:00.000Z
插件数量：1

1. Better Sidebar
   包名：dsh-better-sidebar
   版本：0.37.0
   安装标识：dsh-better-sidebar@0.37.0
   仓库：https://github.com/omdsh-dev/DSH-better-sidebar
```

- Host 接口：`POST /plugin-list`，请求体 `{ "plugins": ["dsh-better-sidebar"] }`，返回 `{ ok, filename, text, count, plugins }`；同源 `application/json` 校验与现有写接口一致。
- 只生成文本，不执行安装、不访问网络；列表不包含配置值、密钥、账号 ID 或本机路径。插件标题、仓库等元数据中的控制字符会被清理。
- 列表不能保证第三方插件在另一台机器一定可安装：私有/本地插件可能无法从公共源获取（即使有仓库也可能需要访问权限），公开仓库也可能没有对应版本或与目标 DSH 不兼容；文件中的说明要求 DS 优先尝试 npm，失败时尝试仓库，两者都不可用时报告原因，不要强行覆盖。

## 纳入的设置类型

除了 profile 中插件行的 Cordis 配置覆盖，导出目录还会纳入以下设置：

- **schema 生效配置**：通过插件 Loader 的 `fiber.effectiveConfig` 读取包含 schema 默认值与 `Volatile` 字段的生效配置。这样即使 `cordis.patch.yml` 中没有显式覆盖，对话回退、GenUI、DeepSeek Chat 等设置页里的默认值也会被导出。
- **费用计量 `dsh-cost-meter`**：通过 `costMeter.getState().config` 读取并导出其账本配置（包含显示、额度、预算、价格表等设置，配置可能较大）；导入通过 `costMeter.updateConfig()` 写回。
- **`dsh-tweakeroo`**：读取并写回 `~/.dsh/tweakeroo.json`；导入写入后需要重启 DSH 才会被其宿主进程重新加载。
- **会话与工作区管理 `dsh-session-manager`**：读取浏览器 `localStorage` 中的界面设置键（自动检查更新、安装源、弹窗透明度、侧栏入口、会话标记、分组视图、隐藏分组/工作区）；导入由浏览器端写回 `localStorage`。
- **通知提醒 `dsh-notify-me`**：读取浏览器 `localStorage` 中 `dshNotifyMe.config` 的安全通知偏好（启用提醒、语言、提醒时机、自动关闭、角标、提示音类型与音量、快捷操作等）；导入时只更新文件中出现的键，缺失键保持本机不变，值为 `null`/`undefined` 时删除该键恢复默认；始终保留本机的 `mutedSessions`（会话静音列表）、`externalTargets`（外部推送目标与凭据）、`hostEnv` 以及自定义音频文件，不导出它们。
- **WorkBuddy 图标样式**：读取浏览器 `localStorage` 中 `dsh-connect-workbuddy.icon-style` 的界面图标偏好（`original` / `claude`）；与 WorkBuddy 的账号池、`lastCatalog` 等配置行分开。
- **localStorage 写入失败**：浏览器存储不可用、配额不足、写入抛错或 `dshNotifyMe.config` 不是有效 JSON 时，导入结果会把对应配置行标为失败并显示原因，不会静默显示为成功。

配置行会标注来源：普通 Cordis 配置行不显示来源徽标，其余显示「费用计量存储」「tweakeroo.json」「浏览器本地设置」。

### 已安装插件存储盘点

- 已适配：`dsh-cost-meter`（服务存储）、`dsh-tweakeroo`（JSON 文件）、`dsh-session-manager`（`localStorage`）、`dsh-notify-me`（安全通知偏好）、`dsh-connect-workbuddy`（Cordis 配置 + 图标样式）。
- 暂不纳入：`dsh-taskboard`、`dsh-video-storyboard`、`dsh-better-sidebar`、`@michengai/dsh-skills-manager` 等保存的是任务、项目、记忆或技能数据，不是可移植设置；`dsh-cost-credits` 的 `storages/cost-credits` 是运行态缓存；`dshmarket` 保存的是市场状态；`dsh-deepseek-chat`、`dsh-rewind-plugin` 的 `localStorage` 只用于调试或临时页面状态。它们继续只通过 Cordis 配置行导出，不把用户数据或缓存带入分享文件。

## 使用

1. 打开 DSH 的 **插件** 页面，选择顶部的 **配置分享** 标签页。
2. 在 **导出配置** 中搜索并勾选要分享的插件，确认“自动脱敏敏感字段”选项（默认开启）；如需精简分享，可额外勾选“仅导出非默认覆盖项（实验性）”（默认关闭）。常用组合可在“导出预设”中输入名称并点击 **保存当前选择**，下次选择预设后点击 **应用预设**。点击 **导出所选插件配置**。页面顶部会出现 **导出前复核**，列出强制脱敏、可逐项切换的自动识别路径和本机不导出字段；增量模式下还会列出每个插件的覆盖字段与恢复默认字段。可取消勾选自动识别项或添加手动强制脱敏路径，点击 **确认导出** 后浏览器才会下载 `dsh-config-*.dsh-config.json`。导出完成后可点击 **复制 JSON**。
3. 在另一台装有本插件的 DSH 中打开 **配置分享 → 导入配置**，选择或拖入该文件，或粘贴 JSON。
4. 检查预览中的插件级状态、字段级差异和敏感提示；可用状态筛选和“展开全部/折叠全部”快速查看。含疑似密钥字段的插件默认不勾选，schema 预检失败的项不可勾选；勾选“高级：按配置行选择”后可按行勾选，部分选择会显示“部分选择”徽标；切回普通模式时这些插件保持勾选并提示将按整个插件导入。确认后点击 **导入所选的 N 个插件**（高级模式下按钮为“导入所选的 N 个配置行”）。
5. 查看按插件汇总的导入结果、每行的字段变化、是否需要重启以及备份路径。需要回滚时，打开 **备份与恢复**，点击对应备份的 **预览并恢复**，确认预览后再导入。
6. 如果要把已安装插件清单交给另一台 DSH，打开 **插件列表**，勾选要安装的插件，确认预览后点击 **下载插件列表.txt**；把文件拖入对方 DSH 会话，让它按清单安装。

## 匹配规则

- 新导出的配置项带有 `bundle` 元数据，导入时先按插件包名定位本机已安装插件，再按配置行 ID + 包名精确匹配。
- 若配置行 ID 改变，但目标插件当前只有一个可用配置行，则匹配到该唯一行。
- 目标插件有多个配置行且行 ID 对不上时标记为「匹配不唯一」，不会猜测目标。
- 目标插件未安装、未启用或没有可用配置行时标记为「未安装」并跳过。
- 旧版无 `bundle` 的分享文件继续按原有“精确 ID+包名 → 唯一包名”规则匹配；能归属到已安装插件的项会归入对应插件卡，核心内部行作为「旧版单项」单独显示。
- 本插件自身不参与导出，导入时也会被拦截。
- 增量文档中标记为 `exportMode: "full"` 的回退项按完整配置导入；标记为 `"delta"` 的项按增量规则合并到本机匹配到的配置行。

## 分享文件格式

```json
{
  "schema": "dsh-config-share",
  "formatVersion": 2,
  "exportedAt": "2026-12-30T14:52:43.875Z",
  "dshVersion": "0.4.0-rc.2",
  "source": { "profile": "desktop" },
  "redacted": true,
  "redactionVersion": 1,
  "configs": [
    {
      "id": "dsh-context",
      "name": "dsh-context",
      "title": "上下文 (dsh-context)",
      "config": { "defaultOverviewRange": "30d", "balanceSource": "__DSH_CONFIG_SHARE_REDACTED__" },
      "bundle": {
        "name": "dsh-context",
        "title": "上下文 (dsh-context)",
        "version": "0.101.3"
      },
      "redactedPaths": ["balanceSource"]
    }
  ]
}
```

- `bundle` 为可选字段：新导出会写入，旧文件没有该字段仍可导入。
- `source` 为可选字段：`config`（默认，Cordis 配置行）、`cost-meter`、`tweakeroo-file`、`localStorage`、`adapter`（扩展适配器提供的配置行）；旧文件没有该字段时按 `config` 处理。
- `source: "adapter"` 时必须同时带 `adapterId`，导入时调用对应适配器的 `write()`；适配器不可用或未提供 `write()` 时该项失败并提示，不影响其他配置行。
- `redactedPaths` 为 `formatVersion: 2` 的可选字段；存在时导入端按路径保留本机已有值或删除缺失路径。对于 `omittedPaths`，这些路径也会列入 `redactedPaths` 以保持对旧版导入端的兼容。
- `omittedPaths` 为 `formatVersion: 2` 的可选字段，必须是 `redactedPaths` 的子集；表示这些路径完全不导出，导入时保留本机已有值或保持缺失，不计入“已脱敏字段”数量。
- 导入接受 `schema` 为 `dsh-config-share`、`formatVersion` 为 `1`、`2` 或 `3` 的文件；`v1` 视为未脱敏旧文件，`v2` 为完整导出文档，`v3` 仅用于增量文档。最多 300 个配置项，文件最大 5 MB，单个配置最大 512 KB。
- 增量文档（`formatVersion: 3`）示例：

```json
{
  "schema": "dsh-config-share",
  "formatVersion": 3,
  "exportMode": "delta",
  "exportedAt": "2026-12-31T03:00:00.000Z",
  "configs": [
    {
      "id": "dsh-context",
      "name": "dsh-context",
      "title": "上下文 (dsh-context)",
      "config": { "theme": "dark", "limits": { "max": 50 } },
      "arrayDeltas": {
        "tags": { "kind": "array", "baseLength": 2, "length": 3, "indices": { "2": { "kind": "value", "value": "c" } } }
      },
      "bundle": { "name": "dsh-context", "title": "上下文 (dsh-context)", "version": "0.101.3" },
      "exportMode": "delta",
      "removedPaths": ["defaultOverviewRange", "balanceSource", "limits.mode"]
    },
    {
      "id": "cost-meter-config",
      "name": "dsh-cost-meter",
      "title": "费用计量设置",
      "config": { "currency": "USD", "hideBudget": false },
      "bundle": { "name": "dsh-cost-meter", "title": "费用计量", "version": "1.9.143" },
      "source": "cost-meter",
      "exportMode": "full",
      "fullExportReason": { "code": "source-cost-meter", "message": "Cost-meter rows use their own storage and are always exported in full." }
    }
  ]
}
```

- 增量项中：`config` 只包含相对 schema 默认值/继承值的对象键覆盖或整体值回退；`arrayDeltas` 是元素级数组增量（`value` 为值覆盖，`object` 为对象键增量，`array` 为按索引与目标长度的数组增量）；`removedPaths` 是导入时要删除的本机覆盖路径（删除后回到 schema 默认值）；`config`/`arrayDeltas`/`removedPaths` 都没有出现的路径保持本机值。`redactedPaths` / `omittedPaths` 语义与 v2 相同，且在增量模式下优先于 `removedPaths`。`v3` 文档要求每一项都显式带 `exportMode`；回退为完整导出的项带 `fullExportReason`。
- 写入通过 `configEditor.editRow()` 完成，保留 DSH 自己的校验与热重载流程，不直接改写 profile 的 `cordis.patch.yml`。
- 完整导出的是配置行当前生效的配置值，导入后这些值会成为该行的完整配置覆盖；增量导出只携带覆盖项与显式恢复默认路径，导入时合并到本机当前生效配置后再写回。

## 性能与缓存

- 插件的 `node_modules/<包名>/package.json` 元数据（版本、仓库、private 标记）默认缓存 5 秒，过期后重新读取；读取失败的负结果也会缓存，避免每次刷新都重复访问磁盘。
- 费用计量配置默认缓存 2 秒，减少同一轮目录、导出、预览、导入中对大块配置的重复读取；费用计量导入写入前会强制新鲜读取，写入成功后立即失效缓存，下一次查询读取最新值。
- 缓存只在进程内存中保存元数据和最近一次读取的费用计量配置对象（可能包含敏感值，不写入磁盘）；可通过 `createConfigShare` 的 `packageCacheMs`、`costMeterCacheMs` 调整 TTL（设为 0 关闭对应缓存）。
- 插件目录仍会在每次请求时重新读取已安装列表和配置行内容；缓存只减少重复的 `package.json` 与费用计量存储读取，不改变“重新打开页面或切换标签时刷新”的语义。

## 安全与限制

- 默认自动脱敏，但**不是脱敏保证**：启发式识别可能漏掉普通字段名、非标准密钥、编码后的值、自由文本中的凭据、内部地址和主机名；手动关闭脱敏或“保留”规则会导出真实值。任何导出文件都应按凭据级别保管。
- 备份文件保存本机真实配置，不加密；Windows 上依赖账号 ACL，不要把备份目录同步到不受信任的云盘。卸载插件不会自动删除备份、规则或预设，卸载前请自行处理残留数据。
- 只使用 DSH 提供的已认证本地路由，写操作要求同源 `application/json` 请求；不会把配置发送到外部网络。路由没有单独的登录或权限系统，依赖 DSH Web 的 owner 鉴权；不要单独挂载自己的 HTTP 服务，也不要把 DSH 暴露到不可信网络，远程或非回环访问应使用 TLS 和访问控制。
- 导入文件没有签名或来源认证，可能修改模型端点、命令类等安全敏感配置；写入按配置行执行，不是跨插件原子事务。schema 预检只覆盖能拿到 schema 的配置行。
- 分享文件和路径处理会拒绝 `__proto__`、`constructor`、`prototype` 等危险键/路径，数组元素上的强制脱敏、省略和值特征扫描与对象字段同样生效；未知数组元素路径只在本地容器类型与基线长度兼容时应用。
- 插件下的空配置行保留在展开详情中但不导出；任一配置行含无法用 JSON 表示的值时，整个插件标记为「非 JSON 配置」并禁用导出，避免只导出部分配置造成静默丢失。
- 含 YAML 动态表达式（`!!js`）的配置行会显示「含动态表达式」提示，导出内容按 JSON 结构保留，导入时由 ConfigEditor 写回。
- 费用计量配置包含价格表等大块数据，可能较大；其配置中的账号/密钥占位字段会被标记为疑似敏感字段，默认不勾选导入。导入费用计量配置会调用其 `updateConfig()`，由该插件自行校验并处理。
- `dsh-tweakeroo` 的设置写入文件后，需要重启 DSH 才能生效；结果页会显示重启提示。
- 会话与工作区管理的界面设置保存在当前浏览器 origin 的 `localStorage` 中，不跨浏览器同步；只导出上述已知的设置键，不包含归档列表、任务确认状态等数据。
- 其他未提供上述适配方式的插件仍只导出 Cordis 配置行；需要时可继续按插件增加适配器（见下节）。
- 本机字段检测是启发式规则，可能误伤同名设备字段或本地路径配置；如某些字段需要跨机分享，可通过适配器或后续规则机制调整。
- 旧版 `v1` 文件不带脱敏信息，导入时会按原值覆盖本机敏感字段；预览会提示这一点。
- 未启用插件不会出现在可导出选择中；导入到未启用插件时会提示无法写入，不会尝试修改未加载的配置行。
- 导入按配置行依次写入，不是跨插件事务；某一行被插件 schema 拒绝时，同插件其他行及其他插件仍会继续，结果页会按插件汇总并列出失败原因。
- 增量模式是实验性功能：默认值来自 schema 元数据，无法推导默认值的 schema 会回退完整导出；收发双方插件/schema 版本不一致时，`removedPaths` 会让字段回到接收方 schema 的默认值，请结合字段差异预览确认后再导入。
- 当前实现面向 DSH `0.4.0-rc.2`（`engines.dsh: ^0.4.0-rc.2`）。

## 扩展适配器接口

插件启用后会在 Host 上提供 `configShareAdapters` 服务（`ctx.provide('configShareAdapters', registry)`）。其他插件可以注入它并注册适配器：

```js
ctx.inject(['configShareAdapters'], (ctx) => {
  ctx.effect(() => ctx.configShareAdapters.register({
    id: 'my-plugin-settings',        // 必填，全局唯一
    plugin: 'my-plugin-package',     // 必填，目标插件的包名
    title: '我的设置',                // 可选，配置行标题
    secretPaths: ['auth.key'],       // 可选，始终脱敏/导入保留的路径
    localOnlyPaths: ['accountIds'],  // 可选，本机字段路径，语义同 secretPaths
    omitPaths: ['cache', 'deviceId'], // 可选，完全不导出、导入保留本机
    read: async ({ ctx, plugin, bundle }) => ({ /* 从插件自有存储读取 */ }),
    write: async ({ ctx, plugin, rowId, config }) => { /* 写回插件自有存储 */ },
    requiresRestart: false,          // 可选，导入结果提示需要重启
  }))
})
```

- **只声明路径**（不提供 `read`/`write`）：`secretPaths` 与 `localOnlyPaths` 会合并到该插件现有的 Cordis 配置行，作为强制脱敏路径；`omitPaths` 会合并为完全省略路径。
- **提供 `read` 与 `write`**（必须成对）：在插件卡下新增一行 `source: "adapter"`、带 `adapterId` 的配置行；导出调用 `read()`，导入先重新 `read()` 当前值、合并脱敏路径后再调用 `write({ ctx, plugin, rowId, config })`。`read()` 抛错或未返回 JSON 对象时，插件卡会显示“适配器读取失败”徽标和具体错误，该适配器行跳过，不影响插件其他行。
- `register()` 返回 disposer，注销后适配器立即失效；重复 `id`、非法路径、只提供 `read` 或只提供 `write` 都会抛出错误。
- 适配器读写的值必须是纯 JSON 对象；路径语法为点号分隔的字段名加可选数组下标（如 `regions.cn.pool.memberAccountIds`、`items[0].token`）。
- 类型声明见 `types/index.d.ts`（package.json 的 `types` 入口）；可运行示例见 `examples/adapter-example/`。

## 本地测试

> 以下测试说明适用于源码仓库；npm 发布包按 `files` 配置不包含 `test/` 目录。

```powershell
npm test            # Host + 客户端单元测试
npm run test:e2e    # 真实浏览器 E2E（需要 Edge 或 Chrome）
npm run test:all    # 全部测试
```

测试覆盖插件目录口径与排序、多配置行归组、按插件导出、格式校验、插件级匹配与回退、旧版文件兼容、schema 生效配置、费用计量/tweakeroo/localStorage 适配、自动脱敏与路径合并、数组元素强制脱敏/值扫描/省略/保留、危险键与路径（`__proto__`/`constructor`/`prototype`）拒绝且不污染 `Object.prototype`、密钥保留、值特征扫描、schema secret 元数据、适配器注册表与读写、适配器读取失败错误暴露、`omitPaths`、本机字段检测、脱敏规则持久化与优先级、字段级差异、schema 预检、导出预设持久化与 HTTP 路由、插件列表生成（包名/版本/安装标识/仓库、private 与无来源警告、未安装插件拒绝、`/plugin-list` 路由）、插件包元数据与费用计量配置缓存的 TTL 过期与导入强制刷新、备份列表/读取/清理、并发保护和 HTTP 路由边界；增量模式额外覆盖 schema 默认值/继承基线提取、增量文档与 `removedPaths`/`arrayDeltas`/`fullExportReason` 校验、对象与 dict 显式默认值的嵌套增量和嵌套 `removedPaths`、数组同长度对象/嵌套数组递归、原始值数组新增/中间插入/删除/截断、对象数组长度变化与类型变化整体回退、无 schema 行与费用计量/tweakeroo/localStorage/适配器回退完整导出及原因、增量合并导入（显式删除、未提及字段保留、脱敏/omit/本机字段保护、本地数组长度不等于 `baseLength`/类型不符时保留并报告 `skippedArrayDeltas`）、`removedPaths` 的 applied/missing/unsupported/skipped 分类与仅缺失路径时 unchanged、合并后完整配置预检、增量备份保存本机完整真实值、脱敏与用户规则优先级、版本不一致预览警告、导出摘要计数，以及 `/export` 的 `mode: "delta"` 路由和非法 mode 拒绝。
客户端测试见 `test/client.test.mjs`，覆盖排序、预览分组中的预检失败与差异聚合、高级逐行选择与部分选择映射、增量字段差异与元素级数组路径摘要、回退原因本地化映射、导出摘要计数与回退行、版本不一致警告聚合、removedPaths 分类与数组跳过提示聚合、差异值格式化，以及 notify-me / WorkBuddy localStorage 适配器的安全读写与本地设置合并，以及插件列表默认选择规则。

### 浏览器 E2E

- `test/e2e.test.mjs` 启动本机 Edge/Chrome 无头浏览器（可用环境变量 `DSH_E2E_BROWSER` 指定可执行文件；找不到浏览器时测试会跳过），通过 DevTools 协议真实点击页面。
- `test/e2e/react-lite.js` 是仅供测试使用的轻量 React 兼容渲染器，不随插件发布；`test/e2e/harness.js` 把真实的 `client.js` 挂载到测试页面，并把 `/plugins/dsh-config-share/*` 请求转发给真实的 Host HTTP handler 与内存中的假编辑器/假插件目录。
- 覆盖流程：勾选插件 → 导出前复核 → 取消 `apiKey` 自动脱敏并保存 keep 规则 → 手动添加 `nested.password` 强制脱敏 → 确认导出并检查实际下载的 JSON → 粘贴 schema 预检失败的文件（应不可导入且不写入）→ 粘贴合法文件并查看字段级差异 → 按状态筛选、折叠/展开全部、开启高级逐行选择并取消/恢复单行勾选 → 导入 → 备份中心“预览并恢复”并确认配置回滚 → 勾选“仅导出非默认覆盖项（实验性）”并在复核面板查看嵌套对象 `limits.max`、数组元素 `tags[2]` 的增量字段差异与完整回退行原因 → 下载并校验 v3 增量文档（覆盖项、`arrayDeltas`、嵌套 `removedPaths`、脱敏与规则）→ 修改本机假配置后粘贴增量文档，预览增量横幅、版本不一致警告、回退提示与合并字段差异并导入 → 校验元素级数组合并（保留本机未变化的数组元素）、完整回退行导入、脱敏字段保留、未提及的本机字段保留与备份文件保存本机完整真实值 → 打开“插件列表”，确认默认只选公开来源插件，手动勾选私有插件，下载并校验 `插件列表.txt` 的安装说明、安装标识、私有警告和不含配置值。
- 当前沙箱若禁止启动浏览器子进程，E2E 会明确报浏览器提前退出；请在普通终端或放宽沙箱后运行 `npm run test:e2e`。

## 许可证

[MIT](./LICENSE) © 2026 dsh-config-share contributors。
