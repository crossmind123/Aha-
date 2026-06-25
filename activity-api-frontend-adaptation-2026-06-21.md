# 活动接口前端适配差异说明

更新时间：2026-06-21

适用后端：`lychee-memoir-api`

对比来源：`activity-singleton-api-contract-2026-06-19(1).md`

本文只说明“原接口文档”和“当前后端已实现接口”的差异，前端适配以本文为准。当前仍然是单活动模式，活动公开 ID 固定为 `aha-s1`。

## 1. 总体结论

原文档的大方向保留：活动页、报名、提交作品、作品流、投票、获奖榜单、后台管理都已实现。

实际实现时做了这些关键调整：

| 类型 | 原文档 | 当前实现 |
| --- | --- | --- |
| 枚举值 | 多数示例是小写，例如 `registration`、`solo`、`pending_review` | 后端返回大写枚举，例如 `REGISTRATION`、`SOLO`、`PENDING_REVIEW` |
| ID 类型 | 示例里很多是字符串 ID，例如 `sub_123`、`reg_123` | 除 `activity_id` 外，报名、投稿、队伍、奖项、用户、帖子 ID 都是数字 |
| 我的报名接口 | 示例返回 `{ "registration": {...} }` | 当前直接返回报名对象；未报名返回 `null` |
| 我的投稿接口 | 示例返回 `{ "submission": {...} }` | 当前直接返回投稿对象；未投稿返回 `null` |
| 投票能力 | 原建议复用帖子点赞 `/api/posts/{postId}/like` | 当前使用活动独立投票 `/api/activity/submissions/{submissionId}/vote` |
| 投票数字段 | 原文档主要看 `post.like_count` / `liked_by_me` | 当前活动投票看 `submission.vote_count` / `voted_by_me` |
| 二维码隐私 | 示例里活动接口始终返回 `group_qr_url` / `claim_qr_url` | 未报名用户不返回选手群二维码；未获奖用户不返回领奖二维码 |
| 后台活动响应 | 原示例把活动字段和统计平铺 | 当前返回 `{ activity, stats, updated_by, updated_at }` |
| 精选同步 | 原文档有单个投稿 feature 建议接口 | 当前实现为获奖作品批量同步 `/api/admin/activity/awards/sync-featured` |
| 报名导出 | 原文档建议 `GET /api/admin/activity/registrations/export` | 当前未实现 |

JSON 字段命名仍然是 snake_case。Java DTO 里是 camelCase，但项目配置了 Jackson `SNAKE_CASE`，所以前端实际看到的是 `short_title`、`participant_count`、`activity_submission` 这类字段。

## 2. 枚举值变化

前端不要再按小写枚举判断，统一按当前后端大写值适配。

### 2.1 活动阶段 `stage`

| 原文档示例 | 当前实现 |
| --- | --- |
| `registration` | `REGISTRATION` |
| `building` | `BUILDING` |
| `review_voting` | `REVIEW_VOTING` |
| `awarded` | `AWARDED` |

### 2.2 参赛方式 `participation_mode`

| 原文档示例 | 当前实现 |
| --- | --- |
| `solo` | `SOLO` |
| `team` | `TEAM` |
| `match` | `MATCH` |

### 2.3 报名状态 `registration.status`

| 原文档示例 | 当前实现 |
| --- | --- |
| `active` | `ACTIVE` |
| `cancelled` | `CANCELLED` |
| `invalid` | `INVALID` |

### 2.4 投稿来源 `source_type`

| 原文档示例 | 当前实现 |
| --- | --- |
| `create_center` | `CREATE_CENTER` |
| `zip_upload` | `ZIP_UPLOAD` |
| `folder_upload` | `FOLDER_UPLOAD` |

### 2.5 投稿状态 `submission.status`

| 原文档示例 | 当前实现 |
| --- | --- |
| `draft` | `DRAFT` |
| `pending_review` | `PENDING_REVIEW` |
| `approved` | `APPROVED` |
| `rejected` | `REJECTED` |
| `withdrawn` | `WITHDRAWN` |

