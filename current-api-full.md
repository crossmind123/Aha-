# 荔枝回忆录后端接口完整文档

更新时间：2026-06-20

本文档按当前 `lychee-memoir-api` 源码重新整理，覆盖用户端、AI、帖子、HTML 网页、活动、支付、通知、反馈、地图、后台管理 API、机器入库 API。管理员 Thymeleaf 页面不在本文档范围内，本文只描述 JSON / multipart / SSE HTTP 接口。

## 1. 通用约定

### 1.1 Base URL

生产环境：

```text
https://lychee-memoir.cn
https://www.lychee-memoir.cn
```

本文路径均以 `/api/...` 表示。

### 1.2 鉴权

除明确标注“免登录”的接口外，均需要用户登录态：

```http
Authorization: Bearer <accessToken>
```

管理员 API 需要当前登录用户具备 `ADMIN` 角色。

机器入库接口不使用用户 JWT，而使用：

```http
X-Ingestion-Token: <后端配置的导入令牌>
```

### 1.3 Content-Type

常见类型：

```http
Content-Type: application/json
Content-Type: multipart/form-data
Accept: text/event-stream
```

### 1.4 分页响应

所有 `PageResponse<T>` 统一结构：

```json
{
  "items": [],
  "page": 0,
  "size": 20,
  "totalElements": 100,
  "totalPages": 5,
  "hasNext": true
}
```

### 1.5 错误响应

统一错误结构：

```json
{
  "code": "VALIDATION_ERROR",
  "message": "字段说明",
  "timestamp": "2026-06-18T08:00:00Z"
}
```

常见错误：

| HTTP | code | 说明 |
|---:|---|---|
| 400 | `VALIDATION_ERROR` | 参数校验失败 |
| 400 | `REQUEST_INVALID` | 缺参数、JSON 格式不合法、枚举不合法 |
| 400 | `MULTIPART_INVALID` | 上传请求不合法或文件过大 |
| 401 | `UNAUTHORIZED` | 未登录或令牌无效 |
| 403 | `FORBIDDEN` | 无权限 |
| 409 | `DATA_CONFLICT` | 数据状态变化、唯一约束冲突、重复操作 |
| 415 | `MEDIA_TYPE_NOT_SUPPORTED` | Content-Type 不支持 |
| 429 | 业务限流 code | 请求过于频繁 |
| 500 | `INTERNAL_ERROR` | 未捕获服务端错误 |

### 1.6 命名兼容

后端 DTO 主要输出 camelCase，例如 `accessToken`、`imageUrls`。部分 multipart 入参同时兼容 snake_case，例如：

```text
image_urls
project_files
cover_image_url
retained_image_urls
```

前端新代码建议统一按本文档字段名传递。

活动单例 API 的新增字段以 snake_case 为准，例如 `activity_id`、`group_qr_url`、`random_seed`。前端兼容 camelCase；复用既有接口时沿用原接口字段。

### 1.7 枚举

```text
SmsPurpose: register, reset_password

PostCategory:
SECOND_HAND, TUTORING, QNA, RENTAL, OTHER

PostContentType:
TEXT, HTML

PostStatus:
PENDING, APPROVED, REJECTED, DELETED

CommentStatus:
PENDING, APPROVED, REJECTED, DELETED

FeedbackStatus:
OPEN, PROCESSING, RESOLVED, CLOSED

HtmlDraftMode:
GENERATE, IMPROVE

HtmlDraftContextMode:
AUTO, FULL, SMART

HtmlDraftJobStatus:
PENDING, CLARIFYING, WAITING_USER_INPUT, DESIGNING,
GENERATING_HTML, GENERATING_ASSETS, GENERATING_CSS, GENERATING_JS,
REVIEWING, VALIDATING, REPAIRING,
COMPLETED, PARTIAL_COMPLETED, FAILED, CANCELED

PostAiImageJobType:
GENERATE, EDIT

PostAiImageJobStatus:
PENDING, OPTIMIZING_PROMPT, GENERATING_IMAGE, UPLOADING,
COMPLETED, FAILED, CANCELED

PaymentChannel:
H5, NATIVE

PaymentOrderStatus:
CREATED, PREPAY, PAID, CLOSED, FAILED, ABNORMAL

PaymentOrderType:
NEW_SUBSCRIPTION, RENEWAL, UPGRADE_RENEWAL, LYCHEE_TOPUP

PaymentProductType:
MEMBERSHIP, LYCHEE_TOPUP

MembershipPlan:
FREE, STARTER, PRO, ADVANCED, FLAGSHIP

UserNotificationType:
POST_LIKED, POST_COMMENTED, COMMENT_LIKED, COMMENT_REPLIED,
FEEDBACK_PROCESSED, HTML_DRAFT_COMPLETED, HTML_DRAFT_FAILED,
AI_IMAGE_COMPLETED, AI_IMAGE_FAILED

UserNotificationSourceType:
POST, COMMENT, POST_LIKE, COMMENT_LIKE, FEEDBACK, HTML_DRAFT_JOB, AI_IMAGE_JOB

KnowledgeCategory:
OFFICIAL_NOTICE, PROGRAM_INFO, SCHOOL_HISTORY, FAQ_MANUAL,
POLICY_RULE, CAMPUS_LIFE, OTHER

KnowledgeStatus:
ACTIVE, DISABLED

IngestionJobStatus:
RUNNING, SUCCEEDED, PARTIAL_SUCCEEDED, FAILED

ActivityStage:
registration, building, review_voting, awarded

ActivityParticipationMode:
solo, team, match

ActivitySubmissionStatus:
draft, pending_review, approved, rejected, withdrawn

ActivitySubmissionSource:
create_center, zip_upload, folder_upload

ActivityClaimStatus:
not_eligible, available, claimed
```

## 2. 鉴权与账号

### 2.1 获取验证码配置

```http
GET /api/auth/captcha/config
```

鉴权：免登录。

场景：登录、注册、找回密码、发送短信验证码前，前端获取安全验证码配置。

响应：

```json
{
  "enabled": true,
  "provider": "aliyun-captcha2",
  "siteKey": null,
  "action": null,
  "sceneId": "1agrxvug",
  "region": "cn",
  "prefix": "c2j8wn",
  "ekey": "..."
}
```

字段说明：

| 字段 | 说明 |
|---|---|
| `enabled` | 是否启用验证码 |
| `provider` | 验证码供应商 |
| `sceneId` | 阿里云验证码 2.0 场景 ID |
| `prefix` / `ekey` | 前端初始化阿里云验证码组件使用 |
| `siteKey` / `action` | 旧 Turnstile 兼容字段，当前可为空 |

### 2.2 发送短信验证码

```http
POST /api/auth/sms-code
Content-Type: application/json
```

鉴权：免登录。

场景：注册或找回密码前发送短信验证码。

请求：

```json
{
  "phone": "17366754206",
  "purpose": "register",
  "captchaToken": "阿里云 CaptchaVerifyParam 原文",
  "deviceId": "device-uuid"
}
```

字段说明：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `phone` | 是 | 手机号 |
| `purpose` | 是 | `register` 或 `reset_password` |
| `captchaToken` | 验证码开启时必填 | 阿里云返回的完整 `CaptchaVerifyParam` |
| `deviceId` | 建议 | 前端设备 ID，用于风控和限流 |

响应：

```json
{"message": "验证码已发送，请注意查收"}
```

### 2.3 注册

```http
POST /api/auth/register
Content-Type: multipart/form-data
```

鉴权：免登录。

请求字段：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `phone` | 是 | 手机号 |
| `password` | 是 | 密码 |
| `smsCode` | 是 | 短信验证码 |
| `captchaToken` | 验证码开启时必填 | 阿里云安全验证码结果 |
| `nickname` | 否 | 昵称 |
| `deviceId` | 建议 | 设备 ID |
| `avatar` | 否 | 头像文件 |

响应 `AuthSessionResponse`：

