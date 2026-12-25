# 空洞骑士互动地图（简体中文汉化版）

[English](./README.md) | 简体中文

基于 [MapGenie](https://mapgenie.io/hollow-knight/maps/hallownest) 上公开的标记数据，构建的开源 *Hollow Knight*（空洞骑士）圣巢互动地图中文版。

**在线体验：** https://enderiose.github.io/hollow-knight-maps/

## 功能

- **979 个标记**，涵盖 8 个分组、38 个分类（NPC、长椅、护符、首领、幼虫、成就……）
- **中 / 英文切换** —— 所有标题与描述均已汉化
- **分类筛选**，按分组展示并显示各分类数量
- **即时搜索**，支持中英文标题
- **详情面板**：中文描述、物品图标与截图
- **底图切换**：干净版 / 带区域标题版
- **区域边界叠加**（43 个区域）
- **深链定位**：`?locationIds=<id>` 可直接定位标记（描述里的站内链接同样可用）

## 数据来源与致谢

| 项目 | 来源 |
| --- | --- |
| 标记数据（坐标、名称、描述） | [MapGenie — Hollow Knight Hallownest](https://mapgenie.io/hollow-knight/maps/hallownest) |
| 底图瓦片、图标图集 | 直接引用 MapGenie CDN（`tiles.mapgenie.io`、`media.mapgenie.io`），**未在本仓库重分发** |
| 游戏与美术资源 | © Team Cherry |
| 中文翻译 | 本仓库维护的社区汉化 |

本项目为**非商业粉丝项目**，与 Team Cherry、MapGenie 均无关联。所有游戏资源与地图数据版权归原作者所有。如原作者对使用方式有异议，将按要求下架本仓库。

## 项目结构

```
.
├── index.html              # 地图页面
├── app.js                  # 前端逻辑（MapLibre GL JS）
├── style.css               # 样式
├── data/
│   ├── map.json            # 站点使用的构建产物
│   ├── raw/                # 从 MapGenie 抓取的原始数据
│   └── i18n/               # 中文翻译表
└── scripts/
    └── build-data.js       # 合并原始数据 + 翻译 → data/map.json
```

## 本地运行

```bash
# 在仓库根目录启动任意静态服务器
python -m http.server 8123
# 打开 http://127.0.0.1:8123/
```

## 重新构建数据

```bash
node scripts/build-data.js
```

构建脚本会把 `data/raw/*` 与 `data/i18n/*` 合并，输出 `data/map.json`。

## 汉化说明

- `data/i18n/titles.json` —— 标记标题翻译
- `data/i18n/descriptions.json` —— 标记描述翻译（链接以 `§n§` 占位符存储，构建时还原）
- `data/i18n/static.json` —— 分组 / 分类 / 区域名称
- `data/i18n/linktexts.json` —— 描述中出现的链接文本

译名优先采用 *Hollow Knight* 官方简体中文术语。发现错误欢迎提 issue 或 PR 修正。

## 许可

- 本仓库代码：[MIT](./LICENSE)
- 地图数据、瓦片、图标与游戏资源：© Team Cherry / MapGenie，版权归各自权利人所有。