### 2.6 队伍来源、奖项、领奖状态

| 字段 | 当前取值 |
| --- | --- |
| `team_assignment.source` | `MANUAL` / `RANDOM_MATCH` |
| `award_type` | `JUDGE` / `POPULARITY` / `OTHER` |
| `claim_status` | `AVAILABLE` / `CLAIMED` |

## 3. 用户侧接口差异

### 3.1 `GET /api/activity`

原文档基本可用，但当前实现有两个隐私规则：

- 未报名用户：`group_qr_url` 返回 `null`。
- 未获奖用户：`claim_qr_url` 返回 `null`。

已登录时，如果用户已报名，会返回 `registration`；如果用户已投稿，会返回 `my_submission`；如果用户获奖，会返回 `my_award`。

当前响应结构：

```json
{
  "id": "aha-s1",
  "title": "Aha！啊哈 S1 爱你老己",
  "short_title": "Aha！啊哈 S1",
  "season": "S1",
  "theme": "爱你老己",
  "slogan": "普通人用 AI 把创意做出来",
  "stage": "REGISTRATION",
  "stage_label": "报名中",
  "participant_count": 37,
  "participant_limit": 100,
  "submission_count": 0,
  "registration_enabled": true,
  "submission_enabled": false,
  "voting_enabled": false,
  "poster_url": "/media/activity/aha-s1/poster.png",
  "qa_group_qr_url": "/media/activity/aha-s1/qa-group-qr.png",
  "group_qr_url": null,
  "claim_qr_url": null,
  "content_html": "<h2>活动定位</h2><p>...</p>",
  "prizes": [],
  "registration": null,
  "my_submission": null,
  "my_award": null,
  "award_summary": {
    "published_at": null,
    "winner_count": 0,
    "featured_synced_count": 0,
    "popular_award_post_id": null
  }
}
```

前端适配：

- 阶段判断用大写：`REGISTRATION` / `BUILDING` / `REVIEW_VOTING` / `AWARDED`。
- 选手群二维码优先从 `registration.group_qr_url` 取；活动级 `group_qr_url` 只有已报名用户才会有。
- 领奖二维码只有 `my_award != null` 时才会返回。

### 3.2 `POST /api/activity/registration`

路径不变。请求字段名仍然是 snake_case，但枚举值要传大写。

原文档：

```json
{
  "participation_mode": "solo"
}
```

当前应传：

```json
{
  "nickname": "荔枝同学",
  "wechat": "lychee_001",
  "participation_mode": "SOLO",
  "project_idea": "做一个给自己写信的网页"
}
```

当前响应直接是报名对象：

```json
{
  "id": 123,
  "user_id": 1,
  "nickname": "荔枝同学",
  "wechat": "lychee_001",
  "participation_mode": "SOLO",
  "project_idea": "做一个给自己写信的网页",
  "status": "ACTIVE",
  "admin_note": null,
  "group_qr_url": "/media/activity/aha-s1/group-qr.png",
  "team_assignment": null,
  "created_at": "2026-06-21T16:00:00",
  "updated_at": "2026-06-21T16:00:00"
}
```

### 3.3 `GET /api/activity/registration`

原文档说未报名返回：

```json
{ "registration": null }
```

当前实现：未报名直接返回 `null`，已报名直接返回报名对象。

前端适配：

```ts
const registration = await api.get('/api/activity/registration')
if (!registration) {
  // 未报名
}
```

不要再取 `response.registration`。

### 3.4 投稿接口 `POST /api/activity/submissions`

这是当前新增的独立投稿接口。原文档里提到可以“直接用 post_id 生成活动投稿记录”，当前已经实现为这个接口。

请求：

```json
{
  "post_id": 123,
  "source_type": "CREATE_CENTER",
  "title": "给自己写信的网页",
  "excerpt": "一个给未来自己的网页信箱。"
}
```

当前响应直接是投稿对象：

