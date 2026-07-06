# AI Skills 前端适配说明

本文档给前端接入“AI Skills 工作流发布与使用”功能使用。

Skills 是一种不绑定网页 iframe 的内容类型。它更像“可复用的 Codex 工作流”：创作者制作并发布一个 Skill，用户在首页看到后点击使用，进入一个类似 AI 工作台的使用工作区，上传自己的原始文件，然后让 Codex 按创作者预设的 Skill 指令完成复杂任务。

## 1. 核心概念

### 内容类型

帖子接口新增内容类型：

```text
AI_SKILL
```

Skill 发布后会自动创建或更新一条普通帖子。点赞、评论、分享、首页排序、个人主页展示仍然全部基于 `post_id`，前端不需要为 Skill 单独做一套互动系统。

### 工作区类型

AI 工作区新增 `workspace_kind`：

```text
CREATION         普通 AI 工作区，默认值
SKILL_AUTHORING  Skill 创作工作区
SKILL_USAGE      用户使用 Skill 时创建的工作区
```

`SKILL_AUTHORING` 用于创作者制作和发布 Skill。

`SKILL_USAGE` 用于用户真正使用某个 Skill 完成任务。这个工作区会自动加载 Skill 指令，后续聊天、上传、文件树、下载、SSE 都复用现有 AI 工作台接口。

### Skill 分类

Skill 分类枚举：

```text
ECOMMERCE_IMAGE    电商出图
WECHAT_LAYOUT      公众号排版
DESIGN_RETOUCH     设计修图
DOCUMENT_WORKFLOW  文档工作流
DATA_ANALYSIS      数据分析
OTHER              其他
```

前端可以先按这几个固定标签展示。后续如果产品要新增分类，只需要后端补枚举和文案。

## 2. 推荐页面与路由

建议前端最少加这几个入口。

### 首页/内容流

现有首页继续读帖子接口。

如果首页只展示 AI 工具和 Skill，可以分别请求：

```http
GET /api/posts?contentType=AI_TOOL&sort=latest&page=0&size=20
GET /api/posts?contentType=AI_SKILL&sort=latest&page=0&size=20
```

也可以产品上做一个“Skills”频道，只请求 `AI_SKILL`。

### Skill 帖子详情页

可以继续复用现有作品详情页，但是当：

```json
{
  "content_type": "AI_SKILL"
}
```

时，不要展示 iframe 预览。页面重点展示：

- 封面
- 标题
- 简介
- 作者
- 分类
- 使用次数
- 点赞/评论/分享
- “使用这个 Skill”按钮

### Skill 创作页

可以复用当前 AI 工作台编辑页，但是根据 `workspace_kind=SKILL_AUTHORING` 调整 UI：

- 主操作从“发布 AI 工具”改成“发布 Skill”
- 预览 iframe 不是核心，可以弱化或隐藏
- 文件树、上传、聊天、下载仍然保留
- 推荐显示 `SKILL.md` 和 `skill.json` 状态

### Skill 使用页

可以直接复用当前 AI 工作台编辑页。根据 `workspace_kind=SKILL_USAGE` 调整文案：

- 顶部显示来源 Skill 名称或“正在使用 Skill”
- 左侧鼓励用户上传原始文件/文件夹
- 文件树里优先突出 `inputs/` 和 `outputs/`
- 结果下载可以优先提供 `outputs/` 目录下载

## 3. 创作者流程

### 3.1 创建 Skill 创作工作区

接口：

```http
POST /api/ai-workspaces
Content-Type: application/json
Authorization: Bearer <token>
```

请求：

```json
{
  "title": "公众号排版助手",
  "workspace_kind": "SKILL_AUTHORING"
}
```

后端会初始化以下文件和目录：

```text
SKILL.md
skill.json
templates/
examples/
assets/
inputs/
outputs/
```

响应是普通工作区对象，关键字段：

```json
{
  "workspace_id": "uuid",
  "title": "公众号排版助手",
  "workspace_kind": "SKILL_AUTHORING",
  "status": "IDLE",
  "source_skill": null,
  "created_at": "2026-07-02T10:00:00",
  "updated_at": "2026-07-02T10:00:00"
}
```

前端拿到 `workspace_id` 后跳到现有编辑页：

