# 适配器示例

这个目录是给其他 DSH 插件参考的最小示例，不会被 `dsh-config-share` 自动加载。

- `index.js`：注册一个读写 `$DSH_HOME/storages/my-plugin/settings.json` 的适配器。
- `../../types/index.d.ts`：`configShareAdapters` 服务的类型声明，可用于 TypeScript 插件。

## 最小接入步骤

1. 在自己的插件 `apply(ctx)` 中注入 `configShareAdapters`：

```js
ctx.inject(['configShareAdapters'], (inner) => {
  inner.effect(() => inner.configShareAdapters.register({
    id: 'my-plugin-settings',
    plugin: 'my-plugin-package',
    title: '我的设置',
    secretPaths: ['auth.token'],
    localOnlyPaths: ['accountId'],
    omitPaths: ['cache'],
    async read() { return {} },
    async write({ config }) { /* 写回自己的存储 */ },
  }))
})
```

2. `id` 必须全局唯一；`plugin` 必须是目标插件的包名。
3. 只声明 `secretPaths` / `localOnlyPaths` / `omitPaths` 时，会把路径合并到目标插件现有的 Cordis 配置行。
4. 提供 `read()` 时也必须提供 `write()`，反之亦然；`read()` 必须返回纯 JSON 对象。
5. 读取失败会在插件卡上显示“适配器读取失败”徽标和错误详情，不会静默隐藏。

路径语法为点号分隔的字段名和可选数组下标，例如 `auth.token`、`items[0].token`。
