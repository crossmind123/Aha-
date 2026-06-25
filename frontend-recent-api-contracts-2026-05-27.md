# 前端近期新增/修改接口说明

更新时间：2026-05-26  
适用后端：`lychee-memoir-api`

## 0. 通用约定

- 所有 JSON 字段均使用 `snake_case`，例如 Java 字段 `sessionId` 返回为 `session_id`。
- 需要登录的接口请带 `Authorization: Bearer <access_token>`。
- 分页响应统一为：

```json
{
  "items": [],
  "page": 0,
  "size": 20,
  "total_elements": 100,
  "total_pages": 5,
  "has_next": true
}
```

- HTML/网页项目预览统一用后端返回的 `preview_document_url` 或 `web_project_render_url` 放入 iframe：

```html
<iframe
  src="后端返回的 render url"
  sandbox="allow-scripts allow-popups">
</iframe>
```

- 前端不要把用户 HTML 直接注入主站 DOM。
- 后端允许用户网页使用显式 `https://` 的第三方 JS/CSS/图片/字体/音频/视频资源；继续拒绝 `http://`、`//cdn...`、`javascript:`、`data:`、`file:` 等静态资源地址。

## 1. AI 三文件网页草稿

### 1.1 生成或继续修改网页

```http
POST /api/agent/html-draft
Content-Type: application/json
Authorization: Bearer <token>
```

使用场景：

- 用户第一次让 AI 生成网页。
- 用户在已有草稿上继续多轮修改。
- 用户在编辑器本地改过代码后，把当前三文件传给后端，让 AI 基于当前编辑器状态继续修改。
- 用户使用模板后继续二创。

请求字段：

| 字段 | 类型 | 必填 | 说明 |
|---|---:|---:|---|
| `request_id` | string | 否 | 前端生成的幂等/追踪 ID，建议每次请求唯一，最长 96 |
| `session_id` | string | 否 | 草稿会话 ID；新建不传，继续修改已有草稿时传 |
| `mode` | enum | 是 | `GENERATE` 新生成；`IMPROVE` 基于已有三文件继续修改 |
| `context_mode` | enum | 否 | `AUTO` 默认；`FULL` 强制全量上下文；`SMART` 强制智能上下文 |
| `prompt` | string | 是 | 用户最终确认后的提示词，最长 2000 |
| `files` | array | 否 | 当前三文件。编辑器有未保存改动时必须传；没有本地改动时可只传 `session_id` |
| `files[].path` | string | 是 | 固定为 `index.html`、`style.css`、`script.js` |
| `files[].language` | string | 否 | `html`、`css`、`javascript`，不传时后端按路径推断 |
| `files[].content` | string | 是 | 完整文件内容 |
| `image_urls` | string[] | 否 | 用户可用图片素材，支持显式 `https://...` 或平台媒体路径 `/api/media/...`、`/media/...`，最多 20 |
| `campus_id` | string | 否 | 校区 ID，例如 `szu` |
| `place_id` | string | 否 | 地点 ID |

`context_mode` 行为：

| 值 | 场景 | 行为 |
|---|---|---|
| `AUTO` | 推荐默认 | 小项目全量发送三文件；超过 `AI_HTML_SMART_CONTEXT_THRESHOLD_CHARS` 后启用智能上下文；超过 `AI_HTML_CONTEXT_MAX_CHARS` 时强制智能上下文 |
| `FULL` | 调试、小项目 | 尽量全量发送三文件；如果项目超过最大上下文，后端仍会强制切 SMART |
| `SMART` | 大项目、多轮修改 | 后端只把本轮最可能修改的文件全文发给 AI，其他文件发摘要；AI 可以只返回改过的完整文件，后端合并成完整三文件 revision |

新建示例：

```json
{
  "request_id": "front-html-001",
  "mode": "GENERATE",
  "context_mode": "AUTO",
  "prompt": "做一个关于图书馆雨夜回忆的互动网页，使用我上传的图片，风格温暖、有滚动动画",
  "image_urls": [
    "https://oss.example.com/posts/library-rain.png"
  ],
  "campus_id": "szu",
  "place_id": "library"
}
```

继续修改示例：

```json
{
  "request_id": "front-html-002",
  "session_id": "7f4c1c4f4b0c4db0",
  "mode": "IMPROVE",
  "context_mode": "AUTO",
  "prompt": "增加图片点击放大效果，并把整体改成更梦幻的蓝紫色夜晚氛围",
  "files": [
    {"path": "index.html", "language": "html", "content": "<main>...</main>"},
    {"path": "style.css", "language": "css", "content": ".hero { ... }"},
    {"path": "script.js", "language": "javascript", "content": "document.addEventListener('DOMContentLoaded',()=>{});"}
  ]
}
```

响应字段：

