# Activity 单活动页接口说明

更新时间：2026-06-20

适用后端：`lychee-memoir-api`

当前前端路由固定为 `/activity`。后台先只管理一个活动单例，暂时不做活动列表和多 slug。

本文档是 `current-api-full.md` 的活动单例细化稿。总文档保留接口总览；活动阶段、字段、后台操作以本文档为准。

## 1. 文档约定

字段命名：

- 活动域新增 JSON 字段以 snake_case 为准，例如 `group_qr_url`、`activity_submission`、`random_seed`。
- 前端 mapper 同时兼容 camelCase，方便后端 DTO 迁移。
- 复用既有接口时沿用原接口字段，不强行改名。

接口块顺序：

- 路径与鉴权。
- 场景。
- 请求。
- 响应。
- 字段说明。
- 规则。

本文档分两部分：

- 前端接口：给 `/activity` 页面、报名、作品提交、投票、获奖通报使用。
- 后台管理接口：给后台配置活动、审核投稿、录入评审结果、同步精选、配置领奖渠道使用。

## 2. 基本模型

活动页有四个阶段：

| 阶段值 | 含义 | 前端形态 |
| --- | --- | --- |
| `registration` | 宣发报名阶段 | 左侧海报正文，右侧报名卡片 |
| `building` | 正式开发与提交阶段 | 左侧海报正文，右侧提交作品卡片 |
| `review_voting` | 评审与人气票阶段 | 类似首页的活动作品流 |
| `awarded` | 获奖通报阶段 | 获奖榜单、获奖作品、领奖入口 |

活动作品建议复用现有 HTML 帖子体系。帖子负责作品载体，活动投稿记录负责比赛关系。

可复用的现有接口：

| 能力 | 现有接口 |
| --- | --- |
| 读取用户已发布项目 | `GET /api/posts/me?status=APPROVED&page=0&size=50`，前端筛选 HTML 帖 |
| 读取用户 HTML 草稿项目 | `GET /api/agent/html-draft/sessions?page=0&size=50` |
| 上传 zip 或文件夹网页项目 | `POST /api/agent/html-draft/projects/import` |
| 发布 HTML 草稿为帖子 | `POST /api/agent/html-draft/sessions/{sessionId}/publish` |
| 修改已发布 HTML 帖 | `POST /api/posts/{postId}/html-draft`，再发布草稿 |
| 帖子审核 | `POST /api/admin/posts/{postId}/approve` / `reject` |
| HTML 更新审核 | `/api/admin/post-updates/...` |
| 作品详情与 iframe 渲染 | `GET /api/posts/{postId}` + `webProjectRenderUrl` |
| 点赞 / 取消点赞 | `POST /api/posts/{postId}/like`、`DELETE /api/posts/{postId}/like` |
| 分享信息 | `GET /api/posts/{postId}/share` |

需要新增的活动域数据：

```json
{
  "id": "sub_123",
  "activity_id": "aha-s1",
  "user_id": "user_001",
  "post_id": 123,
  "status": "pending_review",
  "source_type": "create_center",
  "award_rank": null,
  "award_title": null,
  "judge_score": null,
  "judge_note": null,
  "review_suggestion": null,
  "featured_synced": false,
  "submitted_at": "2026-06-19T10:00:00+08:00",
  "updated_at": "2026-06-19T10:00:00+08:00"
}
```

`source_type` 取值：

| 值 | 含义 |
| --- | --- |
| `create_center` | 用户选择本网站创作中心已有项目 |
| `zip_upload` | 用户上传 zip 网页项目 |
| `folder_upload` | 用户上传整个网页项目文件夹 |

投稿状态：

| 值 | 含义 |
| --- | --- |
| `draft` | 已保存但未提交 |
| `pending_review` | 已提交，等待后台审核 |
| `approved` | 审核通过，可进入投票展示 |
| `rejected` | 审核拒绝，用户可修改后重新提交 |
| `withdrawn` | 用户撤回或后台下架 |

`review_suggestion` 是给用户看的评审建议，主要在 `status=rejected` 时展示。前端展示规则：

- 后端返回 `review_suggestion` 时，前端直接展示。
- 如果后端只返回旧字段 `reject_reason`，前端兼容展示。
- 两个字段都为空时，前端展示默认文案：`作品目前还需要补充完善，请根据活动要求调整后重新提交。`

## 3. 前端接口

### 3.1 GET /api/activity

获取当前活动单例。公开接口；如果带登录态，返回当前用户的报名和投稿状态。

响应：

