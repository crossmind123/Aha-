# AI 作品付费解锁前端接入

## 1. 功能口径

- 支持 `AI_TOOL` 和 `AI_SKILL`。
- `USAGE_ONLY`：无门槛费，保持原有使用方式；作品里的 AI 调用照常扣灵感并按利润分成。
- `PAID_UNLOCK`：用户先支付创作者设置的灵感数，按作品 `workId` 永久解锁；之后 AI 调用仍按原规则扣费。
- 只有平台认证创作者可以设置 `PAID_UNLOCK`。
- 解锁价范围为 `1-10000` 灵感，解锁支付可消耗每日、月度和永久灵感。
- 门槛费创作者分成由后台单独配置，默认 `50%`；历史购买保存当时比例，不回算。

## 2. 详情响应

`GET /api/ai-tools/{toolId}` 与 `GET /api/ai-skills/{skillId}` 都会返回：

```json
{
  "access": {
    "workType": "AI_TOOL",
    "workId": "tool-public-id",
    "accessMode": "PAID_UNLOCK",
    "unlockPriceLychee": 100,
    "requiresPurchase": true,
    "hasAccess": false,
    "owner": false,
    "purchaseUrl": "/api/ai-tools/tool-public-id/access/purchase",
    "purchasedAt": null
  },
  "renderUrl": null
}
```

字段说明：

| 字段 | 含义 |
| --- | --- |
| `accessMode` | `USAGE_ONLY` 或 `PAID_UNLOCK` |
| `unlockPriceLychee` | 门槛费；免费模式为 `null` |
| `requiresPurchase` | 当前访问者是否面对购买门槛；作者本人为 `false` |
| `hasAccess` | 当前用户是否可使用 |
| `owner` | 当前用户是否为作品作者 |
| `purchaseUrl` | 购买接口地址 |
| `purchasedAt` | 已购买时间，未购买为 `null` |

未登录访问付费作品详情时，可以展示封面、标题、说明和 Skill README，但 `hasAccess=false`。前端点击购买时先引导登录。

列表接口会额外返回 `accessMode` 和 `unlockPriceLychee`。付费 AI_TOOL 在列表里的 `renderUrl` 为 `null`，不要在卡片中提前加载 iframe。

平台当前作品页如果使用 `GET /api/posts/{postId}`，无需额外请求才能展示价格：

- AI_TOOL 从 `post.aiTool.accessMode / unlockPriceLychee / access` 读取。
- AI_SKILL 从 `post.aiSkill.accessMode / unlockPriceLychee / access` 读取。
- 帖子列表里的 `aiTool/aiSkill` 返回定价字段，但 `access` 可为 `null`；进入详情后再使用个性化 `access`。
- 付费作品的帖子级 `renderUrl` 会返回 `null`，旧 `/api/posts/{postId}/render` 不能绕过购买。

## 3. 发起购买

AI_TOOL：

```http
POST /api/ai-tools/{toolId}/access/purchase
Authorization: Bearer <JWT>
Content-Type: application/json

{"requestId":"unlock-tool-uuid-generated-by-client"}
```

AI_SKILL：

```http
POST /api/ai-skills/{skillId}/access/purchase
Authorization: Bearer <JWT>
Content-Type: application/json

{"requestId":"unlock-skill-uuid-generated-by-client"}
```

`requestId` 必须由前端为一次点击生成并在网络重试时复用。不要每次重试都创建新值。

成功响应：

```json
{
  "purchaseId": "9d36...",
  "workType": "AI_TOOL",
  "workId": "tool-public-id",
  "paidLychee": 100,
  "creatorShareBps": 5000,
  "creatorAmountCentiCents": 5000,
  "remainingLycheeCount": 850,
  "alreadyPurchased": false,
  "purchasedAt": "2026-07-13T12:30:00"
}
```

重复提交同一个 `requestId` 或重复购买同一作品不会重复扣款，响应里的 `alreadyPurchased=true`。

购买成功后：

1. 更新前端余额为 `remainingLycheeCount`。
2. 重新获取作品详情，确认 `access.hasAccess=true`。
3. AI_TOOL 按第 4 节换取运行地址；AI_SKILL 按第 5 节进入使用工作区。

## 4. AI_TOOL 解锁后加载

不要直接拼 `https://{toolId}.apps.aha-idea.com/`，也不要使用旧 `/api/posts/{postId}/render`。

先调用：

```http
POST /api/ai-tools/{toolId}/access/session
Authorization: Bearer <JWT>
```

响应：

```json
{
  "toolId": "tool-public-id",
  "renderUrl": "https://tool-public-id.apps.aha-idea.com/?access_token=short-lived-token",
  "expiresAt": "2026-07-13T05:00:00Z"
}
```

