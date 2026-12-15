# dsh-session-delete

DeepSeek Harness（DSH）会话删除插件：在会话行提供删除按钮，确认时让你选择：

1. **移入回收站** —— 会话从列表消失，但保留在回收站中，可随时还原；
2. **直接删除** —— 二次确认后立即永久删除，不可恢复。

侧栏底部提供「回收站」入口，可查看、还原、单独永久删除或清空回收站。

> 删除只处理 DSH 保存的会话记录，不会删除工作目录里的任何文件。

> 源码仓库：<https://github.com/cwcw1128/dsh-session-delete>

## 功能

- 会话行悬停显示 🗑 删除按钮；正在运行（有进行中的回合）的会话按钮禁用，避免删除正在写入的会话。
- 确认弹窗提供两个明确选项：
  - **移入回收站（推荐）**：一步完成；
  - **直接删除（不可恢复）**：需要再点一次「确认永久删除」。
- 删除当前打开的会话时，会先把该行从侧栏移除，再切换到新的空白会话。
- 回收站面板：
  - 显示标题、原工作目录、删除时间、占用大小；
  - **恢复**：先校验原始位置未被占用，再把会话移回原目录并立刻重新出现在原工作区；
  - **永久删除**：单项二次确认；
  - **清空回收站**：二次确认后批量删除。
- 仅提供「移入回收站 / 直接删除」两种选择，不提供未经确认的快捷删除。
- 兼容 `dsh-archive-trash` 留下的回收站条目（同一 `.trash/sessions/<entryId>/` 布局），旧条目里没有的元数据会尽量从会话日志读取。

## 安装

克隆本仓库后，把插件目录（绝对路径）加入 DSH profile：

```powershell
git clone https://github.com/cwcw1128/dsh-session-delete.git
dsh plugin --profile desktop add <插件目录的绝对路径>\dsh-session-delete
```

安装后 `package.json` 的 `dsh.bundle.patch` 会向 profile 的 `cordis.patch.yml` 写入：

```yaml
- insert:
    - id: dsh-session-delete
      name: dsh-session-delete
```

也可以在本会话里通过 `plugin_manager` 的 `install_bundle` 安装。安装完成后：

- Host 插件会随 profile 重启 / HMR 生效；
- Web 端 `client.js` 会由 DSH 按 `dsh.client` 声明加载。

修改 `client.js` 后如果界面仍显示旧版本，需要完整刷新页面（例如应用菜单 → 开发者工具 → Console 执行 `location.reload()`，或重启应用）；仅禁用/重新启用插件不一定替换已加载的浏览器端模块。

如果在 `cordis.patch.yml` 里还存在旧的 `dsh-manage-session` 残留条目，请一并移除。

## 使用

1. 把鼠标移到左侧任意会话行上，点击右侧 🗑。
2. 在弹窗中选择：
   - **移入回收站**：弹窗关闭后会话移入回收站，出现提示；
   - **直接删除**：进入警告页，再点「确认永久删除」。
3. 点击侧栏底部 **回收站** 打开面板，可以恢复或永久删除条目。

删除当前会话时，主视图会在会话行从列表移除后切换到一个新的空白会话；被删会话不会继续出现在列表中。

## 安全与实现说明