```text
/create/projects/{workspace_id}/editor
```

### 3.2 上传 Skill 包

这个接口用于“单独上传 Skill 文件夹或 zip”。它不是普通素材上传，而是把文件同步到 Skill 包区域，并把核心文件同步到工作区根目录供 Codex 修改。

接口：

```http
POST /api/ai-workspaces/{workspace_id}/skill-package
Content-Type: multipart/form-data
Authorization: Bearer <token>
```

字段：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `files` 或 `file` | file[] | 是 | 一个或多个文件；可以是 zip |
| `paths` | string[] | 否 | 与文件同序的相对路径，文件夹上传时传 `webkitRelativePath` |
| `replace` | boolean | 否 | 是否清空已有 Skill 包后再上传，默认 `true` |
| `extract_zip` | boolean | 否 | zip 是否自动解压，默认 `true` |

文件夹上传示例：

```ts
const form = new FormData();

for (const file of selectedFiles) {
  form.append("files", file);
  form.append("paths", file.webkitRelativePath || file.name);
}

form.append("replace", "true");
form.append("extract_zip", "true");

await api.post(`/api/ai-workspaces/${workspaceId}/skill-package`, form);
```

zip 上传示例：

```ts
const form = new FormData();
form.append("file", zipFile);
form.append("replace", "true");
form.append("extract_zip", "true");

await api.post(`/api/ai-workspaces/${workspaceId}/skill-package`, form);
```

响应沿用上传响应：

```json
{
  "file_count": 8,
  "total_bytes": 42600,
  "files": [
    {
      "path": "SKILL.md",
      "name": "SKILL.md",
      "directory": false,
      "size": 2048
    }
  ]
}
```

上传成功后建议前端刷新：

```http
GET /api/ai-workspaces/{workspace_id}/files?hidden=false
GET /api/ai-workspaces/{workspace_id}
```

### 3.3 Skill 包格式

Skill 包必须包含：

```text
SKILL.md
skill.json
```

`SKILL.md` 是给 Codex 看的工作流说明。它应该写清楚：

- 这个 Skill 用来做什么
- 用户应该上传什么输入
- Codex 应该如何处理
- 结果应该输出到哪里
- 不允许做什么

`skill.json` 是平台元信息。示例：

```json
{
  "name": "公众号排版助手",
  "description": "把用户提供的文稿整理成适合公众号发布的排版稿。",
  "category": "WECHAT_LAYOUT",
  "inputDescription": "上传文章草稿、图片素材或参考排版。",
  "outputDescription": "输出 HTML/Markdown 排版稿和素材清单。",
  "recommendedInputs": ["文章草稿", "配图素材", "参考链接说明"],
  "outputDir": "outputs/"
}
```

第一版前端不一定要解析 `skill.json`，但建议在 Skill 创作页里提供“打开/编辑 skill.json”的快捷入口。

### 3.4 发布 Skill

接口：

```http
POST /api/ai-workspaces/{workspace_id}/publish-skill
Content-Type: application/json
Authorization: Bearer <token>
```

请求：

```json
{
  "title": "公众号排版助手",
  "description": "上传草稿，自动整理成公众号风格排版。",
  "category": "WECHAT_LAYOUT",
  "visibility": "PUBLIC",
  "cover_path": "assets/cover.png"
}
```

字段：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `title` | 否 | 不传时后端使用工作区标题或 `skill.json.name` |
| `description` | 否 | Skill 简介 |
| `category` | 否 | Skill 分类，默认 `OTHER` |
| `visibility` | 否 | `PUBLIC`、`UNLISTED`、`PRIVATE`，默认 `PUBLIC` |
| `cover_path` | 否 | 工作区相对路径图片，例如 `assets/cover.png` |

响应：

```json
{
  "post_id": 230,
  "skill_id": "uuid",
  "version_id": "uuid",
  "use_url": "/api/ai-skills/{skill_id}/use",
  "cover_url": "https://...",
  "file_count": 8,
  "total_bytes": 42600,
  "status": "PUBLISHED"
}
```

发布成功后建议跳转：

```text
/works/{post_id}
```

或回到首页/创作中心。

## 4. 用户使用流程

### 4.1 首页读取 Skill 内容

