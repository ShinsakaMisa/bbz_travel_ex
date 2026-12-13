# bbz_travel_ex

个人旅行足迹 / 制霸地图只读展示站（支持单页多地图扩展），配合个人博客 [shinsakamisa.com](https://shinsakamisa.com) 使用。

## 目录结构

```text
bbz_travel_ex/
├── index.html          # 单页面入口（顶部 Tab 切换 + 返回博客按钮）
├── style.css           # 页面样式
├── app.js              # 多地图加载与只读渲染逻辑
├── maps/
│   └── china.svg       # 中国 34 省级行政区制霸 SVG（提取自 itorr/china-ex）
└── data/
    └── china.json      # 个人中国足迹数据（0~5）
```

## 等级说明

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

1. **直接编辑 JSON**：修改 `data/china.json` 中对应省份的数值（`0`~`5`）和 `updatedAt`，提交推送即可。
2. **可视化点选导出**：在页面网址末尾加上 `?edit=1`（例如 `https://shinsakamisa.github.io/bbz_travel_ex/?edit=1`），点击地图上各省份选择等级，点击底部 **「复制 JSON」**，粘贴覆盖 `data/china.json` 后 `git push`。

## 未来扩展更多地图（日本 / 全球等）

只需 3 步：

1. 将新地图 SVG 放入 `maps/`（如 `maps/japan.svg`、`maps/world.svg`）。
2. 在 `data/` 中新建对应的数据文件（如 `data/japan.json`）。
3. 在 `app.js` 顶部的 `MAPS` 数组中取消注释或新增一项配置并推送。

## 致谢

- 中国制霸地图 SVG 与配色方案基于开源项目 [itorr/china-ex](https://github.com/itorr/china-ex)（MIT 协议 / 非商业使用）。