| 字段 | 类型 | 说明 |
|---|---:|---|
| `session_id` | string | 草稿会话 ID |
| `target_post_id` | number/null | 绑定的已发布 HTML 原帖 ID；为空表示这是新建草稿，发布时会创建新帖子 |
| `revision_no` | number/null | 新版本号；`response_type=CHAT` 时可能为当前版本或 null |
| `files` | array | 当前完整三文件，前端编辑器应使用它覆盖当前文件状态 |
| `preview_document_url` | string/null | 当前版本 iframe 预览地址 |
| `external_scripts` | string[] | 非平台白名单的第三方 HTTPS JS |
| `external_stylesheets` | string[] | 非平台白名单的第三方 HTTPS CSS |
| `external_assets` | string[] | HTTPS 图片、字体、音频、视频等外部资源 |
| `plain_body` | string | 当前版本纯文本摘要 |
| `warnings` | string[] | 警告信息，通常为空 |
| `remaining_lychee_count` | number/null | 剩余荔枝数 |
| `response_type` | enum | `PROJECT` 表示生成/修改成功；`CHAT` 表示 AI 只是文字回复 |
| `message` | string | 给用户看的提示 |
| `change_summary` | string | 本版本相比上一版的变化概括 |
| `changed_paths` | string[] | 本次实际覆盖的文件路径 |

响应示例：

```json
{
  "session_id": "7f4c1c4f4b0c4db0",
  "target_post_id": null,
  "revision_no": 2,
  "files": [
    {"path": "index.html", "language": "html", "content": "<main>...</main>"},
    {"path": "style.css", "language": "css", "content": "..."},
    {"path": "script.js", "language": "javascript", "content": "..."}
  ],
  "preview_document_url": "/api/agent/html-draft/sessions/7f4c1c4f4b0c4db0/revisions/2/render?expires=1780000000&signature=...",
  "external_scripts": ["https://cdn.example.com/effect.js"],
  "external_stylesheets": ["https://cdn.example.com/theme.css"],
  "external_assets": ["https://images.example.com/bg.jpg"],
  "plain_body": "图书馆 雨夜 回忆",
  "warnings": [],
  "remaining_lychee_count": 88,
  "response_type": "PROJECT",
  "message": "已更新网页项目。",
  "change_summary": "增强夜色氛围并增加图片点击放大",
  "changed_paths": ["style.css", "script.js"]
}
```

前端注意：

- `mode=IMPROVE` 必须有已有版本：要么传 `session_id`，要么传完整 `files`。
- 如果用户在编辑器里手动改了代码但还没有保存成 revision，必须传当前 `files`，否则 AI 会基于数据库里的当前 revision 修改。
- 每次成功生成或修改都会创建新 revision，可在版本列表里回退。
- AI 可能返回 `CHAT`，这种情况下不要强行刷新编辑器内容。

### 1.1.1 异步分阶段生成网页（推荐新前端使用）

```http
POST /api/agent/html-draft/jobs
Content-Type: application/json
Authorization: Bearer <token>
```

使用场景：

- 新版 Echo 网页生成入口，替代同步 `POST /api/agent/html-draft`。
- 生成耗时较长的复杂网页，前端可以展示追问、阶段进度和最终结果。
- DeepSeek 会先判断需求是否足够清楚；需要补充时进入追问。后端会先预扣最低 1 荔枝，失败或取消会退款，任务完成后再按实际 token 结算。
- GPT-5.5 会按阶段生成 `index.html`、`style.css`、`script.js`，校验通过后才创建 revision。

请求体与 `POST /api/agent/html-draft` 基本一致：

| 字段 | 类型 | 必填 | 说明 |
|---|---:|---:|---|
| `request_id` | string | 否 | 前端生成的幂等/追踪 ID，建议每次请求唯一 |
| `session_id` | string | 否 | 新建不传；继续修改已有草稿时传 |
| `mode` | enum | 是 | `GENERATE` 新生成；`IMPROVE` 基于已有项目继续修改 |
| `context_mode` | enum | 否 | `AUTO` / `FULL` / `SMART`，语义同同步接口 |
| `prompt` | string | 是 | 用户原始网页需求；如果用户已手动优化提示词，传确认后的提示词 |
| `files` | array | 否 | 当前编辑器三文件；有本地未保存改动时建议传 |
| `image_urls` | string[] | 否 | 用户上传图片或 AI 生图返回的素材 URL，最多 20 |
| `campus_id` | string | 否 | 校区 ID |
| `place_id` | string | 否 | 地点 ID |

创建任务示例：

```json
{
  "request_id": "front-job-001",
  "session_id": null,
  "mode": "GENERATE",
  "context_mode": "AUTO",
  "prompt": "做一个深大荔山餐厅附近的羽毛球社团招新网页，沉浸式夜拍感，有羽毛球粒子动画",
  "files": [],
  "image_urls": [],
  "campus_id": "szu",
  "place_id": "place-id"
}
```

创建成功响应：