继续使用帖子列表接口：

```http
GET /api/posts?contentType=AI_SKILL&sort=latest&page=0&size=20
```

响应结构仍是 `PageResponse<PostSummaryResponse>`：

```json
{
  "items": [
    {
      "id": 230,
      "content_type": "AI_SKILL",
      "title": "公众号排版助手",
      "excerpt": "上传草稿，自动整理成公众号风格排版。",
      "cover_image_url": "https://...",
      "ai_skill": {
        "skill_id": "uuid",
        "post_id": 230,
        "title": "公众号排版助手",
        "description": "上传草稿，自动整理成公众号风格排版。",
        "category": "WECHAT_LAYOUT",
        "cover_url": "https://...",
        "active_version_id": "uuid",
        "use_url": "/api/ai-skills/{skill_id}/use",
        "usage_count": 12,
        "updated_at": "2026-07-02T10:00:00"
      },
      "like_count": 3,
      "comment_count": 1,
      "liked_by_me": false,
      "author": {
        "id": 1001,
        "nickname": "Aha 创作者"
      },
      "created_at": "2026-07-02T10:00:00",
      "updated_at": "2026-07-02T10:00:00"
    }
  ],
  "page": 0,
  "size": 20,
  "total_elements": 1,
  "total_pages": 1,
  "has_next": false
}
```

前端判断：

```ts
if (post.content_type === "AI_SKILL") {
  renderSkillCard(post.ai_skill);
}
```

注意：

- `AI_SKILL` 没有 `web_project_render_url`
- 不要渲染 iframe
- 封面优先使用 `cover_image_url`，其次 `ai_skill.cover_url`

### 4.2 Skill 帖子详情

接口：

```http
GET /api/posts/{post_id}
```

当 `content_type=AI_SKILL` 时，响应包含：

```json
{
  "id": 230,
  "content_type": "AI_SKILL",
  "title": "公众号排版助手",
  "body": "上传草稿，自动整理成公众号风格排版。",
  "cover_image_url": "https://...",
  "ai_skill": {
    "skill_id": "uuid",
    "post_id": 230,
    "title": "公众号排版助手",
    "description": "上传草稿，自动整理成公众号风格排版。",
    "category": "WECHAT_LAYOUT",
    "cover_url": "https://...",
    "active_version_id": "uuid",
    "use_url": "/api/ai-skills/{skill_id}/use",
    "usage_count": 12,
    "updated_at": "2026-07-02T10:00:00"
  },
  "like_count": 3,
  "comment_count": 1,
  "liked_by_me": false
}
```

详情页按钮：

```text
使用这个 Skill
```

点击后调用 `POST /api/ai-skills/{skill_id}/use`。

### 4.3 开始使用 Skill

接口：

```http
POST /api/ai-skills/{skill_id}/use
Content-Type: application/json
Authorization: Bearer <token>
```

请求：

```json
{
  "title": "公众号排版助手 - 本次任务",
  "version_id": "uuid"
}
```

字段：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `title` | 否 | 本次使用工作区标题，不传后端自动生成 |
| `version_id` | 否 | 不传则使用当前 active version |

响应是一个 AI 工作区：

```json
{
  "workspace_id": "uuid",
  "title": "公众号排版助手 - 本次任务",
  "description": null,
  "workspace_kind": "SKILL_USAGE",
  "source_skill": {
    "skill_id": "uuid",
    "version_id": "uuid"
  },
  "status": "IDLE",
  "codex_thread_id": null,
  "codex_resume_mode": null,
  "last_message": null,
  "cover_url": "https://...",
  "created_at": "2026-07-02T10:10:00",
  "updated_at": "2026-07-02T10:10:00"
}
```

成功后跳转：

```text
/create/projects/{workspace_id}/editor
```

前端不需要把 `SKILL.md` 或 `skill.json` 再传给消息接口。后端会在这个使用工作区的 `AGENTS.md` 中注入 Skill 指令。用户第一次发送需求时，Codex 会自动加载该 Skill。

## 5. 使用工作区如何复用现有工作台

进入 `SKILL_USAGE` 工作区后，下面接口全部不变。

### 上传用户原始文件

```http
POST /api/ai-workspaces/{workspace_id}/uploads
Content-Type: multipart/form-data
```

