# Toy Attack（《玩具战争》多人复刻工程）

经典 QQ 空间 Flash 策略游戏《玩具战争》的现代化多人复刻项目，致力于还原原版玩法机制与 2D 等距玩具机甲美术风格。

## 推荐技术栈（16C / 64G 云服务器）

- **前端渲染与 UI**：PixiJS v8（2D 等距地图与精灵表渲染）+ React / Vue 3 + TypeScript
- **多人同步服务端**：Node.js + Colyseus（权威定步长 Tick 仿真）
- **共享仿真内核**：`packages/shared-sim`（前后端共用配置 Schema、索敌状态机与确定性战斗逻辑）
- **数据与缓存**：PostgreSQL + Redis + Docker Compose
- **美术资产管线**：Blender 3D 预渲染（正交 64×33 等距相机 + 2–3px 粗黑描边 + 赛璐璐高光）→ TexturePacker 精灵图集

## 目录结构

```text
toy-attack/
├── docs/
│   ├── specs/
│   │   ├── toy-wars-gameplay-report.html   # 核心玩法与原版美术调研报告（自包含 HTML）
│   │   └── toy-wars-soldier-spec.html      # 常规 13 士兵系统与美术风格规范（自包含 HTML）
│   └── assets/
│       ├── buildings/                      # 原版实机裁剪建筑参考图（资源 / 功能 / 防御）
│       └── units/                          # 百度百科 13 种常规士兵原版官方立绘
└── packages/
    └── shared-sim/
        └── src/config/units.ts             # 常规 13 兵种强类型 Schema 定义
```

## 当前进度

- [x] 核心玩法与原版美术调研报告（`docs/specs/toy-wars-gameplay-report.html`）
- [x] 常规 13 兵种系统与美术风格规范（`docs/specs/toy-wars-soldier-spec.html`）
- [x] 共享兵种配置 Schema 初始化（`packages/shared-sim/src/config/units.ts`）
- [ ] 防御建筑与陷阱规范文档
- [ ] 英雄与装备系统规范文档
- [ ] MVP 多人对战原型（7 代表兵种 + 基础防御塔）