```json
{
  "id": "aha-s1",
  "title": "Aha！啊哈 S1 爱你老己",
  "short_title": "Aha！啊哈 S1",
  "season": "S1",
  "theme": "爱你老己",
  "slogan": "普通人用 AI 把创意做出来",
  "stage": "registration",
  "stage_label": "报名中",
  "participant_count": 37,
  "participant_limit": 100,
  "submission_count": 0,
  "registration_enabled": true,
  "submission_enabled": false,
  "voting_enabled": false,
  "poster_url": "/activity/aha-placeholder.jpg",
  "group_qr_url": "/media/activity/aha-s1/group-qr.png",
  "qa_group_qr_url": "/media/activity/aha-s1/qa-group-qr.png",
  "claim_qr_url": "/media/activity/aha-s1/service-qr.png",
  "content_html": "<h2>活动定位</h2><p>Aha！啊哈是一次面向普通人的 AI 创作挑战。</p>",
  "prizes": [
    { "title": "一等奖", "value": "$200", "note": "顶级 AI 使用额度" },
    { "title": "二等奖", "value": "$100", "note": "顶级 AI 使用额度" }
  ],
  "registration": null,
  "my_submission": null,
  "my_award": null,
  "award_summary": null
}
```

字段说明：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `theme` | string | 本次活动主题，报名阶段右侧卡片主标题使用 |
| `slogan` | string | 本次活动副标题，报名阶段右侧卡片主题下方文案使用 |
| `stage` | enum | 当前阶段，见基本模型 |
| `registration_enabled` | boolean | 报名入口是否打开 |
| `submission_enabled` | boolean | 投稿入口是否打开 |
| `voting_enabled` | boolean | 点赞投票是否打开 |
| `content_html` | string | 后端已消毒的正文 HTML |
| `group_qr_url` | string | 选手群二维码，报名成功后返回；已报名用户在右侧卡片直接展示选手群入口 |
| `qa_group_qr_url` | string | 答疑群二维码，宣发报名阶段给未报名用户公开展示在报名按钮下方 |
| `registration` | object/null | 当前用户报名记录 |
| `my_submission` | object/null | 当前用户活动投稿 |
| `my_award` | object/null | 当前用户获奖信息，只有获奖阶段需要重点使用 |
| `award_summary` | object/null | 获奖阶段摘要 |

阶段对应前端：

| `stage` | 页面形态 | 主操作 |
| --- | --- | --- |
| `registration` | 左侧图文，右侧报名卡片 | 未报名显示报名按钮和答疑群；已报名直接显示选手群入口 |
| `building` | 左侧图文，右侧提交卡片 | 提交作品 / 修改提交 / 查看我的提交 |
| `review_voting` | 活动作品流 | 打开作品 / 点赞 / 分享 |
| `awarded` | 获奖通报页 | 查看获奖作品 / 联系客服领奖 |

### 3.2 POST /api/activity/registration

报名。需要登录。

请求：

```json
{
  "nickname": "荔枝同学",
  "wechat": "lychee_001",
  "participation_mode": "solo",
  "project_idea": "做一个给自己写信的网页"
}
```

请求字段：

| 字段 | 必填 | 说明 |
| --- | ---: | --- |
| `nickname` | 是 | 用户希望在活动中展示的昵称，最长 32 字符 |
| `wechat` | 是 | 用于加入选手群、队友联系和后续活动通知 |
| `participation_mode` | 是 | `solo` / `team` / `match` |
| `project_idea` | 否 | 作品方向，前端提示为“非必填：可以先写一个粗略想法，后续还可以继续打磨” |

响应：

```json
{
  "id": "reg_123",
  "nickname": "荔枝同学",
  "wechat": "lychee_001",
  "participation_mode": "solo",
  "project_idea": "做一个给自己写信的网页",
  "created_at": "2026-06-19T10:00:00+08:00",
  "group_qr_url": "/media/activity/aha-s1/group-qr.png",
  "team_assignment": null
}
```

前端展示规则：

- 报名成功后可以弹出一次选手群二维码，二维码来自响应里的 `group_qr_url`。
- 后续刷新 `GET /api/activity` 时，如果 `registration` 不为空，右侧报名卡片不再显示“查看选手群”按钮，直接显示选手群二维码。
- 如果报名记录里也返回 `group_qr_url`，前端优先使用 `registration.group_qr_url`；否则使用活动级 `group_qr_url` 兜底。

`participation_mode` 取值：

| 值 | 含义 |
| --- | --- |
| `solo` | 个人参加 |
| `team` | 已有队伍 |
| `match` | 随机队友，比赛开始时将会为用户随机分配一位队友并提供联系方式 |

规则：

- 用户已报名返回 `409 ACTIVITY_ALREADY_REGISTERED`。
- 当前阶段不能报名返回 `409 ACTIVITY_REGISTRATION_CLOSED`。
- 名额已满返回 `409 ACTIVITY_FULL`。
- `participation_mode=match` 表示随机队友，比赛开始时将会为用户随机分配一位队友并提供联系方式。