```json
{
  "job_id": "job-public-id",
  "session_id": "draft-session-id",
  "status": "PENDING",
  "stage": "queued",
  "progress": 0,
  "message": "Echo 已开始准备网页生成任务。",
  "revision_no": null,
  "files": [],
  "preview_document_url": null
}
```

创建接口通常会立即返回 `PENDING/queued`，前端随后通过查询或 SSE 获取最新状态。如果需要追问，任务会变为：

```json
{
  "job_id": "job-public-id",
  "session_id": "draft-session-id",
  "status": "WAITING_USER_INPUT",
  "stage": "clarifying",
  "progress": 15,
  "clarify_round": 1,
  "max_clarify_rounds": 3,
  "message": "我想先确认几个视觉方向。",
  "clarifying_questions": [
    {
      "id": "hero_memory_point",
      "question": "首屏最想让别人记住什么画面？",
      "why_it_matters": "首屏记忆点会决定网页是否有传播感。",
      "options": [
        {"id": "night_scene", "label": "夜色灯光下的校园场景", "description": "更沉浸、更有电影感。"}
      ],
      "allow_custom": true
    }
  ],
  "recommended_defaults": {
    "hero_memory_point": "夜色灯光下的校园场景"
  },
  "final_brief": null,
  "revision_no": null,
  "files": [],
  "preview_document_url": null,
  "error_code": null,
  "error_message": null
}
```

如果信息足够，任务会继续进入生成阶段：

```json
{
  "job_id": "job-public-id",
  "session_id": "draft-session-id",
  "status": "DESIGNING",
  "stage": "designing",
  "progress": 25,
  "message": "Echo 正在整理网页设计方案。"
}
```

任务状态说明：

| 状态 | 前端含义 | 是否可操作 |
|---|---|---|
| `PENDING` | 任务已创建，等待执行 | 可取消 |
| `CLARIFYING` | DeepSeek 正在判断是否需要追问 | 可取消 |
| `WAITING_USER_INPUT` | 等待用户回答追问 | 可回答或取消 |
| `DESIGNING` | GPT-5.5 正在整理设计规范 | 可取消 |
| `GENERATING_HTML` | 正在生成 `index.html` | 可取消 |
| `GENERATING_CSS` | 正在生成 `style.css` | 可取消 |
| `GENERATING_JS` | 正在生成 `script.js` | 可取消 |
| `VALIDATING` | 后端正在校验资源和三文件 | 不建议重复提交 |
| `REPAIRING` | 后端正在让 AI 自动修复一次 | 不建议重复提交 |
| `COMPLETED` | 已创建 revision，可预览和发布 | 读取 `files` 和 `preview_document_url` |
| `FAILED` | 任务失败，未创建 revision | 展示 `error_message` |
| `CANCELED` | 用户已取消，未创建 revision | 可重新发起 |

提交追问答案：

```http
POST /api/agent/html-draft/jobs/{job_id}/answer
Content-Type: application/json
Authorization: Bearer <token>
```

```json
{
  "answers": [
    {
      "question_id": "hero_memory_point",
      "selected_option_id": "night_scene",
      "custom_text": ""
    }
  ],
  "skip_remaining": false
}
```

字段说明：

| 字段 | 类型 | 必填 | 说明 |
|---|---:|---:|---|
| `answers` | array | 否 | 用户本轮回答列表，可为空 |
| `answers[].question_id` | string | 否 | 对应 `clarifying_questions[].id` |
| `answers[].selected_option_id` | string | 否 | 对应选中的 `options[].id` |
| `answers[].custom_text` | string | 否 | 用户自定义回答 |
| `skip_remaining` | boolean | 否 | `true` 表示不再追问，使用推荐默认方案直接生成 |

查询任务：

```http
GET /api/agent/html-draft/jobs/{job_id}
Authorization: Bearer <token>
```

完成时响应会包含完整三文件：

```json
{
  "job_id": "job-public-id",
  "session_id": "draft-session-id",
  "status": "COMPLETED",
  "stage": "completed",
  "progress": 100,
  "revision_no": 3,
  "files": [
    {"path": "index.html", "language": "html", "content": "<main>...</main>"},
    {"path": "style.css", "language": "css", "content": "..."},
    {"path": "script.js", "language": "javascript", "content": "..."}
  ],
  "preview_document_url": "/api/agent/html-draft/sessions/draft-session-id/revisions/3/render?expires=...",
  "external_scripts": [],
  "external_stylesheets": [],
  "external_assets": [],
  "change_summary": "完成异步分阶段生成。",
  "remaining_lychee_count": 88
}
```

SSE 进度流：

```http
GET /api/agent/html-draft/jobs/{job_id}/stream
Accept: text/event-stream
Authorization: Bearer <token>
```

事件名包括：`snapshot`、`queued`、`clarifying`、`designing`、`generating_html`、`generating_css`、`generating_js`、`validating`、`repairing`、`completed`、`failed`、`canceled`。每个事件的 `data` 都是同一个 `HtmlDraftJobResponse` 结构。

