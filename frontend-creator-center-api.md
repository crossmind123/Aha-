# 创作者中心前端接口文档

## 概览

创作者中心仅对「AI 宝藏工程师」开放。

前端进入创作者中心时，建议先请求：

```http
GET /api/creator/me/overview
```

如果返回 `403 CREATOR_CENTER_FORBIDDEN`，说明当前用户还不是 AI 宝藏工程师，前端应隐藏创作者中心或展示无权限状态。

所有接口都需要登录态：

```http
Authorization: Bearer <accessToken>
```

时间字段为 ISO 字符串，例如：

```json
"2026-07-06T08:36:50"
```

金额字段统一使用「分」作为整数单位，例如：

```json
3400
```

表示：

```text
¥34.00
```

前端展示金额时使用：

```ts
function formatCents(cents?: number | null) {
  return `¥${((cents ?? 0) / 100).toFixed(2)}`;
}
```

## 分页结构

列表接口统一返回：

```ts
type PageResponse<T> = {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
};
```

分页参数：

| 参数 | 说明 | 默认 |
| --- | --- | --- |
| `page` | 页码，从 `0` 开始 | `0` |
| `size` | 每页条数，后端最大限制为 `50` | `20` |

## 1. 创作者总览

```http
GET /api/creator/me/overview
```

### 响应

```ts
type CreatorOverviewResponse = {
  aiTreasureEngineer: boolean;
  publishedWorkCount: number;
  totalConsumedLychee: number;
  totalGrossRevenueCents: number;
  totalPlatformCostCents: number;
  totalProfitCents: number;
  totalEarningsCents: number;
  availableEarningsCents: number;
  paidEarningsCents: number;
  totalGrossRevenueCentiCents: number;
  totalPlatformCostCentiCents: number;
  totalProfitCentiCents: number;
  totalEarningsCentiCents: number;
  availableEarningsCentiCents: number;
  paidEarningsCentiCents: number;
  totalGrossRevenueText: string;
  totalPlatformCostText: string;
  totalProfitText: string;
  totalEarningsText: string;
  availableEarningsText: string;
  paidEarningsText: string;
  payoutAccountConfigured: boolean;
};
```

### 示例

```json
{
  "aiTreasureEngineer": true,
  "publishedWorkCount": 2,
  "totalConsumedLychee": 270,
  "totalGrossRevenueCents": 270,
  "totalPlatformCostCents": 100,
  "totalProfitCents": 170,
  "totalEarningsCents": 34,
  "availableEarningsCents": 34,
  "paidEarningsCents": 0,
  "totalGrossRevenueCentiCents": 27000,
  "totalPlatformCostCentiCents": 10000,
  "totalProfitCentiCents": 17000,
  "totalEarningsCentiCents": 3400,
  "availableEarningsCentiCents": 3400,
  "paidEarningsCentiCents": 0,
  "totalGrossRevenueText": "2.7000元",
  "totalPlatformCostText": "1.0000元",
  "totalProfitText": "1.7000元",
  "totalEarningsText": "0.3400元",
  "availableEarningsText": "0.3400元",
  "paidEarningsText": "0.0000元",
  "payoutAccountConfigured": true
}
```

### 字段说明

| 字段 | 说明 |
| --- | --- |
| `aiTreasureEngineer` | 是否为 AI 宝藏工程师 |
| `publishedWorkCount` | 当前非删除作品数量，包含 `AI_TOOL` 和 `AI_SKILL` |
| `totalConsumedLychee` | 用户使用该创作者作品累计消耗灵感，包含 AI 工具运行和 Skill 使用 |
| `totalGrossRevenueCents` | 用户消耗灵感折算收入，单位分 |
| `totalPlatformCostCents` | 平台成本，单位分 |
| `totalProfitCents` | 利润，单位分 |
| `totalEarningsCents` | 创作者累计收益，单位分 |
| `availableEarningsCents` | 可打款收益，单位分 |
| `paidEarningsCents` | 已打款收益，单位分 |
| `totalGrossRevenueCentiCents` / `totalPlatformCostCentiCents` / `totalProfitCentiCents` / `totalEarningsCentiCents` | 高精度累计金额，单位为 `1/100 分 = 0.0001 元` |
| `availableEarningsCentiCents` / `paidEarningsCentiCents` | 高精度可打款/已打款金额，单位为 `1/100 分 = 0.0001 元` |
| `totalGrossRevenueText` / `totalPlatformCostText` / `totalProfitText` / `totalEarningsText` / `availableEarningsText` / `paidEarningsText` | 后端格式化好的 4 位小数人民币文本 |
| `payoutAccountConfigured` | 是否已配置支付宝账号 |

