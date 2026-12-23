# 007 配電櫃：第 1 輪回饋（配色）

- 對應規格：`specs/007-power-cabinet.md`
- 檢查的版本：bb883e2 交付的第一版（交付紀錄沒有填版本號），`models-src/power-cabinet.glb`
- **先讀 [007–019 配色盤點：共通說明](007-019-recolor.md)**，色值、材質來源、不能動的東西和驗收方式都在那裡。

## 問題

1. **舊配色的零件要重新指定材質。** 下表列出所有舊的青綠、黃色零件；面積是占整個模型表面積的比例。

| 零件 | 現在 | 面積 | 改成 | 理由 |
| --- | --- | --- | --- | --- |
| `upper-main-housing`、`upper-cap` | 青綠 | 28.8% | 象牙白 `shell-ivory` | 正面主殼和頂蓋，規格寫「象牙白分件外殼」 |
| `left-jacket`、`right-jacket` | 青綠 | 16.9% | 藍灰 `shell-paint` | 側板是次要面板 |
| `left-front-upright`、`right-front-upright` | 青綠 | 4.7% | 石墨 `shell-dark` | 骨架 |
| `top-front-pinstripe` | 黃 | 0.3% | 橘 `shell-red` | 識別色線 |
| `voltage-placard` | 黃 | 0.2% | 警示黃 `shell-yellow` | 高壓警告牌，保留黃底黑閃電 |

2. **石墨太淺。** `graphite` 占 46.0%，平均 (59, 68, 75)，目標 (35, 43, 53)。上表沒有另外指定的石墨零件，整個換成 `shell-dark`。

3. **其他貼圖材質也是舊色值。** `bare-steel`、`bare-brass`、`ivory-ceramic`、`matte-rubber`、`bare-copper`：照[共通說明](007-019-recolor.md#色值對照)的對照表換掉。

## 這個模型要注意

- `tp-1` 在左側板上，左側板改藍灰後，量測點的青、紅、暗三種狀態仍要看得出來。

## 處理結果（Claude，2026-12-23）

v1.1：上面三項都照表改好，原始檔和壓縮檔都換了，重量的色值和金屬度符合目標。T1 在藍灰側板上、T2 和 T3 在白面板上，青、紅、暗三種狀態都分得出來。

Codex 要做的：把 Blender 原始檔同步改掉。

## Codex 回覆