建议前端默认把用户文件放到 `inputs/`：

```ts
form.append("files", file);
form.append("paths", `inputs/${file.name}`);
```

如果是文件夹上传：

```ts
for (const file of files) {
  form.append("files", file);
  form.append("paths", `inputs/${file.webkitRelativePath || file.name}`);
}
```

### 发送需求

```http
POST /api/ai-workspaces/{workspace_id}/messages
Content-Type: application/json
```

请求示例：

```json
{
  "content": "请把我上传的文章草稿整理成适合公众号发布的排版稿，输出 HTML 和 Markdown 两版。",
  "model_tier": "MEDIUM",
  "mode": "skill",
  "constraints": "请优先把最终结果放在 outputs/ 目录。"
}
```

建议：

- `model_tier` 继续使用现有四档：`FAST`、`MEDIUM`、`HIGH`、`ULTRA`
- `mode` 可以传 `"skill"`，方便前端和日志区分
- `constraints` 可以补一句“最终结果放到 outputs/”

### 实时过程

```http
GET /api/ai-workspaces/{workspace_id}/stream?last_event_id=
```

继续按现有 SSE 逻辑处理：

- `codex`
- `command_start`
- `command_complete`
- `file_activity`
- `file_snapshot`
- `billing`
- `run_complete`
- `run_failed`
- `heartbeat`
- `stream_reset`

Skill 使用页里，`file_activity` 可以显示成：

```text
正在处理 inputs/草稿.docx
正在更新 outputs/公众号排版.html
```

### 文件树、预览、下载

继续使用：

```http
GET /api/ai-workspaces/{workspace_id}/files?hidden=false
GET /api/ai-workspaces/{workspace_id}/file?path=outputs/result.md
GET /api/ai-workspaces/{workspace_id}/download?path=outputs
GET /api/ai-workspaces/{workspace_id}/archive.zip
```

建议 Skill 使用页额外做两个快捷操作：

- 下载 `outputs/`
- 打开 `outputs/` 目录

## 6. 创作页 UI 建议

当工作区详情返回：

```json
{
  "workspace_kind": "SKILL_AUTHORING"
}
```

前端可以切换为 Skill 创作模式。

建议显示：

- “这是一个 Skill 创作工作区”
- “发布 Skill”按钮
- “上传 Skill 包”按钮
- `SKILL.md` 快捷编辑
- `skill.json` 快捷编辑
- 文件树
- AI 对话

不建议强制展示网页预览，因为 Skill 可以完全没有 `index.html`。

发布按钮文案：

```text
发布 Skill
```

发布弹窗字段：

| 字段 | 控件 |
| --- | --- |
| 标题 | input |
| 简介 | textarea |
| 分类 | select |
| 可见性 | select |
| 封面 | 从工作区图片选择或上传 |

分类文案映射建议：

```ts
const skillCategoryLabels = {
  ECOMMERCE_IMAGE: "电商出图",
  WECHAT_LAYOUT: "公众号排版",
  DESIGN_RETOUCH: "设计修图",
  DOCUMENT_WORKFLOW: "文档工作流",
  DATA_ANALYSIS: "数据分析",
  OTHER: "其他",
};
```

## 7. 使用页 UI 建议

当工作区详情返回：

```json
{
  "workspace_kind": "SKILL_USAGE",
  "source_skill": {
    "skill_id": "uuid",
    "version_id": "uuid"
  }
}
```

前端可以切换为 Skill 使用模式。

建议显示：

- 顶部：“正在使用 Skill”
- 上传区：“上传你的原始文件”
- 输出区：“结果会优先出现在 outputs/”
- 文件树中突出 `inputs/` 和 `outputs/`
- 下载按钮默认下载 `outputs/`

首条消息输入框 placeholder：

```text
描述你希望这个 Skill 帮你完成什么...
```

如果用户还没有上传文件，可以提示：

```text
你可以先上传原始文件，也可以直接描述需求。
```

## 8. 首页卡片适配

`AI_SKILL` 卡片和 `AI_TOOL` 卡片建议区分：

AI 工具卡片：

- 按作品展示
- 点击进入作品详情
- 可以“全屏体验”

AI Skill 卡片：

