# Aha 活动接口说明

适用后端：`lychee-memoir-api`

## 基本约定

- 需要登录的接口请带 `Authorization: Bearer <access_token>`。
- 时间字段使用 ISO 8601 字符串。
- 图片地址可以返回完整 `https://...`，也可以返回站内路径，例如 `/media/...`。
- 当前前端路由固定为 `/aha`，本期活动固定 slug 为 `aha`。

## 状态枚举

| 值 | 含义 | 前端按钮 |
| --- | --- | --- |
| `preparing` | 准备中 | 报名未开始 |
| `registration_open` | 报名中 | 未登录显示登录 / 注册，已登录未报名显示报名 |
| `preliminary` | 初赛中 | 未报名时仍可按后端策略报名 |
| `reviewing` | 评审中 | 报名入口可由后端关闭 |
| `final` | 决赛中 | 报名入口可由后端关闭 |
| `voting` | 投票中 | 后续接投票入口 |
| `full` | 名额已满 | 名额已满，不可报名 |
| `ended` | 已结束 | 后续接结果或作品页 |

## GET /api/activities/aha

获取活动详情。公开可访问；如果用户已登录，请后端根据 token 返回当前用户的报名状态。

响应：

```json
{
  "id": "aha-s1",
  "slug": "aha",
  "title": "Aha! S1 爱你老己",
  "short_title": "Aha! S1",
  "season": "S1",
  "theme": "爱你老己",
  "slogan": "普通人用 AI 把创意做出来",
  "status": "registration_open",
  "status_label": "报名中",
  "participant_count": 37,
  "participant_limit": 100,
  "poster_url": "/activity/aha-placeholder.jpg",
  "group_qr_url": "/media/activities/aha-s1/group-qr.png",
  "prizes": [
    { "title": "一等奖", "value": "$200", "note": "顶级 AI 使用额度" },
    { "title": "二等奖", "value": "$100", "note": "顶级 AI 使用额度" },
    { "title": "三等奖", "value": "$50", "note": "顶级 AI 使用额度" },
    { "title": "人气奖", "value": "$50", "note": "顶级 AI 使用额度" }
  ],
  "sections": [
    {
      "title": "活动定位",
      "paragraphs": ["Aha! 是一次面向普通人的 AI 创作挑战。"]
    }
  ],
  "registration": null
}
```

已报名用户的 `registration`：

```json
{
  "id": "reg_123",
  "nickname": "荔枝同学",
  "wechat": "lychee_001",
  "participation_mode": "solo",
  "project_idea": "做一个给自己写信的网页",
  "created_at": "2026-06-12T10:00:00+08:00",
  "group_qr_url": "/media/activities/aha-s1/group-qr.png"
}
```

## POST /api/activities/aha/registration

提交报名。需要登录。

请求体：

```json
{
  "nickname": "荔枝同学",
  "wechat": "lychee_001",
  "participation_mode": "solo",
  "project_idea": "做一个给自己写信的网页"
}
```

字段说明：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `nickname` | string | 是 | 昵称，建议 1-32 字 |
| `wechat` | string | 是 | 微信号，建议 1-64 字 |
| `participation_mode` | enum | 是 | `solo` / `team` / `match` |
| `project_idea` | string | 否 | 作品方向，建议 240 字以内 |

成功响应：

```json
{
  "id": "reg_123",
  "nickname": "荔枝同学",
  "wechat": "lychee_001",
  "participation_mode": "solo",
  "project_idea": "做一个给自己写信的网页",
  "created_at": "2026-06-12T10:00:00+08:00",
  "group_qr_url": "/media/activities/aha-s1/group-qr.png"
}
```

## GET /api/activities/aha/registration

查询当前用户报名状态。需要登录。

未报名：

```json
{
  "registration": null
}
```

已报名：

```json
{
  "registration": {
    "id": "reg_123",
    "nickname": "荔枝同学",
    "wechat": "lychee_001",
    "participation_mode": "solo",
    "project_idea": "做一个给自己写信的网页",
    "created_at": "2026-06-12T10:00:00+08:00",
    "group_qr_url": "/media/activities/aha-s1/group-qr.png"
  }
}
```

## 错误码建议

| HTTP | code | 含义 |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | 未登录 |
| 409 | `ACTIVITY_ALREADY_REGISTERED` | 当前用户已报名 |
| 409 | `ACTIVITY_FULL` | 名额已满 |
| 409 | `ACTIVITY_REGISTRATION_CLOSED` | 当前阶段不可报名 |
| 422 | `ACTIVITY_REGISTRATION_INVALID` | 报名字段不合法 |

