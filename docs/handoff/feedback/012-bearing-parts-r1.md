# 012 軸承零件：第 1 輪回饋（配色）

- 對應規格：`specs/012-bearing-parts.md`
- 檢查的版本：v0.1，`models-src/bearing-parts.glb`
- **先讀 [007–019 配色盤點：共通說明](007-019-recolor.md)**，色值、材質來源、不能動的東西和驗收方式都在那裡。

## 問題

1. **舊配色的零件要重新指定材質。** 下表列出所有舊的青綠、黃色零件；面積是占整個模型表面積的比例。

| 零件 | 現在 | 面積 | 改成 | 理由 |
| --- | --- | --- | --- | --- |
| `bearing-cover`：`square-enamel-cover` | 青綠 | 19.2% | 象牙白 `shell-ivory` | 規格寫「護蓋象牙白烤漆」 |
| `retaining-ring`：`split-spring-ring` | 黃 | 7.3% | 橘 `shell-red` | 規格寫「橘色或鋼色」；用橘色，和鋼軸承一眼分得出 |

2. **其他貼圖材質也是舊色值。** `fresh-machined-steel`、`brass-retainer`、`inspection-window-gasket`：照[共通說明](007-019-recolor.md#色值對照)的對照表換掉。

## 這個模型要注意

- `hardened-race-steel` 是刻意做暗的鋼，用來分出滾子和內外環，可以保留 (113, 122, 132) 或跟著新鋼色等比例調整。
- `inspection-window` 沒有目標值，維持現狀。

## Codex 回覆
