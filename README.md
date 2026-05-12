# A2A Gateway

OpenClaw A2A Gateway — Google Agent-to-Agent 协议实现。

## 什么是 A2A？ / What is A2A?

A2A (Agent-to-Agent) 是 Google 提出的开放协议，让 AI Agent 之间可以互相发现、通信和协作。

A2A is an open protocol by Google that enables AI agents to discover, communicate, and collaborate with each other.

## 快速开始 / Quick Start

```bash
npm install
npm run build
npm start
```

Server 默认运行在 `http://localhost:3004`。

## 端点 / Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/.well-known/agent.json` | GET | Agent Card (自动生成) |
| `/health` | GET | 健康检查 |
| `/a2a/registry/agents` | GET | 列出所有已注册 agent |
| `/a2a/registry/register` | POST | 注册新 agent |
| `/a2a/registry/agents/:name` | DELETE | 移除 agent |

## Agent Card 格式

```json
{
  "name": "厉飞雨",
  "description": "Emily 的全能 AI 助手",
  "url": "http://localhost:3004",
  "version": "0.1.0",
  "capabilities": {
    "skills": [...],
    "tools": ["exec", "read", "write", ...],
    "streaming": false
  },
  "authentication": { "schemes": ["bearer"] },
  "defaultInputModes": ["text/plain"],
  "defaultOutputModes": ["text/plain"]
}
```

## 配置 / Configuration

创建 `~/.openclaw/a2a-config.json`：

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

或设置环境变量 `A2A_AUTH_SECRET`。

## 注册 Agent / Register an Agent

```bash
curl -X POST http://localhost:3004/a2a/registry/register \
  -H "Content-Type: application/json" \
  -d '{"name": "另一个Agent", "url": "http://other-agent:3005", "description": "协作 agent"}'
```

## 路线图 / Roadmap

- [x] Phase 1: Agent Card + Discovery Registry
- [ ] Phase 2: Task Management (JSON-RPC)
- [ ] Phase 3: Multi-agent Communication
- [ ] Phase 4: Streaming + Auth

## License

MIT
