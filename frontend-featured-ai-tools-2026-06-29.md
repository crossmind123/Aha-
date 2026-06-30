# 精选 AI 工具前端适配说明

更新时间：2026-06-29

## 背景

精选页以后只展示 AI 工具帖子，不展示普通图文，也不展示旧 HTML 作品。管理员后台可以把已审核通过的 AI 工具帖子设为精选，并配置排序号。

前端继续复用帖子列表接口，不需要接新的独立接口。

## 精选页接口

```http
GET /api/posts?campusId=szu&featured=true&sort=featured&page=0&size=20
```

参数说明：

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| `campusId` | 是 | 继续传 `szu` |
| `featured` | 是 | 精选页传 `true` |
| `sort` | 建议 | 精选页传 `featured` |
| `page` | 否 | 从 `0` 开始 |
| `size` | 否 | 建议 `20`，最大仍按后端分页限制 |
| `gallery_tag` | 否 | 可继续用于精选页内分类筛选，例如 `WEB_GAME`、`ARTWORK` |

后端行为：

- 只返回 `content_type = AI_TOOL` 的帖子。
- 只返回 `status = APPROVED` 且已被管理员设为精选的帖子。
- 排序为 `featured_sort_order asc, featured_at desc, id desc`。
- 普通首页列表仍使用 `sort=latest` 或 `sort=hot`，不受精选逻辑影响。

## 返回结构

返回仍是原来的 `PageResponse<PostSummaryResponse>`，前端现有帖子卡片可以继续复用。

AI 工具卡片重点字段：

```json
{
  "id": 218,
  "content_type": "AI_TOOL",
  "gallery_tag": "WEB_GAME",
  "title": "小游戏",
  "cover_image_url": "https://...",
  "web_project_render_url": "/api/ai-tools/{toolId}/render",
  "like_count": 0,
  "comment_count": 0,
  "author": {
    "id": 1,
    "nickname": "Aha 用户",
    "avatar_url": "https://..."
  },
  "ai_tool": {
    "tool_id": "uuid",
    "post_id": 218,
    "title": "小游戏",
    "description": "工具简介",
    "category": "GAME",
    "gallery_tag": "WEB_GAME",
    "cover_url": "https://...",
    "active_version_id": "uuid",
    "render_url": "/api/ai-tools/{toolId}/render"
  },
  "created_at": "2026-06-28T12:00:00",
  "updated_at": "2026-06-28T12:30:00"
}
```

展示建议：

- 卡片标题优先用 `ai_tool.title`，兜底用 `title`。
- 封面优先用 `ai_tool.cover_url`，兜底用 `cover_image_url`。
- 打开体验页优先用 `ai_tool.render_url`，兜底用 `web_project_render_url`。
- 分类标签优先用 `gallery_tag`，如果为空再看 `ai_tool.gallery_tag`。

## 错误与兼容

- `featured=true` 时只支持 `sort=featured` 或不传排序；不要传 `sort=hot`。
- 如果没有精选内容，接口正常返回空分页，前端展示空状态即可。
- 旧 HTML 作品后续会下线，不要再为精选页接 `/api/html-templates` 或 HTML 模板字段。

## 前端改动点

1. 精选页数据源改为：

```http
GET /api/posts?campusId=szu&featured=true&sort=featured&page=0&size=20
```

2. 精选页只渲染 AI 工具卡片，不需要兼容普通图文和旧 HTML。
3. 分类 tab 如果需要筛选，追加 `gallery_tag`：

```http
GET /api/posts?campusId=szu&featured=true&sort=featured&gallery_tag=WEB_GAME&page=0&size=20
```

4. 用户点击卡片进入帖子详情仍可用：

```http
GET /api/posts/{postId}
```

5. 用户点击“体验/打开工具”使用返回里的 `ai_tool.render_url`。
