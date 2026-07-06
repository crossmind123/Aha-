# AI 工作区文件树移动 / 删除前端适配说明

本文档给前端在 AI 工作台文件树中实现“删除文件/目录、移动文件/目录、重命名文件/目录、拖拽整理目录”使用。

## 1. 适用范围

这些接口适用于所有 AI 工作区类型：

- `CREATION` 普通 AI 工作区
- `SKILL_AUTHORING` Skill 创作工作区
- `SKILL_USAGE` Skill 使用工作区

所有接口都要求登录 JWT，且只能操作当前登录用户自己的工作区。

如果工作区正在运行 Codex 任务，后端会拒绝移动/删除，避免前端和 Codex 同时改文件导致状态冲突。

## 2. 文件树读取

前端文件树仍然使用已有接口：

```http
GET /api/ai-workspaces/{workspace_id}/files?hidden=false
Authorization: Bearer <token>
```

响应是扁平列表：

```json
[
  {
    "path": "assets",
    "type": "directory",
    "size": 0,
    "updated_at": "2026-07-02T12:00:00Z"
  },
  {
    "path": "index.html",
    "type": "file",
    "size": 1024,
    "updated_at": "2026-07-02T12:00:00Z"
  }
]
```

前端可以继续把扁平列表转成树。

默认 `hidden=false` 时，后端不会返回平台系统目录和配置文件，例如：

```text
.lychee
.home
.cache
.config
.tools
.git
node_modules
.npmrc
AGENTS.md
aha-ai.json
```

文件移动和删除也不允许操作这些路径。

## 3. 删除文件或目录

接口：

```http
DELETE /api/ai-workspaces/{workspace_id}/file?path={path}
Authorization: Bearer <token>
```

示例：

```http
DELETE /api/ai-workspaces/abc/file?path=assets%2Flogo.png
```

删除目录：

```http
DELETE /api/ai-workspaces/abc/file?path=text-checker
```

目录删除是递归删除。前端一定要二次确认，尤其是目录。

响应：

```json
{
  "deleted_path": "assets/logo.png",
  "deleted_count": 1,
  "files": [
    {
      "path": "index.html",
      "type": "file",
      "size": 1024,
      "updated_at": "2026-07-02T12:00:00Z"
    }
  ]
}
```

字段说明：

| 字段 | 说明 |
| --- | --- |
| `deleted_path` | 后端规范化后的删除路径 |
| `deleted_count` | 删除的路径数量；删除目录时包含目录和目录内文件 |
| `files` | 删除后的最新文件树，前端可直接覆盖当前文件树 |

前端建议：

- 删除文件：提示“确定删除 `index.html` 吗？”
- 删除目录：提示“确定删除目录 `assets/` 及其中所有文件吗？”
- 删除成功后，直接使用响应里的 `files` 刷新文件树。
- 如果当前预览或当前打开文件被删除，关闭预览/编辑器或切换到空状态。

## 4. 移动或重命名文件

接口：

```http
PATCH /api/ai-workspaces/{workspace_id}/file/move
Content-Type: application/json
Authorization: Bearer <token>
```

请求：

```json
{
  "from_path": "text-checker/index.html",
  "to_path": "index.html",
  "overwrite": false
}
```

响应：

```json
{
  "from_path": "text-checker/index.html",
  "to_path": "index.html",
  "overwritten": false,
  "files": [
    {
      "path": "index.html",
      "type": "file",
      "size": 1024,
      "updated_at": "2026-07-02T12:00:00Z"
    }
  ]
}
```

字段说明：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `from_path` | 是 | 源路径，文件或目录都可以 |
| `to_path` | 是 | 目标完整路径，不是目标目录 |
| `overwrite` | 否 | 是否覆盖已存在目标，默认建议传 `false` |

重要：`to_path` 是“移动后的完整路径”。

例如把文件拖到 `assets/` 目录：

```json
{
  "from_path": "logo.png",
  "to_path": "assets/logo.png",
  "overwrite": false
}
```

例如重命名：

```json
{
  "from_path": "script.js",
  "to_path": "app.js",
  "overwrite": false
}
```

例如把 Codex 误建的网页子目录文件移回根目录：

```json
{
  "from_path": "text-checker/index.html",
  "to_path": "index.html",
  "overwrite": false
}
```

例如移动整个目录：

```json
{
  "from_path": "text-checker",
  "to_path": "archive/text-checker",
  "overwrite": false
}
```

前端建议：

- 拖拽文件到目录时，由前端拼出完整 `to_path`。
- 重命名时，只改变最后一段文件名，父目录保持不变。
- 默认 `overwrite=false`。如果返回目标已存在，再弹窗问用户是否覆盖。
- 移动成功后，直接使用响应里的 `files` 覆盖当前文件树。
- 如果当前打开文件被移动，前端应把当前打开路径从 `from_path` 更新为 `to_path`。

## 5. 前端拖拽实现建议

### 拖文件到目录

```ts
function buildMoveTarget(sourcePath: string, targetDirectoryPath: string) {
  const name = sourcePath.split("/").filter(Boolean).at(-1);
  if (!name) throw new Error("Invalid source path");
  return targetDirectoryPath ? `${targetDirectoryPath}/${name}` : name;
}
```