### 页面建议

总览卡片建议展示：

- 总收益：`totalEarningsText`
- 可打款：展示用 `availableEarningsText`，提现按钮判断用 `availableEarningsCents`
- 已打款：`paidEarningsText`
- 作品数：`publishedWorkCount`
- 用户消耗灵感：`totalConsumedLychee`

如果 `payoutAccountConfigured=false`，展示「请先配置支付宝账号」入口。

## 2. 创作者作品列表

```http
GET /api/creator/me/works?keyword=&page=0&size=20
```

### 查询参数

| 参数 | 说明 |
| --- | --- |
| `keyword` | 可选，按作品标题搜索 |
| `page` | 页码，从 `0` 开始 |
| `size` | 每页数量 |

### 响应

```ts
type CreatorWorkResponse = {
  toolId: string;
  workType: "AI_TOOL" | "AI_SKILL" | string;
  title: string;
  description: string | null;
  coverUrl: string | null;
  renderUrl: string | null;
  useUrl: string | null;
  visibility: "PUBLIC" | "PRIVATE" | string;
  consumedLychee: number;
  grossRevenueCents: number;
  platformCostCents: number;
  profitCents: number;
  earningsCents: number;
  grossRevenueCentiCents: number;
  platformCostCentiCents: number;
  profitCentiCents: number;
  earningsCentiCents: number;
  grossRevenueText: string;
  platformCostText: string;
  profitText: string;
  earningsText: string;
  updatedAt: string;
};

type CreatorWorksResponse = PageResponse<CreatorWorkResponse>;
```

### 示例

```json
{
  "items": [
    {
      "toolId": "3f0f1c8e-xxxx",
      "workType": "AI_TOOL",
      "title": "室内改造 Agent",
      "description": "上传房间照片，生成改造方案",
      "coverUrl": "https://example.com/cover.png",
      "renderUrl": "https://3f0f1c8e-xxxx.apps.aha-idea.com/",
      "useUrl": null,
      "visibility": "PUBLIC",
      "consumedLychee": 270,
      "grossRevenueCents": 270,
      "platformCostCents": 100,
      "profitCents": 170,
      "earningsCents": 34,
      "grossRevenueCentiCents": 27000,
      "platformCostCentiCents": 10000,
      "profitCentiCents": 17000,
      "earningsCentiCents": 3400,
      "grossRevenueText": "2.7000元",
      "platformCostText": "1.0000元",
      "profitText": "1.7000元",
      "earningsText": "0.3400元",
      "updatedAt": "2026-07-06T08:36:50"
    }
  ],
  "page": 0,
  "size": 20,
  "totalElements": 1,
  "totalPages": 1,
  "hasNext": false
}
```

Skill 作品也会出现在同一个列表里：

```json
{
  "toolId": "skill-7b2a",
  "workType": "AI_SKILL",
  "title": "简历优化 Skill",
  "description": "上传简历后生成优化建议",
  "coverUrl": "https://example.com/skill-cover.png",
  "renderUrl": null,
  "useUrl": "/api/ai-skills/skill-7b2a/use",
  "visibility": "PUBLIC",
  "consumedLychee": 270,
  "grossRevenueCents": 270,
  "platformCostCents": 100,
  "profitCents": 170,
  "earningsCents": 34,
  "grossRevenueCentiCents": 27000,
  "platformCostCentiCents": 10000,
  "profitCentiCents": 17000,
  "earningsCentiCents": 3400,
  "grossRevenueText": "2.7000元",
  "platformCostText": "1.0000元",
  "profitText": "1.7000元",
  "earningsText": "0.3400元",
  "updatedAt": "2026-07-06T08:36:50"
}
```

### 页面建议

每个作品卡片建议展示：

- 封面：`coverUrl`
- 标题：`title`
- 用户消耗灵感：`consumedLychee`
- 创作者收益：`earningsText`
- 作品状态：`visibility`
- `workType=AI_TOOL`：`renderUrl` 是网页运行地址，可以作为预览入口。
- `workType=AI_SKILL`：不要渲染 iframe；点击「使用」时调用 `useUrl`。

`grossRevenueCents / platformCostCents / profitCents` 可以放在详情或收益展开区域。

## 3. 收益流水

```http
GET /api/creator/me/earnings?toolId=&page=0&size=20
```

### 查询参数

