# 008 月台閘門：第 1 輪回饋（配色）

- 對應規格：`specs/008-platform-gate.md`
- 檢查的版本：bb883e2 交付的第一版（交付紀錄沒有填版本號），`models-src/platform-gate.glb`
- **先讀 [007–019 配色盤點：共通說明](007-019-recolor.md)**，色值、材質來源、不能動的東西和驗收方式都在那裡。

## 問題

1. **舊配色的零件要重新指定材質。** 下表列出所有舊的青綠、黃色零件；面積是占整個模型表面積的比例。

| 零件 | 現在 | 面積 | 改成 | 理由 |
| --- | --- | --- | --- | --- |
| `gate-header`、`left-jamb`、`right-jamb`、`left-window-horizontal-1`、`left-window-horizontal--1`、`right-window-horizontal-1`、`right-window-horizontal--1` | 青綠 | 18.7% | 石墨 `shell-dark` | 規格寫「門框深色鋼」；觀察窗橫框跟著門框 |
| `motor-back`、`motor-crown`、`motor-jacket-1`、`motor-jacket--1` | 青綠 | 9.6% | 藍灰 `shell-paint` | 規格寫「馬達箱藍灰烤漆加石墨骨架」 |
| `left-kick-band`、`right-kick-band` | 黃 | 1.8% | 警示黃 `shell-yellow` | 門扇踢腳的黃黑警示帶 |
| `plug-index-mark` | 黃 | <0.1% | 橘 `shell-red` | 接頭的對位記號 |

2. **石墨太淺。** `graphite` 占 31.5%，平均 (59, 68, 75)，目標 (35, 43, 53)。上表沒有另外指定的石墨零件，整個換成 `shell-dark`。

3. **其他貼圖材質也是舊色值。** `bare-steel`、`bare-copper`、`matte-rubber`、`bare-brass`、`ivory-ceramic`：照[共通說明](007-019-recolor.md#色值對照)的對照表換掉。

## 這個模型要注意

- 門扇本體維持鋼材質，不要改成烤漆。

## 處理結果（Claude，2026-12-23）

v1.1：上面三項都照表改好，原始檔和壓縮檔都換了，重量的色值和金屬度符合目標。門扇本體維持鋼材質，警示斜紋保留。T4 的青、紅很清楚；沒量過的暗色在石墨面板上幾乎看不見，列在試玩清單。

Codex 要做的：把 Blender 原始檔同步改掉。

`smoked-window`（觀察窗）沒有對應的新材質，維持原貼圖，近看仍有舊的刮痕風格，下次重做時可以一起換。

## Codex 回覆
