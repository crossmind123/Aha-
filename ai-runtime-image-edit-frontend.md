# 网页内置 AI 图生图 / 改图前端配置说明

本文只说明发布作品和工作台预览中的 `window.lychee.ai` 图生图/改图接入。它和文生图共用 `image` capability，不需要新增 capability。

## 1. 作者配置

工作区启用应用内 AI 能力后，项目里应存在 `aha-ai.json`。图生图/改图 agent 示例：

```json
{
  "name": "AI 海报助手",
  "defaultAgentId": "poster_image",
  "agents": [
    {
      "id": "poster_image",
      "name": "海报改图助手",
      "capabilities": ["image"],
      "imageStylePrompt": "赛博、明亮、精致、适合网页展示",
      "modelTier": "MEDIUM"
    }
  ]
}
```

创作者可以让工作台 AI 自动创建或修改这个文件。前端创建工作区时如果用户勾选“启用 AI 能力”，继续按已有创建接口传 `ai_enabled=true` 和可选 `ai_runtime`。

## 2. iframe 内作品代码

文生图：

```js
const result = await window.lychee.ai.image("生成一张赛博风背景图", {
  agentId: "poster_image",
  size: "1024x1024",
  quality: "1K"
});
imageEl.src = result.imageUrl || result.image_url;
```

图生图 / 改图：

```js
const file = fileInput.files[0];
const result = await window.lychee.ai.image("把这张图改成赛博海报风", {
  agentId: "poster_image",
  images: [file],
  size: "1024x1024",
  quality: "1K"
});
imageEl.src = result.imageUrl || result.image_url;
```

也可以用别名：

```js
await window.lychee.ai.editImage("把这张图改成油画风", {
  agentId: "poster_image",
  images: [file]
});

await window.lychee.ai.agent("poster_image").editImage("改成像素风", {
  images: [file]
});
```

注意：

- `images` 只能放浏览器本地 `File` 对象，最多 3 张。
- 不支持参考图 URL。
- iframe 内不要直接请求后端 `/runtime/**`，只调用 `window.lychee.ai`。
- 调用前可以用 `window.lychee.ai.available("image", { agentId: "poster_image" })` 判断能力是否可用。

## 3. 宿主前端转发规则

宿主前端监听 iframe 的 `lychee_ai_runtime_request`。

- `capability === "chat"`：转发到 chat runtime。
- `capability === "image"` 且没有 `payload.images`：转发到文生图 JSON 接口。
- `capability === "image"` 且 `payload.images.length > 0`：转发到改图 multipart 接口。

工作台预览：

```http
POST /api/ai-workspaces/{workspaceId}/runtime/images/generate
POST /api/ai-workspaces/{workspaceId}/runtime/images/edit
```

发布后作品：

```http
POST /api/ai-tools/{toolId}/runtime/images/generate
POST /api/ai-tools/{toolId}/runtime/images/edit
```

改图接口必须使用 `multipart/form-data`，不要手动设置 `Content-Type: application/json`。

```ts
function buildImageEditForm(requestId: string, payload: any) {
  const form = new FormData();
  if (requestId) form.append("request_id", requestId);
  if (payload.agentId || payload.agent_id) form.append("agent_id", payload.agentId || payload.agent_id);
  form.append("prompt", payload.prompt || "");
  if (payload.size) form.append("size", payload.size);
  if (payload.quality) form.append("quality", payload.quality);
  (payload.images || []).slice(0, 3).forEach((file: File) => {
    form.append("images", file);
  });
  return form;
}
```

## 4. 扣费对象

| 场景 | 转发接口 | 扣费对象 |
| --- | --- | --- |
| 工作台预览 | `/api/ai-workspaces/{workspaceId}/runtime/**` | 创作者 |
| 发布后作品 | `/api/ai-tools/{toolId}/runtime/**` | 访问作品的登录用户 |

## 5. 常见错误处理

| code | 建议提示 |
| --- | --- |
| `AI_WORKSPACE_RUNTIME_IMAGE_DISABLED` | 这个工作区没有启用 AI 图片能力 |
| `AI_TOOL_RUNTIME_IMAGE_DISABLED` | 这个作品没有启用 AI 图片能力 |
| `AI_WORKSPACE_RUNTIME_AGENT_NOT_FOUND` / `AI_TOOL_RUNTIME_AGENT_NOT_FOUND` | 指定的 AI 助手不存在 |
| `AI_IMAGE_REFERENCE_REQUIRED` | 请先选择 1 张参考图 |
| `AI_IMAGE_REFERENCE_TOO_MANY` | 参考图最多 3 张 |
| `LYCHEE_INSUFFICIENT` | 荔枝余额不足 |
| `UNAUTHORIZED` | 请先登录后再使用 AI |

## 6. 安全约束

- iframe 只能拿到 `window.lychee.ai`，拿不到真实模型名、API key、系统提示词。
- 作者的 `imageStylePrompt` 保存在发布版本配置里，由后端拼入 prompt。
- 参考图只接受用户本地上传文件，不允许静态作品把外部 URL 交给后端改图。
- 发布后作品调用 AI 时，主站前端必须用当前页面上下文确定 `toolId`，不要信任 iframe 消息里传来的 `toolId`。