```json
{
  "accessToken": "...",
  "refreshToken": "...",
  "accessTokenExpireAt": "2026-06-18T10:00:00Z",
  "user": {
    "id": 1,
    "phone": "17366754206",
    "nickname": "Ice",
    "avatarUrl": "https://assets.lychee-memoir.cn/...",
    "lycheeCount": 100,
    "createdAt": "2026-06-18T18:00:00",
    "membership": null
  }
}
```

### 2.4 登录

```http
POST /api/auth/login
Content-Type: application/json
```

鉴权：免登录。

请求：

```json
{
  "phone": "17366754206",
  "password": "password",
  "captchaToken": "阿里云 CaptchaVerifyParam 原文",
  "deviceId": "device-uuid"
}
```

响应同注册。

### 2.5 刷新令牌

```http
POST /api/auth/refresh
Content-Type: application/json
```

鉴权：免登录。

请求：

```json
{"refreshToken": "..."}
```

响应同登录。

### 2.6 重置密码

```http
POST /api/auth/password/reset
Content-Type: application/json
```

鉴权：免登录。

请求：

```json
{
  "phone": "17366754206",
  "smsCode": "123456",
  "newPassword": "new-password",
  "captchaToken": "阿里云 CaptchaVerifyParam 原文",
  "deviceId": "device-uuid"
}
```

响应：

```json
{"message": "密码重置成功"}
```

### 2.7 退出登录

```http
POST /api/auth/logout
Authorization: Bearer <accessToken>
```

响应：

```json
{"message": "退出登录成功"}
```

## 3. 当前用户

### 3.1 获取当前用户

```http
GET /api/users/me
Authorization: Bearer <accessToken>
```

响应：

```json
{
  "id": 1,
  "phone": "17366754206",
  "nickname": "Ice",
  "avatarUrl": "https://assets.lychee-memoir.cn/...",
  "lycheeCount": 88,
  "createdAt": "2026-06-18T18:00:00",
  "membership": {
    "planId": "PRO",
    "name": "进阶版",
    "rank": 2,
    "active": true,
    "startedAt": "2026-06-18T18:00:00",
    "expiresAt": "2026-07-18T18:00:00",
    "dailyRewardAmount": 70
  }
}
```

### 3.2 修改资料

```http
PATCH /api/users/me
Content-Type: multipart/form-data
Authorization: Bearer <accessToken>
```

请求字段：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `nickname` | 否 | 新昵称 |
| `avatar` | 否 | 新头像文件 |

响应同 `GET /api/users/me`。

### 3.3 注销账号

```http
DELETE /api/users/me
Authorization: Bearer <accessToken>
```

响应：

```json
{"message": "账号已注销"}
```

## 4. 帖子与评论

### 4.1 发布帖子

```http
POST /api/posts
Content-Type: multipart/form-data
Authorization: Bearer <accessToken>
```

场景：发布普通图文帖或 HTML 帖。HTML 草稿发布推荐使用 `/api/agent/html-draft/sessions/{sessionId}/publish`。

请求字段：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `campusId` | 是 | 校区 ID，例如 `szu` |
| `lng` / `lat` | 否 | 经纬度 |
| `placeId` | 否 | 地点 ID |
| `contentType` | 否 | `TEXT` 或 `HTML`；默认按后端规则处理 |
| `title` | 否 | 标题，最长 120 |
| `body` | 否 | 文本正文或兼容 HTML |
| `projectFiles` / `project_files` | HTML 时可用 | JSON 字符串，三文件项目数据 |
| `coverImageUrl` / `cover_image_url` | 否 | 封面图片 URL |
| `category` | 是 | 帖子分类 |
| `images` | 否 | 上传图片文件，最多 9 张 |
| `imageUrls` / `image_urls` | 否 | 已上传或 AI 生成图片 URL，最多 9 张 |

HTML 发布规则：

- HTML 帖会统一进入人工审核。
- HTML 内图片审核不阻断发布，但风险会进入 `riskFlags`。
- 图片归属、URL 协议、文件大小、资源安全仍校验。

响应 `PostDetailResponse`，见 4.8。

### 4.2 上传帖子编辑器图片

```http
POST /api/posts/images
Content-Type: multipart/form-data
Authorization: Bearer <accessToken>
```

请求字段：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `image` | 是 | 图片文件 |
| `usage` | 否 | 用途，例如 `post`、`html` |

响应：

```json
{
  "url": "https://assets.lychee-memoir.cn/posts/...",
  "key": "posts/..."
}
```

### 4.3 文案优化

```http
POST /api/posts/prompt/optimize
Content-Type: application/json
Authorization: Bearer <accessToken>
```

场景：用户手动点击“一键优化文案”。会消耗荔枝。

请求：

```json
{
  "requestId": "uuid",
  "text": "原始文案",
  "campusId": "szu",
  "placeId": "place-id",
  "tone": "natural"
}
```

响应：

```json
{
  "optimizedText": "优化后的文案",
  "remainingLycheeCount": 88,
  "message": "文案已优化。"
}
```

### 4.4 图片提示词优化

```http
POST /api/posts/images/prompt/optimize
Content-Type: application/json
Authorization: Bearer <accessToken>
```

场景：单独优化生图提示词。AI 生图任务内部也会自动优化提示词。

请求：

```json
{
  "requestId": "uuid",
  "prompt": "今天好崩溃",
  "campusId": "szu",
  "placeId": "place-id",
  "style": "poster"
}
```

响应：

```json
{
  "optimizedPrompt": "生成一张适合小红书/抖音传播的竖版视觉图...",
  "remainingLycheeCount": 88,
  "message": "图片提示词已优化。"
}
```

### 4.5 创建 AI 文生图任务

```http
POST /api/posts/images/ai-generate/jobs
Content-Type: application/json
Authorization: Bearer <accessToken>
```

场景：发帖页或 HTML 编辑器需要 AI 生图。接口异步返回 job，避免长请求被 CDN/浏览器超时切断。

请求：

```json
{
  "requestId": "uuid",
  "prompt": "生成一张深圳大学夏日荔枝活动海报",
  "size": "864x1536",
  "quality": "high",
  "style": "social-poster",
  "usage": "post",
  "draftTitle": "荔枝熟啦",
  "draftBody": "正在写的帖子正文",
  "draftCampusId": "szu",
  "draftPlaceId": "place-id",
  "draftCategory": "OTHER",
  "draftImageUrls": []
}
```

字段说明：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `prompt` | 是 | 用户原始需求 |
| `size` | 否 | 如 `1024x1024`、`864x1536`、`1536x864`、`auto` |
| `quality` | 否 | `1K`、`2K`、`4K`、`low`、`medium`、`high`、`standard`、`hd` |
| `style` | 否 | 前端展示用风格关键词 |
| `usage` | 否 | `post` / `html` 等 |
| `draft*` | 否 | 普通图文草稿快照；带上后任务完成会自动追加图片到草稿 |

响应 `PostAiImageJobResponse`：

```json
{
  "jobId": "job-uuid",
  "type": "GENERATE",
  "status": "PENDING",
  "stage": "queued",
  "progress": 0,
  "message": "图片生成任务已创建。",
  "imageUrl": null,
  "storageKey": null,
  "mediaAssetId": null,
  "optimizedPrompt": null,
  "promptOptimizeCostLychee": null,
  "imageCostLychee": null,
  "totalCostLychee": null,
  "remainingLycheeCount": null,
  "errorCode": null,
  "errorMessage": null,
  "createdAt": "2026-06-18T18:00:00",
  "updatedAt": "2026-06-18T18:00:00",
  "finishedAt": null
}
```

完成后：

- `status=COMPLETED`
- `imageUrl` 为 OSS/资产域名图片
- `mediaAssetId` 对应 `PENDING post_media_asset`
- 前端可直接把 `imageUrl` 放进帖子图片列表或 HTML 项目

### 4.6 创建 AI 图生图/改图任务

```http
POST /api/posts/images/ai-edit/jobs
Content-Type: multipart/form-data
Authorization: Bearer <accessToken>
```

场景：上传 1-3 张参考图，或传已存在图片 URL，生成新图片。

