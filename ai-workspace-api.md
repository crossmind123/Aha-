# AI 工作区与静态工具发布接口文档

更新时间：2026-06-21

## 1. 概览

AI 工作区接口用于让登录用户创建一个独立工作区，通过 Codex 在隔离 Docker 容器中编辑该工作区文件。工作区本身是通用文件工作区，可用于网页/小工具、作业、读书报告、资料整理、简历、表格、数据集等任务；只有点击“发布为 AI 工具”时，才要求产物必须是符合平台规则的多文件静态项目。

当前线上状态：

- 后端接口、数据库表、OSS 发布链路代码已部署。
- 正式环境已开启 `AI_WORKSPACE_ENABLED=true`；如果后续关闭该开关，创建工作区、发送消息等执行类接口会返回 `503 AI_WORKSPACE_DISABLED`。
- 工作区发布会创建或更新一条普通帖子，点赞、评论、转发、通知继续走 `/api/posts/**`。
- 公开工具浏览接口 `/api/ai-tools/**` 已可访问，主内容流建议优先读 `/api/posts?contentType=AI_TOOL`。

基础域名：

```text
https://lychee-memoir.cn
```

接口前缀：

```text
/api/ai-workspaces
/api/ai-tools
```

JSON 字段命名：

- 对外响应字段使用 `snake_case`，例如 Java 字段 `workspaceId` 返回为 `workspace_id`。
- 枚举值使用大写字符串，例如 `RUNNING`、`PUBLIC`。

## 2. 鉴权

### 2.1 登录要求

除公开工具浏览接口外，AI 工作区接口都要求登录 JWT：

```http
Authorization: Bearer <jwt>
```

需要登录的接口：

- `GET /api/ai-workspaces`
- `GET /api/ai-workspaces/model-options`
- `POST /api/ai-workspaces`
- `GET /api/ai-workspaces/{workspaceId}`
- `POST /api/ai-workspaces/{workspaceId}/messages`
- `POST /api/ai-workspaces/{workspaceId}/stop`
- `POST /api/ai-workspaces/{workspaceId}/publish`
- `POST /api/ai-workspaces/{workspaceId}/images/generate`
- `GET /api/ai-workspaces/{workspaceId}/stream`
- `GET /api/ai-workspaces/{workspaceId}/files`
- `POST /api/ai-workspaces/{workspaceId}/uploads`
- `GET /api/ai-workspaces/{workspaceId}/file`
- `GET /api/ai-workspaces/{workspaceId}/download`
- `GET /api/ai-workspaces/{workspaceId}/archive.zip`
- `GET /api/ai-workspaces/{workspaceId}/preview/**`
- `POST /api/ai-workspaces/{workspaceId}/preview-token`

可匿名访问的接口：

- `GET /api/ai-tools`
- `GET /api/ai-tools/{toolId}`，仅公开工具可匿名访问
- `GET /api/ai-tools/{toolId}/render`，仅公开工具可匿名访问
- `GET /api/ai-tools/{toolId}/versions/{versionId}/assets/**`，仅公开工具资源可匿名访问

### 2.2 用户隔离

工作区只能由创建者访问。用户 A 访问用户 B 的 `workspace_id` 会返回：

```json
{
  "code": "AI_WORKSPACE_NOT_FOUND",
  "message": "AI 工作区不存在",
  "timestamp": "2026-06-21T00:00:00Z"
}
```

`PUBLIC` 工具会进入公开工具列表；`UNLISTED` 不进工具列表但持有地址可访问；`PRIVATE` 仅作者可访问。发布到内容流的 AI 工具会自动绑定普通帖子，帖子可见性以后端帖子状态为准。

## 3. 通用响应

### 3.1 分页响应

```json
{
  "items": [],
  "page": 0,
  "size": 20,
  "total_elements": 0,
  "total_pages": 0,
  "has_next": false
}
```

分页参数：

- `page`：从 `0` 开始，默认 `0`
- `size`：默认 `20`，后端最大限制 `50`

### 3.2 错误响应

```json
{
  "code": "UNAUTHORIZED",
  "message": "未登录或令牌无效",
  "timestamp": "2026-06-21T00:00:00Z"
}
```

常见通用错误：

| HTTP | code | 说明 |
| --- | --- | --- |
| 400 | `REQUEST_INVALID` | 请求参数或 JSON 校验失败 |
| 401 | `UNAUTHORIZED` | 未登录或 JWT 无效 |
| 403 | `FORBIDDEN` | 无权访问资源 |
| 404 | `AI_WORKSPACE_NOT_FOUND` | 工作区不存在或不属于当前用户 |
| 503 | `AI_WORKSPACE_DISABLED` | AI 工作区功能开关未开启 |

## 4. 核心数据结构

### 4.1 WorkspaceProject

```json
{
  "workspace_id": "7dfc9c6e-5d78-4d6d-85f8-2b2db7a83f7c",
  "title": "番茄钟工具",
  "status": "COMPLETED",
  "codex_thread_id": "thread_xxx",
  "codex_resume_mode": "resume",
  "last_message": "帮我做一个番茄钟小工具",
  "created_at": "2026-06-21T10:20:30",
  "updated_at": "2026-06-21T10:25:12"
}
```

字段说明：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `workspace_id` | string | 对外工作区 ID，UUID |
| `title` | string | 工作区标题 |
| `status` | enum | `IDLE`、`RUNNING`、`COMPLETED`、`FAILED`、`STOPPED`、`DELETED` |
| `codex_thread_id` | string/null | Codex 历史会话 ID，首次运行成功后写入 |
| `codex_resume_mode` | string/null | 最近一次运行模式：`new`、`resume`、`resume-last` |
| `last_message` | string/null | 最近一次用户指令，最多保存 500 字 |
| `created_at` | datetime | 创建时间 |
| `updated_at` | datetime | 更新时间 |

### 4.2 WorkspaceEvent

```json
{
  "id": "31f08b59-857c-4e7f-9af7-e6a7c18348a9",
  "workspace_id": "7dfc9c6e-5d78-4d6d-85f8-2b2db7a83f7c",
  "at": "2026-06-21T02:20:30.123Z",
  "type": "codex",
  "label": "Codex 回复",
  "text": "我已经生成了 index.html、assets/app.js 和 assets/app.css。",
  "raw_type": "item.completed",
  "payload": {}
}
```

字段说明：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 事件 ID |
| `workspace_id` | string | 工作区 ID |
| `at` | instant | 事件发生时间 |
| `type` | string | 前端展示用事件类型 |
| `label` | string | 前端可显示的短标题 |
| `text` | string/null | 前端可显示内容，已做密钥脱敏 |
| `raw_type` | string/null | Codex 原始事件类型，调试用 |
| `payload` | object/array/null | 脱敏后的原始 payload 或文件快照 |

事件类型：

