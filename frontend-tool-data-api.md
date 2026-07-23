# 平台托管数据库能力前端接入文档

本文档给前端接入 AI_TOOL 网页作品的“平台托管数据库”能力使用。这个能力不是给创作者真实数据库连接，而是平台后端封装出一层安全 CRUD 服务，让静态网页也能保存和读取数据。

第一版只支持 `AI_TOOL` 网页作品，不支持 `AI_SKILL`。

## 1. 接入目标

前端需要完成两件事：

1. iframe 继续渲染 AI_TOOL 作品页面。
2. 父页面监听 iframe 发出的 `lychee_db_runtime_request`，校验来源后，用主站登录态转发到后端，再把结果回给 iframe。

iframe 内的作品代码只调用：

```js
window.lychee.db.table("tasks").create(...)
window.lychee.db.table("tasks").list(...)
window.lychee.db.table("tasks").update(...)
window.lychee.db.table("tasks").delete(...)
window.lychee.db.table("profile").getMine()
window.lychee.db.table("profile").upsertMine(...)
```

iframe 内不要直接 `fetch` 后端数据接口，不要拿 JWT，不要自建账号密码登录系统。

## 2. 运行模式

### 2.1 发布态

用户访问已经发布的 AI 工具作品。

- iframe src：使用后端返回的 `render_url`，通常是 `https://{toolId}.apps.aha-idea.com/`
- 父页面当前上下文必须知道 `toolId`
- 父页面转发到：

```http
/api/ai-tools/{toolId}/data/...
```

### 2.2 预览态

用户在 AI 工作台里预览尚未发布的作品。

- iframe src：工作台预览 URL
- 父页面当前上下文必须知道 `workspaceId`
- 父页面转发到：

```http
/api/ai-workspaces/{workspaceId}/data/...
```

预览数据和正式发布数据隔离。发布时只同步 schema，不复制预览记录。

## 3. iframe sandbox

AI_TOOL 新运行域建议保留 `allow-same-origin`，让作品可使用 `localStorage` / `IndexedDB`：

```tsx
<iframe
  ref={iframeRef}
  src={renderUrl}
  sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals allow-pointer-lock allow-orientation-lock allow-presentation"
/>
```

只对 `*.apps.aha-idea.com` 这种独立运行域放开 `allow-same-origin`。普通 HTML 帖、`srcdoc`、旧主站 render 不要因此放宽。

## 4. 父页面 postMessage 转发

iframe 会发出：

```ts
type DbRuntimeRequest = {
  type: "lychee_db_runtime_request";
  requestId: string;
  action: "create" | "list" | "update" | "delete" | "getMine" | "upsertMine";
  tableKey: string;
  payload?: any;
};
```

父页面必须回包：

```ts
type DbRuntimeResponse =
  | {
      type: "lychee_db_runtime_response";
      requestId: string;
      ok: true;
      result: any;
    }
  | {
      type: "lychee_db_runtime_response";
      requestId: string;
      ok: false;
      code?: string;
      message: string;
    };
```

## 5. 安全校验

父页面监听消息时必须做这些校验：

```ts
if (event.source !== iframeRef.current?.contentWindow) return;
if (event.origin !== new URL(renderUrl).origin) return;
if (event.data?.type !== "lychee_db_runtime_request") return;
```

重要规则：

- 后端请求里的 `toolId/workspaceId` 使用父页面当前页面上下文，不信任 iframe 消息里传来的作品 ID。
- iframe 不允许拿 JWT。
- iframe 代码不要直接请求 `/api/ai-tools/**/data/**`。
- 父页面用主站已有请求封装发送接口，自动带登录态。
- 用户未登录时，写操作和 `PRIVATE` 数据会由后端返回 401。

## 6. 前端 Adapter 示例

下面示例可以封装成 `useLycheeDbBridge`。