请求字段：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `prompt` | 是 | 改图需求 |
| `request_id` | 否 | 幂等/排查 ID |
| `size` | 否 | 输出尺寸 |
| `quality` | 否 | 清晰度 |
| `style` | 否 | 风格 |
| `usage` | 否 | 用途 |
| `images` | 否 | 多文件参考图 |
| `image` | 否 | 单文件参考图 |
| `reference_image_urls` | 否 | 多个参考图 URL |
| `reference_image_url` | 否 | 单个参考图 URL |
| `draft_title` | 否 | 草稿标题 |
| `draft_body` | 否 | 草稿正文 |
| `draft_campus_id` | 否 | 草稿校区 |
| `draft_place_id` | 否 | 草稿地点 |
| `draft_category` | 否 | 草稿分类 |
| `draft_image_urls` | 否 | 草稿已有图片 |

要求：

- `images` / `image` / `reference_image_urls` / `reference_image_url` 合计至少 1 张。
- 参考图通常最多 3 张，按上游能力和后端校验执行。
- 远程参考图仅允许安全 HTTPS 图片。

响应同 4.5。

### 4.7 查询 / 订阅 / 取消 AI 图片任务

```http
GET /api/posts/images/jobs/{jobId}
Authorization: Bearer <accessToken>
```

返回当前 job 状态。

```http
GET /api/posts/images/jobs/{jobId}/stream
Accept: text/event-stream
Authorization: Bearer <accessToken>
```

SSE 事件通常为：

```text
event: stage
data: {"stage":"generating_image","progress":60,"message":"图片生成中"}

event: done
data: {...PostAiImageJobResponse...}
```

```http
POST /api/posts/images/jobs/{jobId}/cancel
Authorization: Bearer <accessToken>
```

取消未完成任务。

### 4.8 普通图文草稿

#### 获取草稿

```http
GET /api/posts/draft
Authorization: Bearer <accessToken>
```

响应：

```json
{
  "draftId": "draft-uuid",
  "title": "标题",
  "body": "正文",
  "campusId": "szu",
  "placeId": "place-id",
  "category": "OTHER",
  "contentType": "TEXT",
  "imageUrls": [],
  "pendingImageJobIds": ["job-uuid"],
  "updatedAt": "2026-06-18T18:00:00"
}
```

#### 保存草稿

```http
PUT /api/posts/draft
Content-Type: application/json
Authorization: Bearer <accessToken>
```

请求：

```json
{
  "title": "标题",
  "body": "正文",
  "campusId": "szu",
  "placeId": "place-id",
  "category": "OTHER",
  "imageUrls": ["https://assets.lychee-memoir.cn/posts/a.jpg"]
}
```

#### 删除草稿

```http
DELETE /api/posts/draft
Authorization: Bearer <accessToken>
```

#### 发布草稿

```http
POST /api/posts/draft/publish
Authorization: Bearer <accessToken>
```

发布成功后清空草稿。

### 4.9 修改帖子

```http
PATCH /api/posts/{postId}
Content-Type: multipart/form-data
Authorization: Bearer <accessToken>
```

字段与发布帖子接近，额外支持：

| 字段 | 说明 |
|---|---|
| `retainedImageUrls` / `retained_image_urls` | 修改后保留的旧图片 URL |

说明：

- 只允许作者修改自己的帖子。
- 已发布 HTML 帖建议通过 `POST /api/posts/{postId}/html-draft` 进入 HTML 草稿编辑，再通过 HTML 草稿发布审核替换原帖。

### 4.10 从已发布 HTML 帖创建编辑草稿

```http
POST /api/posts/{postId}/html-draft
Authorization: Bearer <accessToken>
```

场景：作者编辑已发布 HTML 帖。返回 HTML 草稿 session，并绑定 `targetPostId`。

响应见 HTML 草稿 `HtmlDraftResponse`。

### 4.11 删除帖子

```http
DELETE /api/posts/{postId}
Authorization: Bearer <accessToken>
```

响应：

```json
{"message": "帖子删除成功"}
```

### 4.12 帖子列表

```http
GET /api/posts?campusId=szu&category=OTHER&sort=latest&page=0&size=20
```

鉴权：免登录；登录后会返回 `likedByMe`。

参数：

| 参数 | 必填 | 说明 |
|---|---:|---|
| `campusId` | 是 | 校区 |
| `category` | 否 | 分类 |
| `sort` | 否 | `latest` 等 |
| `page` / `size` | 否 | 分页 |

响应 `PageResponse<PostSummaryResponse>`：

```json
{
  "items": [
    {
      "id": 1,
      "campusId": "szu",
      "lng": 113.0,
      "lat": 22.0,
      "placeId": "place-id",
      "category": "OTHER",
      "contentType": "HTML",
      "title": "网页标题",
      "excerpt": "摘要",
      "coverImageUrl": "https://assets.lychee-memoir.cn/cover.jpg",
      "images": [],
      "reviewRequired": true,
      "riskFlags": [],
      "status": "APPROVED",
      "rejectReason": null,
      "likeCount": 0,
      "commentCount": 0,
      "likedByMe": false,
      "author": {"id": 1, "nickname": "Ice", "avatarUrl": "..."},
      "createdAt": "2026-06-18T18:00:00",
      "updatedAt": "2026-06-18T18:00:00"
    }
  ],
  "page": 0,
  "size": 20,
  "totalElements": 1,
  "totalPages": 1,
  "hasNext": false
}
```

### 4.13 我的帖子 / 我点赞的帖子

```http
GET /api/posts/me?status=APPROVED&page=0&size=20
Authorization: Bearer <accessToken>
```

```http
GET /api/posts/me/likes?page=0&size=20
Authorization: Bearer <accessToken>
```

响应均为 `PageResponse<PostSummaryResponse>`。

### 4.14 帖子详情

```http
GET /api/posts/{postId}
```

鉴权：免登录；登录后返回当前用户点赞状态。

响应 `PostDetailResponse`：

```json
{
  "id": 1,
  "campusId": "szu",
  "lng": 113.0,
  "lat": 22.0,
  "placeId": "place-id",
  "category": "OTHER",
  "contentType": "HTML",
  "title": "网页标题",
  "body": null,
  "plainBody": "纯文本摘要",
  "projectFiles": null,
  "webProjectRenderUrl": "/api/posts/1/render?v=3",
  "externalScripts": [],
  "externalStylesheets": [],
  "externalAssets": [],
  "reviewRequired": true,
  "riskFlags": [],
  "mirroredAssets": [],
  "coverImageUrl": "https://assets.lychee-memoir.cn/cover.jpg",
  "images": [],
  "status": "APPROVED",
  "rejectReason": null,
  "likeCount": 0,
  "commentCount": 0,
  "likedByMe": false,
  "author": {"id": 1, "nickname": "Ice", "avatarUrl": "..."},
  "createdAt": "2026-06-18T18:00:00",
  "updatedAt": "2026-06-18T18:00:00"
}
```

说明：

- HTML 详情不应依赖 `body/projectFiles` 渲染完整网页。
- 前端应使用 `webProjectRenderUrl` 放入 sandbox iframe。

### 4.15 分享详情

```http
GET /api/posts/{postId}/share
```

免登录。用于分享页摘要、封面、作者信息。

### 4.16 HTML 正式渲染

```http
GET /api/posts/{postId}/render?v=<version>
```

免登录，仅审核通过 HTML 帖可渲染。

响应：

```http
Content-Type: text/html
Cache-Control: public, max-age=600, s-maxage=600
Content-Security-Policy: ...
```

前端 iframe 建议：

```html
<iframe
  src="/api/posts/127/render?v=3"
  sandbox="allow-scripts allow-popups">
</iframe>
```

不要加 `allow-same-origin`、`allow-top-navigation`、`allow-forms`。

### 4.17 搜索帖子

```http
GET /api/posts/search?campusId=szu&keyword=荔枝&placeId=xxx&category=OTHER&sort=latest&page=0&size=20
```

免登录；登录后返回 `likedByMe`。

### 4.18 点赞帖子 / 取消点赞

```http
POST /api/posts/{postId}/like
Authorization: Bearer <accessToken>
```

```http
DELETE /api/posts/{postId}/like
Authorization: Bearer <accessToken>
```

点赞会触发站内通知 `POST_LIKED`，取消点赞不删除历史通知。