| type | 含义 | 建议展示 |
| --- | --- | --- |
| `system` | 系统提示 | 普通提示 |
| `user` | 用户输入 | 右侧/用户气泡 |
| `run_start` | 任务开始 | 状态提示 |
| `codex` | Codex 可读回复 | 主要回复气泡 |
| `command_start` | 开始执行命令 | 命令块 |
| `command_complete` | 命令完成 | 命令块，可折叠 stdout |
| `command_failed` | 命令失败 | 错误命令块 |
| `stdout` | 非 JSON 标准输出 | 调试/输出块 |
| `stderr` | 标准错误输出 | 错误输出块 |
| `run_complete` | 任务完成 | 状态提示 |
| `run_failed` | 任务失败 | 错误状态 |
| `image_start` | AI 图片开始生成 | 状态提示 |
| `image_complete` | AI 图片已保存到工作区 | 图片素材卡片 |
| `file_snapshot` | 文件树刷新 | 触发前端刷新文件树 |
| `error` | 运行错误 | 错误提示 |
| `stopped` | 用户停止 | 状态提示 |
| `debug` | 内部调试事件 | 默认隐藏，打开调试开关再显示 |

### 4.3 WorkspaceFile

```json
{
  "path": "assets/app.js",
  "type": "file",
  "size": 4821,
  "updated_at": "2026-06-21T02:25:12.345Z"
}
```

字段说明：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `path` | string | 相对工作区根目录路径 |
| `type` | string | `file` 或 `dir` |
| `size` | number | 文件大小；目录为 `0` |
| `updated_at` | instant | 最后修改时间 |

默认隐藏运行目录和平台配置文件：

```text
.lychee, .git, node_modules, .home, .cache, .config, .tools, .m2, .cargo,
.npmrc, .yarnrc, .pnpmrc, .gitignore, .gitattributes, .nvmrc, .node-version, AGENTS.md
```

旧工作区中平台初始化生成的默认根目录 `README.md` 也会默认隐藏；用户自己创建或修改过的 README 不会隐藏。

### 4.4 AiToolSummary

```json
{
  "tool_id": "2dd34c1d-50aa-4e33-9b7a-0ea55e102d62",
  "post_id": 123,
  "user_id": 12,
  "title": "番茄钟",
  "description": "一个本地存储的番茄钟小工具",
  "category": "UTILITY",
  "cover_url": "https://oss.example.com/ai-tools/.../cover.png",
  "visibility": "PUBLIC",
  "active_version_id": "f0d8a7d7-1d02-4df2-80a4-6a09b799d93e",
  "latest_version_no": 1,
  "render_url": "/api/ai-tools/2dd34c1d-50aa-4e33-9b7a-0ea55e102d62/render",
  "created_at": "2026-06-21T10:30:00",
  "updated_at": "2026-06-21T10:30:00"
}
```

### 4.5 AiToolDetail

```json
{
  "tool_id": "2dd34c1d-50aa-4e33-9b7a-0ea55e102d62",
  "post_id": 123,
  "user_id": 12,
  "workspace_id": "7dfc9c6e-5d78-4d6d-85f8-2b2db7a83f7c",
  "title": "番茄钟",
  "description": "一个本地存储的番茄钟小工具",
  "category": "UTILITY",
  "cover_url": "https://oss.example.com/ai-tools/.../cover.png",
  "visibility": "PUBLIC",
  "active_version_id": "f0d8a7d7-1d02-4df2-80a4-6a09b799d93e",
  "active_version_no": 1,
  "entry_path": "index.html",
  "file_count": 4,
  "total_bytes": 23890,
  "render_url": "/api/ai-tools/2dd34c1d-50aa-4e33-9b7a-0ea55e102d62/render",
  "created_at": "2026-06-21T10:30:00",
  "updated_at": "2026-06-21T10:30:00",
  "assets": []
}
```

### 4.6 AiToolAsset

```json
{
  "path": "assets/app.js",
  "kind": "JAVASCRIPT",
  "content_type": "application/javascript; charset=utf-8",
  "size_bytes": 4821,
  "sha256": "b2d0...",
  "url": "https://assets.lychee-memoir.cn/ai-tools/...",
  "executable_resource": true,
  "risk_flags": ["executable_static_resource"]
}
```

资源类型：

```text
HTML, CSS, JAVASCRIPT, JSON, IMAGE, FONT, WASM, TEXT, OTHER
```

## 5. 工作区接口

### 5.1 分页列出当前用户工作区

```http
GET /api/ai-workspaces?keyword=番茄&status=COMPLETED&page=0&size=20&sort=updated_desc
Authorization: Bearer <jwt>
```

查询参数：

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| `keyword` | 否 | 按标题或最近指令模糊搜索 |
| `status` | 否 | `IDLE`、`RUNNING`、`COMPLETED`、`FAILED`、`STOPPED` |
| `page` / `size` | 否 | 分页，`size` 最大 50 |
| `sort` | 否 | `updated_desc`、`updated_asc`、`created_desc`、`created_asc`、`title_asc`、`title_desc` |

响应：

```json
{
  "items": [
    {
      "workspace_id": "7dfc9c6e-5d78-4d6d-85f8-2b2db7a83f7c",
      "title": "番茄钟工具",
      "status": "COMPLETED",
      "codex_thread_id": "thread_xxx",
      "codex_resume_mode": "resume",
      "last_message": "帮我做一个番茄钟小工具",
      "created_at": "2026-06-21T10:20:30",
      "updated_at": "2026-06-21T10:25:12"
    }
  ],
  "page": 0,
  "size": 20,
  "total_elements": 1,
  "total_pages": 1,
  "has_next": false
}
```

### 5.2 创建工作区

```http
POST /api/ai-workspaces
Authorization: Bearer <jwt>
Content-Type: application/json
```

请求：

```json
{
  "title": "番茄钟工具"
}
```

字段：

| 字段 | 必填 | 限制 | 默认 |
| --- | --- | --- | --- |
| `title` | 否 | 最长 120 字符 | `AI 工作区` |

响应：

```json
{
  "workspace_id": "7dfc9c6e-5d78-4d6d-85f8-2b2db7a83f7c",
  "title": "番茄钟工具",
  "status": "IDLE",
  "codex_thread_id": null,
  "codex_resume_mode": null,
  "last_message": null,
  "created_at": "2026-06-21T10:20:30",
  "updated_at": "2026-06-21T10:20:30"
}
```

后端副作用：

- 创建数据库项目记录。
- 创建本地工作区目录：`{root}/{userId}/{workspaceId}`。
- 初始化运行目录：`.lychee`、`.home`、`.cache`、`.config`、`.tools`、`.m2`、`.cargo` 等。
- 写入隐藏的 Codex 工作区规则 `AGENTS.md`。
- 写入隐藏的国内镜像配置：`.npmrc`、pip、Maven、Cargo 等。
- 追加一条 `system` 事件到 `.lychee/events.jsonl`。

当前线上开关未开启时响应：

```json
{
  "code": "AI_WORKSPACE_DISABLED",
  "message": "AI 工作区暂未开放",
  "timestamp": "2026-06-21T00:00:00Z"
}
```

### 5.3 获取工作区详情

```http
GET /api/ai-workspaces/{workspaceId}
Authorization: Bearer <jwt>
```

响应：

