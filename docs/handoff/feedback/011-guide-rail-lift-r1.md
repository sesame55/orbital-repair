# 011 平台導軌與升降台：第 1 輪回饋（配色）

- 對應規格：`specs/011-guide-rail-lift.md`
- 檢查的版本：v0.1，`models-src/guide-rail-lift.glb`
- **先讀 [007–019 配色盤點：共通說明](007-019-recolor.md)**，色值、材質來源、不能動的東西和驗收方式都在那裡。

## 問題

1. **舊配色的零件要重新指定材質。** 下表列出所有舊的青綠、黃色零件；面積是占整個模型表面積的比例。

| 零件 | 現在 | 面積 | 改成 | 理由 |
| --- | --- | --- | --- | --- |
| `cast-bearing-housing`、`seat-side-gusset` | 青綠 | 6.9% | 藍灰 `shell-paint` | 規格寫「軸承座：藍灰烤漆座體」 |
| `header-cover` | 青綠 | 2.5% | 藍灰 `shell-paint` | 蓋板是次要面板；底下的 `fixed-header-beam` 留石墨，符合「頂梁深色鋼」 |
| `upper-yellow-*`、`front-yellow-*` | 黃 | 0.5% | 警示黃 `shell-yellow` | 甲板前緣斜紋 |

2. **石墨太淺。** `graphite-steel` 占 74.7%，平均 (59, 68, 75)，目標 (35, 43, 53)。上表沒有另外指定的石墨零件，整個換成 `shell-dark`。

3. **其他貼圖材質也是舊色值。** `machined-steel`、`dark-recess`、`brass-fittings`、`technical-markings`：照[共通說明](007-019-recolor.md#色值對照)的對照表換掉。

## 這個模型要注意

- 石墨占 74.7%，是 13 個模型裡最高的，換成新石墨後整體會明顯變暗。導軌正面磨亮的滑軌面要維持鋼材質，才看得出四支導軌。
- 座口內部要比藍灰座體暗，裝上 012 護蓋（改象牙白）後才看得出哪一座有蓋。

## Codex 回覆
