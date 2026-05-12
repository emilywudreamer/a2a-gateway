# Cloudflare Tunnel 配置指南

通过 Cloudflare Tunnel 安全暴露 A2A Gateway，**无需开放公网端口**。

## 为什么用 Cloudflare Tunnel？

- 零公网端口暴露，服务器防火墙可完全封闭
- 免费方案即可使用（Cloudflare Zero Trust Free Tier）
- 自动 HTTPS + DDoS 防护
- 无需固定 IP

## 安装 cloudflared

```bash
# Debian/Ubuntu
curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg | sudo tee /usr/share/keyrings/cloudflare-main.gpg >/dev/null
echo "deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared $(lsb_release -cs) main" | sudo tee /etc/apt/sources.list.d/cloudflared.list
sudo apt update && sudo apt install cloudflared

# macOS
brew install cloudflared
```

## 配置步骤

### 1. 登录 Cloudflare

```bash
cloudflared tunnel login
```

### 2. 创建 Tunnel

```bash
cloudflared tunnel create a2a-gateway
```

记下 Tunnel ID（形如 `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`）。

### 3. 配置 DNS

```bash
cloudflared tunnel route dns a2a-gateway a2a.yourdomain.com
```

### 4. 创建配置文件

创建 `~/.cloudflared/config.yml`：

```yaml
tunnel: <TUNNEL_ID>
credentials-file: /root/.cloudflared/<TUNNEL_ID>.json

ingress:
  - hostname: a2a.yourdomain.com
    service: http://localhost:3004
  - service: http_status:404
```

### 5. 运行 Tunnel

```bash
# 前台运行（测试）
cloudflared tunnel run a2a-gateway

# 作为 systemd 服务
sudo cloudflared service install
sudo systemctl enable cloudflared
sudo systemctl start cloudflared
```

## 验证

```bash
curl https://a2a.yourdomain.com/.well-known/agent.json
curl https://a2a.yourdomain.com/health
```

## 注册远程 Agent

其他实例也通过 Tunnel 暴露后，互相注册：

```bash
# 获取 token
TOKEN=$(curl -s -X POST https://a2a.yourdomain.com/a2a/auth/token \
  -H "Content-Type: application/json" \
  -d '{"agent":"remote-agent","secret":"your-secret"}' | jq -r .token)

# 注册远程 agent
curl -X POST https://a2a.yourdomain.com/a2a/registry/register \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"对方Agent","url":"https://a2a.theirdomain.com","description":"远程协作 agent"}'
```

## 免费方案限制

- Cloudflare Zero Trust Free Tier: 50 用户
- 无带宽限制
- 支持多个 Tunnel
- 对于 Agent 间通信完全够用