```json
{
  "project": {
    "workspace_id": "7dfc9c6e-5d78-4d6d-85f8-2b2db7a83f7c",
    "title": "番茄钟工具",
    "status": "COMPLETED",
    "codex_thread_id": "thread_xxx",
    "codex_resume_mode": "resume",
    "last_message": "帮我做一个番茄钟小工具",
    "created_at": "2026-06-21T10:20:30",
    "updated_at": "2026-06-21T10:25:12"
  },
  "events": [],
  "files": [],
  "running": false
}
```

说明：

- `events` 默认返回最近 `AI_WORKSPACE_EVENT_REPLAY_LIMIT` 条，当前默认 400。
- `files` 默认隐藏系统目录。
- `running` 根据项目状态判断。

### 5.4 修改工作区标题

```http
PATCH /api/ai-workspaces/{workspaceId}
Authorization: Bearer <jwt>
Content-Type: application/json
```

请求：

```json
{
  "title": "我的小游戏工作区"
}
```

响应见 `WorkspaceProject`。

### 5.4.1 修改工作区简介

```http
PATCH /api/ai-workspaces/{workspaceId}/description
Authorization: Bearer <jwt>
Content-Type: application/json
```

请求：

```json
{
  "description": "一个适合课间玩的轻量网页游戏"
}
```

响应见 `WorkspaceProject`。请求体字段和发布接口里的 `description` 一致。

### 5.5 归档工作区

```http
DELETE /api/ai-workspaces/{workspaceId}
Authorization: Bearer <jwt>
```

说明：

- 当前实现为软删除：项目状态改为 `DELETED`，工作区本地文件不立即物理删除。
- 运行中的工作区不能删除，请先调用 `/stop`。

### 5.6 获取模型档位

```http
GET /api/ai-workspaces/model-options
Authorization: Bearer <jwt>
```

响应：

```json
{
  "options": [
    { "tier": "FAST", "label": "极速", "default": true },
    { "tier": "MEDIUM", "label": "中", "default": false },
    { "tier": "HIGH", "label": "高", "default": false },
    { "tier": "ULTRA", "label": "超高", "default": false }
  ],
  "default_tier": "FAST",
  "min_charge_lychee": 1,
  "billing_text": "按模型实际美元消耗折算荔枝，1 荔枝 = $0.01，不足 $0.01 按 $0.01，向上取整。"
}
```

说明：

- 前端只展示 `label`，发送消息时传 `tier`。
- 接口不会返回真实 `gpt-*` 模型名；真实模型映射只存在后端配置和 Codex 运行配置中。
- 推理强度固定为 `medium`，前端不需要展示或传递。

### 5.7 发送用户指令并启动 Codex run

```http
POST /api/ai-workspaces/{workspaceId}/messages
Authorization: Bearer <jwt>
Content-Type: application/json
```

请求：

```json
{
  "prompt": "帮我做一个番茄钟小工具，要求有开始、暂停、重置和本地统计。",
  "model_tier": "FAST",
  "mode": "static-tool",
  "instructions": "移动端优先，界面要精致。",
  "constraints": "只生成静态前端文件，不要创建后端服务。"
}
```

字段：

| 字段 | 必填 | 限制 |
| --- | --- | --- |
| `prompt` | 是 | 非空，最长 20000 字符 |
| `model_tier` | 否 | `FAST`、`MEDIUM`、`HIGH`、`ULTRA`；不传使用默认档位 |
| `reasoning_effort` | 否 | 兼容旧客户端字段；当前后端忽略，固定使用 `medium` |
| `model` | 否 | 兼容旧客户端字段；只接受后端白名单模型并映射为档位，不推荐前端继续传 |
| `mode` | 否 | 最长 64 字符，给前端做模式透传 |
| `instructions` | 否 | 最长 4000 字符，会拼接到本次 Codex prompt 前 |
| `constraints` | 否 | 最长 4000 字符，会拼接到本次 Codex prompt 前 |

说明：

- 网页/工具类任务可以传 `mode=static-tool` 和 `constraints=只生成静态前端文件，不要创建后端服务。`。
- 作业、读书报告、资料整理、简历、表格等任务不需要强行传静态网页约束；后端默认会要求 Codex 把最终文件留在工作区，用户可直接预览或下载。
- 后端默认不鼓励 Codex 给用户返回 `python -m http.server`、`npm run dev`、`localhost` 这类本地运行方式；如确实要本地开发说明，前端可在 `instructions` 中明确要求。

响应：

```json
{
  "ok": true,
  "run_id": "7d308dc8-cdf4-44e0-b57e-bc06a35c1a76",
  "model_tier": "FAST",
  "model_label": "极速",
  "mode": "static-tool",
  "resume_mode": "resume",
  "instructions": "移动端优先，界面要精致。",
  "constraints": "只生成静态前端文件，不要创建后端服务。",
  "reserved_lychee": 1,
  "remaining_lychee_count": 42
}
```

运行逻辑：

1. 校验功能开关、限流和用户权限。
2. 检查当前工作区是否已经有任务在运行。
3. 预扣 `1` 荔枝，余额不足 `1` 时返回 `402 LYCHEE_INSUFFICIENT`。
4. 写入 `user`、`运行配置` 和 `billing` 事件；运行配置只展示四档模型标签，不展示真实模型名。
5. 创建 `ai_workspace_run` 记录，项目状态设为 `RUNNING`。
6. 异步启动运行任务，并优先复用该工作区的 warm container；如果不存在或已超时销毁，则创建新的隔离工作环境。
7. 在 warm container 内通过 `docker exec -i` 执行 Codex。
8. 如果项目没有 `codex_thread_id`，执行新会话。
9. 如果项目已有 `codex_thread_id`，执行 `codex exec resume <threadId>`。
10. 如果项目没有 thread id 但 `.lychee/codex-home/sessions` 存在，尝试 `resume --last`。
11. Codex JSONL 输出转为 SSE 事件并写入事件日志。
12. 任务结束后按美元实际消耗结算荔枝并推送 `billing` 事件；无模型消耗的启动失败/停止会退款。
13. 任务结束后刷新文件树，写入 `file_snapshot`。
14. 正常结束的工作环境默认保留 10 分钟，短时间内下一条消息复用；用户停止任务或任务超时会立即销毁容器。

主要限制：

- 每用户同时运行任务数默认 `1`。
- 每用户每小时消息数默认 `60`。
- 单次运行超时默认 `20m`。
- warm container 空闲保留时间默认 `10m`。

常见错误：

| HTTP | code | 说明 |
| --- | --- | --- |
| 400 | `AI_WORKSPACE_MODEL_INVALID` | 旧客户端传入了非白名单模型 |
| 402 | `LYCHEE_INSUFFICIENT` | 荔枝余额不足，无法启动 AI 任务 |
| 409 | `AI_WORKSPACE_RUNNING` | 当前工作区已有任务在运行 |
| 429 | `AI_WORKSPACE_RUNNING_LIMIT` | 当前用户已有 AI 工作区任务在运行 |
| 503 | `AI_WORKSPACE_DISABLED` | 功能未开放 |

### 5.8 停止当前任务

```http
POST /api/ai-workspaces/{workspaceId}/stop
Authorization: Bearer <jwt>
```

响应：

```json
{
  "stopped": true
}
```