### 4.19 评论列表

```http
GET /api/posts/{postId}/comments?sort=TIME
```

免登录；登录后返回 `likedByMe`。

响应：

```json
[
  {
    "id": 1,
    "userId": 2,
    "userNickname": "用户",
    "userAvatarUrl": "...",
    "content": "评论",
    "parentId": null,
    "replyToUserId": null,
    "replyToNickname": null,
    "status": "APPROVED",
    "rejectReason": null,
    "likeCount": 0,
    "likedByMe": false,
    "replyCount": 0,
    "createdAt": "2026-06-18T18:00:00",
    "replies": []
  }
]
```

### 4.20 发布评论

```http
POST /api/posts/{postId}/comments
Content-Type: application/json
Authorization: Bearer <accessToken>
```

请求：

```json
{
  "content": "评论内容",
  "parentId": null,
  "replyToUserId": null
}
```

说明：

- `content` 最长 8000。
- 评论审核通过后才会触发通知。
- 顶级评论通知帖子作者。
- 回复通知被回复评论作者，并按规则通知帖子作者。

### 4.21 评论点赞 / 取消点赞

```http
POST /api/posts/{postId}/comments/{commentId}/like
Authorization: Bearer <accessToken>
```

```http
DELETE /api/posts/{postId}/comments/{commentId}/like
Authorization: Bearer <accessToken>
```

评论点赞会触发 `COMMENT_LIKED` 通知。

## 5. HTML 网页创作与模板

### 5.1 创建 AI HTML 任务

```http
POST /api/agent/html-draft/jobs
Content-Type: application/json
Authorization: Bearer <accessToken>
```

场景：AI 生成或继续修改 HTML 网页。异步任务，前端通过查询或 SSE 获取进度。

请求：

```json
{
  "requestId": "uuid",
  "sessionId": null,
  "mode": "GENERATE",
  "contextMode": "AUTO",
  "title": "荔枝熟啦",
  "prompt": "帮我生成深圳大学荔枝活动网页",
  "files": [
    {"path": "index.html", "language": "html", "content": "..."}
  ],
  "imageUrls": ["https://assets.lychee-memoir.cn/posts/a.jpg"],
  "stylePackageId": "campus_night_cinematic",
  "campusId": "szu",
  "placeId": "place-id"
}
```

字段说明：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `requestId` | 否 | 前端幂等/排查 ID |
| `sessionId` | 新建可空，修改必填 | HTML 草稿会话 |
| `mode` | 否 | `GENERATE` 新建，`IMPROVE` 修改 |
| `contextMode` | 否 | `AUTO`、`FULL`、`SMART` |
| `title` | 否 | 网页标题，最终也可用于发布标题 |
| `prompt` | 是 | 用户需求 |
| `files` | 修改时可带 | 当前编辑器三文件内容 |
| `imageUrls` | 否 | 可供 AI 使用的图片素材 URL |
| `stylePackageId` | 否 | 风格包 ID，不传可自动/默认 |
| `campusId` / `placeId` | 否 | 场景信息 |

响应：

```json
{
  "jobId": "job-uuid",
  "sessionId": "session-uuid",
  "title": "荔枝熟啦",
  "status": "WAITING_USER_INPUT",
  "stage": "clarifying",
  "progress": 10,
  "clarifyRound": 1,
  "maxClarifyRounds": 3,
  "message": "我想先确认几个视觉方向。",
  "clarifyingQuestions": [],
  "recommendedDefaults": {},
  "finalBrief": null,
  "stylePackageId": "campus_night_cinematic",
  "stylePackageName": "校园夜拍电影感",
  "revisionNo": null,
  "files": null,
  "previewDocumentUrl": null,
  "externalScripts": [],
  "externalStylesheets": [],
  "externalAssets": [],
  "changeSummary": null,
  "remainingLycheeCount": null,
  "errorCode": null,
  "errorMessage": null,
  "createdAt": "2026-06-18T18:00:00",
  "updatedAt": "2026-06-18T18:00:00",
  "finishedAt": null
}
```

任务可能状态：

- `WAITING_USER_INPUT`：需要回答追问。
- `COMPLETED`：完整生成三文件 revision。
- `PARTIAL_COMPLETED`：生成了可预览 revision，但 CSS/JS 某阶段使用兜底。
- `FAILED`：失败，无可用 revision。

### 5.2 查询 HTML 任务

```http
GET /api/agent/html-draft/jobs/{jobId}
Authorization: Bearer <accessToken>
```

返回 `HtmlDraftJobResponse`。

### 5.3 HTML 任务 SSE

```http
GET /api/agent/html-draft/jobs/{jobId}/stream
Accept: text/event-stream
Authorization: Bearer <accessToken>
```

事件示例：

```text
event: stage
data: {"stage":"generating_html","progress":40,"message":"Echo 正在搭建网页结构。"}

event: done
data: {...HtmlDraftJobResponse...}
```

### 5.4 回答 HTML 追问

```http
POST /api/agent/html-draft/jobs/{jobId}/answer
Content-Type: application/json
Authorization: Bearer <accessToken>
```

请求：

```json
{
  "answers": [
    {
      "questionId": "hero_memory_point",
      "selectedOptionId": "night_scene",
      "customText": ""
    }
  ],
  "skipRemaining": false
}
```

### 5.5 取消 HTML 任务

```http
POST /api/agent/html-draft/jobs/{jobId}/cancel
Authorization: Bearer <accessToken>
```

### 5.6 HTML 风格包

```http
GET /api/agent/html-style-packages
```

免登录。

响应：

```json
[
  {
    "id": "campus_night_cinematic",
    "name": "校园夜拍电影感",
    "description": "...",
    "suitableFor": ["活动", "社团"],
    "visualKeywords": ["夜色", "暖光"],
    "avoid": ["大白卡片"]
  }
]
```

### 5.7 HTML 提示词优化

```http
POST /api/agent/html-draft/prompt/optimize
Content-Type: application/json
Authorization: Bearer <accessToken>
```

场景：用户手动点击优化 HTML 提示词，不会自动生成网页。

请求：

```json
{
  "requestId": "uuid",
  "prompt": "帮我做羽毛球招新网页",
  "files": [],
  "campusId": "szu",
  "placeId": "place-id"
}
```

响应：

```json
{
  "optimizedPrompt": "优化后的网页生成需求",
  "remainingLycheeCount": 88,
  "message": "提示词已优化。"
}
```

### 5.8 导入网页项目

```http
POST /api/agent/html-draft/projects/import
Content-Type: multipart/form-data
Authorization: Bearer <accessToken>
```

场景：用户上传 zip 或多文件网页项目，导入为 HTML 草稿。

请求字段：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `zip` | zip 和 files 二选一 | `.zip` 网页项目 |
| `files` | zip 和 files 二选一 | 多文件上传 |
| `file_paths` | 多文件上传建议必填 | 每个文件的相对路径，顺序对应 `files` |
| `campus_id` | 否 | 校区 |
| `place_id` | 否 | 地点 |

导入规则：

- 支持 `index.html`、`.css`、`.js`、图片、字体、音视频、SVG 等资源。
- 本地相对资源会上传到 OSS 并重写 URL。
- `data:image/...;base64,...` 会外置化到 OSS。
- 禁止 `http://`、`javascript:`、`file:`、协议相对 URL 等危险资源。
- 允许显式 HTTPS 第三方 JS/CSS/媒体资源。

响应：

```json
{
  "sessionId": "session-uuid",
  "revisionNo": 1,
  "files": [
    {"path": "index.html", "language": "html"},
    {"path": "style.css", "language": "css"},
    {"path": "script.js", "language": "javascript"}
  ],
  "libraries": [{"name": "gsap", "version": "3.13.0"}],
  "externalScripts": ["https://example.com/lib.js"],
  "externalStylesheets": ["https://example.com/style.css"],
  "externalAssets": ["https://example.com/image.jpg"],
  "resourceStats": {
    "totalFiles": 10,
    "uploadedAssetCount": 5,
    "rewrittenAssetReferenceCount": 12,
    "unresolvedLocalAssets": []
  },
  "previewDocumentUrl": "/api/agent/html-draft/sessions/.../revisions/1/render?expires=...&signature=...",
  "warnings": []
}
```

