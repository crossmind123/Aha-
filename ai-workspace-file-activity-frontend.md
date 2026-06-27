# AI 工作区文件编辑状态前端适配说明

更新时间：2026-06-27

## 1. 背景

AI 工作区在 Codex 写文件、改代码、构建项目时，可能会有一段时间没有自然语言回复。为了避免前端看起来像卡死，后端新增了 `file_activity` SSE 事件。

这个事件用于告诉前端：Codex 当前正在创建、修改或删除哪些工作区文件。

## 2. 事件类型

```txt
file_activity
```

该事件仍通过现有 SSE 接口推送：

```http
GET /api/ai-workspaces/{workspaceId}/stream
Accept: text/event-stream
```

`file_activity` 是过程状态，不是最终文件树。最终文件树仍以 `file_snapshot` 为准。

## 3. 事件结构

单文件示例：

```json
{
  "id": "7f1b9e9e-2b76-4db0-9c17-3eb9cc3e9d4f",
  "workspace_id": "6ce7c035-488e-4fea-a49b-a09dcd8dd17b",
  "at": "2026-06-27T00:30:00.000Z",
  "type": "file_activity",
  "label": "正在编辑",
  "text": "正在编辑 styles.css",
  "raw_type": null,
  "payload": {
    "action": "modified",
    "paths": ["styles.css"],
    "total": 1
  }
}
```

多文件示例：

```json
{
  "type": "file_activity",
  "label": "正在编辑",
  "text": "正在更新 3 个文件",
  "payload": {
    "action": "mixed",
    "paths": ["index.html", "script.js", "styles.css"],
    "total": 3
  }
}
```

字段说明：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `text` | string | 可直接展示的状态文案 |
| `payload.action` | string | `created`、`modified`、`deleted`、`mixed` |
| `payload.paths` | string[] | 最多返回 5 个相对路径 |
| `payload.total` | number | 本批次变更文件总数 |

## 4. 推荐展示方式

建议不要把 `file_activity` 展示成正式 AI 回复气泡，而是展示成轻量状态。

推荐位置：

- 实时过程区域顶部或底部的一行状态
- 输入框上方的小状态条
- Codex 当前任务卡片里的“正在编辑...”信息

推荐文案：

```txt
正在编辑 styles.css
```

或：

```txt
正在更新 3 个文件
```

如果想展示路径详情，可以用 tooltip 或折叠详情展示 `payload.paths`。

## 5. 前端处理示例

```ts
type FileActivity = {
  text: string;
  action: "created" | "modified" | "deleted" | "mixed";
  paths: string[];
  total: number;
};

source.addEventListener("file_activity", (event) => {
  rememberLastEventId(event);

  const data = JSON.parse(event.data);
  const payload = data.payload || {};

  setCurrentFileActivity({
    text: data.text || "正在更新工作区文件",
    action: payload.action || "mixed",
    paths: Array.isArray(payload.paths) ? payload.paths : [],
    total: Number(payload.total || 0),
  });
});
```

## 6. 清空状态时机

收到以下事件时，前端应清空“正在编辑文件”状态：

- `run_complete`
- `run_failed`
- `stopped`

示例：

```ts
for (const type of ["run_complete", "run_failed", "stopped"]) {
  source.addEventListener(type, () => {
    setCurrentFileActivity(null);
  });
}
```

也可以在最后一次 `file_activity` 后超过 8 到 15 秒没有新事件时，把文案弱化为：

```txt
正在处理任务...
```

不要直接判断任务结束；任务是否结束仍以 `run_complete`、`run_failed`、`stopped` 为准。

## 7. 和文件树刷新关系

`file_activity` 只是过程反馈，前端不需要每次收到它都刷新文件树。

建议：

- 收到 `file_activity`：只更新“正在编辑”状态。
- 收到 `file_snapshot`：调用或使用现有逻辑刷新文件树。
- 用户主动打开文件树时，可以继续调用 `GET /api/ai-workspaces/{workspaceId}/files`。

这样可以避免 Codex 批量写文件时前端频繁刷新文件树。

## 8. 断线续传与去重

`file_activity` 会写入事件日志，所以 SSE 断线重连后可能会被回放。

前端应沿用现有事件去重规则：

```ts
if (event.id && seenEventIds.has(event.id)) {
  return;
}
seenEventIds.add(event.id);
```

如果页面刷新后恢复历史事件，也可以只用最近一条 `file_activity` 作为当前状态；如果工作区已经不是 `RUNNING`，不要恢复“正在编辑”状态。

## 9. 后端过滤规则

后端不会把这些目录的变化发给前端：

- `.lychee`
- `.home`
- `.cache`
- `.config`
- `.tools`
- `.git`
- `node_modules`
- `target`
- `dist/server`
- `venv`
- 点开头的隐藏文件或隐藏目录
- `AGENTS.md`

所以前端看到的路径应该基本都是用户关心的工作文件。

## 10. 验收清单

- Codex 创建 `index.html` 时，前端出现“正在编辑 index.html”。
- Codex 连续修改多个文件时，前端出现“正在更新 N 个文件”。
- `file_activity` 不作为 AI 正式回复气泡展示。
- 收到 `run_complete` 后，“正在编辑”状态消失。
- 收到 `file_snapshot` 后，文件树刷新。
- `.lychee`、`.cache`、`node_modules` 等系统目录变化不展示。
- SSE 断线重连后，不重复显示大量旧状态。