- **正在运行的会话**：Host 端通过 `ctx.agents.get(sessionId)?.status === 'running'` 拒绝删除，返回 HTTP 409；客户端按钮同时禁用。
- **不修改工作区归属**：与内置归档 / 参考插件一致，删除时不调用工作区（`workspaceRegistry`）的 `detachSession`，避免客户端把会话归入“未分组”异常分组。还原后会话仍归属原工作区；工作区登记里可能短暂保留已删除会话的历史 id，DSH 会在后续整理时自行清理，不影响列表显示。
- **归档状态与空白会话防复用**：删除或移入回收站时不会修改工作区归属，也不会把已归档会话从归档集合移除；还原时统一解除归档。由于 `session.create` 在客户端仍持有空白会话 id 时会复用该会话，删除或移入回收站前 Host 会先把空白会话加入归档集合，使 `reusable` 检查拒绝复用，避免新建会话复用到刚被移走的目录；非空白会话不会新增归档标记。
- **实时刷新与回收站过滤**：移入回收站后即从列表中消失，不依赖整表刷新。Host 会为 `sessionQuery.listSessions()` 安装幂等过滤（过滤掉仍在回收站中的会话 id），并发出 `api-session/removed`；还原时发出 `api-session/added`，并在 summary 中通过 `projections: { kind: 'cached', values: { title } }` 重新种入标题，避免还原后的会话先显示为“未命名”。移入回收站期间 live Session 保留在 Host 内存中，应用重启后则按普通冷会话处理。
- **永久删除的清理**：直接删除会先从当前 Host 进程的 SessionStore 中 detach 该会话（关闭写句柄并让 `session.list` 不再返回它），再删除会话目录；永久删除与清空回收站还会尽力清掉 `<DSH_HOME>/storages/session_projcache/sessions/<sessionId>.json` 投影缓存，避免已删除会话的标题/摘要残留在缓存里。
- **路径校验**：回收站条目还原前校验 `originalPath` 必须是 `<DSH_HOME>/sessions/<project>/<sessionId>`，且 `sessionId` 与条目一致，拒绝 `..`、绝对路径或越界路径；目标已存在、payload 缺失、元数据损坏时返回明确错误，条目保持原位。
- **HTTP 防护**：`/dsh-session-delete` 使用与参考插件一致的 loopback / Origin / `sec-fetch-site` 检查，未通过返回 403；请求体限制 1 MB。
- **兼容**：DSH 0.3.0-rc.1（desktop profile）。不依赖 `@deepseek-ai/dsh-client-runtime`，不依赖 `sessions.refresh`、`connection.requestRejection` 等可选能力。
- 会话落盘位置：`<DSH_HOME>/sessions/<project>/<sessionId>/session.v4.jsonl[.zstd]`；回收站：`<DSH_HOME>/.trash/sessions/<entryId>/{meta.json,payload}`。

## Host API

`POST /dsh-session-delete`，JSON：`{ "action": ... }`（`GET` 仅支持 `action=list`）。

| action | 请求体 | 说明 |
| --- | --- | --- |
| `list` | `{}` | 列出回收站条目（不含 payload 内容） |
| `trash` | `{ "sessionId", "title?", "blank?" }` | 把会话移入回收站；`blank` 由客户端标记空白会话，Host 也会对已加载的空白会话自动判断 |
| `delete` | `{ "sessionId", "blank?" }` | 永久删除会话记录 |
| `restore` | `{ "entryId" }` | 从回收站还原 |
| `purge` | `{ "entryId" }` 或 `{ "all": true }` | 永久删除回收站条目 |

成功响应 `{ "ok": true, ... }`；失败响应 `{ "ok": false, "code": "...", "error": "..." }`。

## 开发与测试

插件源码结构：

```
dsh-session-delete/
├─ index.js              # Host 入口，导出 apply(ctx)
├─ client.js             # 浏览器端插件（window.__ModuleLoader__.load）
├─ lib/
│  ├─ session-log.js     # 会话日志解压 / 读取 header
│  ├─ trash-store.js     # 会话目录索引、移入回收站、还原、永久删除
│  └─ host-api.js        # Host HTTP 路由与 actions
├─ test/harness.test.mjs # 离线测试（临时 DSH_HOME + 假 ctx）
├─ package.json
├─ cordis.patch.yml
└─ icon.svg
```

在 Windows 上可用 DSH 自带的 Electron Node 运行测试：

```powershell
$env:ELECTRON_RUN_AS_NODE='1'
& $env:DSH_NODE_EXECUTABLE `
  <插件目录的绝对路径>\dsh-session-delete\test\harness.test.mjs
```

测试会创建临时 `DSH_HOME` 与模拟会话目录，覆盖：目录索引、标题快照、移入回收站、还原、还原 summary 的标题投影、目标冲突、路径越界、永久删除、清空、运行中拒绝、日志解压、回收站列表过滤、投影缓存清理等。

## 已知边界

- 运行中的会话（`running`）不允许删除；请先停止该会话的回合。
- 空白会话（刚创建、尚未发送消息、列表中显示为“新会话”的行）不显示行内操作按钮，这是 DSH 对空白行的固定行为，本插件无法在行内删除空白会话；先发送一条消息使其成为普通会话即可删除。
- 若会话记录目录被外部工具移走 / 锁定，删除会返回错误，不会改动工作区。
- 还原需要原始工作目录中的会话目录位置可用；若目标位置已有同名会话则拒绝覆盖。
- 移入回收站时不会立即删除 live Session 的写句柄；若会话已被外部程序关闭/重启，还原仍可用，但回收站中的条目只有在还原后才会重新成为可交互会话。
- 仅支持 Web 端界面（desktop 内置 Web GUI），不提供 CLI 删除子命令。
- 若删除后仍有代码持有旧会话句柄并尝试追加日志，写入会因目录不存在而失败，不会自动重建会话目录。

## License

[MIT](LICENSE)