### 5.9 HTML 草稿会话列表

```http
GET /api/agent/html-draft/sessions?page=0&size=20
Authorization: Bearer <accessToken>
```

响应 `PageResponse<HtmlDraftSessionSummaryResponse>`：

```json
{
  "items": [
    {
      "sessionId": "session-uuid",
      "targetPostId": 123,
      "title": "网页标题",
      "lastMessage": "最近需求",
      "campusId": "szu",
      "placeId": "place-id",
      "plainBody": "摘要",
      "createdAt": "2026-06-18T18:00:00",
      "updatedAt": "2026-06-18T18:00:00"
    }
  ],
  "page": 0,
  "size": 20,
  "totalElements": 1,
  "totalPages": 1,
  "hasNext": false
}
```

### 5.10 HTML 草稿详情

```http
GET /api/agent/html-draft/sessions/{sessionId}
Authorization: Bearer <accessToken>
```

返回当前三文件、预览 URL、历史消息、历史 revision。

### 5.11 revision 列表 / 详情

```http
GET /api/agent/html-draft/sessions/{sessionId}/revisions
Authorization: Bearer <accessToken>
```

```http
GET /api/agent/html-draft/sessions/{sessionId}/revisions/{revisionNo}
Authorization: Bearer <accessToken>
```

详情包含完整三文件：

```json
{
  "sessionId": "session-uuid",
  "revisionNo": 2,
  "changeSummary": "优化首屏动画",
  "changedPaths": ["style.css", "script.js"],
  "restoredFromRevisionNo": null,
  "plainBody": "摘要",
  "previewDocumentUrl": "...",
  "externalScripts": [],
  "externalStylesheets": [],
  "externalAssets": [],
  "current": true,
  "createdAt": "2026-06-18T18:00:00",
  "files": [
    {"path": "index.html", "language": "html", "content": "..."},
    {"path": "style.css", "language": "css", "content": "..."},
    {"path": "script.js", "language": "javascript", "content": "..."}
  ]
}
```

### 5.12 草稿预览 render

```http
GET /api/agent/html-draft/sessions/{sessionId}/revisions/{revisionNo}/render?expires=...&signature=...
```

免登录，但必须带有效签名和过期时间。用于 iframe 预览。

响应：

```http
Content-Type: text/html
Cache-Control: no-store
Content-Security-Policy: ...
```

### 5.13 回退 revision

```http
POST /api/agent/html-draft/sessions/{sessionId}/revisions/{revisionNo}/restore
Authorization: Bearer <accessToken>
```

说明：

- 回退不是覆盖旧 revision，而是基于目标 revision 创建一个新的当前 revision。
- 返回 `HtmlDraftResponse`。

### 5.14 发布 HTML 草稿

```http
POST /api/agent/html-draft/sessions/{sessionId}/publish
Content-Type: application/json
Authorization: Bearer <accessToken>
```

请求：

```json
{
  "revisionNo": 3,
  "title": "网页标题",
  "campusId": "szu",
  "placeId": "place-id",
  "category": "OTHER",
  "coverImageUrl": "https://assets.lychee-memoir.cn/cover.jpg"
}
```

响应：

```json
{
  "postId": 123,
  "updateSubmissionId": null,
  "postStatus": "PENDING",
  "updateStatus": null,
  "createdNewPost": true,
  "appliedImmediately": false,
  "message": "帖子已提交审核",
  "post": {...PostDetailResponse...}
}
```

规则：

- 新建草稿发布：创建新 HTML 帖。
- 从已发布帖子编辑来的草稿：创建帖子更新审核单，不新建帖子。
- 站点所有者账号发送 HTML 可按后端规则免审核；普通用户 HTML 进入人工审核。

### 5.15 删除 HTML 草稿会话

```http
DELETE /api/agent/html-draft/sessions/{sessionId}
Authorization: Bearer <accessToken>
```

## 6. HTML 模板中心

### 6.1 模板列表

```http
GET /api/html-templates?campus_id=szu&keyword=荔枝&page=0&size=20
```

免登录。

场景：模板中心首页。列表接口不会返回完整 HTML，避免返回体过大。

响应 `PageResponse<HtmlTemplateResponse>`：

```json
{
  "items": [
    {
      "id": 32,
      "campusId": "szu",
      "placeId": "place-id",
      "placeName": "汇紫楼C座",
      "title": "荔枝熟啦",
      "description": "岭南夏日校园风模板",
      "coverImageUrl": "https://assets.lychee-memoir.cn/cover.jpg",
      "html": null,
      "plainBody": "模板摘要...",
      "featured": true,
      "sortOrder": 10,
      "author": {"id": 1, "nickname": "Ice", "avatarUrl": "..."},
      "templatedAt": "2026-06-18T18:00:00",
      "createdAt": "2026-06-18T18:00:00",
      "updatedAt": "2026-06-18T18:00:00"
    }
  ],
  "page": 0,
  "size": 20,
  "totalElements": 1,
  "totalPages": 1,
  "hasNext": false
}
```

### 6.2 模板详情

```http
GET /api/html-templates/{postId}
```

免登录。

场景：用户点开模板详情或预览。详情会返回 `html` 兼容字段和摘要。

### 6.3 使用模板

```http
POST /api/html-templates/{postId}/use
Authorization: Bearer <accessToken>
```

场景：用户一键二创模板。

行为：

- 创建新的 HTML 草稿 session。
- 复制模板三文件。
- 模板中本站托管图片会 fork 到当前用户名下，避免发布时图片归属校验失败。

响应：

```json
{
  "sessionId": "session-uuid",
  "revisionNo": 1,
  "files": [
    {"path": "index.html", "language": "html", "content": "..."}
  ],
  "previewDocumentUrl": "...",
  "externalScripts": [],
  "externalStylesheets": [],
  "externalAssets": [],
  "plainBody": "模板摘要",
  "message": "模板已复制，可以开始二创。"
}
```

## 7. Echo 校园问答

### 7.1 普通问答

```http
POST /api/agent/chat
Content-Type: application/json
Authorization: Bearer <accessToken>
```

请求：

```json
{
  "requestId": "uuid",
  "sessionId": null,
  "message": "麦当劳开业了吗？",
  "campusId": "szu",
  "filters": {
    "sourceType": "gongwentong"
  }
}
```

响应：

```json
{
  "answer": "回答内容",
  "citations": [
    {
      "documentId": 1,
      "chunkId": 10,
      "title": "通知标题",
      "department": "部门",
      "publishTime": "2026-06-18T18:00:00",
      "snippet": "证据片段",
      "sourcePath": "wechat/xxx",
      "sourceUrl": "https://...",
      "sourceType": "wechat_article",
      "score": 0.86
    }
  ],
  "sessionId": "chat-session-id",
  "confidence": 0.86,
  "followUpQuestions": [],
  "remainingLycheeCount": 88
}
```

说明：

- 闲聊不检索、不扣费，返回友好提示。
- 校园生活、餐饮、商铺、活动、政策等进入检索。
- 证据不足时会承认没有足够依据，不强编。

### 7.2 流式问答

```http
POST /api/agent/chat/stream
Content-Type: application/json
Accept: text/event-stream
Authorization: Bearer <accessToken>
```

请求同普通问答。

SSE 事件：

```text
event: stage
data: {"stage":"searching","message":"Echo 正在查找校内依据"}

event: evidence
data: {"citations":[...],"confidence":0.8}

event: citations
data: [...]

event: token
data: {"text":"回答分片"}

event: done
data: {"sessionId":"...","confidence":0.8,"remaining_lychee_count":88}
```

前端建议：

- 优先使用流式接口。
- evidence 到达后先展示依据，再等 token。
- SSE 断开后可降级为普通问答或提示重试。

## 8. 支付与会员

### 8.1 套餐列表

```http
GET /api/pay/plans
Authorization: Bearer <accessToken>
```

响应：