取消任务：

```http
POST /api/agent/html-draft/jobs/{job_id}/cancel
Authorization: Bearer <token>
```

前端注意：

- 新版前端优先走异步任务接口；旧同步接口只作为兼容和调试入口。
- `WAITING_USER_INPUT` 时不会创建 revision，前端应展示追问卡片。
- 任务只有 `COMPLETED` 后才有新的 `revision_no`、`files` 和 `preview_document_url`。
- 如果用户关闭页面，可以之后用 `GET /jobs/{job_id}` 恢复状态。
- 复杂网页生成时间可能较长，前端不要对异步轮询/SSE 使用很短的超时。

### 1.2 手动优化 HTML 提示词

```http
POST /api/agent/html-draft/prompt/optimize
Content-Type: application/json
Authorization: Bearer <token>
```

使用场景：

- 用户输入的网页需求比较粗糙，点击“一键优化提示词”。
- 该接口只优化提示词，不生成网页、不创建 revision。
- 用户需要看到优化结果并确认，再把优化后的文字传给 `POST /api/agent/html-draft`。

请求字段：

| 字段 | 类型 | 必填 | 说明 |
|---|---:|---:|---|
| `request_id` | string | 否 | 幂等/追踪 ID |
| `prompt` | string | 是 | 用户原始网页需求 |
| `files` | array | 否 | 当前三文件，用于让优化结果更贴近当前项目 |
| `campus_id` | string | 否 | 校区 ID |
| `place_id` | string | 否 | 地点 ID |

响应：

```json
{
  "optimized_prompt": "请基于当前网页项目，保留图书馆雨夜回忆主题...",
  "remaining_lychee_count": 95,
  "message": "提示词已优化。"
}
```

### 1.3 导入本地网页项目

```http
POST /api/agent/html-draft/projects/import
Content-Type: multipart/form-data
Authorization: Bearer <token>
```

使用场景：

- 用户上传本地三文件网页项目。
- 用户上传 zip，后端从中解析 `index.html`、CSS、JS 和资源。
- 管理员或用户上传的网页图片资源应先上传 OSS/媒体存储，再替换到 HTML/CSS 中。

表单字段：

| 字段 | 类型 | 必填 | 说明 |
|---|---:|---:|---|
| `zip` | file | 否 | zip 项目包；`zip` 和 `files` 至少传一种 |
| `files` | file[] | 否 | 多文件上传，必须包含 `index.html` |
| `campus_id` | string | 否 | 校区 ID |
| `place_id` | string | 否 | 地点 ID |

响应：

```json
{
  "session_id": "7f4c1c4f4b0c4db0",
  "revision_no": 1,
  "files": [
    {"path": "index.html", "language": "html"},
    {"path": "style.css", "language": "css"},
    {"path": "script.js", "language": "javascript"}
  ],
  "libraries": [
    {"name": "gsap", "version": "3.13.0"}
  ],
  "external_scripts": ["https://cdn.example.com/lib.js"],
  "external_stylesheets": ["https://cdn.example.com/theme.css"],
  "external_assets": ["https://images.example.com/bg.jpg"],
  "preview_document_url": "/api/agent/html-draft/sessions/7f4c1c4f4b0c4db0/revisions/1/render?expires=...&signature=...",
  "warnings": []
}
```

### 1.4 草稿会话列表

```http
GET /api/agent/html-draft/sessions?page=0&size=20
Authorization: Bearer <token>
```

使用场景：用户进入“我的网页草稿”列表。

响应 `items[]` 常用字段：

| 字段 | 类型 | 说明 |
|---|---:|---|
| `session_id` | string | 草稿会话 ID |
| `target_post_id` | number/null | 正在编辑的已发布 HTML 原帖 ID；为空表示普通草稿 |
| `title` | string | 草稿标题 |
| `last_message` | string | 最近一次消息 |
| `campus_id` | string | 校区 ID |
| `place_id` | string | 地点 ID |
| `plain_body` | string | 当前版本纯文本摘要 |
| `created_at` / `updated_at` | string | 创建/更新时间 |

### 1.5 草稿会话详情

```http
GET /api/agent/html-draft/sessions/{session_id}
Authorization: Bearer <token>
```

使用场景：进入网页编辑器时拉取当前三文件、版本列表、对话历史和预览地址。

响应字段：

| 字段 | 类型 | 说明 |
|---|---:|---|
| `session_id` | string | 草稿会话 ID |
| `target_post_id` | number/null | 正在编辑的已发布 HTML 原帖 ID；为空表示普通草稿 |
| `title` | string | 标题 |
| `last_message` | string | 最近消息 |
| `campus_id` / `place_id` | string | 校区和地点 |
| `current_revision_no` | number/null | 当前版本号 |
| `files` | array | 当前完整三文件 |
| `preview_document_url` | string/null | 当前版本预览 URL |
| `external_scripts` | string[] | 当前项目第三方 JS |
| `external_stylesheets` | string[] | 当前项目第三方 CSS |
| `external_assets` | string[] | 当前项目外部资源 |
| `plain_body` | string | 当前版本文本摘要 |
| `messages` | array | Echo 对话历史 |
| `revisions` | array | 历史版本摘要，字段同版本列表 |