```json
{
  "id": 456,
  "activity_id": "aha-s1",
  "user_id": 1,
  "post_id": 123,
  "source_type": "CREATE_CENTER",
  "status": "PENDING_REVIEW",
  "status_label": "待审核",
  "title": "给自己写信的网页",
  "excerpt": "一个给未来自己的网页信箱。",
  "review_suggestion": null,
  "reject_reason": null,
  "featured_synced": false,
  "vote_count": 0,
  "voted_by_me": false,
  "post": {
    "id": 123,
    "title": "给自己写信的网页",
    "excerpt": "一个给未来自己的网页信箱。",
    "content_type": "HTML",
    "cover_image_url": "https://assets.example/cover.jpg",
    "web_project_render_url": null,
    "status": "PENDING",
    "like_count": 0,
    "comment_count": 0,
    "liked_by_me": false,
    "author": {
      "id": 1,
      "nickname": "荔枝同学",
      "avatar_url": "https://assets.example/avatar.jpg"
    }
  },
  "submitted_at": "2026-06-21T16:00:00",
  "updated_at": "2026-06-21T16:00:00"
}
```

规则补充：

- 必须先报名，否则 `409 ACTIVITY_REGISTRATION_REQUIRED`。
- 只能提交自己的帖子，否则 `403 POST_ACCESS_DENIED`。
- 必须是 HTML 帖，否则 `422 ACTIVITY_SUBMISSION_INVALID`。
- 当前只有 `BUILDING` 阶段且 `submission_enabled=true` 才能提交。

### 3.5 HTML 草稿发布并投稿

原文档中的接口已实现：

```http
POST /api/agent/html-draft/sessions/{sessionId}/publish
```

请求字段有一个改动：增加了 `activity_source_type`，用于明确来源。

当前请求：

```json
{
  "revision_no": 3,
  "title": "给自己写信的网页",
  "campus_id": "szu",
  "place_id": null,
  "category": "OTHER",
  "cover_image_url": "https://assets.example/cover.jpg",
  "activity_id": "aha-s1",
  "activity_submission": true,
  "activity_source_type": "ZIP_UPLOAD"
}
```

响应沿用原发布响应，并新增：

```json
{
  "post_id": 123,
  "post_status": "PENDING",
  "created_new_post": true,
  "message": "作品已提交审核",
  "post": {},
  "activity_submission": {
    "id": 456,
    "activity_id": "aha-s1",
    "post_id": 123,
    "source_type": "ZIP_UPLOAD",
    "status": "PENDING_REVIEW",
    "status_label": "待审核"
  }
}
```

前端适配：

- 如果只是正常发布 HTML 帖，不传 `activity_submission`。
- 如果要同时作为活动作品提交，传 `activity_submission: true`。
- 上传 zip 后发布，建议传 `activity_source_type: "ZIP_UPLOAD"`。
- 上传文件夹后发布，建议传 `activity_source_type: "FOLDER_UPLOAD"`。
- 使用创作中心已有项目，建议传 `activity_source_type: "CREATE_CENTER"`。

### 3.6 `GET /api/activity/submission/me`

原文档说未提交返回：

```json
{ "submission": null }
```

当前实现：未提交直接返回 `null`，已提交直接返回投稿对象。

前端适配：

```ts
const submission = await api.get('/api/activity/submission/me')
if (!submission) {
  // 未提交作品
}
```

不要再取 `response.submission`。

### 3.7 `GET /api/activity/submissions`

路径不变。参数可继续用：

```http
GET /api/activity/submissions?sort=RANDOM&page=0&size=24
GET /api/activity/submissions?sort=LATEST&page=0&size=24
GET /api/activity/submissions?sort=POPULAR&page=0&size=24
```

当前后端会把 `sort` 转大写，所以前端传 `random` 也能兼容；但建议统一传大写。

当前响应：