```json
{
  "membership": {
    "planId": "PRO",
    "name": "进阶版",
    "rank": 2,
    "active": true,
    "startedAt": "2026-06-18T18:00:00",
    "expiresAt": "2026-07-18T18:00:00",
    "dailyRewardAmount": 70
  },
  "lycheeCount": 888,
  "wechatPayConfigured": true,
  "plans": [
    {
      "planId": "STARTER",
      "name": "入门版",
      "rank": 1,
      "priceCents": 990,
      "priceText": "¥9.90",
      "baseLychee": 500,
      "dailyReward": 50,
      "costUsdQuota": 20.0,
      "current": false,
      "purchasable": true,
      "unavailableReason": null,
      "quote": {
        "orderType": "NEW_SUBSCRIPTION",
        "amountCents": 990,
        "amountText": "¥9.90",
        "grantLycheeAmount": 500
      }
    }
  ]
}
```

当前会员规则：

- 购买任意付费套餐有效期 30 天。
- 升级不做比例补差；直接按升级后套餐重新购买 30 天，旧套餐费用不退，赠送荔枝不叠加。
- 每日赠送按当前有效套餐发放。

### 8.2 荔枝按量购买商品

```http
GET /api/pay/lychee-products
```

鉴权：当前代码不强制登录，但前端通常在支付页登录后调用。

响应：

```json
{
  "exchangeRateText": "1元=100荔枝",
  "centPerLychee": 1,
  "fixedProducts": [
    {"lycheeAmount": 100, "amountCents": 100, "amountText": "¥1.00"},
    {"lycheeAmount": 500, "amountCents": 500, "amountText": "¥5.00"},
    {"lycheeAmount": 1000, "amountCents": 1000, "amountText": "¥10.00"}
  ],
  "customEnabled": true,
  "customMinLychee": 1,
  "customMaxLychee": null
}
```

### 8.3 创建会员订单

```http
POST /api/pay/orders
Content-Type: application/json
Authorization: Bearer <accessToken>
```

请求：

```json
{
  "planId": "PRO",
  "payChannel": "NATIVE"
}
```

字段：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `planId` | 是 | `STARTER`、`PRO`、`ADVANCED`、`FLAGSHIP` |
| `payChannel` | 是 | `NATIVE` 扫码，`H5` 手机网页 |

响应：

```json
{
  "orderId": "order-uuid",
  "outTradeNo": "LY202606180001",
  "productType": "MEMBERSHIP",
  "planId": "PRO",
  "planName": "进阶版",
  "orderType": "NEW_SUBSCRIPTION",
  "payChannel": "NATIVE",
  "status": "PREPAY",
  "amountCents": 1990,
  "amountText": "¥19.90",
  "lycheeAmount": null,
  "grantLycheeAmount": 1000,
  "dailyRewardAmount": 70,
  "membershipStartedAt": null,
  "membershipExpiresAt": null,
  "expiresAt": "2026-06-18T18:30:00",
  "paidAt": null,
  "h5Url": null,
  "codeUrl": "weixin://wxpay/bizpayurl?...",
  "message": "请完成微信支付"
}
```

### 8.4 创建荔枝充值订单

```http
POST /api/pay/lychee-orders
Content-Type: application/json
Authorization: Bearer <accessToken>
```

请求：

```json
{
  "lycheeAmount": 500,
  "payChannel": "NATIVE"
}
```

规则：

- `1 荔枝 = 1 分`，即 `1 元 = 100 荔枝`。
- `lycheeAmount` 必须为正整数。
- 不影响会员等级和每日赠送。

响应 `PaymentOrderResponse`，其中：

```json
{
  "productType": "LYCHEE_TOPUP",
  "orderType": "LYCHEE_TOPUP",
  "amountCents": 500,
  "lycheeAmount": 500,
  "grantLycheeAmount": 500
}
```

### 8.5 查询订单

```http
GET /api/pay/orders/{orderId}
Authorization: Bearer <accessToken>
```

### 8.6 关闭订单

```http
POST /api/pay/orders/{orderId}/close
Authorization: Bearer <accessToken>
```

只允许关闭自己的未支付订单。

### 8.7 微信支付回调

```http
POST /api/pay/wechat/notify
```

鉴权：免登录，微信调用。

要求请求头：

```http
Wechatpay-Serial: ...
Wechatpay-Signature: ...
Wechatpay-Timestamp: ...
Wechatpay-Nonce: ...
```

成功响应：

```json
{"code": "SUCCESS", "message": "成功"}
```

说明：

- 回调必须验签和解密。
- 支付成功幂等处理，重复回调不会重复发荔枝。

## 9. 通知中心

### 9.1 通知列表

```http
GET /api/notifications?page=0&size=20&unread_only=false
Authorization: Bearer <accessToken>
```

响应：

```json
{
  "items": [
    {
      "id": 1,
      "type": "AI_IMAGE_COMPLETED",
      "postId": null,
      "commentId": null,
      "feedbackId": null,
      "sourceType": "AI_IMAGE_JOB",
      "sourceId": 10,
      "sourcePublicId": "job-uuid",
      "targetUrl": "/post/create?imageJobId=job-uuid",
      "title": "图片已生成",
      "content": "你的 AI 图片已生成。",
      "read": false,
      "readAt": null,
      "createdAt": "2026-06-18T18:00:00",
      "actor": null
    }
  ],
  "page": 0,
  "size": 20,
  "totalElements": 1,
  "totalPages": 1,
  "hasNext": false
}
```

前端跳转规则：

- `postId != null`：可跳帖子详情。
- `commentId != null`：可跳帖子并定位评论。
- `feedbackId != null`：可跳我的反馈或只展示内容。
- `sourcePublicId`：AI 任务通知可查询 job 详情。
- `targetUrl`：如果存在，优先按该路径跳转。
- `actor=null`：系统通知，不显示用户头像即可。

### 9.2 未读数

```http
GET /api/notifications/unread-count
Authorization: Bearer <accessToken>
```

响应：

```json
{"unreadCount": 3}
```

### 9.3 单条已读

```http
POST /api/notifications/{notificationId}/read
Authorization: Bearer <accessToken>
```

### 9.4 全部已读

```http
POST /api/notifications/read-all
Authorization: Bearer <accessToken>
```

## 10. 反馈

### 10.1 提交反馈

```http
POST /api/feedback
Content-Type: multipart/form-data
Authorization: Bearer <accessToken>
```

请求字段：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `content` | 是 | 反馈内容 |
| `contact` | 否 | 联系方式 |
| `pageLabel` | 否 | 页面名称 |
| `pageUrl` | 否 | 页面 URL |
| `images` | 否 | 截图，多文件 |

响应：

```json
{
  "id": 1,
  "userId": 2,
  "content": "反馈内容",
  "contact": "微信/手机号",
  "imageUrls": [],
  "pageLabel": "发布页",
  "pageUrl": "https://...",
  "status": "OPEN",
  "handlerNote": null,
  "createdAt": "2026-06-18T18:00:00",
  "updatedAt": "2026-06-18T18:00:00"
}
```

管理员处理为 `RESOLVED` 或 `CLOSED` 后，会给用户创建 `FEEDBACK_PROCESSED` 通知。

## 11. 地图地点

### 11.1 地点概览

```http
GET /api/map/places/overview?campusId=szu
Authorization: Bearer <accessToken>
```

响应：

```json
[
  {
    "campusId": "szu",
    "placeId": "place-id",
    "placeName": "荔山餐厅",
    "kind": "DINING",
    "lng": 113.0,
    "lat": 22.0,
    "postCount": 10,
    "unreadCount": 2,
    "latestPostAt": "2026-06-18T18:00:00"
  }
]
```

### 11.2 地点帖子

```http
GET /api/map/places/{placeId}/posts?campusId=szu&onlyUnread=true&sort=latest&page=0&size=20
Authorization: Bearer <accessToken>
```

### 11.3 标记地点已读

```http
POST /api/map/places/{placeId}/read?campusId=szu
Authorization: Bearer <accessToken>
```

响应为空。

## 12. 平台网页库

### 12.1 获取允许使用的平台库

```http
GET /api/web-project-libraries
```

免登录。

响应：