### 1.6 版本列表

```http
GET /api/agent/html-draft/sessions/{session_id}/revisions
Authorization: Bearer <token>
```

使用场景：

- 编辑器右侧历史版本栏。
- 显示第几版、创建时间、变化摘要、是否当前版本。
- 支持前端直接拿 `preview_document_url` 做版本预览。

响应 `items` 不是分页，直接返回数组：

```json
[
  {
    "revision_no": 2,
    "change_summary": "增加图片点击放大和夜色氛围",
    "changed_paths": ["style.css", "script.js"],
    "restored_from_revision_no": null,
    "plain_body": "图书馆 雨夜 回忆",
    "preview_document_url": "/api/agent/html-draft/sessions/7f4c.../revisions/2/render?expires=...&signature=...",
    "external_scripts": [],
    "external_stylesheets": [],
    "external_assets": ["https://images.example.com/bg.jpg"],
    "current": true,
    "created_at": "2026-05-26T09:30:00"
  }
]
```

### 1.7 版本详情

```http
GET /api/agent/html-draft/sessions/{session_id}/revisions/{revision_no}
Authorization: Bearer <token>
```

使用场景：

- 用户点击历史版本，查看该版本完整三文件。
- 前端可以展示差异或临时预览。

响应比版本列表多 `files`：

```json
{
  "session_id": "7f4c1c4f4b0c4db0",
  "revision_no": 2,
  "change_summary": "增加图片点击放大和夜色氛围",
  "changed_paths": ["style.css", "script.js"],
  "restored_from_revision_no": null,
  "plain_body": "图书馆 雨夜 回忆",
  "preview_document_url": "/api/agent/html-draft/sessions/7f4c.../revisions/2/render?expires=...&signature=...",
  "external_scripts": [],
  "external_stylesheets": [],
  "external_assets": [],
  "current": true,
  "created_at": "2026-05-26T09:30:00",
  "files": [
    {"path": "index.html", "language": "html", "content": "<main>...</main>"},
    {"path": "style.css", "language": "css", "content": "..."},
    {"path": "script.js", "language": "javascript", "content": "..."}
  ]
}
```

### 1.8 回退版本

```http
POST /api/agent/html-draft/sessions/{session_id}/revisions/{revision_no}/restore
Authorization: Bearer <token>
```

使用场景：

- 用户点击“回退到此版本”。
- 后端不会直接覆盖旧版本，而是创建一个新的 revision，新 revision 内容等于被回退版本。

响应：同 `POST /api/agent/html-draft` 的 `HtmlDraftResponse`。

### 1.9 删除草稿会话

```http
DELETE /api/agent/html-draft/sessions/{session_id}
Authorization: Bearer <token>
```

响应：

```json
{"message": "HTML 草稿会话删除成功"}
```

### 1.10 从已发布 HTML 帖进入编辑器

```http
POST /api/posts/{post_id}/html-draft
Authorization: Bearer <token>
```

使用场景：

- 用户在自己的已发布 HTML 帖详情页点击“继续编辑”。
- 后端会把原帖当前的三文件项目复制成一个草稿 revision，并把草稿绑定到原帖。
- 只有原帖作者能调用；原帖必须是 `HTML` 且未删除。

路径参数：

| 参数 | 说明 |
|---|---|
| `post_id` | 要继续编辑的已发布 HTML 帖 ID |

响应：同 `HtmlDraftResponse`。关键字段：

| 字段 | 说明 |
|---|---|
| `session_id` | 进入编辑器使用的草稿会话 ID |
| `target_post_id` | 等于路径里的 `post_id`，表示后续发布会走“更新原帖”流程 |
| `revision_no` | 从原帖复制出来的新草稿版本号 |
| `files` | 当前完整三文件 |
| `preview_document_url` | 草稿预览 iframe URL |

示例：

```json
{
  "session_id": "7f4c1c4f4b0c4db0",
  "target_post_id": 45,
  "revision_no": 1,
  "files": [
    {"path": "index.html", "language": "html", "content": "<main>...</main>"},
    {"path": "style.css", "language": "css", "content": "..."},
    {"path": "script.js", "language": "javascript", "content": "..."}
  ],
  "preview_document_url": "/api/agent/html-draft/sessions/7f4c1c4f4b0c4db0/revisions/1/render?expires=...&signature=...",
  "response_type": "PROJECT",
  "message": "已从帖子创建 HTML 草稿。"
}
```

### 1.11 发布 HTML 草稿

```http
POST /api/agent/html-draft/sessions/{session_id}/publish
Content-Type: application/json
Authorization: Bearer <token>
```

