# 普通图文帖草稿与 AI 图片任务接入说明

本文档按后端提供的 `D:\OneDrive\桌面\frontend-post-draft-ai-image.md` 整理。适用范围只有普通图文碎碎念，不适用于 HTML 网页编辑器。HTML 网页编辑仍走现有 HTML draft session/revision。

## 目标

普通图文发帖页支持自动恢复草稿。用户写帖子时触发 AI 文生图或图生图，即使离开页面，后端也会保留当前文字、地点、分类和已有图片。AI 图片生成完成后，后端会自动把图片追加到该用户当前草稿里。

## 草稿接口

每个用户只有一个当前普通图文草稿，没有草稿列表。

### 获取当前草稿

```http
GET /api/posts/draft
Authorization: Bearer <token>
```

用于进入普通发帖页时恢复编辑器状态。

有草稿响应：

```json
{
  "draft_id": "4ef5b6b74a5d4a8e9c2c39b94f5f5272",
  "title": "今天在荔园湖边散步",
  "body": "傍晚风很舒服，湖边很多人在拍照。",
  "campus_id": "szu",
  "place_id": "place-id",
  "category": "OTHER",
  "content_type": "TEXT",
  "image_urls": ["https://assets.lychee-memoir.cn/posts/old.jpg"],
  "pending_image_job_ids": ["6eab8149-6e8b-4796-9597-44c078dec714"],
  "updated_at": "2026-06-14T00:20:00"
}
```

没有草稿响应：

```json
{
  "draft_id": null,
  "title": null,
  "body": null,
  "campus_id": null,
  "place_id": null,
  "category": "OTHER",
  "content_type": "TEXT",
  "image_urls": [],
  "pending_image_job_ids": [],
  "updated_at": null
}
```

字段说明：

| 字段 | 说明 |
|---|---|
| `draft_id` | 草稿公开 ID。前端展示可用，不需要提交回后端。 |
| `title` | 草稿标题，可为空。碎碎念前端当前固定传空字符串。 |
| `body` | 草稿正文，可为空。 |
| `campus_id` | 当前选择的校区。 |
| `place_id` | 当前选择的地点。 |
| `category` | 帖子分类；未传时后端默认 `OTHER`。 |
| `content_type` | 固定为 `TEXT`。 |
| `image_urls` | 当前草稿图片列表，最多 9 张。 |
| `pending_image_job_ids` | 仍在生成中的 AI 图片任务 ID。 |
| `updated_at` | 草稿最近更新时间。 |

### 保存草稿

```http
PUT /api/posts/draft
Authorization: Bearer <token>
Content-Type: application/json
```

请求体：

```json
{
  "title": "",
  "body": "傍晚风很舒服，湖边很多人在拍照。",
  "campus_id": "szu",
  "place_id": "place-id",
  "category": "OTHER",
  "image_urls": ["https://assets.lychee-memoir.cn/posts/old.jpg"]
}
```

后端也兼容 camelCase：

```json
{
  "campusId": "szu",
  "placeId": "place-id",
  "imageUrls": []
}
```

前端约束：

- 用户编辑正文、地点、分类、图片列表时做防抖保存。
- 页面离开前可再保存一次。
- 图片最多 9 张。
- `image_urls` 必须是当前账号上传或 AI 生成返回的本站图片链接。

响应返回保存后的草稿，结构同 `GET /api/posts/draft`。

### 清空草稿

```http
DELETE /api/posts/draft
Authorization: Bearer <token>
```

响应：

```json
{
  "message": "草稿已清空"
}
```

发布成功后前端不需要手动清空；推荐发布走 `POST /api/posts/draft/publish`，后端会自动清空。

### 发布草稿

```http
POST /api/posts/draft/publish
Authorization: Bearer <token>
```

不需要请求体。后端用当前草稿发布帖子。

发布成功后：

- 返回现有 `PostDetailResponse`。
- 当前草稿会被清空。
- 图片会走现有归属校验并绑定到新帖子。
- 审核逻辑和旧 `POST /api/posts` 保持一致。

如果草稿缺少必填信息，比如校区、地点、正文等，后端返回现有校验错误。

## AI 文生图任务绑定草稿

