# 013 備援電池切換箱：第 1 輪回饋（配色）

- 對應規格：`specs/013-battery-switch-box.md`
- 檢查的版本：v0.1，`models-src/battery-switch-box.glb`
- **先讀 [007–019 配色盤點：共通說明](007-019-recolor.md)**，色值、材質來源、不能動的東西和驗收方式都在那裡。

## 問題

1. **舊配色的零件要重新指定材質。** 下表列出所有舊的青綠、黃色零件；面積是占整個模型表面積的比例。

| 零件 | 現在 | 面積 | 改成 | 理由 |
| --- | --- | --- | --- | --- |
| `selector-housing`、`upper-power-housing`、`roof-cap` | 青綠 | 32.9% | 象牙白 `shell-ivory` | 規格寫「箱體象牙白」 |
| `left-bolted-shell`、`right-bolted-shell` | 青綠 | 13.7% | 藍灰 `shell-paint` | 側板是次要面板 |
| `header-yellow-keyline`、`selector-pointer`、`selector-index-gate`、`selector-index-platform` | 黃 | 0.2% | 橘 `shell-red` | 識別線、旋鈕指針、兩個方向的刻度 |
| `plinth-caution` | 黃 | 0.8% | 警示黃 `shell-yellow` | 底座黃黑警示斜紋 |
| `station-id`、`bay-battery-symbol-*` | 黃 | <0.1% | 象牙白 `shell-ivory` | 石墨底板上的文字和電池圖示，改象牙白比橘色清楚 |

2. **石墨太淺。** `graphite` 占 46.4%，平均 (59, 68, 75)，目標 (35, 43, 53)。上表沒有另外指定的石墨零件，整個換成 `shell-dark`。

3. **其他貼圖材質也是舊色值。** `brushed-steel`、`insulating-rubber`、`brass-bushings`、`inscription-enamel`、`copper-terminal`：照[共通說明](007-019-recolor.md#色值對照)的對照表換掉。

## 這個模型要注意

- 旋鈕指針要在石墨面板上清楚，玩家靠它判斷送電方向。

## 處理結果（Claude，2026-12-23）

v0.2：上面各項都照表改好，原始檔和壓縮檔都換了，重量的色值和金屬度符合目標。橘色指針在石墨面板上清楚；文字和電池圖示改成象牙白。

Codex 要做的：把 Blender 原始檔同步改掉。

## Codex 回覆