使用场景：

- 新建网页草稿点击“发布”：创建新的 HTML 帖子。
- 从已发布 HTML 帖进入编辑器后点击“发布”：不新建帖子，而是提交原帖更新审核。
- 用户回退到某个版本后再发布：传回退后新产生的 `revision_no`，更新单引用该 revision。

请求字段：

| 字段 | 类型 | 必填 | 说明 |
|---|---:|---:|---|
| `revision_no` | number | 否 | 指定发布哪个版本；不传则发布当前版本 |
| `campus_id` | string | 否 | 覆盖发布使用的校区；不传沿用草稿或原帖 |
| `place_id` | string | 否 | 覆盖发布使用的地点；不传沿用草稿或原帖 |
| `category` | enum | 否 | 帖子分类；不传默认沿用原帖或普通分类 |

响应字段：

| 字段 | 类型 | 说明 |
|---|---:|---|
| `post_id` | number | 新帖 ID，或被更新的原帖 ID |
| `update_submission_id` | number/null | 更新审核单 ID；新建帖子时为空 |
| `post_status` | enum | 当前帖子状态 |
| `update_status` | enum/null | 更新审核状态：`PENDING`、`APPROVED`、`REJECTED`；新建帖子时为空 |
| `created_new_post` | boolean | 是否创建了新帖子 |
| `applied_immediately` | boolean | 更新是否已自动审核通过并立即应用到原帖 |
| `message` | string | 给用户展示的结果文案 |
| `post` | object | 最新帖子详情；如果更新单待人工审核，这里仍是原帖公开旧版本 |

新建帖子响应示例：

```json
{
  "post_id": 88,
  "update_submission_id": null,
  "post_status": "PENDING",
  "update_status": null,
  "created_new_post": true,
  "applied_immediately": false,
  "message": "HTML 帖子已提交，审核通过后公开展示。",
  "post": {"id": 88, "content_type": "HTML", "status": "PENDING"}
}
```

更新原帖且进入人工审核示例：

```json
{
  "post_id": 45,
  "update_submission_id": 12,
  "post_status": "APPROVED",
  "update_status": "PENDING",
  "created_new_post": false,
  "applied_immediately": false,
  "message": "已提交帖子更新审核，审核通过后会替换原帖内容。",
  "post": {"id": 45, "content_type": "HTML", "status": "APPROVED"}
}
```

前端注意：

- HTML 编辑器发布请统一调用这个接口，不要再把 HTML 草稿直接提交到 `POST /api/posts`。
- `target_post_id` 为空的草稿发布后仍创建新帖子，模板二创也属于新帖子。
- `target_post_id` 不为空的草稿发布后原帖子 ID 不变；审核期间用户端帖子详情继续展示旧版本。

## 2. HTML 模板中心

### 2.1 模板列表

```http
GET /api/html-templates?campus_id=szu&keyword=图书馆&page=0&size=20
```

使用场景：用户打开模板中心。

参数：

| 参数 | 必填 | 说明 |
|---|---:|---|
| `campus_id` | 否 | 按校区筛选 |
| `keyword` | 否 | 搜索模板标题、描述、纯文本 |
| `page` | 否 | 默认 0 |
| `size` | 否 | 默认 20 |

响应 `items[]`：

| 字段 | 类型 | 说明 |
|---|---:|---|
| `id` | number | 模板来源帖子 ID |
| `campus_id` / `place_id` / `place_name` | string | 校区、地点 |
| `title` | string | 模板标题 |
| `description` | string | 模板描述 |
| `html` | string | 模板 HTML，可用于 iframe 预览 |
| `plain_body` | string | 纯文本摘要 |
| `featured` | boolean | 是否精选 |
| `sort_order` | number | 排序值 |
| `author` | object | 作者简要信息 |
| `templated_at` | string | 设置为模板的时间 |
| `created_at` / `updated_at` | string | 原帖时间 |

### 2.2 模板详情

```http
GET /api/html-templates/{post_id}
```

使用场景：用户进入模板详情、点击使用前预览。

响应字段同模板列表单项。

### 2.3 使用模板创建草稿

```http
POST /api/html-templates/{post_id}/use
Authorization: Bearer <token>
```

使用场景：用户点击“使用模板”，进入 Echo 二创流程。

响应：

```json
{
  "session_id": "7f4c1c4f4b0c4db0",
  "revision_no": 1,
  "files": [
    {"path": "index.html", "language": "html", "content": "<main>...</main>"},
    {"path": "style.css", "language": "css", "content": "..."},
    {"path": "script.js", "language": "javascript", "content": "..."}
  ],
  "preview_document_url": "/api/agent/html-draft/sessions/7f4c.../revisions/1/render?expires=...&signature=...",
  "external_scripts": [],
  "external_stylesheets": [],
  "external_assets": [],
  "plain_body": "模板纯文本摘要",
  "message": "已使用模板创建草稿。"
}
```