- 按工作流展示
- 点击进入 Skill 详情
- 主要按钮是“使用”
- 不需要 iframe

伪代码：

```tsx
function PostCard({ post }) {
  if (post.content_type === "AI_SKILL") {
    return (
      <SkillCard
        title={post.title}
        description={post.ai_skill?.description ?? post.excerpt}
        coverUrl={post.cover_image_url ?? post.ai_skill?.cover_url}
        category={post.ai_skill?.category}
        usageCount={post.ai_skill?.usage_count}
        likeCount={post.like_count}
        commentCount={post.comment_count}
        onOpen={() => navigate(`/works/${post.id}`)}
      />
    );
  }

  if (post.content_type === "AI_TOOL") {
    return <AiToolCard post={post} />;
  }

  return <TextPostCard post={post} />;
}
```

## 9. 搜索和筛选

搜索 Skill：

```http
GET /api/posts/search?keyword=排版&contentType=AI_SKILL&sort=latest&page=0&size=20
```

按分类筛选，如果前端直接用 Skill 接口：

```http
GET /api/ai-skills?category=WECHAT_LAYOUT&page=0&size=20
```

如果首页统一走帖子接口，当前 Skill 分类在 `post.ai_skill.category` 里返回。前端可以先本地展示分类标签；需要服务端按分类过滤帖子时，再补帖子接口筛选参数。

## 10. 错误处理

常见错误：

| code | 场景 | 前端建议 |
| --- | --- | --- |
| `AI_SKILL_WORKSPACE_REQUIRED` | 在非 Skill 创作工作区上传/发布 Skill | 提示“请先创建 Skill 创作工作区” |
| `AI_SKILL_SKILL_MD_REQUIRED` | Skill 包缺少 `SKILL.md` | 提示“Skill 必须包含 SKILL.md” |
| `AI_SKILL_CONFIG_REQUIRED` | Skill 包缺少 `skill.json` | 提示“Skill 必须包含 skill.json” |
| `AI_SKILL_PACKAGE_INVALID` | `SKILL.md` 或 `skill.json` 为空 | 提示用户补全内容 |
| `AI_SKILL_PACKAGE_FORBIDDEN_FILE` | 包含 `.env`、密钥、后端服务等危险文件 | 展示后端 message，提示删除危险文件 |
| `AI_SKILL_PACKAGE_TOO_LARGE` | 文件过大或总大小超限 | 提示压缩/删除无关资源 |
| `AI_SKILL_PACKAGE_TOO_MANY_FILES` | 文件数量超限 | 提示精简 Skill 包 |
| `AI_SKILL_COVER_NOT_FOUND` | 封面路径不存在 | 提示重新选择封面 |
| `AI_SKILL_NOT_FOUND` | Skill 不存在或不可访问 | 提示“该 Skill 不存在或已下线” |
| `AI_SKILL_ACCESS_DENIED` | 私有 Skill 无权使用 | 提示“无权使用该 Skill” |
| `AI_SKILL_VERSION_NOT_FOUND` | 指定版本不存在 | 去掉 `version_id` 重试 active version |

## 11. 前端验收清单

创作者链路：

- 可以创建 `SKILL_AUTHORING` 工作区。
- 工作区首次打开能看到 `SKILL.md` 和 `skill.json`。
- 可以上传 zip 或文件夹作为 Skill 包。
- 上传后文件树刷新，核心文件同步到根目录。
- 可以发布 Skill。
- 发布成功后生成 `AI_SKILL` 帖子。
- 再次发布同一 Skill，不清空点赞评论。

用户使用链路：

- 首页能展示 `AI_SKILL` 卡片。
- Skill 详情页不渲染 iframe，而是展示介绍和“使用”按钮。
- 点击使用后创建 `SKILL_USAGE` 工作区。
- 使用工作区可以上传文件/文件夹。
- 发送需求后 Codex 能按 Skill 工作流处理。
- SSE、文件活动、文件树刷新正常。
- `outputs/` 结果可以预览和下载。

回归：

- `AI_TOOL` 网页作品仍按原来的 iframe/render 逻辑展示。
- 普通图文帖子仍正常展示和互动。
- 工作台普通 `CREATION` 项目不受 Skill UI 影响。