原接口保持不变：

```http
POST /api/posts/images/ai-generate/jobs
Authorization: Bearer <token>
Content-Type: application/json
```

前端点击 AI 生图时，把当前编辑器状态作为 `draft_*` 快照字段一起传给后端。

请求示例：

```json
{
  "request_id": "front-uuid",
  "prompt": "生成一张荔园湖傍晚散步的氛围图",
  "size": "864x1536",
  "quality": "high",
  "usage": "POST",
  "draft_title": "",
  "draft_body": "傍晚风很舒服，湖边很多人在拍照。",
  "draft_campus_id": "szu",
  "draft_place_id": "place-id",
  "draft_category": "OTHER",
  "draft_image_urls": ["https://assets.lychee-memoir.cn/posts/old.jpg"]
}
```

字段说明：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `prompt` | 是 | 用户输入的生图需求。 |
| `size` | 否 | 图片尺寸，例如 `864x1536`。 |
| `quality` | 否 | 清晰度，例如 `1K`、`high`、`4K`。 |
| `draft_title` | 否 | 当前发帖标题快照。 |
| `draft_body` | 否 | 当前发帖正文快照。 |
| `draft_campus_id` | 否 | 当前校区。 |
| `draft_place_id` | 否 | 当前地点。 |
| `draft_category` | 否 | 当前分类。 |
| `draft_image_urls` | 否 | 当前编辑器里已有图片。 |

响应结构为现有 AI 图片 job 结构：

```json
{
  "job_id": "6eab8149-6e8b-4796-9597-44c078dec714",
  "type": "GENERATE",
  "status": "PENDING",
  "stage": "queued",
  "progress": 0,
  "message": "AI 图片生成任务已创建。",
  "image_url": null,
  "storage_key": null,
  "media_asset_id": null,
  "optimized_prompt": null,
  "prompt_optimize_cost_lychee": null,
  "image_cost_lychee": null,
  "total_cost_lychee": null,
  "remaining_lychee_count": null,
  "error_code": null,
  "error_message": null,
  "created_at": "2026-06-14T00:20:00",
  "updated_at": "2026-06-14T00:20:00",
  "finished_at": null
}
```

后端行为：

- 请求带任意 `draft_*` 字段时，后端先保存或更新当前用户草稿。
- 任务 ID 加入草稿的 `pending_image_job_ids`。
- 图片生成完成后，后端自动把 `image_url` 追加到草稿 `image_urls`。
- 图片生成失败时，不追加图片，但草稿文字仍保留。

## AI 图生图任务绑定草稿

原接口保持不变：