调用：

```ts
await api.patch(`/api/ai-workspaces/${workspaceId}/file/move`, {
  from_path: "script.js",
  to_path: "assets/script.js",
  overwrite: false,
});
```

### 重命名文件

```ts
function buildRenameTarget(sourcePath: string, newName: string) {
  const parts = sourcePath.split("/").filter(Boolean);
  parts[parts.length - 1] = newName;
  return parts.join("/");
}
```

调用：

```ts
await api.patch(`/api/ai-workspaces/${workspaceId}/file/move`, {
  from_path: "styles.css",
  to_path: "theme.css",
  overwrite: false,
});
```

### 移动到根目录

```ts
await api.patch(`/api/ai-workspaces/${workspaceId}/file/move`, {
  from_path: "text-checker/index.html",
  to_path: "index.html",
  overwrite: false,
});
```

## 6. 路径规则

前端只传工作区相对路径。

允许：

```text
index.html
assets/logo.png
data/szu.json
outputs/report.md
```

禁止：

```text
/index.html
../index.html
C:\Users\a.txt
.lychee/events.jsonl
.home/a.txt
node_modules/a.js
AGENTS.md
aha-ai.json
```

后端会统一校验：

- 不能是绝对路径
- 不能包含 `..`
- 不能包含空路径段
- 不能包含 Windows 保留字符：`\ : * ? " < > |`
- 不能移动/删除平台隐藏目录和配置文件
- 不能把目录移动到它自己的子目录中

## 7. SSE 同步

删除或移动成功后，后端会推送：

```text
event: file_snapshot
```

前端有两种刷新方式：

1. 使用操作接口响应里的 `files` 立即覆盖文件树。
2. 收到 `file_snapshot` 后再调用 `GET /files` 或使用事件 payload 刷新。

推荐做法：

- 当前用户主动操作：优先用接口响应里的 `files`，更快。
- 其它窗口/SSE 同步：收到 `file_snapshot` 后刷新。

## 8. 错误处理

| HTTP | code | 场景 | 前端建议 |
| --- | --- | --- | --- |
| 400 | `AI_WORKSPACE_DELETE_PATH_INVALID` | 删除路径不合法或删除系统文件 | 提示“该文件不可删除” |
| 400 | `AI_WORKSPACE_MOVE_PATH_INVALID` | 移动源路径不合法、移动根目录、目录移入自身子目录 | 提示“该移动操作不合法” |
| 400 | `AI_WORKSPACE_UPLOAD_PATH_INVALID` | 目标路径不合法或目标是系统路径 | 提示“目标位置不可用” |
| 404 | `AI_WORKSPACE_FILE_NOT_FOUND` | 源文件不存在 | 刷新文件树 |
| 409 | `AI_WORKSPACE_RUNNING` | Codex 任务正在运行 | 禁用操作或提示“任务运行中，稍后再试” |
| 409 | `AI_WORKSPACE_FILE_ALREADY_EXISTS` | 目标路径已存在且未覆盖 | 弹窗询问是否覆盖 |
| 500 | `AI_WORKSPACE_DELETE_FAILED` | 删除失败 | 提示失败并刷新文件树 |
| 500 | `AI_WORKSPACE_MOVE_FAILED` | 移动失败 | 提示失败并刷新文件树 |

覆盖流程建议：

```ts
try {
  await moveFile({ from_path, to_path, overwrite: false });
} catch (error) {
  if (error.code === "AI_WORKSPACE_FILE_ALREADY_EXISTS") {
    const confirmed = await confirm("目标位置已有同名文件，是否覆盖？");
    if (confirmed) {
      await moveFile({ from_path, to_path, overwrite: true });
    }
  }
}
```

## 9. UI 建议

文件右键菜单：

- 重命名
- 移动到...
- 下载
- 删除

目录右键菜单：

- 新建文件夹，后续可单独加接口；第一版可以通过上传/移动隐式创建目录
- 移动到...
- 下载为 zip
- 删除

运行中状态：

当工作区 `status=RUNNING` 或前端本地 `running=true`：

- 禁用删除
- 禁用移动/重命名
- 可以保留下载和预览

危险操作：

- 删除目录必须二次确认。
- 覆盖必须二次确认。
- 系统隐藏目录不展示，也不允许通过手写路径操作。

## 10. 验收清单

- 可以删除单个文件。
- 可以删除目录并递归删除其中内容。
- 可以把 `text-checker/index.html` 移动到 `index.html`。
- 可以把 `script.js` 移动到 `assets/script.js`。
- 可以重命名 `styles.css` 为 `theme.css`。
- 目标已存在时默认返回冲突，不会静默覆盖。
- 用户确认覆盖后，`overwrite=true` 可以覆盖。
- 移动/删除后文件树立即刷新。
- 当前打开文件被移动后，编辑器路径同步更新。
- 当前打开文件被删除后，编辑器进入空状态。
- 运行中任务不能移动/删除文件。
- `.lychee`、`.home`、`AGENTS.md`、`aha-ai.json` 等系统内容不可移动/删除。