```json
{
  "items": [
    {
      "id": 456,
      "activity_id": "aha-s1",
      "post_id": 123,
      "source_type": "FOLDER_UPLOAD",
      "status": "APPROVED",
      "status_label": "已通过",
      "title": "给自己写信的网页",
      "excerpt": "一个给未来自己的网页信箱。",
      "vote_count": 18,
      "voted_by_me": false,
      "post": {
        "id": 123,
        "title": "给自己写信的网页",
        "content_type": "HTML",
        "cover_image_url": "https://assets.example/cover.jpg",
        "web_project_render_url": "/api/posts/123/render?v=3",
        "status": "APPROVED",
        "like_count": 5,
        "comment_count": 2,
        "liked_by_me": false,
        "author": {
          "id": 1,
          "nickname": "荔枝同学",
          "avatar_url": "https://assets.example/avatar.jpg"
        }
      }
    }
  ],
  "page": 0,
  "size": 24,
  "total_elements": 36,
  "total_pages": 2,
  "has_next": true,
  "random_seed": "aha-s1-uuid"
}
```

前端适配：

- 活动投票数显示 `vote_count`。
- 活动是否已投票显示 `voted_by_me`。
- 帖子点赞数 `post.like_count` 仍然保留，但它不是活动人气票。
- 卡片详情仍然跳现有帖子详情页。
- `web_project_render_url` 只有帖子 `APPROVED` 后才会有。

### 3.8 投票接口变化

原文档建议复用帖子点赞：

```http
POST /api/posts/{postId}/like
DELETE /api/posts/{postId}/like
```

当前活动投票不能用帖子点赞，必须用独立活动投票接口：

```http
POST /api/activity/submissions/{submissionId}/vote
DELETE /api/activity/submissions/{submissionId}/vote
```

响应是更新后的投稿对象。

前端适配：

```ts
await api.post(`/api/activity/submissions/${submission.id}/vote`)
await api.delete(`/api/activity/submissions/${submission.id}/vote`)
```

规则：

- 必须登录。
- 只有 `REVIEW_VOTING` 阶段且 `voting_enabled=true` 才能投票。
- 只能给 `APPROVED` 投稿投票。
- 不能给自己的活动作品投票，会返回 `400 ACTIVITY_VOTE_SELF_FORBIDDEN`。
- 同一用户对同一投稿只能投一票。

### 3.9 `GET /api/activity/awards`

路径不变。当前奖项返回增加了 `award_type` 和数字 ID。

```json
{
  "activity_id": "aha-s1",
  "stage": "AWARDED",
  "title": "Aha！啊哈 S1 爱你老己",
  "claim_qr_url": null,
  "award_summary": {
    "published_at": "2026-07-08T20:00:00",
    "winner_count": 4,
    "featured_synced_count": 4,
    "popular_award_post_id": 123
  },
  "my_award": null,
  "awards": [
    {
      "id": 1,
      "award_type": "JUDGE",
      "rank": 1,
      "title": "一等奖",
      "prize_value": "$200",
      "submission_id": 456,
      "claim_status": "AVAILABLE",
      "winner": {
        "user_id": 1,
        "nickname": "荔枝同学",
        "avatar_url": "https://assets.example/avatar.jpg"
      },
      "post": {},
      "judge_comment": "问题真实，完成度高。",
      "published_at": "2026-07-08T20:00:00"
    }
  ]
}
```

前端适配：

- 只有登录且当前用户获奖时，`my_award` 非空。
- 只有 `my_award` 非空时，`claim_qr_url` 才会返回。
- 人气奖不要再依赖 `rank=99`，优先看 `award_type === "POPULARITY"`。

## 4. 后台接口差异

后台前缀仍然是：

```http
/api/admin/activity
```

### 4.1 `GET /api/admin/activity`

原文档示例是平铺字段，当前响应是包装结构：

```json
{
  "activity": {
    "id": "aha-s1",
    "title": "Aha！啊哈 S1 爱你老己",
    "stage": "REGISTRATION",
    "group_qr_url": "/media/activity/aha-s1/group-qr.png",
    "claim_qr_url": "/media/activity/aha-s1/service-qr.png"
  },
  "stats": {
    "participant_count": 37,
    "submission_count": 18,
    "approved_submission_count": 12
  },
  "updated_by": 1,
  "updated_at": "2026-06-21T16:00:00"
}
```

