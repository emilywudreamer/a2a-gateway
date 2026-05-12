# A2A Gateway

OpenClaw A2A Gateway — Google Agent-to-Agent 协议实现。

## 什么是 A2A？

A2A (Agent-to-Agent) 是 Google 提出的开放协议，让 AI Agent 之间可以互相发现、通信和协作。

## 功能

- ✅ **Phase 1**: Agent Card + Discovery Registry
- ✅ **Phase 2**: Task Management（发送/查询/取消/SSE 流式）
- ✅ **Phase 3**: 跨实例通信 + 安全增强
  - Cloudflare Tunnel 部署（零公网端口）
  - 跨实例 Relay（JWT 认证 + 指数退避重试）
  - 自动路由（本地/远程 agent 透明切换）
  - 速率限制（滑动窗口 60 req/min）
  - IP 白名单 + HMAC 请求签名
  - 审计日志敏感字段脱敏

## 快速开始

```bash
npm install
npm run build
npm start
```

Server 默认运行在 `http://localhost:3004`。

## 端点

| Endpoint | Method | Description |
|---|---|---|
| `/.well-known/agent.json` | GET | Agent Card |
| `/health` | GET | 健康检查 |
| `/a2a/auth/token` | POST | 获取 JWT Token |
| `/a2a/tasks/send` | POST | 发送任务（支持 receiver 自动路由） |
| `/a2a/tasks/sendSubscribe` | POST | SSE 流式任务 |
| `/a2a/tasks/:id` | GET | 查询任务 |
| `/a2a/tasks` | GET | 列出任务 |
| `/a2a/tasks/:id/cancel` | POST | 取消任务 |
| `/a2a/registry/agents` | GET | 列出已注册 agent |
| `/a2a/registry/register` | POST | 注册 agent |
| `/a2a/registry/agents/:name` | DELETE | 移除 agent |

## 自动路由

`POST /a2a/tasks/send` 支持 `receiver` 字段：

```json
{
  "message": "你好",
  "sender": {"name": "我的Agent"},
  "receiver": {"name": "远程Agent"}
}
```

- `receiver` 省略或匹配本地 → 本地执行
- `receiver` 是远程 agent → 从 Registry 查 URL → JWT 认证转发
- 支持重试（指数退避，最多 3 次）、60 秒超时

## 安全配置

### JWT 认证

所有 `/a2a/*` 端点需要 Bearer Token：

```bash
TOKEN=$(curl -s -X POST http://localhost:3004/a2a/auth/token \
  -H "Content-Type: application/json" \
  -d '{"agent":"myagent","secret":"your-secret"}' | jq -r .token)
```

### HMAC 请求签名（可选）

额外安全层，在请求头添加：
- `x-a2a-signature`: HMAC-SHA256(secret, timestamp + "." + body)
- `x-a2a-timestamp`: Unix ms

### IP 白名单（可选）

在 config 中设置 `ipWhitelist: ["1.2.3.4", "5.6.7.8"]`。

### 速率限制

每个 sender（按 agent 名或 IP）60 req/min，超限返回 429。

## 跨实例部署

### 1. 两台机器各自运行 A2A Gateway

```bash
# 机器 A
A2A_AUTH_SECRET=shared-secret npm start

# 机器 B
A2A_AUTH_SECRET=shared-secret npm start
```

### 2. 用 Cloudflare Tunnel 暴露

参见 [docs/cloudflare-tunnel.md](docs/cloudflare-tunnel.md)

```bash
# 机器 A
cloudflared tunnel run a2a-a  # → a2a-a.yourdomain.com

# 机器 B
cloudflared tunnel run a2a-b  # → a2a-b.yourdomain.com
```

### 3. 互相注册

```bash
# 在机器 A 上注册机器 B
curl -X POST http://localhost:3004/a2a/registry/register \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"AgentB","url":"https://a2a-b.yourdomain.com"}'
```

### 4. 跨实例发任务

```bash
curl -X POST http://localhost:3004/a2a/tasks/send \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"message":"帮我做个事","receiver":{"name":"AgentB"}}'
```

Gateway 自动从 Registry 找到 AgentB 的 URL 并转发。

## 配置

`~/.openclaw/a2a-config.json`：

```json
{
  "a2a": {
    "enabled": true,
    "agentName": "厉飞雨",
    "agentDescription": "Emily 的全能 AI 助手",
    "port": 3004,
    "authSecret": "your-secret-here"
  }
}
```

或环境变量 `A2A_AUTH_SECRET`。

## License

MIT