| 参数 | 说明 |
| --- | --- |
| `toolId` | 可选，只看某个作品的收益流水；兼容字段名，AI 工具传 toolId，Skill 传 skillId |
| `page` | 页码，从 `0` 开始 |
| `size` | 每页数量 |

### 响应

```ts
type CreatorEarningResponse = {
  id: number;
  toolId: string;
  toolTitle: string;
  consumerUserId: number;
  grossLycheeAmount: number;
  consumedLychee: number;
  grossRevenueCents: number;
  platformCostCents: number;
  profitCents: number;
  creatorShareBps: number;
  creatorAmountCents: number;
  grossRevenueCentiCents: number;
  platformCostCentiCents: number;
  profitCentiCents: number;
  creatorAmountCentiCents: number;
  paidCreatorAmountCentiCents: number;
  unpaidCreatorAmountCentiCents: number;
  grossRevenueText: string;
  platformCostText: string;
  profitText: string;
  creatorAmountText: string;
  paidCreatorAmountText: string;
  unpaidCreatorAmountText: string;
  status: "EARNED" | "PAID" | "VOIDED" | string;
  earnedAt: string;
};

type CreatorEarningsResponse = PageResponse<CreatorEarningResponse>;
```

说明：

- AI 工具和 Skill 的收益流水共用这套结构。
- `toolId` 是历史兼容字段，语义上表示作品 publicId；当流水来自 Skill 使用时，这里返回 Skill publicId。
- Skill 使用产生扣费后，也按同一套利润分成公式生成收益流水。

### 示例

```json
{
  "items": [
    {
      "id": 18,
      "toolId": "3f0f1c8e-xxxx",
      "toolTitle": "室内改造 Agent",
      "consumerUserId": 1001,
      "grossLycheeAmount": 270,
      "consumedLychee": 270,
      "grossRevenueCents": 270,
      "platformCostCents": 100,
      "profitCents": 170,
      "creatorShareBps": 2000,
      "creatorAmountCents": 34,
      "grossRevenueCentiCents": 27000,
      "platformCostCentiCents": 10000,
      "profitCentiCents": 17000,
      "creatorAmountCentiCents": 3400,
      "paidCreatorAmountCentiCents": 0,
      "unpaidCreatorAmountCentiCents": 3400,
      "grossRevenueText": "2.7000元",
      "platformCostText": "1.0000元",
      "profitText": "1.7000元",
      "creatorAmountText": "0.3400元",
      "paidCreatorAmountText": "0.0000元",
      "unpaidCreatorAmountText": "0.3400元",
      "status": "EARNED",
      "earnedAt": "2026-07-06T08:36:50"
    }
  ],
  "page": 0,
  "size": 20,
  "totalElements": 1,
  "totalPages": 1,
  "hasNext": false
}
```

### 字段说明

| 字段 | 说明 |
| --- | --- |
| `grossLycheeAmount` | 用户本次实际消耗灵感 |
| `consumedLychee` | `grossLycheeAmount` 的展示友好别名，表示用户本次实际扣除灵感 |
| `grossRevenueCents` | 本次收入，单位分 |
| `platformCostCents` | 本次平台成本，单位分 |
| `profitCents` | 本次利润，单位分 |
| `creatorShareBps` | 分成比例，BPS；`2000` 表示 `20%` |
| `creatorAmountCents` | 创作者本次收益，单位分 |
| `grossRevenueCentiCents` | 本次收入精确值，单位为 `1/100 分` |
| `platformCostCentiCents` | 平台成本精确值，单位为 `1/100 分` |
| `profitCentiCents` | 利润精确值，单位为 `1/100 分` |
| `creatorAmountCentiCents` | 创作者分成精确值，单位为 `1/100 分` |
| `paidCreatorAmountCentiCents` | 已打款分成精确值，单位为 `1/100 分` |
| `unpaidCreatorAmountCentiCents` | 未打款分成精确值，单位为 `1/100 分` |
| `grossRevenueText` / `platformCostText` / `profitText` / `creatorAmountText` / `paidCreatorAmountText` / `unpaidCreatorAmountText` | 后端格式化好的 4 位小数人民币文本，建议直接用于页面展示 |
| `status` | `EARNED` 可打款、`PAID` 已打款、`VOIDED` 已作废 |

小额收益示例：当用户只消耗 `1` 灵感时，整分字段仍可能是 `0`，但高精度字段会保留收益。