随机队友后端实现：

- 报名表保留 `participation_mode=match`，不要在报名时立即分配队友。
- 新增活动队伍表，例如 `activity_teams(id, activity_id, team_no, source, created_at)`，`source` 可取 `manual` / `random_match`。
- 新增活动队伍成员表，例如 `activity_team_members(team_id, registration_id, user_id, role, joined_at)`。
- 当活动从 `registration` 切到 `building` 时，由后台触发一次随机分配任务；任务只处理还没有队伍的 `participation_mode=match` 报名记录。
- 分配算法：按稳定随机种子打乱报名记录，两两成队；如果剩余 1 人，后台可以保留为单人队伍，或放入 `unmatched` 状态供管理员手动处理。
- 任务必须幂等：同一个 `activity_id` 已经生成过 `random_match` 队伍时，再次触发不能重复分配；需要重跑时后台先清理本次随机分配结果。
- 已有队伍的用户建议由后台手动建队或让用户提交队伍信息，随机任务跳过 `participation_mode=team` 和 `solo`。

### 3.3 GET /api/activity/registration

查询当前用户报名状态。需要登录。

```json
{
  "registration": {
    "id": "reg_123",
    "nickname": "荔枝同学",
    "wechat": "lychee_001",
    "participation_mode": "solo",
    "project_idea": "做一个给自己写信的网页",
    "created_at": "2026-06-19T10:00:00+08:00",
    "group_qr_url": "/media/activity/aha-s1/group-qr.png",
    "team_assignment": {
      "team_id": "team_001",
      "team_no": "A01",
      "source": "random_match",
      "members": [
        {
          "user_id": "user_001",
          "nickname": "荔枝同学",
          "wechat": "lychee_001"
        },
        {
          "user_id": "user_009",
          "nickname": "随机队友",
          "wechat": "teammate_009"
        }
      ]
    }
  }
}
```

未报名返回：

```json
{ "registration": null }
```

### 3.4 上传文件

复用现有接口：

```http
POST /api/agent/html-draft/projects/import
Content-Type: multipart/form-data
Authorization: Bearer <accessToken>
```

前端只展示一个「上传文件」入口。后端需要同时支持 zip 和文件夹上传：

| 字段 | 必填 | 说明 |
| --- | ---: | --- |
| `zip` | zip 和 files 二选一 | `.zip` 网页项目 |
| `files` | zip 和 files 二选一 | 文件夹或多文件上传 |
| `file_paths` | 文件夹上传建议必填 | 每个文件相对路径，顺序对应 `files`，用于保留目录结构 |
| `campus_id` | 否 | 默认活动校区 |
| `place_id` | 否 | 可为空 |
| `activity_id` | 建议 | 当前活动 ID，方便后端做来源记录 |

导入后返回 HTML 草稿 `sessionId` 和预览 URL。用户确认后走发布投稿。

活动投稿 `source_type` 规则：

- 传 `zip` 时，投稿来源记为 `zip_upload`。
- 传 `files` / `file_paths` 时，投稿来源记为 `folder_upload`。
- 前端文案统一叫「上传文件」，不再拆成「上传 zip」和「上传文件夹」两个入口。

### 3.5 使用创作中心项目

创作中心项目由两类数据组成：

- 用户自己的已发布 HTML 项目。
- 用户自己的 HTML 草稿项目。

提交弹窗只展示项目名称和更新时间，并提供搜索框。列表不需要返回封面图片，也不需要展示作品预览图。

读取已发布 HTML 项目复用现有接口：

```http
GET /api/posts/me?status=APPROVED&page=0&size=50
Authorization: Bearer <accessToken>
```

前端从返回的 `items` 中筛选 HTML 项目：

- `content_type=HTML`，或
- `contentType=HTML`，或
- `type=html`，或
- 存在 `web_project_render_url` / `webProjectRenderUrl` / `project_files`。

读取 HTML 草稿项目复用现有接口：

```http
GET /api/agent/html-draft/sessions?page=0&size=50
Authorization: Bearer <accessToken>
```

搜索框本轮前端先在已加载的 50 条内本地过滤。后端如果后续希望减轻前端过滤压力，可以给以上两个列表接口补充可选 `keyword` 参数。

草稿列表前端至少需要以下字段：

