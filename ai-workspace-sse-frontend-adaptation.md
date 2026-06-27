# AI 工作区 SSE 稳定性前端适配说明

更新时间：2026-06-26

## 1. 背景

AI 工作区以前偶尔会出现“用户发送消息后实时过程不更新，刷新页面后才看到结果”的情况。主要原因是浏览器、CDN、Nginx 或移动网络可能中断 SSE 连接，而前端没有可靠地续接事件。

后端已增强：

- SSE 事件带 `id`
- 支持断线续传
- 支持 `Last-Event-ID` header
- 支持 `last_event_id` query 参数
- 每 15 秒发送 `heartbeat`
- 找不到续传点时发送 `stream_reset`
- 响应头关闭缓存/代理缓冲

前端需要做的事情是：保存最后收到的事件 ID，断线重连时带回去，必要时用详情轮询兜底。

## 2. 接口

```http
GET /api/ai-workspaces/{workspaceId}/stream
Accept: text/event-stream
Authorization: Bearer <JWT>
```

断线续传可以二选一：

```http
Last-Event-ID: <lastEventId>
```

或：

```http
GET /api/ai-workspaces/{workspaceId}/stream?last_event_id=<lastEventId>
```

建议前端优先使用 `last_event_id` query，因为原生 `EventSource` 不能自定义 `Authorization` header，很多项目本来就会用 fetch/event-source polyfill。

## 3. 新增事件

### heartbeat

保活事件，不展示给用户。

用途：

- 更新连接状态
- 证明 SSE 还活着
- 避免代理层长时间无数据后断开连接

示例处理：

```ts
source.addEventListener("heartbeat", () => {
  setStreamConnected(true);
  setLastHeartbeatAt(Date.now());
});
```

### stream_reset

表示前端传入的 `last_event_id` 太旧或不存在，后端无法精确续传，所以已经回放最近事件。

前端收到后应该立即重新拉工作区详情：

```ts
source.addEventListener("stream_reset", () => {
  refreshWorkspaceDetail();
});
```

不要把 `stream_reset` 当成聊天消息展示给用户。

## 4. 事件 ID 保存规则

所有普通业务事件都会带 SSE `id`，例如：

- `system`
- `user`
- `codex`
- `command_start`
- `command_complete`
- `command_failed`
- `file_snapshot`
- `billing`
- `balance_update`
- `run_start`
- `run_complete`
- `run_failed`
- `error`
- `stopped`

前端每收到一个普通事件后，保存 `event.lastEventId`。

建议按工作区维度保存：

```ts
const key = `ai-workspace:${workspaceId}:last-event-id`;

function saveLastEventId(event: MessageEvent) {
  if (event.lastEventId) {
    localStorage.setItem(key, event.lastEventId);
  }
}
```

注意：

- `heartbeat` 通常没有业务事件 ID，可以不保存。
- `stream_reset` 不建议覆盖最后业务事件 ID。
- 如果用户删除工作区或切换账号，应该清理对应缓存。

## 5. 推荐连接实现

如果项目里使用 `@microsoft/fetch-event-source` 或类似 polyfill：

```ts
import { fetchEventSource } from "@microsoft/fetch-event-source";

type StreamHandlers = {
  onEvent: (type: string, data: any) => void;
  onReset: () => void;
  onConnectedChange: (connected: boolean) => void;
};

export function connectAiWorkspaceStream(
  workspaceId: string,
  token: string,
  handlers: StreamHandlers,
  signal: AbortSignal,
) {
  const storageKey = `ai-workspace:${workspaceId}:last-event-id`;
  const lastEventId = localStorage.getItem(storageKey);
  const query = lastEventId ? `?last_event_id=${encodeURIComponent(lastEventId)}` : "";

  return fetchEventSource(`/api/ai-workspaces/${workspaceId}/stream${query}`, {
    signal,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "text/event-stream",
      ...(lastEventId ? { "Last-Event-ID": lastEventId } : {}),
    },
    openWhenHidden: true,
    onopen(response) {
      if (!response.ok) {
        throw new Error(`SSE open failed: ${response.status}`);
      }
      handlers.onConnectedChange(true);
    },
    onmessage(event) {
      const type = event.event || "message";

      if (type === "heartbeat") {
        handlers.onConnectedChange(true);
        return;
      }

      if (type === "stream_reset") {
        handlers.onReset();
        return;
      }

      if (event.lastEventId) {
        localStorage.setItem(storageKey, event.lastEventId);
      }

      if (!event.data) {
        return;
      }

      handlers.onEvent(type, JSON.parse(event.data));
    },
    onclose() {
      handlers.onConnectedChange(false);
      throw new Error("SSE closed");
    },
    onerror(error) {
      handlers.onConnectedChange(false);
      throw error;
    },
  });
}
```

