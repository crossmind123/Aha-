# AI 工作台预览 Runtime 前端适配说明

更新时间：2026-06-28

## 1. 目标

工作台预览 iframe 现在也可以测试发布后网页里的 AI 能力。

用户在工作区里让 AI 做一个“内置 AI 对话/生图能力”的网页后，Codex 会生成页面代码和 `lychee-ai.json`。后端预览 HTML 时会读取该配置，并在 iframe 内注入：

```ts
window.lychee.ai.chat(...)
window.lychee.ai.image(...)
```

前端编辑页需要做一件事：监听 iframe 发出的 `postMessage`，用当前登录态调用工作区 runtime 接口，再把结果回传给 iframe。

## 2. 用户完整流程

### 创作阶段

1. 用户进入 AI 工作台，创建工作区。
2. 用户输入自然语言需求，例如：
   - “做一个 AI 算命网页”
   - “做一个可以生成头像的插画助手”
   - “把这个项目的系统提示词改成温柔一点”
3. Codex 生成或修改：
   - 页面文件，例如 `index.html`、`styles.css`、`script.js`
   - AI 能力配置文件 `lychee-ai.json`
4. 用户在工作台预览区点击网页里的 AI 按钮。
5. iframe 内页面调用 `window.lychee.ai.chat()` 或 `window.lychee.ai.image()`。
6. 工作台宿主前端收到消息，调用工作区 runtime 接口。
7. 后端读取当前工作区的 `lychee-ai.json`，调用 AI，并扣创作者自己的荔枝。
8. 前端把结果回传给 iframe，用户在发布前看到真实 AI 效果。

### 发布阶段

1. 用户点击发布。
2. 后端读取同一个 `lychee-ai.json`，保存到发布版本的 `runtime_config`。
3. 发布后的帖子详情页继续注入 `window.lychee.ai`。
4. 其他用户访问作品并使用 AI 功能时，扣访问者自己的荔枝。

## 3. `lychee-ai.json`

普通用户不需要手写这个文件，应该由 Codex 自动生成和维护。

示例：

```json
{
  "name": "星语签",
  "capabilities": ["chat", "image"],
  "systemPrompt": "你是一个娱乐向校园占卜助手，用中文回答，温柔、具体、有神秘感，但不要声称真实预测未来。",
  "modelTier": "MEDIUM",
  "imageStylePrompt": "梦幻、柔和、校园、精致插画风"
}
```

字段说明：

| 字段 | 说明 |
| --- | --- |
| `name` | AI 功能名称，用于展示 |
| `capabilities` | 支持 `chat`、`image` |
| `systemPrompt` | 对话系统提示词；启用 `chat` 时必须非空 |
| `modelTier` | `FAST`、`MEDIUM`、`HIGH`、`ULTRA` |
| `imageStylePrompt` | 生图固定风格提示 |

注意：

- `lychee-ai.json` 是平台配置文件，不会发布到 OSS。
- iframe 内不要 `fetch("lychee-ai.json")`。
- 作者系统提示词不会暴露给访问者页面代码。

## 4. iframe 内页面如何调用

Codex 生成的网页代码应这样写：

```ts
async function askAi(prompt: string) {
  if (!window.lychee?.ai?.available("chat")) {
    return "AI 暂不可用，可以显示本地兜底内容。";
  }
  const result = await window.lychee.ai.chat(prompt);
  return result.text;
}
```

生图：

```ts
async function makeImage(prompt: string) {
  if (!window.lychee?.ai?.available("image")) {
    throw new Error("AI 生图暂不可用");
  }
  const result = await window.lychee.ai.image(prompt, {
    size: "1024x1024",
    quality: "1K"
  });
  return result.imageUrl || result.image_url;
}
```

iframe 页面不需要知道 JWT、接口地址、真实模型名，也不要直接请求 `/api/ai-workspaces/**/runtime/**`。

## 5. 工作台前端需要监听的消息

iframe 会向父页面发送：

```ts
type RuntimeRequestMessage = {
  type: "lychee_ai_runtime_request";
  requestId: string;
  workspaceId?: string;
  capability: "chat" | "image";
  payload: Record<string, unknown>;
};
```

前端必须校验：

- `event.source === 当前预览 iframe.contentWindow`
- 当前页面路由里的 `workspaceId` 与正在编辑的工作区一致
- 不要信任 iframe 消息里的 `workspaceId`
- `capability` 只能是 `chat` 或 `image`

## 6. 工作台宿主转发代码示例