说明：

- 如果存在活动 Docker 进程，会调用 `docker rm -f` 清理容器。
- 项目状态会更新为 `STOPPED`。
- 当前 run 状态会更新为 `STOPPED`。
- 会写入 `stopped` 事件。
- 如果没有正在运行的任务，`stopped` 为 `false`。

### 5.9 SSE 实时过程

```http
GET /api/ai-workspaces/{workspaceId}/stream
Authorization: Bearer <jwt>
Accept: text/event-stream
```

前端示例：

```js
const source = new EventSourcePolyfill(
  `/api/ai-workspaces/${workspaceId}/stream`,
  {
    headers: {
      Authorization: `Bearer ${token}`
    }
  }
);

source.addEventListener("codex", (event) => {
  const data = JSON.parse(event.data);
  console.log(data.text);
});

source.addEventListener("file_snapshot", (event) => {
  const data = JSON.parse(event.data);
  // data.payload 是最新文件树数组
});

source.addEventListener("billing", (event) => {
  const data = JSON.parse(event.data);
  // data.payload.remainingLycheeCount 是最新荔枝余额
});
```

说明：

- 建连后会先回放最近最多 120 条事件。
- 后续新事件实时推送。
- SSE 超时时间 30 分钟。
- 事件名等于 `type` 字段，例如 `codex`、`run_complete`。
- `billing` 事件用于余额回显，payload 包含 `chargedLychee`、`reservedLychee`、`usageUsd`、`remainingLycheeCount`、`billingStatus`。
- 普通事件不携带 Codex 原始 payload；前端不会收到真实 `gpt-*` 模型名。

### 5.10 获取文件树

```http
GET /api/ai-workspaces/{workspaceId}/files?hidden=false
Authorization: Bearer <jwt>
```

查询参数：

| 参数 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `hidden` | boolean | `false` | 是否显示隐藏运行目录和平台配置文件 |

响应：

```json
[
  {
    "path": "index.html",
    "type": "file",
    "size": 9321,
    "updated_at": "2026-06-21T02:25:12.345Z"
  },
  {
    "path": "assets",
    "type": "dir",
    "size": 0,
    "updated_at": "2026-06-21T02:25:10.123Z"
  }
]
```

说明：

- 当前文件树扫描深度为 7。
- 默认隐藏 `.lychee`、`.home`、`.m2`、`.cargo` 等运行目录，以及 `.npmrc`、`AGENTS.md` 等平台配置文件。
- 旧工作区中未被用户修改过的默认根目录 `README.md` 也会隐藏，用户自建 README 仍显示。

### 5.11 上传文件、文件夹或图片

```http
POST /api/ai-workspaces/{workspaceId}/uploads
Authorization: Bearer <jwt>
Content-Type: multipart/form-data
```

表单字段：

| 字段 | 类型 | 必填 | 默认 | 说明 |
| --- | --- | --- | --- | --- |
| `files` | file[] | 是 | - | 可重复字段，上传一个或多个文件；也兼容字段名 `file` |
| `paths` | string[] | 否 | 文件原始名 | 与 `files` 顺序对应的相对路径，用于文件夹上传，例如 `assets/logo.png` |
| `target_path` | string | 否 | 工作区根目录 | 上传到工作区内的目标目录，例如 `materials` |
| `extract_zip` | boolean | 否 | `true` | 上传 `.zip` 时是否自动解压 |

响应：

```json
{
  "file_count": 2,
  "total_bytes": 13240,
  "files": [
    {
      "path": "assets/logo.png",
      "type": "file",
      "size": 10240,
      "updated_at": "2026-06-21T02:25:12.345Z"
    }
  ]
}
```

说明：

- 上传内容写入该工作区的服务器本地文件夹，之后 Codex 可以继续读取和修改。
- 支持普通文件、图片、多文件、浏览器文件夹上传；文件夹上传时前端应把 `webkitRelativePath` 作为同序 `paths` 提交。
- `extract_zip=true` 且文件名以 `.zip` 结尾时，后端会把压缩包解压到 `target_path` 下；如需保留 zip 文件本身，传 `extract_zip=false`。
- 默认限制：最多 300 个文件、总大小 100MB、单文件 25MB，可通过环境变量调整。
- 不允许上传到系统隐藏目录或平台配置文件路径，例如 `.lychee`、`.home`、`.m2`、`.cargo`、`.npmrc`、`AGENTS.md`。
- 工作区任务运行中不能上传，避免 Codex 正在写文件时出现冲突。
- 上传成功后会发送 `file_snapshot` SSE 事件，前端可刷新文件树。

常见错误：

| HTTP | code | 说明 |
| --- | --- | --- |
| 400 | `AI_WORKSPACE_UPLOAD_REQUIRED` | 没有选择文件 |
| 400 | `AI_WORKSPACE_UPLOAD_PATH_INVALID` | 上传路径不合法、路径逃逸或命中系统隐藏文件 |
| 400 | `AI_WORKSPACE_UPLOAD_ZIP_INVALID` | zip 读取失败 |
| 400 | `AI_WORKSPACE_UPLOAD_ZIP_EMPTY` | zip 内没有可上传文件 |
| 409 | `AI_WORKSPACE_RUNNING` | 工作区任务运行中，暂不能上传 |
| 413 | `AI_WORKSPACE_UPLOAD_TOO_MANY_FILES` | 超过文件数限制 |
| 413 | `AI_WORKSPACE_UPLOAD_FILE_TOO_LARGE` | 单文件过大 |
| 413 | `AI_WORKSPACE_UPLOAD_TOO_LARGE` | 总大小过大 |

文件夹上传示例：

```bash
curl -X POST "https://lychee-memoir.cn/api/ai-workspaces/$WORKSPACE_ID/uploads" \
  -H "Authorization: Bearer $TOKEN" \
  -F "files=@./site/index.html" \
  -F "paths=site/index.html" \
  -F "files=@./site/assets/logo.png" \
  -F "paths=site/assets/logo.png"
```

zip 解压示例：

```bash
curl -X POST "https://lychee-memoir.cn/api/ai-workspaces/$WORKSPACE_ID/uploads" \
  -H "Authorization: Bearer $TOKEN" \
  -F "files=@./materials.zip" \
  -F "target_path=materials" \
  -F "extract_zip=true"
```

### 5.12 生成 AI 图片到工作区

```http
POST /api/ai-workspaces/{workspaceId}/images/generate
Authorization: Bearer <jwt>
Content-Type: application/json
```

请求：

```json
{
  "request_id": "optional-client-id-001",
  "prompt": "一张荔枝主题的赛博风首页背景图，适合个人主页 hero 区域",
  "size": "1024x1024",
  "quality": "1K",
  "style": "明亮、精致、年轻化",
  "target_path": "assets/generated",
  "filename": "hero"
}
```

字段：