```http
POST /api/posts/images/ai-edit/jobs
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

原有字段继续可用：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `prompt` | 是 | 改图需求。 |
| `images` | 否 | 参考图文件，可多张。 |
| `image` | 否 | 单张参考图文件。 |
| `reference_image_urls` | 否 | 参考图 URL，可多个。 |
| `reference_image_url` | 否 | 单个参考图 URL。 |
| `size` | 否 | 图片尺寸。 |
| `quality` | 否 | 清晰度。 |

新增草稿字段和文生图一致：

```text
draft_title
draft_body
draft_campus_id
draft_place_id
draft_category
draft_image_urls
```

multipart 示例：

```text
prompt=把这张图改成校园海报风格
quality=high
images=<file>
draft_title=
draft_body=我正在写的帖子正文
draft_campus_id=szu
draft_place_id=place-id
draft_category=OTHER
draft_image_urls=https://assets.lychee-memoir.cn/posts/old.jpg
```

如果 `draft_image_urls` 有多张，按 multipart 多值字段传：

```text
draft_image_urls=url1
draft_image_urls=url2
```

响应结构与文生图 job 一致。

## 查询图片任务

### 查询单个任务

```http
GET /api/posts/images/jobs/{job_id}
Authorization: Bearer <token>
```

完成时示例：

```json
{
  "job_id": "6eab8149-6e8b-4796-9597-44c078dec714",
  "type": "GENERATE",
  "status": "COMPLETED",
  "stage": "completed",
  "progress": 100,
  "message": "图片已生成。",
  "image_url": "https://assets.lychee-memoir.cn/posts/...",
  "storage_key": "posts/...",
  "media_asset_id": 123,
  "optimized_prompt": "优化后的提示词",
  "prompt_optimize_cost_lychee": 1,
  "image_cost_lychee": 6,
  "total_cost_lychee": 7,
  "remaining_lychee_count": 88,
  "error_code": null,
  "error_message": null,
  "created_at": "2026-06-14T00:20:00",
  "updated_at": "2026-06-14T00:22:00",
  "finished_at": "2026-06-14T00:22:00"
}
```

前端如果当前还停留在发帖页：

- 收到 `COMPLETED` 后，可以直接把 `image_url` 加入本地图片列表。
- 同时后端也会追加到草稿里。
- 为避免重复，前端图片列表要按 URL 去重。

### SSE 监听任务

```http
GET /api/posts/images/jobs/{job_id}/stream
Authorization: Bearer <token>
```

SSE 会推送 `snapshot` 事件，事件数据结构同任务响应。SSE 断开时，前端可以切换为轮询 `GET /api/posts/images/jobs/{job_id}`。

### 取消任务

```http
POST /api/posts/images/jobs/{job_id}/cancel
Authorization: Bearer <token>
```

目前只有 `PENDING` 状态可取消。取消后：

- 任务会从草稿的 `pending_image_job_ids` 移除。
- 不会追加图片。

## 前端实现流程

进入普通图文发帖页：

- 调 `GET /api/posts/draft`。
- 用返回值恢复正文、标题、校区、地点、分类和图片。
- 如果 `pending_image_job_ids` 不为空，逐个查询 job 状态，显示生成中任务。

编辑内容：

- 正文停止输入 1-2 秒后防抖保存。
- 地点、分类、图片列表变化时保存。
- 本地图片文件先上传到现有 `/api/posts/images`，拿到本站 URL 后再写入 `image_urls`。

点击 AI 生图：

- 发起 `POST /api/posts/images/ai-generate/jobs` 或 `POST /api/posts/images/ai-edit/jobs`。
- 请求里带上当前编辑器草稿快照。
- 参考图只取用户上传图片的前三张。
- 用 SSE 或轮询更新进度。
- 完成后把 `image_url` 加入本地图片列表，并按 URL 去重。

发布：

- 先保存当前编辑器状态到 `PUT /api/posts/draft`。
- 再调用 `POST /api/posts/draft/publish`。
- 发布成功后由后端自动清空草稿。
- 旧发布接口 `POST /api/posts` 只作为草稿接口不可用时的兼容兜底。

## 错误处理

| code | 场景 | 前端建议 |
|---|---|---|
| `POST_DRAFT_NOT_FOUND` | 发布草稿时没有草稿 | 提示用户重新编辑或保存草稿。 |
| `POST_IMAGE_LIMIT_EXCEEDED` | 图片超过 9 张 | 提示最多 9 张。 |
| `POST_IMAGE_URL_FORBIDDEN` | 图片不是本站上传/AI 生成图片 | 提示用户重新上传图片。 |
| `POST_IMAGE_OWNER_INVALID` | 图片不属于当前用户 | 提示用户重新上传图片。 |
| `POST_IMAGE_ALREADY_ATTACHED` | 图片已绑定其他帖子 | 提示用户重新上传或重新生成。 |
| `AI_IMAGE_JOB_NOT_FOUND` | 查询了不存在或不属于自己的任务 | 移除本地任务卡片。 |
| `AI_IMAGE_JOB_RUNNING` | 任务已开始，不能取消 | 提示正在生成中。 |

## 注意事项

- 草稿只用于普通图文帖，不用于 HTML 网页帖。
- 每个用户只有一个当前草稿，没有草稿列表。
- AI 图片完成后只是进入草稿，不会自动发布帖子。
- 前端本地图片列表和后端草稿图片列表都需要按 URL 去重。
- 如果用户在 AI 图片生成期间手动删除草稿，任务完成后不会再自动挂载到草稿，但通知中心仍会保留任务完成通知。
- 如果生成完成时草稿已经有 9 张图片，后端不会继续追加图片，但任务本身仍会成功，用户可从任务详情或通知里拿到图片链接。