把该 `renderUrl` 原样作为 iframe `src`。首次加载时运行域会保存 HttpOnly 短期访问 Cookie，作品 HTML 和静态资源均由后端再次校验。主站 JWT 不会交给 iframe。

iframe sandbox 仍使用 AI_TOOL 的新运行域配置：

```html
sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals allow-pointer-lock allow-orientation-lock allow-presentation"
```

AI runtime 父页面 bridge 不变，仍由父页面携带 JWT 调用 `/api/ai-tools/{toolId}/runtime/**`。这些 runtime 接口也会再次检查永久解锁状态。

## 5. AI_SKILL 解锁后使用

付费未解锁时，Skill 详情的 `aiSkill.useUrl` 为 `null`；README 仍可展示。

购买成功并重新读取详情后，调用原接口：

```http
POST /api/ai-skills/{skillId}/use
Authorization: Bearer <JWT>
Content-Type: application/json

{"forceNew":false}
```

后端在创建/复用 Skill 工作区时校验解锁状态，并在该使用工作区每次发送消息前再次校验，旧工作区链接不能绕过门槛。

## 6. 创作者设置价格

创作者中心作品列表 `GET /api/creator/me/works` 会返回：

```json
{
  "toolId": "work-public-id",
  "workType": "AI_TOOL",
  "accessMode": "PAID_UNLOCK",
  "unlockPriceLychee": 100
}
```

更新定价：

```http
PATCH /api/creator/me/works/{workType}/{workId}/pricing
Authorization: Bearer <JWT>
Content-Type: application/json

{
  "accessMode": "PAID_UNLOCK",
  "unlockPriceLychee": 100
}
```

`workType` 只能是 `AI_TOOL` 或 `AI_SKILL`。

切回无门槛：

```json
{"accessMode":"USAGE_ONLY"}
```

发布接口也接受同名字段：

```json
{
  "accessMode": "PAID_UNLOCK",
  "unlockPriceLychee": 100
}
```

发布时省略这两个字段表示保留作品当前定价，避免重新发布意外清空价格。

## 7. 用户已购列表

```http
GET /api/work-access/me/purchases?page=0&size=20
Authorization: Bearer <JWT>
```

返回用户永久解锁的 AI_TOOL/AI_SKILL，可用于“我的已购作品”。

## 8. 创作者收益

`GET /api/creator/me/earnings` 的每条流水新增：

- `earningType`: `USAGE` 或 `ACCESS_FEE`
- `workType`: `AI_TOOL` 或 `AI_SKILL`
- `accessPurchaseId`: 门槛费流水对应的购买记录；使用分成时为 `null`

`totalConsumedLychee` 只统计用户实际使用作品产生的 AI 消耗，不把门槛费混入“用户消耗灵感”。总收益、可提现和已提现会同时包含两类合法收益。

管理员配置接口 `GET/PATCH /api/admin/creator-program/config` 新增：

```json
{"accessFeeCreatorShareBps":5000}
```

它只决定之后新门槛费流水的创作者比例。`creatorShareBps` 继续只用于 AI 使用利润分成。

## 9. 主要错误码

| HTTP | code | 前端处理 |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | 引导登录 |
| 402 | `LYCHEE_INSUFFICIENT` | 打开充值弹窗 |
| 402 | `WORK_ACCESS_PURCHASE_REQUIRED` | 展示解锁弹窗，不加载/运行作品 |
| 403 | `PAID_WORK_CREATOR_REQUIRED` | 仅认证创作者可收费 |
| 403 | `WORK_ACCESS_DENIED` | 无权购买私有作品 |
| 400 | `WORK_ACCESS_PRICE_INVALID` | 价格必须为 1-10000 灵感 |
| 409 | `WORK_ACCESS_PURCHASE_NOT_REQUIRED` | 刷新详情，当前作品无需购买 |
| 409 | `WORK_ACCESS_NOT_FOR_SALE` | 已停止销售；已购用户仍保留既有权益 |
| 409 | `WORK_ACCESS_REQUEST_ID_CONFLICT` | 重新生成 requestId 后由用户再次确认 |

## 10. 推荐前端流程

```ts
const detail = await getWorkDetail(workId);

if (!detail.access.hasAccess) {
  openUnlockDialog({
    price: detail.access.unlockPriceLychee,
    onConfirm: async () => {
      await purchase(detail.access.purchaseUrl, crypto.randomUUID());
      await refreshBalance();
      await reloadDetail();
    }
  });
  return;
}

if (detail.access.workType === "AI_TOOL") {
  const session = await post(`/api/ai-tools/${workId}/access/session`);
  mountToolIframe(session.renderUrl);
} else {
  await post(`/api/ai-skills/${workId}/use`, { forceNew: false });
}
```

购买按钮提交期间必须禁用；网络超时重试必须复用同一个 `requestId`。
