# bbz_travel_ex

个人旅行足迹 / 制霸地图只读展示站（单页长滚动多地图，统一颜色与等级说明），配合个人博客 [shinsakamisa.com](https://shinsakamisa.com) 使用。

## 目录结构

```text
bbz_travel_ex/
├── index.html          # 单页面长滚动入口（共用图例 + 地图锚点导航）
├── style.css           # 页面样式
├── app.js              # 多地图纵向加载与只读渲染逻辑
├── maps/
│   ├── china.svg       # 中国 34 省级行政区制霸 SVG
│   ├── japan.svg       # 日本 47 都道府县制霸 SVG
│   └── world.svg       # 全球 185 个国家/地区制霸 SVG
└── data/
    ├── china.json      # 个人中国足迹数据（0~5）
    ├── japan.json      # 个人日本足迹数据（0~5）
    └── world.json      # 个人全球足迹数据（0~5）
```

## 统一等级说明

| 数值 | 等级 | 说明 | 颜色 |
| :---: | :---: | :--- | :---: |
| `5` | 居住5 | 长期，半年以上 | `#FF7E7E` |
| `4` | 短居4 | 数周至半年，或经常性前往 | `#FFB57E` |
| `3` | 游玩3 | 以旅游或访问为目的的到访 | `#FFE57E` |
| `2` | 轻游2 | 日归旅行，或是出差 | `#A8FFBE` |
| `1` | 路过1 | 这是中转站 | `#88AEFF` |
| `0` | 没去过 | — | `#FFFFFF` |

## 如何更新个人足迹

访客正常访问时页面为**完全只读**，无法修改。本人更新足迹有两种方式：

1. **直接编辑 JSON**：修改 `data/china.json` 或 `data/japan.json` 中对应地区的数值（`0`~`5`）和 `updatedAt`，提交推送即可。
2. **可视化点选导出**：在页面网址末尾加上 `?edit=1`，点选各地区等级，点击对应地图右上角的 **「复制 JSON」**，粘贴覆盖对应的 `data/*.json` 后 `git push`。

## 未来扩展更多地图（如全球制霸）

只需 3 步：

1. 将新地图 SVG 放入 `maps/`（如 `maps/world.svg`）。
2. 在 `data/` 中新建对应的数据文件（如 `data/world.json`）。
3. 在 `app.js` 顶部的 `MAPS` 数组中新增一项配置并推送，长页面会自动在下方追加新地图卡片。

## 致谢

- 中国地图与全球地图基于 [itorr/china-ex](https://github.com/itorr/china-ex) 与 [itorr/world-ex](https://github.com/itorr/world-ex)，日本 47 都道府县横竖不规则块状地图风格参考 [JapanEx 制縣等級](https://zhung.com.tw/japanex/)。
