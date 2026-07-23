# Skill README 前端接入文档

本文档说明前端如何接入 AI_SKILL 作品详情页的 README 展示能力。核心目标：普通网页/AI_TOOL 点进详情展示 HTML iframe，AI_SKILL 点进同一个详情容器展示根 README Markdown。

## 1. 总体规则

- AI_SKILL 不返回 `renderUrl`，不要渲染 iframe。
- AI_SKILL 的用户说明文档固定来自发布源根目录 `skills/README.md`。
- 后端发布时会把 README 内容保存到 active version，并在详情接口返回 `readmeMd`。
- 前端展示 README 直接使用接口返回的 `readmeMd`，不要按 `readmePath` 自己 fetch 文件。
- `readmePath` 固定是 `"README.md"`，用于展示来源、调试、后续编辑入口。
- Markdown 渲染必须禁用原始 HTML 或做 sanitize，避免 XSS。

## 2. 推荐页面融合方式

继续复用当前作品详情页。

```ts
if (post.contentType === "AI_TOOL" && post.renderUrl) {
  renderIframe(post.renderUrl);
}

if (post.contentType === "AI_SKILL") {
  renderMarkdown(post.aiSkill?.readmeMd);
}
```

用户体感上是同一个详情页：

- AI_TOOL：作品展示区域是 iframe。
- AI_SKILL：作品展示区域是 README。
- AI_SKILL 的主要操作按钮仍是“使用这个 Skill”。

## 3. 列表接口

```http
GET /api/posts?contentType=AI_SKILL&sort=latest&page=0&size=20
```

列表项只返回 `hasReadme`，不返回完整 README。

示例：

```json
{
  "id": 230,
  "publicId": "7c9e2f4b8a6d41d09e2f3a4b5c6d7e8f",
  "contentType": "AI_SKILL",
  "title": "公众号排版助手",
  "excerpt": "上传草稿，自动整理成公众号风格排版。",
  "coverImageUrl": "https://...",
  "renderUrl": null,
  "aiSkill": {
    "skillId": "uuid",
    "postId": 230,
    "postPublicId": "7c9e2f4b8a6d41d09e2f3a4b5c6d7e8f",
    "title": "公众号排版助手",
    "description": "上传草稿，自动整理成公众号风格排版。",
    "category": "WECHAT_LAYOUT",
    "coverUrl": "https://...",
    "activeVersionId": "uuid",
    "useUrl": "/api/ai-skills/{skillId}/use",
    "hasReadme": true,
    "readmePath": "README.md",
    "readmeMd": null,
    "usageCount": 12,
    "updatedAt": "2026-07-08T10:00:00"
  }
}
```

列表页行为：

- 用 `coverImageUrl || aiSkill.coverUrl` 展示封面。
- 用 `aiSkill.hasReadme` 可选展示“有使用说明”标识。
- 点击卡片进入帖子详情页，不在列表页拉 README。

## 4. 帖子详情接口

```http
GET /api/posts/{postPublicId}
```

AI_SKILL 详情响应会返回完整 README：

```json
{
  "id": 230,
  "publicId": "7c9e2f4b8a6d41d09e2f3a4b5c6d7e8f",
  "contentType": "AI_SKILL",
  "title": "公众号排版助手",
  "body": "上传草稿，自动整理成公众号风格排版。",
  "renderUrl": null,
  "coverImageUrl": "https://...",
  "aiSkill": {
    "skillId": "uuid",
    "postId": 230,
    "postPublicId": "7c9e2f4b8a6d41d09e2f3a4b5c6d7e8f",
    "title": "公众号排版助手",
    "description": "上传草稿，自动整理成公众号风格排版。",
    "category": "WECHAT_LAYOUT",
    "coverUrl": "https://...",
    "activeVersionId": "uuid",
    "useUrl": "/api/ai-skills/{skillId}/use",
    "hasReadme": true,
    "readmePath": "README.md",
    "readmeMd": "# 公众号排版助手\n\n## 这个 Skill 能做什么\n...",
    "usageCount": 12,
    "updatedAt": "2026-07-08T10:00:00"
  },
  "likeCount": 3,
  "commentCount": 1,
  "likedByMe": false
}
```