```json
{
  "grossLycheeAmount": 1,
  "consumedLychee": 1,
  "grossRevenueCents": 1,
  "platformCostCents": 0,
  "profitCents": 0,
  "creatorAmountCents": 0,
  "grossRevenueCentiCents": 100,
  "platformCostCentiCents": 37,
  "profitCentiCents": 63,
  "creatorAmountCentiCents": 13,
  "grossRevenueText": "0.0100元",
  "platformCostText": "0.0037元",
  "profitText": "0.0063元",
  "creatorAmountText": "0.0013元"
}
```

前端展示规则：

- 收益明细列表右侧金额展示用 `creatorAmountText`。
- 收益明细列表的灵感消耗展示用 `consumedLychee`，旧代码也可以继续使用 `grossLycheeAmount`。
- 不要用 `creatorAmountCents` 渲染明细收益；它是整分兼容字段，小额流水会是 `0`。
- 如果需要自行格式化，使用 `creatorAmountCentiCents / 10000` 得到元，并固定展示 4 位小数。

前端展示分成比例：

```ts
function formatBps(bps?: number | null) {
  return `${((bps ?? 0) / 100).toFixed(2)}%`;
}
```

## 4. 获取支付宝打款账号

```http
GET /api/creator/me/payout-account
```

### 响应

```ts
type CreatorPayoutAccountResponse = {
  alipayAccount: string | null;
  alipayRealName: string | null;
  alipayUpdatedAt: string | null;
};
```

### 示例

```json
{
  "alipayAccount": "creator@example.com",
  "alipayRealName": "张三",
  "alipayUpdatedAt": "2026-07-06T08:36:50"
}
```

## 5. 更新支付宝打款账号

```http
PUT /api/creator/me/payout-account
Content-Type: application/json
```

### 请求

```ts
type CreatorPayoutAccountRequest = {
  alipayAccount: string;
  alipayRealName: string;
};
```

### 示例

```json
{
  "alipayAccount": "creator@example.com",
  "alipayRealName": "张三"
}
```

### 响应

同 `GET /api/creator/me/payout-account`。

### 校验

| 场景 | HTTP | code | message |
| --- | --- | --- | --- |
| 支付宝账号为空 | `400` | `ALIPAY_ACCOUNT_REQUIRED` | 支付宝账号不能为空 |
| 支付宝姓名为空 | `400` | `ALIPAY_REAL_NAME_REQUIRED` | 支付宝姓名不能为空 |

后端会自动 trim，并限制长度：

- `alipayAccount` 最长 `128`
- `alipayRealName` 最长 `64`

## 6. 提交提现申请

```http
POST /api/creator/me/payout-requests
Content-Type: application/json
```

### 请求

```ts
type CreatorPayoutRequestCreateRequest = {
  amountCents?: number;
  note?: string;
};
```

说明：

- `amountCents` 可不传；不传时后端按当前可提现收益向下取整到整元后全额申请。
- 提现金额最低 `100` 分，即 `¥1.00`。
- 提现金额必须为整元，即 `amountCents % 100 === 0`。
- 如果传 `amountCents`，不能大于当前可提现整元金额。
- 申请前必须已经配置支付宝账号。
- 同一创作者同一时间只能有一个 `PENDING` 提现申请。

### 示例

```json
{
  "amountCents": 3400,
  "note": "申请本月提现"
}
```

### 响应

```ts
type CreatorPayoutRequestResponse = {
  id: number;
  creatorUserId: number;
  amountCents: number;
  alipayAccount: string;
  alipayRealName: string;
  status: "PENDING" | "PAID" | "REJECTED" | string;
  payoutId: number | null;
  requestNote: string | null;
  reviewedBy: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
};
```

成功返回 `201`。

## 7. 提现申请记录

```http
GET /api/creator/me/payout-requests?page=0&size=20
```

用于展示创作者主动提交的提现申请，以及管理员处理状态。

响应为：

```ts
type CreatorPayoutRequestsResponse = PageResponse<CreatorPayoutRequestResponse>;
```

## 8. 打款记录

```http
GET /api/creator/me/payouts?page=0&size=20
```

### 响应

```ts
type CreatorPayoutResponse = {
  id: number;
  creatorUserId: number;
  amountCents: number;
  alipayAccount: string;
  alipayRealName: string;
  status: "PAID" | string;
  paidAt: string;
  operatorUserId: number;
  externalTradeNo: string | null;
  note: string | null;
  createdAt: string;
};

type CreatorPayoutsResponse = PageResponse<CreatorPayoutResponse>;
```

### 示例

