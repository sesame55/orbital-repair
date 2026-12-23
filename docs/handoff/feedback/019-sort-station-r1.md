# 019 分揀站：第 1 輪回饋（配色）

- 對應規格：`specs/019-sort-station.md`
- 檢查的版本：v0.1，`models-src/sort-station.glb`
- **先讀 [007–019 配色盤點：共通說明](007-019-recolor.md)**，色值、材質來源、不能動的東西和驗收方式都在那裡。

## 問題

1. **舊配色的零件要重新指定材質。** 下表列出所有舊的青綠、黃色零件；面積是占整個模型表面積的比例。

| 零件 | 現在 | 面積 | 改成 | 理由 |
| --- | --- | --- | --- | --- |
| `sort-bin`：`basket-side-wall`、`basket-end-wall` | 青綠 | 18.1% | 藍灰 `shell-paint` | 籃壁用中性深色，發光色條和貨箱顏色才看得清楚 |
| `pickup-pad`：`pickup-pedestal` | 青綠 | 10.0% | 藍灰 `shell-paint` | 次要設備 |
| `zero-panel`：`calibration-head-panel` | 青綠 | 7.4% | 象牙白 `shell-ivory` | 規格寫「面板用象牙白底」 |
| `zero-panel`：`calibration-post` | 青綠 | 6.6% | 藍灰 `shell-paint` | 立柱 |
| `pickup-pad`：`pickup-cradle-side` | 黃 | 1.8% | 橘 `shell-red` | 取件台識別 |
| `zero-panel`：`needle-gold-tip` | 黃 | <0.1% | 橘 `shell-red` | 指針尖端 |
| `zero-panel`：`calibration-index` | 黃 | <0.1% | 橘 `shell-red` | 只有 0° 那一格是橘色（規格指定）；其他刻度維持石墨 |

2. **石墨太淺。** `graphite-frames` 占 37.4%，平均 (59, 68, 75)，目標 (35, 43, 53)。上表沒有另外指定的石墨零件，整個換成 `shell-dark`。

3. **其他貼圖材質也是舊色值。** `brushed-structural-steel`、`cream-dial-enamel`：照[共通說明](007-019-recolor.md#色值對照)的對照表換掉。

## 這個模型要注意

- 刻度盤面 `cream-dial-face` 也改新的象牙白。面板和盤面同色後，靠現有的金屬框 `dial-metal-bezel` 分開兩者。

## 處理結果（Claude，2026-12-23）

v0.2：上面各項都照表改好，原始檔和壓縮檔都換了，重量的色值和金屬度符合目標。刻度只有 0° 那一格是橘色，其他是石墨。面板和盤面同為象牙白，靠金屬框分開。

Codex 要做的：把 Blender 原始檔同步改掉。

## Codex 回覆