```json
[
  {
    "name": "gsap",
    "version": "3.13.0",
    "type": "js",
    "publicPath": "/web-libs/gsap/3.13.0/gsap.min.js",
    "globalName": "gsap",
    "allowedAliases": [],
    "enabled": true
  }
]
```

说明：

- 平台库用于 AI HTML、上传网页、模板二创。
- 当前也允许显式 HTTPS 第三方 JS/CSS/媒体资源，但平台库可优先重写和缓存。

## 13. 活动单例 API

活动页前端路由固定为 `/activity`。后台先管理一个活动单例，不做活动列表和多 slug。详细字段、阶段规则和后台操作见 [Activity 单活动页接口说明](activity-singleton-api-contract-2026-06-19.md)。

活动有四个阶段：

| 阶段 | 说明 |
|---|---|
| `registration` | 宣发报名阶段 |
| `building` | 正式开发与提交阶段 |
| `review_voting` | 评审与人气票阶段 |
| `awarded` | 获奖通报阶段 |

### 13.1 获取活动单例

```http
GET /api/activity
```

鉴权：免登录；带登录态时返回当前用户的报名、投稿和获奖状态。

响应至少包含：

```json
{
  "id": "aha-s1",
  "title": "Aha！啊哈 S1 爱你老己",
  "short_title": "Aha！啊哈 S1",
  "theme": "爱你老己",
  "slogan": "普通人用 AI 把创意做出来",
  "stage": "registration",
  "participant_count": 37,
  "participant_limit": 100,
  "poster_url": "/media/activity/aha-s1/poster.png",
  "content_html": "<h2>活动定位</h2><p>...</p>",
  "group_qr_url": "/media/activity/aha-s1/group-qr.png",
  "qa_group_qr_url": "/media/activity/aha-s1/qa-group-qr.png",
  "claim_qr_url": "/media/activity/aha-s1/service-qr.png",
  "registration": null,
  "my_submission": null,
  "my_award": null
}
```

说明：

- `theme` 是活动主题；`slogan` 是活动副标题。
- `content_html` 由后端消毒后返回，前端直接渲染。
- `registration` 不为空时，前端右侧卡片直接显示选手群二维码；未报名时显示报名按钮和答疑群二维码。

### 13.2 报名和报名状态

```http
POST /api/activity/registration
GET /api/activity/registration
Authorization: Bearer <accessToken>
```

报名请求：

```json
{
  "nickname": "荔枝同学",
  "wechat": "lychee_001",
  "participation_mode": "match",
  "project_idea": "做一个给自己写信的网页"
}
```

字段：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `nickname` | 是 | 活动展示昵称 |
| `wechat` | 是 | 选手群、队友联系和后续通知使用 |
| `participation_mode` | 是 | `solo` / `team` / `match` |
| `project_idea` | 否 | 作品方向 |

规则：

- `participation_mode=match` 表示比赛开始时由后台随机分配一位队友并提供联系方式。
- 报名成功返回 `group_qr_url`，用于展示选手群二维码。
- 已报名返回 `409 ACTIVITY_ALREADY_REGISTERED`。

### 13.3 活动投稿

活动投稿复用 HTML 草稿和帖子体系。

```http
GET /api/activity/submission/me
Authorization: Bearer <accessToken>
```

提交作品走现有 HTML 发布接口，并增加活动字段：

```http
POST /api/agent/html-draft/sessions/{sessionId}/publish
Authorization: Bearer <accessToken>
Content-Type: application/json
```

```json
{
  "title": "给自己写信的网页",
  "activity_id": "aha-s1",
  "activity_submission": true
}
```

作品来源：

| source_type | 说明 |
|---|---|
| `create_center` | 用户选择创作中心已有项目 |
| `zip_upload` | 用户上传 zip 网页项目 |
| `folder_upload` | 用户上传网页项目文件夹 |

说明：

- 上传 zip 或文件夹继续使用 `POST /api/agent/html-draft/projects/import`。
- 创作中心项目由 `GET /api/posts/me?status=APPROVED&page=0&size=50` 和 `GET /api/agent/html-draft/sessions?page=0&size=50` 聚合。
- 被驳回作品返回 `review_suggestion`；为空时前端显示默认修改建议。

### 13.4 投票作品流

```http
GET /api/activity/submissions?sort=random&page=0&size=24
```

鉴权：免登录；带登录态时返回 `liked_by_me`。

响应中的 `post` 至少包含：

```json
{
  "id": 123,
  "title": "给自己写信的网页",
  "cover_image_url": "https://assets.lychee-memoir.cn/cover.jpg",
  "web_project_render_url": "/api/posts/123/render?v=3",
  "like_count": 18,
  "comment_count": 4,
  "liked_by_me": false,
  "author": {
    "id": 1,
    "nickname": "荔枝同学",
    "avatar_url": "https://assets.lychee-memoir.cn/avatar.jpg"
  }
}
```

规则：

- 默认 `sort=random`，每次打开页面返回不同顺序。
- 后端返回 `random_seed`，前端翻页时带回，避免同一次分页重复。
- 点赞和取消点赞复用 `POST /api/posts/{postId}/like`、`DELETE /api/posts/{postId}/like`，必须登录。
- 点击作品卡片进入 `/works/{postId}`，详情页继续复用帖子详情接口。

### 13.5 获奖通报

```http
GET /api/activity/awards
```

鉴权：免登录；带登录态时返回 `my_award`。

说明：

- 公开榜单返回获奖项目、获奖用户、奖项、奖金、点赞数。
- `my_award` 不为空时，前端才显示“联系客服领奖”按钮。
- 领奖二维码来自 `claim_qr_url`，通常是官方客服二维码。

### 13.6 活动后台管理

后台接口需要管理员权限：

```http
GET /api/admin/activity
PUT /api/admin/activity
GET /api/admin/activity/registrations
GET /api/admin/activity/registrations/export
PATCH /api/admin/activity/registrations/{registrationId}
POST /api/admin/activity/team-assignments/randomize
GET /api/admin/activity/submissions
POST /api/admin/activity/submissions
PATCH /api/admin/activity/submissions/{submissionId}
POST /api/admin/activity/submissions/{submissionId}/feature
PUT /api/admin/activity/awards
POST /api/admin/activity/awards/publish
POST /api/admin/activity/awards/sync-featured
PATCH /api/admin/activity/awards/{awardId}/claim-status
PATCH /api/admin/activity/claim
```

后台职责：

- 配置单活动阶段、海报、正文、奖项、报名上限、选手群、答疑群、客服二维码。
- 管理报名，导出报名记录，处理异常报名，随机分配队友。
- 管理投稿审核状态，录入评委名次和人气奖，发布获奖榜单。
- 把获奖作品同步为精选项目。

## 14. 后台管理 API

后台接口前缀：

```text
/api/admin
```

鉴权：`Authorization: Bearer <admin accessToken>`，且用户必须是管理员。机器入库接口例外，见 15。

### 14.1 概览

```http
GET /api/admin/overview
```

响应：

```json
{
  "users": {"total": 100},
  "posts": {"pending": 2, "approved": 80},
  "comments": {"pending": 1},
  "knowledge": {"active": 1000},
  "recentIngestionJobs": []
}
```

### 14.2 用户管理

```http
GET /api/admin/users?keyword=173&disabled=false&include_deleted=false&page=0&size=20
POST /api/admin/users/{userId}/disable
POST /api/admin/users/{userId}/enable
DELETE /api/admin/users/{userId}
```

用户响应：

```json
{
  "id": 1,
  "phone": "17366754206",
  "nickname": "Ice",
  "avatarUrl": "...",
  "lycheeCount": 100,
  "disabled": false,
  "tokenVersion": 1,
  "lastLoginAt": "2026-06-18T18:00:00",
  "deletedAt": null,
  "createdAt": "2026-06-18T18:00:00",
  "updatedAt": "2026-06-18T18:00:00"
}
```

### 14.3 反馈管理

```http
GET /api/admin/feedback?status=OPEN&keyword=bug&page=0&size=20
GET /api/admin/feedback/{feedbackId}
PATCH /api/admin/feedback/{feedbackId}
Content-Type: application/json
```