后台页面读取配置时要取 `response.activity`，统计取 `response.stats`。

### 4.2 `PUT /api/admin/activity`

路径不变。枚举值传大写。

请求：

```json
{
  "title": "Aha！啊哈 S1 爱你老己",
  "short_title": "Aha！啊哈 S1",
  "season": "S1",
  "theme": "爱你老己",
  "slogan": "普通人用 AI 把创意做出来",
  "stage": "REGISTRATION",
  "stage_label": "报名中",
  "registration_enabled": true,
  "submission_enabled": false,
  "voting_enabled": false,
  "participant_limit": 100,
  "max_submissions_per_user": 1,
  "poster_url": "/media/activity/aha-s1/poster.png",
  "group_qr_url": "/media/activity/aha-s1/group-qr.png",
  "qa_group_qr_url": "/media/activity/aha-s1/qa-group-qr.png",
  "claim_qr_url": "/media/activity/aha-s1/service-qr.png",
  "claim_note": "获奖同学请添加客服领取奖励。",
  "content_html": "<h2>活动定位</h2><p>...</p>",
  "prizes": [
    { "title": "一等奖", "value": "$200", "note": "顶级 AI 使用额度" }
  ]
}
```

响应同 `GET /api/admin/activity` 的包装结构。

### 4.3 `GET /api/admin/activity/registrations`

路径不变。查询参数枚举改成大写：

```http
GET /api/admin/activity/registrations?participation_mode=SOLO&status=ACTIVE&page=0&size=20
```

响应还是标准分页：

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

### 4.4 未实现：报名导出

原文档建议：

```http
GET /api/admin/activity/registrations/export
```

当前未实现。前端后台不要接这个入口，或者先隐藏导出按钮。

### 4.5 `PATCH /api/admin/activity/registrations/{registrationId}`

路径不变。请求枚举改成大写。

```json
{
  "nickname": "荔枝同学",
  "wechat": "lychee_new",
  "participation_mode": "MATCH",
  "project_idea": "做一个给自己写信的网页",
  "status": "ACTIVE",
  "admin_note": "用户微信号填错，已人工修正。"
}
```

### 4.6 `POST /api/admin/activity/team-assignments/randomize`

路径不变。响应里的 `source` 为大写 `RANDOM_MATCH`。

```json
{
  "seed": "aha-s1-2026-random-team",
  "allow_single_leftover": true,
  "dry_run": false
}
```

响应：

```json
{
  "activity_id": "aha-s1",
  "source": "RANDOM_MATCH",
  "seed": "aha-s1-2026-random-team",
  "created_team_count": 12,
  "matched_registration_count": 24,
  "leftover_registration_count": 1,
  "teams": []
}
```

### 4.7 `GET /api/admin/activity/submissions`

路径不变。查询参数枚举改成大写：

```http
GET /api/admin/activity/submissions?status=PENDING_REVIEW&source_type=ZIP_UPLOAD&award_only=false&page=0&size=20
```

当前列表项和用户侧 `SubmissionResponse` 基本一致，包含 `vote_count`、`voted_by_me`、`post` 快照。

### 4.8 `POST /api/admin/activity/submissions`

原文档里支持 `status`、`admin_note`。当前实现的创建 DTO 不接收这两个字段。

当前支持字段：

```json
{
  "user_id": 1,
  "post_id": 123,
  "source_type": "CREATE_CENTER",
  "title": "给自己写信的网页",
  "excerpt": "一个给未来自己的网页信箱。"
}
```

说明：

- 如果不传 `user_id`，默认使用当前管理员自己的 user_id。
- 当前后台创建会跳过阶段检查，但仍要求用户已报名、帖子属于该用户、帖子是 HTML。
- 创建后的投稿状态由帖子状态决定：帖子已审核通过则 `APPROVED`，否则 `PENDING_REVIEW`。

### 4.9 审核活动投稿

当前额外实现了两个明确接口：

