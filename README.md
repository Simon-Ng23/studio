# Personal Studio Hub

纯静态、多端可用（Mac / iPad / iPhone）的个人兴趣工坊导航站与本地数据工作台。

## 收录工坊（5 个）

1. **Jianghu Studio**（寒汀行·山河卷）— `./jianghu/`（Phase 1 迁入）
2. **Werewolf-Studio**（狼人杀工作室）— `./werewolf/`（Phase 1 迁入）
3. **Hearthstone-Studio**（炉石研究工具）— `./hearthstone/`（Phase 2 迁入）
4. **Fragrance-Studio**（个人香水档案馆）— `./fragrance/`（Phase 3 迁入）
5. **Astrology-Studio**（个人占星工作室）— `./astrology/`（Phase 3 迁入）

> 注：`Personal Studio Manager`（macOS 原生菜单栏工具）仅保留归档，不纳入静态 Web 导航站。

## 本地预览

```bash
python3 -m http.server 8080
```

随后在浏览器访问 `http://localhost:8080`。

## 数据存储与备份

- **零后端纯静态**：小体量状态存入 `localStorage`（按 `studio:<studioId>:*` 隔离），大容量记录与压缩预览图存入 `IndexedDB`（`personal_studio_hub_db`）。
- **轻量预览图机制**：移动端与网页端自动将上传图片压缩为轻量预览图与缩略图，大体积原图建议统一归档于 Mac mini 外置 SSD。
- **全站 JSON 备份**：可在首页一键导出全站 JSON 备份，并在任意设备上通过预览与冲突检测恢复。

## 跨设备同步与静态托管

- **GitHub 同步**：Mac mini 与 MacBook 之间通过 `git push` / `git pull` 同步代码。
- **静态托管**：可直接部署至 Cloudflare Pages 或 GitHub Pages（无需构建服务或后端进程）。