更新请求：

```json
{
  "status": "RESOLVED",
  "handlerNote": "问题已处理"
}
```

说明：

- `status=RESOLVED` 或 `CLOSED` 会通知反馈用户。
- `handler_note` 也兼容。

### 14.4 帖子审核管理

```http
GET /api/admin/posts?status=PENDING&campus_id=szu&keyword=荔枝&page=0&size=20
GET /api/admin/posts/{postId}
POST /api/admin/posts/{postId}/approve
POST /api/admin/posts/{postId}/reject
DELETE /api/admin/posts/{postId}
```

拒绝请求：

```json
{"reason": "原因"}
```

后台帖子响应包含：

- HTML render URL
- 第三方脚本/CSS/资源 URL
- 风险标记 `riskFlags`
- 镜像资产快照
- 作者、点赞、评论数

### 14.5 HTML 帖子更新审核

```http
GET /api/admin/post-updates?status=PENDING&post_id=123&page=0&size=20
GET /api/admin/post-updates/{submissionId}
POST /api/admin/post-updates/{submissionId}/approve
POST /api/admin/post-updates/{submissionId}/reject
```

拒绝请求：

```json
{"reason": "原因"}
```

说明：

- 这是已发布 HTML 原帖修改后的审核单。
- 通过后应用新 revision 到原帖，原 `postId` 不变。

### 14.6 评论审核管理

```http
GET /api/admin/comments?post_id=123&status=PENDING&keyword=xxx&page=0&size=20
POST /api/admin/comments/{commentId}/approve
POST /api/admin/comments/{commentId}/reject
DELETE /api/admin/comments/{commentId}
```

拒绝请求：

```json
{"reason": "原因"}
```

### 14.7 知识库文档管理

```http
GET /api/admin/knowledge/documents?status=ACTIVE&category=CAMPUS_LIFE&source_type=wechat_article&keyword=荔枝&page=0&size=20
GET /api/admin/knowledge/documents/{documentId}
POST /api/admin/knowledge/documents/upload
PATCH /api/admin/knowledge/documents/{documentId}/status
DELETE /api/admin/knowledge/documents/{documentId}
```

上传文档：

```http
POST /api/admin/knowledge/documents/upload
Content-Type: multipart/form-data
```

字段：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `file` | 是 | 知识文档 |
| `title` | 否 | 标题 |
| `department` | 否 | 部门 |
| `sourceUrl` / `source_url` | 否 | 来源 URL |
| `sourceType` / `source_type` | 否 | 来源类型 |
| `category` | 否 | 知识分类 |
| `official` | 否 | 是否官方 |
| `publishTime` / `publish_time` | 否 | 发布时间 |

更新状态：

```json
{"status": "DISABLED"}
```

### 14.8 知识库维护任务

管理员登录态接口：

```http
POST /api/admin/knowledge/ingest/static-assets
POST /api/admin/knowledge/ingest/wechat-articles
POST /api/admin/knowledge/ingest/academic-calendars
POST /api/admin/knowledge/ingest/embeddings
POST /api/admin/knowledge/ingest/tags
POST /api/admin/knowledge/ingest/metadata
```

响应 `IngestionJobResponse`：

```json
{
  "id": 1,
  "jobType": "WECHAT_ARTICLES",
  "requestId": "uuid",
  "status": "PARTIAL_SUCCEEDED",
  "totalCount": 10,
  "successCount": 8,
  "failedCount": 2,
  "skippedCount": 0,
  "errorMessage": "2 articles skipped",
  "errorDetails": "...",
  "startedAt": "2026-06-18T18:00:00",
  "finishedAt": "2026-06-18T18:00:05"
}
```

### 14.9 OSS 元数据修复

```http
POST /api/admin/storage/oss/normalize-metadata?prefix=web-projects/&limit=100
```

场景：批量修复 OSS Content-Type / metadata。

## 15. 机器入库接口

这两个接口在 `SecurityConfig` 中放行，不需要管理员 JWT，但必须校验 `X-Ingestion-Token`。

### 15.1 公文通 Excel 上传

```http
POST /api/admin/knowledge/ingest/szu-board-excel-upload
Content-Type: multipart/form-data
X-Ingestion-Token: <SZU_BOARD_INGEST_TOKEN>
```

字段：

| 字段 | 必填 | 默认 | 说明 |
|---|---:|---|---|
| `file` | 是 | - | `.xlsx` 文件 |
| `request_id` | 否 | 后端生成 | 排查 ID |
| `backfill_metadata` | 否 | `true` | 是否生成完整搜索 metadata |
| `backfill_embeddings` | 否 | `false` | 是否同步生成向量 |

建议爬虫默认：

```text
backfill_metadata=true
backfill_embeddings=false
```

这样上传不会因为 embedding 阶段过慢阻塞，关键词和 metadata 可先检索。

### 15.2 微信公众号文章批量上传

```http
POST /api/admin/knowledge/ingest/wechat-articles-upload
Content-Type: application/json
X-Ingestion-Token: <WECHAT_INGEST_TOKEN>
```

请求：

```json
{
  "requestId": "uuid",
  "sourceType": "WECHAT_MP",
  "articles": [
    {
      "mpName": "深圳大学",
      "mpId": "MzA...",
      "articleId": "MzA...-2247488888",
      "title": "关于某某活动的通知",
      "url": "https://mp.weixin.qq.com/s/xxxxx",
      "content": "文章正文...",
      "summary": "文章摘要",
      "publishTime": "2026-06-09T08:30:00+08:00",
      "coverUrl": "https://mmbiz.qpic.cn/...",
      "fetchedAt": "2026-06-09T09:00:00"
    }
  ]
}
```

字段说明：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `requestId` | 否 | 爬虫本次批量任务 ID |
| `sourceType` | 建议 | 固定 `WECHAT_MP` |
| `articles` | 是 | 文章数组，默认单批上限后端配置，建议不超过 200 |
| `articles[].title` | 是 | 标题 |
| `articles[].url` | 是 | 原文 URL，去 fragment 后作为幂等依据 |
| `articles[].content` | 是 | 正文 |
| `mpName` / `mpId` / `articleId` | 否 | 公众号信息 |
| `summary` / `publishTime` / `coverUrl` / `fetchedAt` | 否 | 元数据 |

入库规则：

- 内部保存 `sourceType=wechat_article`。
- `official=false`，公众号不当作官方公文通。
- `department=微信公众号：<mpName>`。
- 同 URL 重复上传会更新，不重复插入。

响应同 `IngestionJobResponse`。

## 16. 本地媒体资源

当使用本地存储模式时，媒体资源通过以下路径公开：

```http
GET /api/media/**
```

免登录。

生产通常使用 OSS / `assets.lychee-memoir.cn`，前端不应手写 `/api/media` 依赖。

## 17. 前端重点接入建议

1. AI 图片必须优先使用异步接口 `/api/posts/images/ai-generate/jobs`、`/api/posts/images/ai-edit/jobs`，不要再接旧同步接口。
2. AI HTML 必须使用 `/api/agent/html-draft/jobs`，不要接旧同步 `/api/agent/html-draft`，该旧接口已删除。
3. HTML 帖详情不要读取完整 `body/projectFiles` 渲染，使用 `webProjectRenderUrl` iframe。
4. HTML iframe 固定使用：

```html
<iframe sandbox="allow-scripts allow-popups" src="..."></iframe>
```

5. 普通图文发帖页建议进入页面先 `GET /api/posts/draft`，编辑中防抖 `PUT /api/posts/draft`，发布用 `POST /api/posts/draft/publish`。
6. AI 图片 job 如果带草稿快照，完成后会自动追加到草稿；用户离开页面后可通过通知和草稿恢复。
7. 通知中心要兼容 `actor=null` 的系统通知。
8. 支付相关接口全部 `no-store`，不要做 CDN 缓存。
9. `/api/posts/{id}/render?v=...` 可以配置 CDN/ESA 缓存；普通 `/api/posts/{id}` 不建议缓存。
10. 模板列表 `/api/html-templates` 不返回完整 HTML，只有详情或使用模板时才取完整内容。