## 3. AI 图片

### 3.1 文生图

```http
POST /api/posts/images/ai-generate
Content-Type: application/json
Authorization: Bearer <token>
```

使用场景：

- 用户发帖前生成配图。
- HTML 编辑器里需要生成图片素材，再把返回的 `image_url` 放入 `image_urls` 或插入 HTML/CSS。
- 后端会自动先用 DeepSeek 优化图片提示词，不需要前端单独确认；该优化也会计费。
- 图片提示词优化的角色定位是“顶级平面设计师 / 艺术海报导演”：会先理解用户日常内容背后的情绪核心，再补全构图、色彩、文字、风格，目标是生成更像艺术海报、设计展视觉、时尚品牌海报的图，不是普通小红书封面或菜单广告。

请求字段：

| 字段 | 类型 | 必填 | 说明 |
|---|---:|---:|---|
| `request_id` | string | 否 | 幂等/追踪 ID |
| `prompt` | string | 是 | 用户原始生图需求，最长 2000 |
| `size` | string | 否 | 默认 `1024x1024`；可传 `1536x864`、`864x1536`、`auto` 等 |
| `quality` | string | 否 | `1K`、`2K`、`4K`、`low`、`medium`、`high`、`standard`、`hd` |

计费：

| quality | 文生图图片费用 |
|---|---:|
| 未传 / `1K` / `low` / `standard` | 5 荔枝 |
| `2K` / `medium` / `high` / `hd` | 8 荔枝 |
| `4K` | 15 荔枝 |

响应：

```json
{
  "image_url": "https://oss.example.com/posts/ai/xxx.png",
  "storage_key": "posts/ai/xxx.png",
  "optimized_prompt": "DeepSeek 自动优化后的实际生图提示词",
  "prompt_optimize_cost_lychee": 1,
  "image_cost_lychee": 8,
  "total_cost_lychee": 9,
  "remaining_lychee_count": 91,
  "message": "图片已生成。"
}
```

### 3.2 图生图 / 改图

```http
POST /api/posts/images/ai-edit
Content-Type: multipart/form-data
Authorization: Bearer <token>
```

使用场景：

- 用户上传 1 到 3 张参考图，让 AI 改风格、换背景、融合多图。
- 用户选择已有图片 URL，再通过提示词修改。
- 返回图片仍上传 OSS，可用于普通帖子或 HTML 网页素材。

表单字段：

| 字段 | 类型 | 必填 | 说明 |
|---|---:|---:|---|
| `request_id` | string | 否 | 幂等/追踪 ID |
| `prompt` | string | 是 | 用户原始改图需求 |
| `size` | string | 否 | 默认 `1024x1024` |
| `quality` | string | 否 | 同文生图 |
| `images` | file[] | 否 | 参考图文件，最多 3；新前端优先用这个字段 |
| `image` | file | 否 | 兼容旧单图字段 |
| `reference_image_urls` | string[] | 否 | 已有参考图 URL，最多 3 |
| `reference_image_url` | string | 否 | 兼容旧单 URL 字段 |

规则：

- `images`、`image`、`reference_image_urls`、`reference_image_url` 合计至少 1 张，最多 3 张。
- 后端调用上游时会用 multipart 字段 `image[]`。
- 提示词自动优化，前端不需要二次确认；图生图/改图会额外要求保留参考图主体、构图或用户指定保留的风格，只修改用户要求改变的部分。

计费：

| quality | 图生图/改图图片费用 |
|---|---:|
| 未传 / `1K` / `low` / `standard` | 8 荔枝 |
| `2K` / `medium` / `high` / `hd` | 12 荔枝 |
| `4K` | 20 荔枝 |

响应字段同文生图。

## 4. 站内通知

### 4.1 通知列表

```http
GET /api/notifications?page=0&size=20&unread_only=false
Authorization: Bearer <token>
```

使用场景：通知中心列表。

参数：

| 参数 | 必填 | 说明 |
|---|---:|---|
| `page` | 否 | 默认 0 |
| `size` | 否 | 默认 20 |
| `unread_only` | 否 | `true` 只看未读；默认 `false` |

通知类型：

| type | 场景 |
|---|---|
| `POST_LIKED` | 你的帖子被点赞 |
| `POST_COMMENTED` | 你的帖子被评论 |
| `COMMENT_LIKED` | 你的评论被点赞 |
| `COMMENT_REPLIED` | 你的评论被回复 |

响应 `items[]`：

```json
{
  "id": 1001,
  "type": "COMMENT_REPLIED",
  "post_id": 32,
  "comment_id": 88,
  "source_type": "COMMENT",
  "source_id": 88,
  "title": "有人回复了你的评论",
  "content": "点开查看回复内容",
  "read": false,
  "read_at": null,
  "created_at": "2026-05-26T09:20:00",
  "actor": {
    "id": 12,
    "nickname": "荔枝同学",
    "avatar_url": "https://..."
  }
}
```

