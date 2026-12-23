# 015 貨運升降機：第 1 輪回饋（配色）

- 對應規格：`specs/015-freight-lift.md`
- 檢查的版本：v0.1，`models-src/freight-lift.glb`
- **先讀 [007–019 配色盤點：共通說明](007-019-recolor.md)**，色值、材質來源、不能動的東西和驗收方式都在那裡。

## 問題

1. **舊配色的零件要重新指定材質。** 下表列出所有舊的青綠、黃色零件；面積是占整個模型表面積的比例。

| 零件 | 現在 | 面積 | 改成 | 理由 |
| --- | --- | --- | --- | --- |
| `header-faceplate`、`upright-enamel-guard` | 青綠 | 8.1% | 藍灰 `shell-paint` | 蓋板和護板是次要面板；底下的井架留石墨，符合「井架深色鋼」 |
| `gauge-left-enamel-frame`、`gauge-right-enamel-frame` | 青綠 | 1.0% | 石墨 `shell-dark` | 規格寫「負載表外框石墨色」 |
| `bottom-stop-bracket`、`moving-slide-cheek` | 青綠 | 0.9% | 藍灰 `shell-paint` | 次要面板 |
| `leading-edge-safety-marking`、`bottom-stop-warning` | 黃 | 2.0% | 警示黃 `shell-yellow` | 平台前緣斜紋、底部止擋警示 |
| `deck-center-divider` | 黃 | 0.1% | 橘 `shell-red` | 左右分界線不是危險邊緣，用識別色 |

2. **石墨太淺。** `graphite-steel` 占 61.5%，平均 (59, 68, 75)，目標 (35, 43, 53)。上表沒有另外指定的石墨零件，整個換成 `shell-dark`。

3. **其他貼圖材質也是舊色值。** `rolled-steel`、`textured-rubber`、`machined-brass`、`eggshell-inscription`：照[共通說明](007-019-recolor.md#色值對照)的對照表換掉。

## 這個模型要注意

- 分界線是玩法資訊（左右各三格），改色後從預設鏡頭仍要看得出來。

## 處理結果（Claude，2026-12-23）

v0.2：上面各項都照表改好，原始檔和壓縮檔都換了，重量的色值和金屬度符合目標。左右分界線改成橘色後，從預設鏡頭仍看得出來。

Codex 要做的：把 Blender 原始檔同步改掉。

## Codex 回覆