```ts
type DataRuntimeMode =
  | { kind: "tool"; toolId: string }
  | { kind: "workspace"; workspaceId: string };

type RequestClient = {
  get<T>(url: string): Promise<T>;
  post<T>(url: string, body?: unknown): Promise<T>;
  patch<T>(url: string, body?: unknown): Promise<T>;
  put<T>(url: string, body?: unknown): Promise<T>;
  delete<T>(url: string): Promise<T>;
};

export function bindLycheeDbBridge(params: {
  iframe: HTMLIFrameElement;
  renderUrl: string;
  mode: DataRuntimeMode;
  client: RequestClient;
}) {
  const { iframe, renderUrl, mode, client } = params;
  const targetOrigin = new URL(renderUrl).origin;

  const buildBase = (tableKey: string) => {
    const encodedTableKey = encodeURIComponent(tableKey);
    if (mode.kind === "tool") {
      return `/api/ai-tools/${encodeURIComponent(mode.toolId)}/data/tables/${encodedTableKey}`;
    }
    return `/api/ai-workspaces/${encodeURIComponent(mode.workspaceId)}/data/tables/${encodedTableKey}`;
  };

  const sendResponse = (message: any) => {
    iframe.contentWindow?.postMessage(message, targetOrigin);
  };

  const handler = async (event: MessageEvent) => {
    if (event.source !== iframe.contentWindow) return;
    if (event.origin !== targetOrigin) return;

    const message = event.data;
    if (!message || message.type !== "lychee_db_runtime_request") return;

    const { requestId, action, tableKey, payload = {} } = message;

    try {
      if (!requestId || !tableKey) {
        throw { code: "BAD_REQUEST", message: "数据请求参数缺失" };
      }

      const base = buildBase(tableKey);
      let result: unknown;

      switch (action) {
        case "create":
          result = await client.post(`${base}/records`, { data: payload.data });
          break;
        case "list":
          result = await client.post(`${base}/records/query`, {
            where: payload.where,
            orderBy: payload.orderBy,
            page: payload.page,
            size: payload.size,
          });
          break;
        case "update":
          result = await client.patch(`${base}/records/${encodeURIComponent(payload.recordId)}`, {
            data: payload.data,
          });
          break;
        case "delete":
          result = await client.delete(`${base}/records/${encodeURIComponent(payload.recordId)}`);
          break;
        case "getMine":
          result = await client.get(`${base}/mine`);
          break;
        case "upsertMine":
          result = await client.put(`${base}/mine`, {
            data: payload.data,
            where: payload.where,
          });
          break;
        default:
          throw { code: "ACTION_NOT_SUPPORTED", message: "不支持的数据操作" };
      }

      sendResponse({
        type: "lychee_db_runtime_response",
        requestId,
        ok: true,
        result,
      });
    } catch (error: any) {
      sendResponse({
        type: "lychee_db_runtime_response",
        requestId,
        ok: false,
        code: error?.code || error?.response?.data?.code || "TOOL_DATA_REQUEST_FAILED",
        message: error?.message || error?.response?.data?.message || "平台数据请求失败",
      });
    }
  };

  window.addEventListener("message", handler);
  return () => window.removeEventListener("message", handler);
}
```

React 使用示例：

```tsx
useEffect(() => {
  const iframe = iframeRef.current;
  if (!iframe || !renderUrl || !toolId) return;

  return bindLycheeDbBridge({
    iframe,
    renderUrl,
    mode: { kind: "tool", toolId },
    client: apiClient,
  });
}, [renderUrl, toolId]);
```

## 7. iframe 内作品调用示例

这些代码由创作者/Codex 生成在作品页面里，前端宿主不需要手写。

### 7.1 创建记录

```js
const tasks = window.lychee.db.table("tasks");

const created = await tasks.create({
  title: "完成商业闭环验证",
  done: false,
  priority: "HIGH",
  dueAt: new Date().toISOString(),
  notes: { source: "user_input" }
});
```

### 7.2 查询列表

```js
const page = await tasks.list({
  where: { done: false },
  orderBy: "dueAt",
  page: 0,
  size: 20
});

console.log(page.items);
```

范围查询只支持 `indexed=true` 字段：

```js
const page = await tasks.list({
  where: {
    score: { gte: 100 }
  },
  orderBy: "-score",
  page: 0,
  size: 20
});
```

### 7.3 更新记录

```js
await tasks.update(created.id, {
  done: true
});
```

### 7.4 删除记录

```js
await tasks.delete(created.id);
```

### 7.5 当前用户私有数据

```js
await window.lychee.db.table("profile").upsertMine({
  nickname: "Aha 用户",
  preferences: { theme: "dark" }
});

const profile = await window.lychee.db.table("profile").getMine();
```

## 8. 后端接口总览

### 8.1 发布态 schema

```http
GET /api/ai-tools/{toolId}/data/schema
```

未登录用户可请求公开作品的 schema；私有作品仍受作品可见性限制。

响应：

```json
{
  "baseId": 12,
  "scope": "TOOL",
  "workspaceId": "workspace_public_id",
  "toolId": "tool_public_id",
  "status": "ACTIVE",
  "tables": [
    {
      "id": 101,
      "key": "tasks",
      "name": "任务清单",
      "access": "PRIVATE",
      "uniqueBy": ["ownerUserId", "title"],
      "status": "ACTIVE",
      "recordCount": 8,
      "fields": [
        {
          "id": 1001,
          "key": "title",
          "name": "标题",
          "type": "text",
          "required": true,
          "indexed": false,
          "maxLength": 80,
          "defaultValue": null,
          "options": [],
          "status": "ACTIVE"
        }
      ]
    }
  ]
}
```