| 字段 | 必填 | 限制 | 默认 |
| --- | --- | --- | --- |
| `request_id` | 否 | 最长 96 字符；同一用户同一 AI 功能下不能重复 | 空 |
| `prompt` | 是 | 非空，最长 4000 字符 | - |
| `size` | 否 | 最长 64 字符 | 后端 `AI_IMAGE_SIZE` |
| `quality` | 否 | 最长 64 字符 | 后端 `AI_IMAGE_QUALITY` |
| `style` | 否 | 最长 2000 字符 | 空 |
| `target_path` | 否 | 最长 500 字符 | `assets/generated` |
| `filename` | 否 | 最长 200 字符，不能包含 `/` 或 `\` | 自动生成 |

响应：

```json
{
  "file": {
    "path": "assets/generated/hero.png",
    "type": "file",
    "size": 823421,
    "updated_at": "2026-06-21T02:25:12.345Z"
  },
  "optimized_prompt": "优化后的图片提示词……",
  "prompt_cost_lychee": 1,
  "image_cost_lychee": 6,
  "total_cost_lychee": 7,
  "remaining_lychee_count": 120,
  "message": "图片已生成并保存到工作区。"
}
```

说明：

- 该接口调用平台配置的 AI 图片中转站，API key 只保存在后端环境变量中，不会给前端或 Codex 容器。
- 生成结果直接写入当前工作区文件夹，不上传 OSS；后续 Codex 可以引用、改名、裁剪或放进页面。
- 发布时图片会作为静态资源随项目快照一起上传 OSS。
- 文件名未带图片扩展名时，后端会根据返回图片类型追加 `.png`、`.jpg`、`.webp` 或 `.gif`。
- 成功后会推送 `image_start`、`file_snapshot`、`image_complete`、`billing` 事件；前端可刷新文件树并更新荔枝余额。
- 扣费沿用当前图片能力：提示词优化按 token 计费，图片生成按后端配置的固定荔枝数计费。

常见错误：

| HTTP | code | 说明 |
| --- | --- | --- |
| 400 | `AI_IMAGE_PROMPT_REQUIRED` | 图片提示词为空 |
| 400 | `AI_WORKSPACE_IMAGE_FILENAME_INVALID` | 文件名包含路径分隔符 |
| 400 | `AI_WORKSPACE_UPLOAD_PATH_INVALID` | 目标目录或文件名不合法 |
| 402 | `LYCHEE_INSUFFICIENT` | 荔枝余额不足 |
| 502 | `AI_IMAGE_*` | 图片中转站调用失败、超时或返回异常 |
| 503 | `AI_IMAGE_DISABLED` | 图片服务未开启或未配置 key |

### 5.13 文本文件预览

```http
GET /api/ai-workspaces/{workspaceId}/file?path=assets/app.js
Authorization: Bearer <jwt>
```

响应：

- `Content-Type` 根据扩展名返回。
- Body 是 UTF-8 文本内容。

限制：

- 只支持文本文件。
- 默认最大预览 1MB，超过返回 `413 AI_WORKSPACE_FILE_TOO_LARGE`。
- 二进制文件返回 `415 AI_WORKSPACE_BINARY_FILE`，前端应改用下载接口。

常见错误：

| HTTP | code | 说明 |
| --- | --- | --- |
| 400 | `AI_WORKSPACE_PATH_ESCAPE` | 路径逃逸，例如 `../` |
| 404 | `AI_WORKSPACE_FILE_NOT_FOUND` | 文件不存在 |
| 413 | `AI_WORKSPACE_FILE_TOO_LARGE` | 文件过大 |
| 415 | `AI_WORKSPACE_BINARY_FILE` | 非文本文件 |

### 5.14 下载单文件或目录

```http
GET /api/ai-workspaces/{workspaceId}/download?path=assets/logo.png
Authorization: Bearer <jwt>
```

说明：

- 如果 `path` 是文件，直接二进制下载。
- 如果 `path` 是目录，返回该目录 zip。
- `Content-Disposition` 为 `attachment`。
- zip 会排除隐藏运行目录和平台配置文件。

下载目录示例：

```http
GET /api/ai-workspaces/{workspaceId}/download?path=assets
Authorization: Bearer <jwt>
```

### 5.15 下载整个工作区 zip

```http
GET /api/ai-workspaces/{workspaceId}/archive.zip
Authorization: Bearer <jwt>
```

响应：

- `Content-Type: application/octet-stream`
- `Content-Disposition: attachment`
- 文件名：`{title}-{workspace_id}.zip`

说明：

- zip 会排除 `.lychee`、`.git`、`node_modules`、`.home`、`.cache`、`.config`、`.tools`、`.m2`、`.cargo`、`.npmrc`、`AGENTS.md` 等默认隐藏内容。
- 工作区本地文件不会因为下载或发布而删除。

### 5.16 获取编辑态预览 Token

```http
POST /api/ai-workspaces/{workspaceId}/preview-token
Authorization: Bearer <jwt>
```

响应：

```json
{
  "preview_token": "short_lived_token",
  "preview_url": "/api/ai-workspaces/{workspaceId}/preview/?preview_token=short_lived_token",
  "expires_in_seconds": 300,
  "expires_at": "2026-06-21T02:30:00Z"
}
```

说明：

- 用于 iframe 预览工作区文件，避免 iframe 无法携带 `Authorization` 导致前端误判登录失效。
- 后端同时设置一个仅作用于 `/api/ai-workspaces/{workspaceId}/preview` 路径的 HttpOnly 短期 cookie，所以多文件页面里的 CSS、JS、图片等相对资源也能加载。
- 前端推荐直接把 `preview_url` 放到 iframe 的 `src`；注意 URL 里 `/preview/` 的尾部 `/` 会让相对 CSS/JS/图片资源正确落到工作区预览路径下。token 过期后重新调用本接口刷新。
- 不要把主 JWT 拼到 URL；全局 401 处理也不应因为 `/preview/**` 或静态资源 401 直接清登录态。

### 5.17 预览工作区静态文件

```http
GET /api/ai-workspaces/{workspaceId}/preview
```

默认预览：

- 不带路径时默认读取 `index.html`。

指定路径：

```http
GET /api/ai-workspaces/{workspaceId}/preview/assets/logo.png
```

说明：

- 用于编辑态预览；支持登录 JWT，也支持 `preview_token` query、`X-AI-Workspace-Preview-Token` header 或预览 cookie。
- token 只绑定当前工作区，默认 5 分钟过期；过期后返回 `401 AI_WORKSPACE_PREVIEW_TOKEN_INVALID`。
- 响应头 `Cache-Control: no-store`。
- 编辑态 CSP 相对宽松，允许本地预览脚本、样式、图片、网络请求等。
- 线上公开访问不要使用该接口，发布后的公开访问使用 `/api/ai-tools/{toolId}/render`。

## 6. 发布接口

### 6.1 从工作区发布静态工具版本

```http
POST /api/ai-workspaces/{workspaceId}/publish
Authorization: Bearer <jwt>
Content-Type: application/json
```

请求：

```json
{
  "title": "番茄钟",
  "description": "一个本地存储的番茄钟小工具",
  "gallery_tag": "AI_TOOL",
  "visibility": "PUBLIC",
  "entry_path": "index.html",
  "source_dir": "",
  "cover_path": "assets/cover.png"
}
```

字段：

| 字段 | 必填 | 限制 | 默认 |
| --- | --- | --- | --- |
| `title` | 否 | 最长 120 字符 | 工作区标题；仍为空则 `AI 工具` |
| `description` | 否 | 最长 1000 字符 | 保留旧描述或为空 |
| `gallery_tag` | 否 | `AI_TOOL`、`PROFILE`、`WEB_GAME`、`ARTWORK`、`EXPERIMENT` | `AI_TOOL` |
| `category` | 否 | 旧 AI 工具分类，兼容字段，不建议新前端使用 | 按 `gallery_tag` 映射 |
| `visibility` | 否 | `PRIVATE`、`UNLISTED`、`PUBLIC` | `PUBLIC` |
| `entry_path` | 否 | 最长 500 字符，必须是 HTML | `index.html` |
| `source_dir` | 否 | 最长 500 字符，不能逃逸工作区 | 工作区根目录 |
| `cover_path` | 否 | 最长 500 字符，必须在发布产物内 | 默认使用发布产物中的第一张图片 |

响应：

```json
{
  "post_id": 123,
  "tool_id": "2dd34c1d-50aa-4e33-9b7a-0ea55e102d62",
  "version_id": "f0d8a7d7-1d02-4df2-80a4-6a09b799d93e",
  "render_url": "/api/ai-tools/2dd34c1d-50aa-4e33-9b7a-0ea55e102d62/render",
  "gallery_tag": "AI_TOOL",
  "file_count": 4,
  "total_bytes": 23890,
  "status": "PUBLISHED"
}
```

发布模型：

- 每个工作区对应一个工具 `tool_id`。
- 每个工具绑定一条主帖子 `post_id`；首次发布创建帖子，后续发布更新同一条帖子，不清空点赞评论。
- 每次发布生成一个新的不可变版本 `version_id`。
- 发布成功后原子切换 `active_version_id`。
- 工作区文件继续保留，用户后续可继续修改，再次发布生成新版本。
- 发布不会删除 Docker 容器内曾经生成的工作区文件；容器本身是临时的，持久化内容在服务器工作区目录。

发布失败示例：

```json
{
  "code": "STATIC_TOOL_POLICY_VIOLATION",
  "message": "server.js：疑似后端、密钥或可执行文件",
  "timestamp": "2026-06-21T00:00:00Z"
}
```

常见错误：

| HTTP | code | 说明 |
| --- | --- | --- |
| 400 | `STATIC_TOOL_POLICY_VIOLATION` | 发布产物不符合静态工具规则 |
| 404 | `AI_WORKSPACE_NOT_FOUND` | 工作区不存在或不属于当前用户 |
| 409 | `AI_WORKSPACE_RUNNING` | 工作区任务仍在运行，不能发布 |

### 6.2 发布规则

默认限制：

| 项 | 默认值 |
| --- | --- |
| 最大文件数 | 300 |
| 总大小 | 100MB |
| 单文件大小 | 25MB |
| 最大路径深度 | 12 |

默认跳过目录：

```text
.lychee, .home, .cache, .config, .tools, .m2, .cargo, .git, node_modules, venv, .venv, target, .next, .nuxt
```

允许发布的扩展名：

```text
.html, .htm, .css, .js, .mjs, .json, .txt, .csv, .svg,
.png, .jpg, .jpeg, .gif, .webp, .avif, .bmp, .ico,
.woff, .woff2, .ttf, .otf, .eot, .wasm
```

明确拒绝的文件名：

```text
.env, .env.local, .env.production,
Dockerfile, docker-compose.yml, docker-compose.yaml,
server.js, app.py, main.py, requirements.txt,
pom.xml, build.gradle, settings.gradle,
Procfile, Makefile,
package.json, package-lock.json, pnpm-lock.yaml, yarn.lock,
vite.config.js, vite.config.mjs, webpack.config.js, next.config.js
```

明确拒绝的扩展名：

```text
.sh, .bash, .zsh, .fish, .bat, .cmd, .ps1,
.py, .php, .rb, .go, .java,
.jar, .war, .class,
.pem, .key, .crt, .p12,
.sqlite, .sqlite3, .db, .sql
```

其它拒绝条件：

- 路径逃逸，例如 `../secret`。
- 符号链接。
- 隐藏文件。
- Windows 保留名，例如 `con`、`nul`。
- 大小写路径冲突，例如同时存在 `App.js` 和 `app.js`。
- 文本中疑似包含密钥、Bearer token 或私钥。
- SVG 包含 `<script>`、`javascript:` 或事件属性。

## 7. 公开工具接口

### 7.1 列出公开工具

```http
GET /api/ai-tools?gallery_tag=AI_TOOL&page=0&size=20
```

响应：

```json
{
  "items": [
    {
      "tool_id": "2dd34c1d-50aa-4e33-9b7a-0ea55e102d62",
      "post_id": 123,
      "user_id": 12,
      "title": "番茄钟",
      "description": "一个本地存储的番茄钟小工具",
      "category": "UTILITY",
      "gallery_tag": "AI_TOOL",
      "cover_url": "https://oss.example.com/ai-tools/.../cover.png",
      "visibility": "PUBLIC",
      "active_version_id": "f0d8a7d7-1d02-4df2-80a4-6a09b799d93e",
      "latest_version_no": 1,
      "render_url": "/api/ai-tools/2dd34c1d-50aa-4e33-9b7a-0ea55e102d62/render",
      "created_at": "2026-06-21T10:30:00",
      "updated_at": "2026-06-21T10:30:00"
    }
  ],
  "page": 0,
  "size": 20,
  "total_elements": 1,
  "total_pages": 1,
  "has_next": false
}
```

说明：

- 只返回 `visibility=PUBLIC` 且 `status=PUBLISHED` 的工具。
- `gallery_tag` / `galleryTag` 可选，取值为 `AI_TOOL`、`PROFILE`、`WEB_GAME`、`ARTWORK`、`EXPERIMENT`。
- `category` 可选，旧兼容字段，服务端会映射到 `gallery_tag`。
- `PRIVATE` 和 `UNLISTED` 不进入公开工具列表。AI 工具帖子请通过 `/api/posts` 读取。

### 7.2 获取工具详情

```http
GET /api/ai-tools/{toolId}
Authorization: Bearer <jwt>   # 公开工具可不传
```

响应见 `AiToolDetail`。

访问规则：

- `PUBLIC`：匿名和登录用户均可访问，并进入公开工具列表。
- `UNLISTED`：匿名和登录用户持有地址可访问，但不进入公开工具列表。
- `PRIVATE`：仅作者可访问。

常见错误：

| HTTP | code | 说明 |
| --- | --- | --- |
| 403 | `AI_TOOL_ACCESS_DENIED` | 非公开工具且访问者不是作者 |
| 404 | `AI_TOOL_NOT_FOUND` | 工具不存在或已删除 |
| 404 | `AI_TOOL_VERSION_NOT_FOUND` | 工具没有可访问版本 |

### 7.3 渲染当前线上版本

```http
GET /api/ai-tools/{toolId}/render
Authorization: Bearer <jwt>   # 公开工具可不传
```

响应：

- `Content-Type: text/html`
- Body 为发布时保存的入口 HTML。
- 入口 HTML 已自动注入 `<base href="/api/ai-tools/{toolId}/versions/{versionId}/assets/">`。
- 本地相对资源会被改写为平台代理资源地址。

生产 CSP：

```text
sandbox allow-scripts allow-popups;
default-src 'self' data: blob:;
script-src 'self' 'unsafe-inline' blob:;
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:;
font-src 'self' data:;
media-src 'self' data: blob:;
connect-src 'none';
object-src 'none';
base-uri 'self';
form-action 'none';
frame-ancestors 'self' https://lychee-memoir.cn http://lychee-memoir.cn http://localhost:* http://127.0.0.1:*
```

重要限制：

- 发布工具默认不能 `fetch` 外网，因为 `connect-src 'none'`。
- 第一版工具数据建议存在浏览器本地，例如 `localStorage`、`IndexedDB`、导入导出 JSON 文件。
- 后续如果要云端数据 API，需要单独设计平台受控接口。

### 7.4 获取发布版本资源

```http
GET /api/ai-tools/{toolId}/versions/{versionId}/assets/{path}
Authorization: Bearer <jwt>   # 公开工具资源可不传
```

示例：

```http
GET /api/ai-tools/2dd34c1d-50aa-4e33-9b7a-0ea55e102d62/versions/f0d8a7d7-1d02-4df2-80a4-6a09b799d93e/assets/assets/app.js
```

响应行为：

- 文本资源，例如 HTML、CSS、JS、JSON、SVG、TXT，会由平台直接返回文本内容。
- 二进制资源，例如 PNG、字体、WASM，会返回 `302` 重定向到 OSS URL。
- 响应包含 `X-Content-Type-Options: nosniff`。

常见错误：

| HTTP | code | 说明 |
| --- | --- | --- |
| 400 | `AI_TOOL_ASSET_PATH_INVALID` | 资源路径不合法 |
| 403 | `AI_TOOL_ACCESS_DENIED` | 非公开工具且访问者不是作者 |
| 404 | `AI_TOOL_VERSION_NOT_FOUND` | 版本不存在 |
| 404 | `AI_TOOL_ASSET_NOT_FOUND` | 资源不存在 |

## 8. 前端推荐流程

### 8.1 编辑态流程

1. `POST /api/ai-workspaces` 创建工作区。
2. 如用户需要导入图片、素材、作业资料或已有项目文件，调用 `POST /uploads`。
3. 如用户需要 AI 生成图片素材，调用 `POST /images/generate`，生成结果会保存进工作区。
4. `GET /api/ai-workspaces/{workspaceId}/stream` 建立 SSE。
5. `POST /api/ai-workspaces/{workspaceId}/messages` 发送第一条需求。
6. 根据 SSE 展示实时过程。
7. 收到 `file_snapshot` 后调用 `GET /files` 刷新文件树。
8. 点击文件时：
   - 文本文件调用 `GET /file?path=...`。
   - 二进制文件展示大小、类型和下载按钮。
9. 点击预览时打开 `/preview` 或 `/preview/{path}`。
10. 用户继续追问时再次调用 `/messages`，后端会自动 resume Codex 历史会话；如果上次任务结束不久，还会复用该工作区 warm container。

### 8.2 发布态流程

1. 用户确认工作区内有 `index.html` 或 `dist/index.html`。
2. 如果是构建产物，前端传：

```json
{
  "source_dir": "dist",
  "entry_path": "index.html"
}
```

3. 调用 `POST /api/ai-workspaces/{workspaceId}/publish`。
4. 成功后优先跳转 `post_id` 对应的帖子详情；需要直接预览时使用 `render_url`。
5. 后续修改工作区不会影响线上版本。
6. 再次发布会生成新 `version_id` 并切换 active version，同一条帖子保留点赞评论。

## 9. curl 示例

创建工作区：

```bash
curl -X POST "https://lychee-memoir.cn/api/ai-workspaces" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"番茄钟工具"}'
```

发送消息：

```bash
curl -X POST "https://lychee-memoir.cn/api/ai-workspaces/$WORKSPACE_ID/messages" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"prompt":"帮我做一个多文件番茄钟小工具，数据存在 localStorage。"}'
```

查看文件树：

```bash
curl "https://lychee-memoir.cn/api/ai-workspaces/$WORKSPACE_ID/files" \
  -H "Authorization: Bearer $TOKEN"
```

上传图片或文件夹文件：

```bash
curl -X POST "https://lychee-memoir.cn/api/ai-workspaces/$WORKSPACE_ID/uploads" \
  -H "Authorization: Bearer $TOKEN" \
  -F "files=@./cover.png" \
  -F "paths=assets/cover.png"
```

生成 AI 图片到工作区：

```bash
curl -X POST "https://lychee-memoir.cn/api/ai-workspaces/$WORKSPACE_ID/images/generate" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt":"一张荔枝主题的赛博风首页背景图",
    "size":"1024x1024",
    "quality":"1K",
    "target_path":"assets/generated",
    "filename":"hero"
  }'
```

发布：

```bash
curl -X POST "https://lychee-memoir.cn/api/ai-workspaces/$WORKSPACE_ID/publish" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
	    "title":"番茄钟",
	    "description":"一个本地存储的番茄钟小工具",
	    "gallery_tag":"AI_TOOL",
	    "visibility":"PUBLIC",
    "source_dir":"",
    "entry_path":"index.html"
  }'
```

访问公开工具：

```bash
curl "https://lychee-memoir.cn/api/ai-tools"
curl "https://lychee-memoir.cn/api/ai-tools/$TOOL_ID"
curl "https://lychee-memoir.cn/api/ai-tools/$TOOL_ID/render"
```

## 10. 运行环境说明

Codex 执行容器环境：

```text
CODEX_HOME=/workspace/.lychee/codex-home
HOME=/workspace/.home
XDG_CACHE_HOME=/workspace/.cache
XDG_CONFIG_HOME=/workspace/.config
PATH=/workspace/.home/.local/bin:/workspace/.local/bin:/workspace/.tools/bin:...
```

说明：

- 每个工作区会按需创建一个隔离 Docker 工作环境。
- 单次消息通过 `docker exec -i` 在该工作环境中运行 Codex。
- 任务正常结束后，工作环境默认保留 10 分钟；空闲超时后自动销毁。
- 短时间内同一工作区的下一条消息会复用 warm container，避免重复启动容器和重复初始化工具。
- 用户点击停止或任务超时时会立即销毁该工作区容器，避免残留子进程。
- 只挂载当前工作区到 `/workspace`。
- 容器销毁后，`/workspace` 内文件仍长期保留。
- Codex session 数据存在 `.lychee/codex-home`，因此后续消息可以 resume。
- 用户安装到 `~/.local/bin`、`~/opt/...` 的工具实际落在工作区 `.home` 下，不污染宿主机系统。
- 容器内置平台命令 `lychee-image`，Codex 可在对话中生成原创图片素材并写回工作区：

```bash
lychee-image --prompt "荔枝主题赛博风首页背景图" --out assets/generated/hero.png
lychee-image --prompt "暖色插画头像" --out assets/avatar.png --size "1024x1536" --quality "1K" --style "明亮、精致"
```

`lychee-image` 使用 run 级短期工具 token 调用后端内部接口，不会拿到图片中转站 key。输出路径只能是工作区内相对路径，不能写入 `.lychee`、`.home`、隐藏目录或宿主机路径。

国内镜像默认配置：

| 类型 | 默认 |
| --- | --- |
| npm | `https://registry.npmmirror.com` |
| pip | `https://mirrors.aliyun.com/pypi/simple/` |
| Maven | `https://maven.aliyun.com/repository/public` |
| Go | `https://goproxy.cn,direct` |
| Cargo | `sparse+https://rsproxy.cn/index/` |
| Playwright | `https://npmmirror.com/mirrors/playwright` |

## 11. 后端配置项

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `AI_WORKSPACE_ENABLED` | `false` | 是否开放工作区创建和运行 |
| `AI_WORKSPACE_ROOT_DIR` | `/opt/lychee-ai-workspace/workspaces` | 工作区根目录 |
| `AI_WORKSPACE_CODEX_IMAGE` | `lychee-ai-demo-codex-runner:latest` | Runner 镜像 |
| `AI_WORKSPACE_CODEX_MODEL` | `gpt-5.3-codex-spark` | 兼容旧配置，默认作为极速档模型 |
| `AI_WORKSPACE_CODEX_MODEL_FAST` | `gpt-5.3-codex-spark` | 极速档真实模型名，仅后端使用 |
| `AI_WORKSPACE_CODEX_MODEL_MEDIUM` | `gpt-5.4mini` | 中档真实模型名，仅后端使用 |
| `AI_WORKSPACE_CODEX_MODEL_HIGH` | `gpt-5.4` | 高档真实模型名，仅后端使用 |
| `AI_WORKSPACE_CODEX_MODEL_ULTRA` | `gpt-5.5` | 超高档真实模型名，仅后端使用 |
| `AI_WORKSPACE_CODEX_MODEL_DEFAULT_TIER` | `FAST` | 默认模型档位 |
| `AI_WORKSPACE_OPENAI_BASE_URL` | `https://ai.lychee-memoir.cn/v1` | sub2api base url |
| `AI_WORKSPACE_OPENAI_API_KEY` | 空 | 模型 API key，只在服务器环境变量中配置 |
| `AI_WORKSPACE_TOOL_BASE_URL` | `http://host.docker.internal:8080` | Codex 容器访问后端内部工具接口的地址 |
| `AI_WORKSPACE_SANDBOX` | `danger-full-access` | Codex 内层 sandbox；线上使用 `danger-full-access`，安全边界由只挂载当前工作区的 Docker 容器承担 |
| `AI_WORKSPACE_RUN_TIMEOUT` | `20m` | 单次运行超时 |
| `AI_WORKSPACE_WARM_CONTAINER_TTL` | `10m` | 任务正常结束后 warm container 空闲保留时间 |
| `AI_WORKSPACE_MEMORY_LIMIT` | `1024m` | 容器内存限制 |
| `AI_WORKSPACE_CPU_LIMIT` | `1` | 容器 CPU 限制 |
| `AI_WORKSPACE_PIDS_LIMIT` | `256` | 容器进程数限制 |
| `AI_WORKSPACE_PREVIEW_MAX_BYTES` | `1048576` | 文本预览最大字节 |
| `AI_WORKSPACE_PREVIEW_TOKEN_TTL` | `5m` | 编辑态预览 token 有效期 |
| `AI_WORKSPACE_EVENT_REPLAY_LIMIT` | `400` | 详情页事件回放数量 |
| `AI_WORKSPACE_PER_USER_RUNNING_LIMIT` | `1` | 单用户并发运行限制 |
| `AI_WORKSPACE_PER_USER_HOURLY_MESSAGE_LIMIT` | `60` | 单用户每小时消息数限制 |
| `AI_WORKSPACE_UPLOAD_MAX_FILES` | `300` | 工作区上传最大文件数 |
| `AI_WORKSPACE_UPLOAD_MAX_TOTAL_BYTES` | `104857600` | 工作区上传总大小限制 |
| `AI_WORKSPACE_UPLOAD_MAX_FILE_BYTES` | `26214400` | 工作区上传单文件大小限制 |
| `AI_WORKSPACE_PUBLISH_MAX_FILES` | `300` | 发布最大文件数 |
| `AI_WORKSPACE_PUBLISH_MAX_TOTAL_BYTES` | `104857600` | 发布总大小限制 |
| `AI_WORKSPACE_PUBLISH_MAX_FILE_BYTES` | `26214400` | 发布单文件大小限制 |
| `AI_WORKSPACE_PUBLISH_RETAIN_VERSIONS` | `5` | 计划保留版本数，当前未做自动清理 |
| `AI_WORKSPACE_CODEX_*_INPUT_USD_PER_MILLION` | `0` | 无真实美元 cost 时的输入 token 价格兜底，`*` 为 `FAST/MEDIUM/HIGH/ULTRA` |
| `AI_WORKSPACE_CODEX_*_CACHED_INPUT_USD_PER_MILLION` | `0` | 无真实美元 cost 时的缓存输入 token 价格兜底 |
| `AI_WORKSPACE_CODEX_*_OUTPUT_USD_PER_MILLION` | `0` | 无真实美元 cost 时的输出 token 价格兜底 |
| `AI_WORKSPACE_CODEX_*_REASONING_USD_PER_MILLION` | `0` | 无真实美元 cost 时的 reasoning token 价格兜底；为 0 时按输出价格 |
| `AI_IMAGE_ENABLED` | `true` | 是否开启平台 AI 图片能力 |
| `AI_IMAGE_BASE_URL` | `https://aipaiai.cn/v1` | 图片中转站 OpenAI 兼容 base url |
| `AI_IMAGE_API_KEY` | `OPENAI_API_KEY` | 图片中转站 API key，只在服务器环境变量中配置 |
| `AI_IMAGE_MODEL` | `image2` | 文生图模型名，仅后端使用 |
| `AI_IMAGE_SIZE` | `1024x1024` | 默认图片尺寸 |
| `AI_IMAGE_QUALITY` | `1K` | 默认图片质量 |
| `AI_IMAGE_GENERATION_COST_LYCHEE` | `6` | 单次文生图固定荔枝费用 |
| `AI_IMAGE_CONNECT_TIMEOUT_SECONDS` | `20` | 图片中转站连接超时 |
| `AI_IMAGE_READ_TIMEOUT_SECONDS` | `300` | 图片中转站读取超时 |

## 12. 当前未实现或需要后续补充

- 暂无工具删除、下架、可见性修改接口。
- 暂无工具广场搜索、标签、点赞、收藏等产品接口。
- 暂无用户自定义后端运行时，只支持发布静态 artifact。
- `UNLISTED` 当前不进入公开列表，也不允许匿名凭链接访问；如果要“知道链接即可访问”，需要调整可见性判断。
- `AI_WORKSPACE_PUBLISH_RETAIN_VERSIONS` 已配置但当前未自动清理旧 OSS 版本。