如果使用浏览器原生 `EventSource`，需要确认登录态能靠 cookie 传递；否则原生 `EventSource` 没法传 JWT header。

## 6. 轮询兜底

即使有自动重连，也建议加兜底轮询：

- 工作区状态是 `RUNNING`
- SSE 断开超过 5 秒
- 每 3 到 5 秒调用一次：

```http
GET /api/ai-workspaces/{workspaceId}
```

用返回的：

- `recent_events`
- `status`
- `running`
- `files`
- `remaining_lychee_count`

刷新页面状态。

SSE 恢复后停止轮询。

伪代码：

```ts
useEffect(() => {
  if (!workspaceRunning || streamConnected) {
    return;
  }

  const timer = window.setInterval(() => {
    refreshWorkspaceDetail();
  }, 4000);

  return () => window.clearInterval(timer);
}, [workspaceRunning, streamConnected]);
```

## 7. 前端渲染去重

断线重连后，后端可能会回放事件。前端应该按 `event.id` 做去重，避免同一条消息重复显示。

建议维护一个 `seenEventIds`：

```ts
const seenEventIds = new Set<string>();

function appendEvent(event: WorkspaceEvent) {
  if (event.id && seenEventIds.has(event.id)) {
    return;
  }
  if (event.id) {
    seenEventIds.add(event.id);
  }
  setEvents((prev) => [...prev, event]);
}
```

如果页面刷新后从 `GET /api/ai-workspaces/{workspaceId}` 恢复历史事件，也要先把历史事件 ID 放入 `seenEventIds`。

## 8. 建议的 UI 状态

前端可以显示一个很轻的连接状态：

- `connected`：正常显示实时过程
- `reconnecting`：显示“正在恢复实时连接...”
- `polling`：显示“实时连接不稳定，正在同步最新结果...”
- `failed`：多次失败后提示用户刷新

不要把 `heartbeat`、`stream_reset`、内部重连日志作为 AI 回复显示。

## 9. Nginx 配置提醒

服务器应对 SSE 路径关闭缓冲。建议配置：

```nginx
location ~ ^/api/ai-workspaces/[^/]+/stream$ {
    proxy_buffering off;
    proxy_cache off;
    gzip off;
    proxy_read_timeout 1h;
    proxy_send_timeout 1h;
    add_header X-Accel-Buffering no;
    proxy_pass http://127.0.0.1:8080;
}
```

这部分是服务器配置，前端不用处理，但如果线上仍然“攒一会儿才出来”，优先检查这里。

## 10. 前端验收清单

- 打开工作区后能正常收到历史事件。
- 发送消息后实时过程持续更新。
- 长时间无 Codex 输出时，仍能收到 `heartbeat`，页面不显示心跳内容。
- 手动断网再恢复后，前端能自动续接，不需要刷新。
- 刷新页面后，不重复显示已经展示过的事件。
- 收到 `stream_reset` 后，会重新拉取工作区详情。
- SSE 断开超过 5 秒且工作区仍在运行时，会启动轮询兜底。
- SSE 恢复后，轮询会停止。
- `billing` / `balance_update` 事件能继续更新荔枝余额。
- `file_snapshot` 事件能继续刷新文件树。

## 11. 常见问题

### 为什么还需要轮询，SSE 不是会自动重连吗？

浏览器会重连，但实际线上还有代理、CDN、手机网络、页面休眠等情况。轮询是兜底，不是主链路。

### 为什么要保存 last_event_id？

因为连接断开时，后端不知道前端最后看到哪条事件。带上 `last_event_id` 后，后端只补发之后的新事件。

### stream_reset 是错误吗？

不是致命错误。它只表示“精确续传位置找不到了”，前端重新拉详情即可恢复一致状态。

### heartbeat 会进入历史记录吗？

不会。`heartbeat` 只用于连接保活，不写入 `.lychee/events.jsonl`。