```json
{
  "items": [
    {
      "sessionId": "session-uuid",
      "targetPostId": 123,
      "title": "给未来自己的网页信箱",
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

前端聚合后的展示模型：

```json
{
  "id": "draft_session-uuid",
  "kind": "draft",
  "source_id": "session-uuid",
  "name": "给未来自己的网页信箱",
  "updated_at": "2026-06-18T18:00:00+08:00"
}
```

`kind` 取值：

| 值 | 含义 |
| --- | --- |
| `draft` | 来自 HTML 草稿会话，`source_id` 是 `sessionId` |
| `published` | 来自已发布 HTML 帖，`source_id` 是 `postId` |

用户选择草稿项目时，后续发布复用 HTML 草稿发布接口。

如果用户选择已发布 HTML 帖，前端先调用：

```http
POST /api/posts/{postId}/html-draft
Authorization: Bearer <accessToken>
```

后端返回绑定原帖的 HTML 草稿 session，用户修改后重新发布。如果用户不需要修改，也可以直接进入发布投稿流程，由后端基于该 `postId` 生成活动投稿记录。

### 3.6 POST /api/agent/html-draft/sessions/{sessionId}/publish

复用现有 HTML 草稿发布接口，新增活动字段。需要登录。

请求：

```json
{
  "revision_no": 3,
  "title": "给自己写信的网页",
  "campus_id": "szu",
  "place_id": null,
  "category": "OTHER",
  "cover_image_url": "https://assets.lychee-memoir.cn/cover.jpg",
  "activity_id": "aha-s1",
  "activity_submission": true
}
```

响应沿用现有发布响应，并增加投稿信息：

```json
{
  "post_id": 123,
  "post_status": "PENDING",
  "created_new_post": true,
  "message": "作品已提交审核",
  "post": { "...": "PostDetailResponse" },
  "activity_submission": {
    "id": "sub_123",
    "activity_id": "aha-s1",
    "post_id": 123,
    "source_type": "zip_upload",
    "status": "pending_review",
    "status_label": "待审核",
    "review_suggestion": null,
    "submitted_at": "2026-06-19T10:00:00+08:00"
  }
}
```

规则：

- 开发提交阶段内允许用户反复修改。
- 新投稿创建新 HTML 帖，进入人工审核。
- 修改已投稿作品时，走现有 HTML 更新审核。审核通过后仍保持同一个 `post_id`。
- 每个用户默认只允许一个有效活动投稿；如果业务允许多件作品，需要后台单独配置 `max_submissions_per_user`。

### 3.7 GET /api/activity/submission/me

查询当前用户的活动投稿。需要登录。

```json
{
  "submission": {
    "id": "sub_123",
    "activity_id": "aha-s1",
    "title": "给自己写信的网页",
    "excerpt": "一个给未来自己的网页信箱。",
    "source_type": "create_center",
    "status": "approved",
    "status_label": "已通过",
    "review_suggestion": null,
    "reject_reason": null,
    "submitted_at": "2026-06-19T10:00:00+08:00",
    "updated_at": "2026-06-19T12:00:00+08:00",
    "post": {
      "id": 123,
      "title": "给自己写信的网页",
      "content_type": "HTML",
      "cover_image_url": "https://assets.lychee-memoir.cn/cover.jpg",
      "web_project_render_url": "/api/posts/123/render?v=3",
      "status": "APPROVED",
      "like_count": 18,
      "liked_by_me": false
    }
  }
}
```

未提交返回：

```json
{ "submission": null }
```

### 3.8 GET /api/activity/submissions

投票评审阶段的活动作品流。公开接口；登录后返回 `liked_by_me`。

```http
GET /api/activity/submissions?sort=random&page=0&size=24
```

参数：

| 参数 | 必填 | 说明 |
| --- | ---: | --- |
| `sort` | 否 | `random` / `latest` / `popular`，投票页默认 `random` |
| `page` / `size` | 否 | 分页 |
| `random_seed` | 否 | `sort=random` 时使用。首次打开不传，由后端生成；后续翻页带回响应中的 `random_seed` |

响应：

```json
{
  "items": [
    {
      "id": "sub_123",
      "activity_id": "aha-s1",
      "post_id": 123,
      "title": "给自己写信的网页",
      "excerpt": "一个给未来自己的网页信箱。",
      "source_type": "folder_upload",
      "status": "approved",
      "status_label": "已通过",
      "submitted_at": "2026-06-19T10:00:00+08:00",
      "post": {
        "id": 123,
        "title": "给自己写信的网页",
        "excerpt": "一个给未来自己的网页信箱。",
        "content_type": "HTML",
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
    }
  ],
  "page": 0,
  "size": 24,
  "total_elements": 36,
  "total_pages": 2,
  "has_next": true,
  "random_seed": "aha-s1-2026-06-19T10:00:00.000Z"
}
```

随机排序规则：

- 每次打开投票页应返回不同顺序。
- 同一次分页会话内必须稳定排序，避免翻页重复。后端返回 `random_seed`，前端后续翻页带回。
- 只返回 `submission.status=approved` 的作品。

投票作品卡片规则：

- 卡片展示方式对齐首页作品卡片，至少需要 `cover_image_url`、`title`、`author.nickname`、`author.avatar_url`、`like_count`、`comment_count`。
- 点击卡片主体进入正常帖子详情页 `/works/{postId}`，详情页继续复用 `GET /api/posts/{postId}`、评论、分享等现有帖子能力。
- 分享按钮复用 `GET /api/posts/{postId}/share`；复制成功提示沿用现有帖子详情的黑色 toast 文案“分享内容已复制”。

点赞规则：

- 点赞必须登录。
- 点赞和取消点赞复用现有帖子接口。
- 投票页展示实时点赞数。前端点赞后本地立即更新；后台响应仍以数据库计数为准。
- 建议后端在列表接口中返回最新 `like_count`，前端可按 5-10 秒轮询刷新。

### 3.9 POST /api/posts/{postId}/like

复用现有帖子点赞接口。需要登录。

投票阶段前端用这个接口给活动作品投人气票。

### 3.10 DELETE /api/posts/{postId}/like

复用现有帖子取消点赞接口。需要登录。

### 3.11 GET /api/posts/{postId}/share

复用现有帖子分享信息接口。公开接口。

投票页项目卡片的分享按钮使用该接口。

### 3.12 GET /api/activity/awards

获奖通报阶段使用。公开接口；登录后可返回当前用户是否获奖。

```json
{
  "activity_id": "aha-s1",
  "stage": "awarded",
  "title": "Aha！啊哈 S1 获奖通报",
  "claim_qr_url": "/media/activity/aha-s1/service-qr.png",
  "award_summary": {
    "published_at": "2026-07-08T20:00:00+08:00",
    "winner_count": 4,
    "featured_synced_count": 4,
    "popular_award_post_id": 123
  },
  "my_award": null,
  "awards": [
    {
      "id": "award_first",
      "rank": 1,
      "title": "一等奖",
      "prize_value": "$200",
      "submission_id": "sub_123",
      "claim_status": "available",
      "winner": {
        "user_id": "user_001",
        "nickname": "荔枝同学",
        "avatar_url": "https://assets.lychee-memoir.cn/avatar.jpg"
      },
      "post": {
        "id": 123,
        "title": "给自己写信的网页",
        "cover_image_url": "https://assets.lychee-memoir.cn/cover.jpg",
        "web_project_render_url": "/api/posts/123/render?v=3",
        "like_count": 88
      },
      "judge_comment": "问题真实，完成度高。"
    },
    {
      "rank": 99,
      "title": "人气奖",
      "submission_id": "sub_456",
      "winner": { "...": "..." },
      "post": { "...": "..." },
      "judge_comment": null
    }
  ]
}
```

说明：

- `rank=99` 可用于人气奖这类非评委名次奖项，也可以改成单独 `award_type=popularity`。
- 获奖作品由后台同步为精选项目，前端精选页继续走现有精选/作品列表逻辑。
- 领奖渠道用 `claim_qr_url`，通常是官方客服二维码。
- 只有登录态下 `my_award` 不为空的用户，前端才显示“联系客服领奖”按钮；未获奖用户只展示公开榜单。

## 4. 后台管理接口

后台接口前缀统一为 `/api/admin`。需要管理员权限。

### 4.1 GET /api/admin/activity

获取当前活动配置、阶段、统计和领奖配置。

```json
{
  "id": "aha-s1",
  "title": "Aha！啊哈 S1 爱你老己",
  "short_title": "Aha！啊哈 S1",
  "stage": "registration",
  "stage_label": "报名中",
  "participant_limit": 100,
  "max_submissions_per_user": 1,
  "registration_enabled": true,
  "submission_enabled": false,
  "voting_enabled": false,
  "poster_url": "/media/activity/aha-s1/poster.png",
  "group_qr_url": "/media/activity/aha-s1/group-qr.png",
  "qa_group_qr_url": "/media/activity/aha-s1/qa-group-qr.png",
  "claim_qr_url": "/media/activity/aha-s1/service-qr.png",
  "content_html": "<h2>活动定位</h2><p>...</p>",
  "prizes": [],
  "stats": {
    "participant_count": 37,
    "submission_count": 18,
    "approved_submission_count": 12
  },
  "updated_at": "2026-06-19T10:00:00+08:00",
  "updated_by": "admin_001"
}
```

### 4.2 PUT /api/admin/activity

保存活动配置。

请求：

```json
{
  "title": "Aha！啊哈 S1 爱你老己",
  "short_title": "Aha！啊哈 S1",
  "season": "S1",
  "theme": "爱你老己",
  "slogan": "普通人用 AI 把创意做出来",
  "stage": "registration",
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
  "content_html": "<h2>活动定位</h2><p>...</p>",
  "prizes": [
    { "title": "一等奖", "value": "$200", "note": "顶级 AI 使用额度" }
  ]
}
```

规则：

- 后台保存正文前必须消毒 `content_html`。
- `participant_count`、`submission_count` 由后端统计，不允许前端直接保存。
- 阶段切换只改配置，不自动审核或自动发奖。
- `group_qr_url` 是选手群二维码，未报名用户不需要展示；报名成功后弹窗展示，已报名用户刷新页面后在右侧卡片直接展示。
- `qa_group_qr_url` 是答疑群二维码，可以在报名阶段给未报名用户公开展示在活动页右侧报名按钮下方。

### 4.3 GET /api/admin/activity/registrations

分页查看报名记录。

```http
GET /api/admin/activity/registrations?keyword=lychee&participation_mode=solo&page=0&size=20
```

响应：

```json
{
  "items": [
    {
      "id": "reg_123",
      "user_id": "user_001",
      "nickname": "荔枝同学",
      "wechat": "lychee_001",
      "participation_mode": "solo",
      "project_idea": "做一个给自己写信的网页",
      "status": "active",
      "admin_note": null,
      "team_assignment": null,
      "created_at": "2026-06-19T10:00:00+08:00"
    }
  ],
  "page": 0,
  "size": 20,
  "total_elements": 37,
  "total_pages": 2,
  "has_next": true
}
```

### 4.4 GET /api/admin/activity/registrations/export

导出报名记录。建议返回 CSV 或 XLSX。

### 4.5 PATCH /api/admin/activity/registrations/{registrationId}

人工处理异常报名。用于修正联系方式、修改参赛方式、取消无效报名或补充后台备注。

请求：

```json
{
  "nickname": "荔枝同学",
  "wechat": "lychee_new",
  "participation_mode": "match",
  "project_idea": "做一个给自己写信的网页",
  "status": "active",
  "admin_note": "用户微信号填错，已人工修正。"
}
```

字段说明：

| 字段 | 必填 | 说明 |
| --- | ---: | --- |
| `nickname` | 否 | 修正展示昵称 |
| `wechat` | 否 | 修正微信号或联系方式 |
| `participation_mode` | 否 | `solo` / `team` / `match` |
| `project_idea` | 否 | 修正作品方向 |
| `status` | 否 | `active` / `cancelled` / `invalid` |
| `admin_note` | 否 | 后台备注，只给管理员看 |

规则：

- `status=cancelled` 或 `invalid` 的报名不计入有效报名人数，也不参与随机队友分配。
- 如果报名已经进入队伍，修改 `participation_mode` 前后端需要同步处理队伍关系；无法自动处理时返回 `409 ACTIVITY_REGISTRATION_HAS_TEAM`。
- 所有人工修改建议记录管理员、修改前后值和修改时间，方便审计。

### 4.6 POST /api/admin/activity/team-assignments/randomize

比赛开始前后由后台触发随机队友分配。需要管理员权限。

请求：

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
  "source": "random_match",
  "seed": "aha-s1-2026-random-team",
  "created_team_count": 12,
  "matched_registration_count": 24,
  "leftover_registration_count": 1,
  "teams": [
    {
      "team_id": "team_001",
      "team_no": "A01",
      "members": [
        { "registration_id": "reg_123", "user_id": "user_001", "nickname": "荔枝同学" },
        { "registration_id": "reg_456", "user_id": "user_009", "nickname": "随机队友" }
      ]
    }
  ]
}
```

规则：

- 只处理 `participation_mode=match` 且尚未进入任何队伍的报名记录。
- `dry_run=true` 时只返回模拟分配结果，不写入数据库。
- `allow_single_leftover=true` 时，奇数人数最后 1 人会生成单人队伍；为 `false` 时进入 `leftover` 列表，交给管理员手动处理。
- 后端应记录 `seed` 和执行人，方便复现和审计。
- 如果已有 `source=random_match` 的队伍，默认返回 `409 ACTIVITY_TEAM_ASSIGNMENT_EXISTS`，避免重复随机。

### 4.7 GET /api/admin/activity/submissions

分页查看活动投稿。

```http
GET /api/admin/activity/submissions?status=pending_review&keyword=网页&page=0&size=20
```

参数：

| 参数 | 说明 |
| --- | --- |
| `status` | `draft` / `pending_review` / `approved` / `rejected` / `withdrawn` |
| `source_type` | `create_center` / `zip_upload` / `folder_upload` |
| `keyword` | 搜索作品标题、作者昵称、手机号等 |
| `award_only` | 只看获奖作品 |
| `page` / `size` | 分页 |

响应：

```json
{
  "items": [
    {
      "id": "sub_123",
      "activity_id": "aha-s1",
      "user_id": "user_001",
      "post_id": 123,
      "status": "pending_review",
      "source_type": "zip_upload",
      "award_rank": null,
      "award_title": null,
      "judge_score": null,
      "judge_note": null,
      "review_suggestion": null,
      "featured_synced": false,
      "submitted_at": "2026-06-19T10:00:00+08:00",
      "post": {
        "id": 123,
        "title": "给自己写信的网页",
        "status": "PENDING",
        "content_type": "HTML",
        "web_project_render_url": "/api/posts/123/render?v=3",
        "like_count": 18,
        "author": {
          "id": 1,
          "nickname": "荔枝同学"
        }
      }
    }
  ],
  "page": 0,
  "size": 20,
  "total_elements": 18,
  "total_pages": 1,
  "has_next": false
}
```

审核入口：

- 帖子首次审核继续使用 `POST /api/admin/posts/{postId}/approve|reject`。
- HTML 更新审核继续使用 `POST /api/admin/post-updates/{submissionId}/approve|reject`。
- 活动投稿列表只是把活动关系和帖子审核状态聚合到一个后台视图。
- 后台可以手动把已有 HTML 帖关联为活动投稿，仍然写入同一张活动投稿记录。

### 4.8 POST /api/admin/activity/submissions

后台手动关联已有作品为活动投稿。用于处理用户自己已经发布过作品、导入失败后人工补录、或后台代为关联的情况。

请求：

```json
{
  "user_id": "user_001",
  "post_id": 123,
  "source_type": "create_center",
  "status": "pending_review",
  "title": "给自己写信的网页",
  "excerpt": "一个给未来自己的网页信箱。",
  "admin_note": "用户已在创作中心发布，后台手动关联到本次活动。"
}
```

字段说明：

| 字段 | 必填 | 说明 |
| --- | ---: | --- |
| `user_id` | 是 | 作品所属用户 |
| `post_id` | 是 | 已存在的 HTML 帖子 ID |
| `source_type` | 是 | 手动关联已发布作品时通常为 `create_center` |
| `status` | 否 | 默认 `pending_review`；如果帖子已审核通过且管理员确认可参赛，可以传 `approved` |
| `title` | 否 | 不传时使用帖子标题 |
| `excerpt` | 否 | 不传时使用帖子简介 |
| `admin_note` | 否 | 后台备注 |

规则：

- `post_id` 必须指向 HTML 作品，且应属于 `user_id`。如需跨用户关联，后端必须要求更高权限并记录审计。
- 同一用户超过 `max_submissions_per_user` 时返回 `409 ACTIVITY_SUBMISSION_LIMIT_REACHED`。
- 同一 `post_id` 已经关联本活动时返回 `409 ACTIVITY_SUBMISSION_ALREADY_EXISTS`。

### 4.9 PATCH /api/admin/activity/submissions/{submissionId}

更新活动投稿的比赛字段，不替代帖子审核。

请求：

```json
{
  "status": "approved",
  "judge_score": 92,
  "judge_note": "问题真实，完成度高。",
  "review_suggestion": null,
  "award_rank": 1,
  "award_title": "一等奖"
}
```

规则：

- `status` 修改只影响活动投稿是否在活动作品流展示。
- 帖子内容本身是否可访问仍以 `post.status=APPROVED` 为准。
- 评委名次由后台手动录入。
- 当 `status=rejected` 时，后台可以填写 `review_suggestion`。该字段面向用户展示，建议写成可执行的修改建议。
- `review_suggestion` 为空时，前端会展示默认文案：`作品目前还需要补充完善，请根据活动要求调整后重新提交。`

### 4.10 POST /api/admin/activity/submissions/{submissionId}/feature

把指定获奖投稿同步为精选项目。

请求：

```json
{
  "featured": true
}
```

响应：

```json
{
  "submission_id": "sub_123",
  "post_id": 123,
  "featured_synced": true,
  "message": "已同步为精选项目"
}
```

说明：

- 后端更新对应帖子或精选表中的精选标记。
- 当前接口文档未发现完整精选后台接口，因此活动后台需要提供这个同步能力。
- 精选页继续使用现有精选作品列表逻辑，不需要活动页单独维护精选列表。

### 4.11 PUT /api/admin/activity/awards

批量保存获奖结果。用于获奖通报阶段。

请求：

```json
{
  "awards": [
    {
      "submission_id": "sub_123",
      "award_rank": 1,
      "award_title": "一等奖",
      "judge_score": 92,
      "judge_note": "问题真实，完成度高。"
    },
    {
      "submission_id": "sub_456",
      "award_rank": 99,
      "award_title": "人气奖",
      "judge_score": null,
      "judge_note": null
    }
  ],
  "sync_featured": true,
  "publish_now": false,
  "published_at": null
}
```

规则：

- 评委奖项由后台手动录入。
- 人气奖可以由后台根据点赞数手动选择，也可以后端提供辅助排序。
- `sync_featured=true` 时，保存后自动把获奖作品标记为精选。
- 发布获奖通报前，后端应校验所有获奖投稿的 `post.status=APPROVED`。
- `publish_now=true` 时保存后立即发布获奖榜单，并可将活动阶段切换为 `awarded`。
- `published_at` 用于定时或记录榜单发布时间；为空且 `publish_now=true` 时后端使用当前时间。

### 4.12 POST /api/admin/activity/awards/publish

发布获奖通报。用于后台已经保存获奖结果后单独执行发布。

请求：

```json
{
  "published_at": "2026-07-08T20:00:00+08:00",
  "sync_featured": true
}
```

响应：

```json
{
  "activity_id": "aha-s1",
  "stage": "awarded",
  "published_at": "2026-07-08T20:00:00+08:00",
  "featured_synced_count": 4,
  "message": "获奖通报已发布"
}
```

规则：

- 发布前必须已经存在至少一个获奖记录。
- 发布时后端应把活动阶段切换为 `awarded`，或至少保证 `GET /api/activity` 返回 `stage=awarded`。
- `sync_featured=true` 时同步获奖作品为精选项目。

### 4.13 POST /api/admin/activity/awards/sync-featured

将当前所有获奖作品同步为精选项目。

```json
{
  "synced_count": 4,
  "message": "获奖作品已同步到精选"
}
```

### 4.14 PATCH /api/admin/activity/awards/{awardId}/claim-status

更新单个获奖记录的领奖状态。

请求：

```json
{
  "claim_status": "claimed",
  "claim_note": "用户已添加客服并完成额度发放。"
}
```

字段说明：

| 字段 | 必填 | 说明 |
| --- | ---: | --- |
| `claim_status` | 是 | `available` / `claimed` |
| `claim_note` | 否 | 后台领奖备注，只给管理员看 |

规则：

- 领奖入口是否展示由前端根据 `my_award` 判断；领奖完成状态由 `claim_status` 展示或供后台筛选。
- 修改领奖状态需要记录管理员和修改时间。

### 4.15 PATCH /api/admin/activity/claim

配置领奖渠道。

请求：

```json
{
  "claim_qr_url": "/media/activity/aha-s1/service-qr.png",
  "claim_note": "获奖同学请添加官方客服领取奖励。"
}
```

## 5. 正文 HTML 安全要求

`content_html` 会在前端直接渲染，后端必须先消毒再返回。

建议允许的标签：`h2`、`h3`、`h4`、`p`、`ul`、`ol`、`li`、`strong`、`em`、`a`、`blockquote`、`br`、`img`。

建议允许的属性：

- `a.href`、`a.target`、`a.rel`
- `img.src`、`img.alt`

必须移除：

- `script`、`style`、`iframe`、`object`、`embed`
- 所有 `on*` 事件属性，例如 `onclick`
- `javascript:`、`data:` 等可执行或不可信 URL
- 行内样式，除非后台有单独白名单

如果后台编辑器支持上传正文图片，图片要先进入后端媒体系统，再把站内媒体地址写入 `content_html`。

## 6. 错误码建议

| HTTP | code | 含义 |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | 未登录 |
| 403 | `FORBIDDEN` | 没有权限 |
| 404 | `ACTIVITY_NOT_FOUND` | 单例活动不存在 |
| 404 | `ACTIVITY_SUBMISSION_NOT_FOUND` | 活动投稿不存在 |
| 409 | `ACTIVITY_ALREADY_REGISTERED` | 当前用户已报名 |
| 409 | `ACTIVITY_FULL` | 名额已满 |
| 409 | `ACTIVITY_REGISTRATION_CLOSED` | 当前阶段不可报名 |
| 409 | `ACTIVITY_SUBMISSION_CLOSED` | 当前阶段不可提交作品 |
| 409 | `ACTIVITY_SUBMISSION_LIMIT_REACHED` | 超过投稿数量限制 |
| 409 | `ACTIVITY_SUBMISSION_ALREADY_EXISTS` | 当前作品已经关联本活动 |
| 409 | `ACTIVITY_REGISTRATION_HAS_TEAM` | 报名记录已经进入队伍，不能直接修改参赛方式 |
| 409 | `ACTIVITY_AWARD_NOT_READY` | 获奖结果尚未满足发布条件 |
| 409 | `ACTIVITY_VOTING_CLOSED` | 当前阶段不可点赞投票 |
| 422 | `ACTIVITY_REGISTRATION_INVALID` | 报名字段不合法 |
| 422 | `ACTIVITY_CONTENT_INVALID` | 后台提交的活动正文不合法 |
| 422 | `ACTIVITY_SUBMISSION_INVALID` | 投稿字段不合法 |