详情页渲染规则：

- `contentType === "AI_SKILL"` 时，忽略 `renderUrl`。
- 主展示区域渲染 `aiSkill.readmeMd`。
- 如果 `readmeMd` 为空，展示空状态：“暂无使用说明”。
- 仍展示标题、作者、点赞、评论、封面等帖子通用信息。
- “使用这个 Skill”按钮调用 `aiSkill.useUrl`。

## 5. 独立 Skill 详情接口

如果前端有独立 Skill 详情页，也可以直接调用：

```http
GET /api/ai-skills/{skillId}
```

响应：

```json
{
  "skillId": "uuid",
  "postId": 230,
  "userId": 1001,
  "workspaceId": "workspace-uuid",
  "title": "公众号排版助手",
  "description": "上传草稿，自动整理成公众号风格排版。",
  "category": "WECHAT_LAYOUT",
  "coverUrl": "https://...",
  "visibility": "PUBLIC",
  "activeVersionId": "version-uuid",
  "activeVersionNo": 3,
  "useUrl": "/api/ai-skills/{skillId}/use",
  "hasReadme": true,
  "readmePath": "README.md",
  "readmeMd": "# 公众号排版助手\n\n...",
  "fileCount": 8,
  "totalBytes": 42600,
  "usageCount": 12,
  "createdAt": "2026-07-08T09:00:00",
  "updatedAt": "2026-07-08T10:00:00"
}
```

优先推荐详情页走 `GET /api/posts/{postPublicId}`，因为帖子详情天然包含点赞、评论、作者等互动信息。

## 6. 使用 Skill

按钮点击：

```http
POST /api/ai-skills/{skillId}/use
Content-Type: application/json
Authorization: Bearer <token>
```

请求：

```json
{
  "title": "公众号排版助手 - 本次任务",
  "versionId": "version-uuid"
}
```

字段：

- `title`：可选，不传后端自动生成使用工作区标题。
- `versionId`：可选，不传使用当前 active version。

响应是 AI 工作区对象。成功后跳转工作台编辑页：

```text
/create/projects/{workspaceId}/editor
```

## 7. Markdown 安全建议

必须避免 README Markdown 执行危险 HTML。

推荐：

- 如果使用 `react-markdown`，不要启用原始 HTML。
- 如果必须支持 HTML，必须接 `rehype-sanitize`。
- 链接外跳使用 `target="_blank"` 和 `rel="noreferrer noopener"`。
- 图片可以展示，但建议限制最大宽度，避免撑破布局。

示例：

```tsx
<ReactMarkdown
  components={{
    a: ({ node, ...props }) => (
      <a {...props} target="_blank" rel="noreferrer noopener" />
    ),
    img: ({ node, ...props }) => (
      <img {...props} style={{ maxWidth: "100%", height: "auto" }} />
    ),
  }}
>
  {post.aiSkill?.readmeMd || "暂无使用说明"}
</ReactMarkdown>
```

## 8. 创作者发布侧提示

发布 Skill 前，后端要求存在：

```text
skills/README.md
```

如果缺少根 README，发布接口返回：

```json
{
  "code": "AI_SKILL_README_REQUIRED",
  "message": "Skill 发布前必须在 skills/README.md 编写用户使用说明"
}
```

前端可提示：

```text
请先让 AI 生成 Skill 使用说明，或手动创建 skills/README.md 后再发布。
```

推荐在 Skill 创作工作区提供快捷提示词：

```text
帮我根据 skills 目录里的 Skill 内容生成一份面向用户的使用说明，写到 skills/README.md。
```

## 9. 验收清单

- AI_TOOL 详情仍展示 iframe。
- AI_SKILL 详情不展示 iframe，展示 README Markdown。
- AI_SKILL 列表不拉完整 README。
- `readmePath` 显示为 `README.md`。
- 无 README 的历史 Skill 显示空状态，但仍可点击使用。
- 新发布 Skill 缺少 `skills/README.md` 时，前端能展示明确提示。
- Markdown 中 `<script>` 等危险 HTML 不会执行。