### 8.2 发布态记录接口

#### 查询列表

```http
GET /api/ai-tools/{toolId}/data/tables/{tableKey}/records?orderBy=-score&page=0&size=20
```

适合无筛选的分页查询。

```http
POST /api/ai-tools/{toolId}/data/tables/{tableKey}/records/query
Content-Type: application/json
```

请求：

```json
{
  "where": {
    "done": false,
    "score": { "gte": 100 }
  },
  "orderBy": "-score",
  "page": 0,
  "size": 20
}
```

响应：

```json
{
  "items": [
    {
      "id": 2001,
      "recordId": "7d0bb875-a5b7-4b7f-a2de-ecfa60a0af20",
      "ownerUserId": 10086,
      "data": {
        "nickname": "Aha 用户",
        "score": 1200
      },
      "createdAt": "2026-07-07T21:00:00",
      "updatedAt": "2026-07-07T21:05:00"
    }
  ],
  "page": 0,
  "size": 20,
  "totalElements": 1,
  "totalPages": 1,
  "hasNext": false
}
```

#### 创建记录

```http
POST /api/ai-tools/{toolId}/data/tables/{tableKey}/records
Content-Type: application/json
```

请求：

```json
{
  "data": {
    "title": "完成商业闭环验证",
    "done": false,
    "priority": "HIGH"
  }
}
```

响应：`RecordResponse`

#### 更新记录

```http
PATCH /api/ai-tools/{toolId}/data/tables/{tableKey}/records/{recordId}
Content-Type: application/json
```

注意：这里的 `{recordId}` 是返回里的数字 `id`，不是 UUID 字段 `recordId`。

请求：

```json
{
  "data": {
    "done": true
  }
}
```

响应：`RecordResponse`

#### 删除记录

```http
DELETE /api/ai-tools/{toolId}/data/tables/{tableKey}/records/{recordId}
```

响应：

```json
{
  "message": "记录已删除"
}
```

#### 获取当前用户记录

```http
GET /api/ai-tools/{toolId}/data/tables/{tableKey}/mine
```

响应：`RecordResponse` 或 `null`

#### 保存当前用户记录

```http
PUT /api/ai-tools/{toolId}/data/tables/{tableKey}/mine
Content-Type: application/json
```

请求：

```json
{
  "where": {
    "slot": "default"
  },
  "data": {
    "slot": "default",
    "level": 8,
    "state": {
      "hp": 80
    }
  }
}
```

响应：`RecordResponse`

## 9. 预览态接口

预览态与发布态字段完全一致，只是路径从 `/api/ai-tools/{toolId}` 换成 `/api/ai-workspaces/{workspaceId}`。

```http
GET /api/ai-workspaces/{workspaceId}/data/schema
POST /api/ai-workspaces/{workspaceId}/data/tables
PATCH /api/ai-workspaces/{workspaceId}/data/tables/{tableKey}
DELETE /api/ai-workspaces/{workspaceId}/data/tables/{tableKey}

GET /api/ai-workspaces/{workspaceId}/data/tables/{tableKey}/records
POST /api/ai-workspaces/{workspaceId}/data/tables/{tableKey}/records/query
POST /api/ai-workspaces/{workspaceId}/data/tables/{tableKey}/records
PATCH /api/ai-workspaces/{workspaceId}/data/tables/{tableKey}/records/{recordId}
DELETE /api/ai-workspaces/{workspaceId}/data/tables/{tableKey}/records/{recordId}
GET /api/ai-workspaces/{workspaceId}/data/tables/{tableKey}/mine
PUT /api/ai-workspaces/{workspaceId}/data/tables/{tableKey}/mine
```

这些接口要求登录，并且必须是工作区作者。

## 10. Codex CLI 建表接口

这部分主要给工作台里的 Codex 使用，普通前端页面不直接调用。

查看 schema：

```bash
lychee-db schema
```

创建表：

```bash
lychee-db table create --json '{
  "key":"tasks",
  "name":"任务清单",
  "access":"PRIVATE",
  "uniqueBy":["ownerUserId","title"],
  "fields":[
    {"key":"title","name":"标题","type":"text","required":true,"maxLength":80},
    {"key":"done","name":"是否完成","type":"boolean","defaultValue":false},
    {"key":"priority","name":"优先级","type":"select","options":["LOW","MEDIUM","HIGH"]},
    {"key":"dueAt","name":"截止时间","type":"datetime","indexed":true},
    {"key":"notes","name":"备注","type":"json"}
  ]
}'
```