```ts
type RuntimeResponseMessage = {
  type: "lychee_ai_runtime_response";
  requestId: string;
  ok: boolean;
  result?: unknown;
  message?: string;
};

function setupWorkspacePreviewRuntimeBridge(params: {
  iframe: HTMLIFrameElement;
  workspaceId: string;
  api: {
    post<T = unknown>(url: string, body: unknown): Promise<T>;
  };
  onBalanceUpdate?: (remainingLycheeCount: number) => void;
}) {
  const { iframe, workspaceId, api, onBalanceUpdate } = params;

  async function handleMessage(event: MessageEvent) {
    if (event.source !== iframe.contentWindow) return;

    const data = event.data;
    if (!data || data.type !== "lychee_ai_runtime_request") return;
    if (data.capability !== "chat" && data.capability !== "image") return;
    if (!data.requestId) return;

    const endpoint =
      data.capability === "image"
        ? `/api/ai-workspaces/${workspaceId}/runtime/images/generate`
        : `/api/ai-workspaces/${workspaceId}/runtime/chat`;

    try {
      const result: any = await api.post(endpoint, data.payload || {});

      const remaining = result?.remainingLycheeCount ?? result?.remaining_lychee_count;
      if (typeof remaining === "number") {
        onBalanceUpdate?.(remaining);
      }

      iframe.contentWindow?.postMessage(
        {
          type: "lychee_ai_runtime_response",
          requestId: data.requestId,
          ok: true,
          result
        } satisfies RuntimeResponseMessage,
        "*"
      );
    } catch (error) {
      iframe.contentWindow?.postMessage(
        {
          type: "lychee_ai_runtime_response",
          requestId: data.requestId,
          ok: false,
          message: normalizeRuntimeError(error)
        } satisfies RuntimeResponseMessage,
        "*"
      );
    }
  }

  window.addEventListener("message", handleMessage);
  return () => window.removeEventListener("message", handleMessage);
}
```

`normalizeRuntimeError` 建议：

```ts
function normalizeRuntimeError(error: any) {
  const code = error?.response?.data?.code;
  const message = error?.response?.data?.message;

  if (code === "UNAUTHORIZED") return "请先登录后再使用 AI。";
  if (code === "LYCHEE_INSUFFICIENT") return "荔枝余额不足，请充值后再试。";
  if (code === "AI_WORKSPACE_RUNTIME_CHAT_DISABLED") return "这个工作区没有启用 AI 对话能力。";
  if (code === "AI_WORKSPACE_RUNTIME_IMAGE_DISABLED") return "这个工作区没有启用 AI 生图能力。";
  if (message) return message;
  return "AI 请求失败，请稍后重试。";
}
```

## 7. 后端接口

### AI 对话

```http
POST /api/ai-workspaces/{workspaceId}/runtime/chat
Authorization: Bearer <jwt>
Content-Type: application/json
```

请求：

```json
{
  "request_id": "runtime-req-1",
  "prompt": "帮我抽一张今日签"
}
```

也支持简化消息数组：

```json
{
  "request_id": "runtime-req-2",
  "messages": [
    { "role": "user", "content": "我今天适合做什么？" }
  ]
}
```

响应：

```json
{
  "text": "今天适合先整理思路，再做一个小决定。",
  "chargedLychee": 1,
  "remainingLycheeCount": 499,
  "modelTier": "MEDIUM",
  "modelLabel": "中"
}
```

### AI 生图

```http
POST /api/ai-workspaces/{workspaceId}/runtime/images/generate
Authorization: Bearer <jwt>
Content-Type: application/json
```

请求：

```json
{
  "request_id": "runtime-img-1",
  "prompt": "一张梦幻塔罗牌面",
  "size": "1024x1024",
  "quality": "1K"
}
```

响应：

```json
{
  "imageUrl": "https://assets.lychee-memoir.cn/...",
  "storageKey": "post-images/...",
  "chargedLychee": 7,
  "remainingLycheeCount": 492
}
```

## 8. 和发布后作品的区别

| 场景 | iframe 调用 | 宿主转发接口 | 扣费对象 |
| --- | --- | --- | --- |
| 工作台预览 | `window.lychee.ai.chat/image` | `/api/ai-workspaces/{workspaceId}/runtime/**` | 创作者 |
| 发布后作品 | `window.lychee.ai.chat/image` | `/api/ai-tools/{toolId}/runtime/**` | 访问者 |

iframe 内代码完全一致，区别只在宿主前端根据页面上下文转发到不同接口。

## 9. 前端展示建议

- 工作台预览区可以在 AI 请求中显示“AI 正在处理...”。
- 请求结束后用响应里的 `remainingLycheeCount` 更新顶部荔枝余额。
- 401 时提示登录。
- 402 时提示充值。
- runtime disabled 时提示用户让工作区 AI 补齐 `lychee-ai.json`，例如：“请对 AI 助手说：帮我启用这个网页的 AI 对话能力，并设置提示词为……”
- 不要在前端展示真实模型名；只展示 `modelLabel`。

## 10. 验收用例

1. 工作区有有效 `lychee-ai.json`，预览页里 `window.lychee.ai.available("chat")` 为 true。
2. 在预览页点击 AI 对话按钮，能收到回复并更新余额。
3. 修改 `lychee-ai.json.systemPrompt` 后刷新预览，新提示词生效。
4. 工作区无 `lychee-ai.json` 时，普通静态预览正常，不注入 AI 能力。
5. 非工作区 owner 调用 runtime 接口返回无权访问。
6. 发布后作品继续走 `/api/ai-tools/{toolId}/runtime/**`，不受工作台预览逻辑影响。