前端跳转：

- 有 `post_id` 时跳帖子详情。
- 有 `comment_id` 时进入帖子详情后定位评论。

### 4.2 未读数

```http
GET /api/notifications/unread-count
Authorization: Bearer <token>
```

响应：

```json
{"count": 3}
```

### 4.3 单条已读

```http
POST /api/notifications/{notification_id}/read
Authorization: Bearer <token>
```

响应：

```json
{"message": "通知已读"}
```

### 4.4 全部已读

```http
POST /api/notifications/read-all
Authorization: Bearer <token>
```

响应：

```json
{"message": "全部通知已读"}
```

## 5. 平台网页库

### 5.1 查询平台库

```http
GET /api/web-project-libraries
```

使用场景：

- 前端展示“推荐可用库”。
- AI 提示词或编辑器工具栏可提示用户：GSAP、Three.js、Swiper 等库可用。

响应：

```json
[
  {
    "name": "gsap",
    "version": "3.13.0",
    "type": "js",
    "public_path": "/web-libs/gsap/3.13.0/gsap.min.js",
    "global_name": "gsap",
    "allowed_aliases": [
      "https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js"
    ],
    "enabled": true
  }
]
```

说明：

- 用户网页仍可以使用任意显式 `https://` 第三方 JS/CSS。
- 平台库的价值是固定版本、加载稳定、可被后端自动从已知 CDN 重写到 `/web-libs/...`。

## 6. HTML 帖子详情和正式渲染

### 6.1 帖子详情新增字段

```http
GET /api/posts/{post_id}
```

HTML 帖子详情会返回和网页项目有关的字段，前端应优先用 iframe 渲染：

| 字段 | 类型 | 说明 |
|---|---:|---|
| `content_type` | enum | `TEXT` 或 `HTML` |
| `project_files` | array/null | HTML 项目的三文件数据 |
| `web_project_render_url` | string/null | 审核通过且可公开展示时返回，前端 iframe 使用 |
| `external_scripts` | string[] | 第三方 JS |
| `external_stylesheets` | string[] | 第三方 CSS |
| `external_assets` | string[] | 外部图片/字体/媒体资源 |

### 6.2 正式帖子渲染

```http
GET /api/posts/{post_id}/render
```

使用场景：帖子详情页 iframe 的 `src`。

规则：

- 只有 `APPROVED` 且未删除的 HTML 帖子能渲染。
- 待审核、驳回、删除帖子不公开完整运行入口。
- 响应是 `text/html`，并带后端 CSP。

## 7. 常见错误码

| code | 场景 | 前端处理建议 |
|---|---|---|
| `UNAUTHORIZED` | 未登录或 token 无效 | 跳登录 |
| `HTML_DRAFT_SESSION_NOT_FOUND` | 草稿不存在或不属于当前用户 | 回到草稿列表 |
| `WEB_DRAFT_EXISTING_REQUIRED` | `IMPROVE` 缺少已有会话/文件 | 提示用户先生成、导入或选择模板 |
| `HTML_DRAFT_IMAGE_URL_INVALID` | `image_urls` 不合法 | 只允许 `https://`、`/api/media/...`、`/media/...` |
| `WEB_DRAFT_INDEX_REQUIRED` | 上传/生成文件缺少 `index.html` | 提示项目必须包含入口文件 |
| `AI_PROJECT_THREE_FILES_REQUIRED` | AI 没返回固定三文件 | 提示重试 |
| `AI_PROJECT_REPAIR_UNAVAILABLE` | AI 自动修复失败 | 提示重试或简化需求 |
| `WEB_PROJECT_EXTERNAL_JS_FORBIDDEN` | JS 外链协议不合法 | 改成显式 `https://` |
| `WEB_PROJECT_EXTERNAL_CSS_FORBIDDEN` | CSS 外链协议不合法 | 改成显式 `https://` |
| `WEB_PROJECT_EXTERNAL_RESOURCE_FORBIDDEN` | 图片/字体/媒体协议不合法 | 改成显式 `https://` 或平台本地资源 |
| `WEB_PROJECT_FORBIDDEN_ELEMENT` | 使用了禁止标签 | 去掉 `iframe/form/input/object/embed/textarea/select` |
| `WEB_PROJECT_CSS_IMPORT_FORBIDDEN` | CSS 使用了 `@import` | 改成 `<link rel="stylesheet">` 或复制到本地 CSS |
| `AI_IMAGE_DISABLED` | AI 图片服务未配置 | 前端提示服务暂不可用 |
| `AI_IMAGE_REFERENCE_REQUIRED` | 图生图缺少参考图 | 提示上传或选择至少一张参考图 |
| `LYCHEE_INSUFFICIENT` | 荔枝不足 | 引导获取荔枝 |
| `NOTIFICATION_NOT_FOUND` | 通知不存在或不属于当前用户 | 刷新通知列表 |
