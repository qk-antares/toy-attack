# 《玩具战争》Toy Attack — 多人联机复刻工程

经典 QQ 空间策略塔防游戏《玩具战争》（外服 Facebook 名 *Toy Attack*）的多人联机复刻项目，包含**规范文档、原版图鉴素材、确定性共享仿真引擎、权威服务端与 2.5D 等距 Canvas 客户端**。

## 工程结构

```text
toy-attack/
├── docs/
│   ├── specs/                   # 完整玩法与数值规范文档（士兵/资源/防御/英雄）
│   └── assets/                  # 百度百科与原版实机提取的建筑、士兵、英雄参考图
├── packages/
│   ├── shared-sim/              # 20Hz 确定性战斗仿真引擎、经济/建造/造兵/英雄共享逻辑
│   ├── server/                  # Express + WebSocket 权威多人服务端（战报校验、世界频道、遭袭推送）
│   └── client/                  # Vite + TypeScript 2.5D 等距视角 HTML5 Canvas 游戏客户端
├── Dockerfile                   # 生产环境多阶段构建镜像
└── docker-compose.yml           # 云服务器一键部署配置
```

## 快速启动与测试

```bash
# 1. 安装依赖并全量构建（shared-sim + server + client）
npm install
npm run build

# 2. 运行确定性仿真单元测试 & 双玩家联机 PVP/WebSocket 端到端测试
npm run test:sim
npm run test:e2e

# 3. 启动生产服务端（默认监听 http://0.0.0.0:3000，直接托管客户端与 WebSocket）
npm start
```

## 云服务器 Docker 一键部署

```bash
docker compose up -d --build
# 浏览器访问 http://<你的云服务器IP>:3000 即可多人注册并实时联机对战
```