```json
{
  "items": [
    {
      "id": 5,
      "creatorUserId": 1001,
      "amountCents": 3400,
      "alipayAccount": "creator@example.com",
      "alipayRealName": "张三",
      "status": "PAID",
      "paidAt": "2026-07-06T08:36:50",
      "operatorUserId": 1,
      "externalTradeNo": "ALI-202607060001",
      "note": "7 月创作者打款",
      "createdAt": "2026-07-06T08:36:50"
    }
  ],
  "page": 0,
  "size": 20,
  "totalElements": 1,
  "totalPages": 1,
  "hasNext": false
}
```

## 错误响应

统一错误结构：

```ts
type ErrorResponse = {
  code: string;
  message: string;
  timestamp: string;
};
```

### 常见错误

| HTTP | code | 说明 |
| --- | --- | --- |
| `401` | `UNAUTHORIZED` | 未登录或 token 无效 |
| `403` | `CREATOR_CENTER_FORBIDDEN` | 当前账号不是 AI 宝藏工程师 |
| `404` | `USER_NOT_FOUND` | 用户不存在 |
| `400` | `ALIPAY_ACCOUNT_REQUIRED` | 支付宝账号不能为空 |
| `400` | `ALIPAY_REAL_NAME_REQUIRED` | 支付宝姓名不能为空 |
| `400` | `CREATOR_PAYOUT_ACCOUNT_REQUIRED` | 请先配置支付宝账号和实名 |
| `400` | `CREATOR_PAYOUT_MIN_AMOUNT` | 提现金额至少 1 元 |
| `400` | `CREATOR_PAYOUT_INTEGER_YUAN_REQUIRED` | 提现金额必须为整元 |
| `400` | `CREATOR_PAYOUT_AMOUNT_EXCEEDS_AVAILABLE` | 提现金额不能大于当前可提现整元金额 |
| `409` | `CREATOR_PAYOUT_REQUEST_PENDING` | 已有待处理提现申请 |

## 前端页面建议

### 入口显示逻辑

推荐：

1. 用户进入个人中心时，可根据用户资料里的 `aiTreasureEngineer` 字段决定是否展示「创作者中心」入口。
2. 如果前端当前用户资料暂时没有该字段，也可以进入前请求 `/api/creator/me/overview`。
3. 如果 `/overview` 返回 `403 CREATOR_CENTER_FORBIDDEN`，隐藏入口或展示「暂未开通」状态。

### 创作者中心首屏

进入页面后并行请求：

```http
GET /api/creator/me/overview
GET /api/creator/me/works?page=0&size=20
GET /api/creator/me/payout-account
GET /api/creator/me/payout-requests?page=0&size=20
```

首屏建议展示：

- 总收益：`totalEarningsCents`
- 可打款收益：`availableEarningsCents`
- 已打款收益：`paidEarningsCents`
- 用户消耗灵感：`totalConsumedLychee`
- 作品数量：`publishedWorkCount`
- 支付宝账号配置状态：`payoutAccountConfigured`
- 作品列表：`works.items`

### 作品收益详情

点击某个作品后请求：

```http
GET /api/creator/me/earnings?toolId=<toolId>&page=0&size=20
```

用于展示该作品的收益流水。

### 打款记录页

创作者主动申请提现：

```http
POST /api/creator/me/payout-requests
```

查看提现申请处理状态：

```http
GET /api/creator/me/payout-requests?page=0&size=20
```

查看管理员已经完成并登记的实际打款记录：

```http
GET /api/creator/me/payouts?page=0&size=20
```

用于展示管理员已经登记的支付宝人工打款记录。

## 计算口径

当前收益是利润分成，不是按用户消耗总额直接分成。

后端计算公式：

```text
grossRevenueCents = 用户本次消耗灵感
platformCostCents = 按后台成本配置折算
profitCents = max(grossRevenueCents - platformCostCents, 0)
creatorAmountCents = profitCents * creatorShareBps / 10000
```

示例：

```text
用户消耗 270 灵感
收入 270 分
成本 100 分
利润 170 分
创作者分成 20%
创作者收益 34 分，即 ¥0.34
```

后端内部已经使用高精度整数累计小额收益。接口返回仍按「整分」展示，不足 1 分的小额尾数会在后台累计，累计满 1 分后会体现在总收益/可打款收益里。

## 管理员开通说明

创作者中心前端不负责开通权限。管理员需要在后台把用户设置为 AI 宝藏工程师。

如果需要通过主后端管理员 API 调试，接口是：

```http
PATCH /api/admin/users/{userId}/creator-status
Content-Type: application/json
Authorization: Bearer <adminToken>
```

请求：

```json
{
  "aiTreasureEngineer": true,
  "reason": "开通早期创作者"
}
```

开通后，该用户即可访问 `/api/creator/me/**`。