更新表：

```bash
lychee-db table update tasks --json '{
  "fields":[
    {"key":"title","type":"text","required":true,"maxLength":80},
    {"key":"done","type":"boolean","defaultValue":false},
    {"key":"priority","type":"select","options":["LOW","MEDIUM","HIGH"]},
    {"key":"dueAt","type":"datetime","indexed":true},
    {"key":"notes","type":"json"},
    {"key":"tag","type":"text","maxLength":32}
  ]
}'
```

`fields` 是完整字段快照。新增字段会启用，省略已有字段会软删除；字段类型不能变更。

删除表：

```bash
lychee-db table delete tasks
```

## 11. 数据表 schema 参数

创建表请求：

```ts
type TableRequest = {
  key: string;
  name?: string;
  access: "PRIVATE" | "PUBLIC_READ_USER_WRITE" | "CREATOR_MANAGED";
  uniqueBy?: string[];
  fields: FieldRequest[];
};

type FieldRequest = {
  key: string;
  name?: string;
  type: "text" | "number" | "integer" | "boolean" | "datetime" | "select" | "json";
  required?: boolean;
  indexed?: boolean;
  maxLength?: number;
  defaultValue?: any;
  options?: string[];
};
```

字段说明：

- `key`：小写字母、数字、下划线，最长 32，必须以小写字母开头。
- `access=PRIVATE`：当前登录用户只能读写自己的数据，适合个人配置、存档、历史记录。
- `access=PUBLIC_READ_USER_WRITE`：公开分页读，登录用户只能写自己的数据，适合排行榜、投稿墙。
- `access=CREATOR_MANAGED`：创作者可写，普通用户只读。
- `uniqueBy`：用于 upsert 去重，支持字段 key，也支持 `ownerUserId`。
- `indexed=true`：字段可用于排序和范围查询。
- `select` 字段必须提供 `options`。

限制：

- 每个作品默认最多 10 张表。
- 每表最多 30 个字段。
- 单条记录最大 16KB。
- 单页最多 100 条。
- 第一版不支持 SQL、关联查询、全文搜索。

## 12. 错误码

常见错误：

| HTTP | code | 含义 |
| --- | --- | --- |
| 401 | `TOOL_DATA_LOGIN_REQUIRED` | 未登录，不能读写个人/私有数据 |
| 403 | `TOOL_DATA_DISABLED` | 该作品数据能力被禁用 |
| 403 | `TOOL_DATA_WRITE_DENIED` | 当前用户无权写入该表 |
| 403 | `TOOL_DATA_RECORD_DENIED` | 不能修改其他用户记录 |
| 404 | `TOOL_DATA_TABLE_NOT_FOUND` | 数据表不存在或已删除 |
| 404 | `TOOL_DATA_RECORD_NOT_FOUND` | 记录不存在 |
| 409 | `TOOL_DATA_TABLE_EXISTS` | 表 key 已存在 |
| 409 | `TOOL_DATA_FIELD_TYPE_IMMUTABLE` | 字段类型不能修改 |
| 413 | `TOOL_DATA_TOO_MANY_TABLES` | 表数量超过限制 |
| 413 | `TOOL_DATA_TOO_MANY_FIELDS` | 字段数量超过限制 |
| 413 | `TOOL_DATA_RECORD_TOO_LARGE` | 单条记录过大 |
| 400 | `TOOL_DATA_FIELD_NOT_DECLARED` | 写入了 schema 未声明字段 |
| 400 | `TOOL_DATA_FIELD_TYPE_INVALID` | 字段类型不匹配 |
| 400 | `TOOL_DATA_ORDER_FIELD_NOT_INDEXED` | 排序字段不是 indexed |
| 400 | `TOOL_DATA_WHERE_FIELD_NOT_INDEXED` | 范围查询字段不是 indexed |

## 13. 前端验收清单

- AI_TOOL iframe 可以正常打开。
- 父页面只接受当前 iframe 的消息：`event.source === iframe.contentWindow`。
- 父页面只接受当前 renderUrl origin 的消息：`event.origin === new URL(renderUrl).origin`。
- iframe 消息里即使伪造 `toolId/workspaceId`，父页面也不会使用。
- 发布态使用 `/api/ai-tools/{toolId}/data/**`。
- 预览态使用 `/api/ai-workspaces/{workspaceId}/data/**`。
- 未登录用户调用写操作时，前端能展示登录提示。
- `PRIVATE` 表 A 用户不能看到 B 用户数据。
- `PUBLIC_READ_USER_WRITE` 表可以公开分页读，但只能改自己的记录。
- 老作品没有数据 schema 时，不影响渲染和 AI 能力。