```http
POST /api/admin/activity/submissions/{submissionId}/approve
POST /api/admin/activity/submissions/{submissionId}/reject
```

拒绝请求：

```json
{
  "review_suggestion": "请补充作品说明，并确认页面可以正常打开。"
}
```

注意：

- 这两个接口只改活动投稿状态。
- 帖子本身审核仍然走原有帖子审核接口。
- 活动作品流只展示 `submission.status=APPROVED` 且 `post.status=APPROVED` 的投稿。

### 4.10 `PATCH /api/admin/activity/submissions/{submissionId}`

原文档里有 `judge_score`、`judge_note`、`award_rank`、`award_title`。当前这些评奖字段不在投稿更新接口里改，已经拆到 `PUT /api/admin/activity/awards`。

当前支持字段：

```json
{
  "status": "APPROVED",
  "title": "给自己写信的网页",
  "excerpt": "一个给未来自己的网页信箱。",
  "review_suggestion": null,
  "admin_note": "后台备注"
}
```

### 4.11 未实现：单个投稿 feature

原文档建议：

```http
POST /api/admin/activity/submissions/{submissionId}/feature
```

当前未实现。当前精选同步只针对获奖作品，使用：

```http
POST /api/admin/activity/awards/sync-featured
```

### 4.12 `PUT /api/admin/activity/awards`

路径不变。当前奖项保存项增加 `award_type`，原来的 `judge_note` 对外返回为 `judge_comment`。

```json
{
  "awards": [
    {
      "submission_id": 456,
      "award_type": "JUDGE",
      "award_rank": 1,
      "award_title": "一等奖",
      "prize_value": "$200",
      "judge_score": 92,
      "judge_note": "问题真实，完成度高。"
    },
    {
      "submission_id": 789,
      "award_type": "POPULARITY",
      "award_rank": 99,
      "award_title": "人气奖",
      "prize_value": "$50",
      "judge_score": null,
      "judge_note": null
    }
  ],
  "sync_featured": true,
  "publish_now": false,
  "published_at": null
}
```

响应是 `AwardsResponse`。

### 4.13 `POST /api/admin/activity/awards/publish`

路径不变。响应不是原文档里的 `{ message, synced_count }` 简化结构，而是完整 `AwardsResponse`。

```json
{
  "published_at": "2026-07-08T20:00:00",
  "sync_featured": true
}
```

发布后会把活动阶段切到 `AWARDED`。

### 4.14 `POST /api/admin/activity/awards/sync-featured`

路径不变。当前响应是统计对象：

```json
{
  "participant_count": 37,
  "submission_count": 18,
  "approved_submission_count": 12
}
```

不是原文档里的 `{ synced_count, message }`。

### 4.15 `PATCH /api/admin/activity/awards/{awardId}/claim-status`

路径不变。枚举大写：

```json
{
  "claim_status": "CLAIMED",
  "claim_note": "用户已添加客服并完成额度发放。"
}
```

响应是单个 `AwardResponse`。

### 4.16 `PATCH /api/admin/activity/claim`

路径不变。响应是 `AdminActivityResponse` 包装结构。

```json
{
  "claim_qr_url": "/media/activity/aha-s1/service-qr.png",
  "claim_note": "获奖同学请添加官方客服领取奖励。"
}
```

## 5. 当前真实接口速查

### 5.1 用户侧

| 方法 | 路径 | 鉴权 | 说明 |
| --- | --- | --- | --- |
| GET | `/api/activity` | 可选 | 当前活动单例 |
| POST | `/api/activity/registration` | 需要 | 活动报名 |
| GET | `/api/activity/registration` | 需要 | 我的报名，未报名返回 `null` |
| POST | `/api/activity/submissions` | 需要 | 用已有 HTML 帖创建活动投稿 |
| GET | `/api/activity/submission/me` | 需要 | 我的投稿，未投稿返回 `null` |
| GET | `/api/activity/submissions` | 可选 | 活动作品流 |
| POST | `/api/activity/submissions/{submissionId}/vote` | 需要 | 活动投票 |
| DELETE | `/api/activity/submissions/{submissionId}/vote` | 需要 | 取消活动投票 |
| GET | `/api/activity/awards` | 可选 | 获奖榜单 |
| POST | `/api/agent/html-draft/sessions/{sessionId}/publish` | 需要 | 发布 HTML 草稿时可同时创建活动投稿 |

公开放行的活动接口是：

- `GET /api/activity`
- `GET /api/activity/submissions`
- `GET /api/activity/awards`

其他活动接口需要登录。

### 5.2 后台侧

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/admin/activity` | 获取后台活动配置和统计 |
| PUT | `/api/admin/activity` | 保存活动配置 |
| GET | `/api/admin/activity/registrations` | 报名列表 |
| PATCH | `/api/admin/activity/registrations/{registrationId}` | 修改报名 |
| POST | `/api/admin/activity/team-assignments/randomize` | 随机队友分配 |
| GET | `/api/admin/activity/submissions` | 投稿列表 |
| POST | `/api/admin/activity/submissions` | 后台手动创建投稿 |
| POST | `/api/admin/activity/submissions/{submissionId}/approve` | 通过活动投稿 |
| POST | `/api/admin/activity/submissions/{submissionId}/reject` | 拒绝活动投稿 |
| PATCH | `/api/admin/activity/submissions/{submissionId}` | 修改活动投稿字段 |
| PUT | `/api/admin/activity/awards` | 保存获奖结果 |
| POST | `/api/admin/activity/awards/publish` | 发布获奖榜单 |
| POST | `/api/admin/activity/awards/sync-featured` | 同步获奖作品为精选 |
| PATCH | `/api/admin/activity/awards/{awardId}/claim-status` | 修改领奖状态 |
| PATCH | `/api/admin/activity/claim` | 修改领奖配置 |

当前未实现：

- `GET /api/admin/activity/registrations/export`
- `POST /api/admin/activity/submissions/{submissionId}/feature`

## 6. 前端最容易踩坑的点

1. 不要用小写枚举做判断。

前端应该判断：

```ts
activity.stage === 'REGISTRATION'
submission.status === 'APPROVED'
registration.participation_mode === 'MATCH'
```

2. 不要再用帖子点赞作为活动投票。

活动页人气票用：

```http
POST /api/activity/submissions/{submissionId}/vote
DELETE /api/activity/submissions/{submissionId}/vote
```

3. `GET /api/activity/registration` 和 `GET /api/activity/submission/me` 没有外层包装。

未报名/未投稿时直接返回 `null`。

4. 选手群二维码和领奖二维码有权限控制。

- 未报名：`group_qr_url = null`
- 未获奖：`claim_qr_url = null`

5. 奖项字段已经独立出来。

投稿对象里不再承担 `award_rank`、`award_title`、`judge_score`、`judge_note` 这些字段。获奖页和后台评奖请使用 awards 接口。

6. 活动作品展示要同时看两个状态。

后端列表已过滤，但前端详情或后台展示时注意：

- 活动投稿状态：`submission.status`
- 帖子审核状态：`submission.post.status`

只有两者都通过，作品才适合公开展示和 iframe 渲染。

## 7. 错误码补充

当前实现除原文档列出的错误码外，还会出现：

| HTTP | code | 含义 |
| --- | --- | --- |
| 409 | `ACTIVITY_REGISTRATION_REQUIRED` | 提交作品前必须先报名 |
| 403 | `POST_ACCESS_DENIED` | 只能提交自己的作品 |
| 400 | `ACTIVITY_VOTE_SELF_FORBIDDEN` | 不能给自己的活动作品投票 |
| 404 | `ACTIVITY_REGISTRATION_NOT_FOUND` | 报名记录不存在 |
| 404 | `ACTIVITY_AWARD_NOT_FOUND` | 获奖记录不存在 |
| 403 | `USER_DISABLED` | 账号已被禁用 |
| 409 | `POST_DELETED` | 作品帖子已删除 |

