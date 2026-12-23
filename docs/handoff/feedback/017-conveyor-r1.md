# 017 輸送帶：第 1 輪回饋（配色）

- 對應規格：`specs/017-conveyor.md`
- 檢查的版本：v0.1，`models-src/conveyor.glb`
- **先讀 [007–019 配色盤點：共通說明](007-019-recolor.md)**，色值、材質來源、不能動的東西和驗收方式都在那裡。

## 問題

1. **舊配色的零件要重新指定材質。** 下表列出所有舊的青綠、黃色零件；面積是占整個模型表面積的比例。

| 零件 | 現在 | 面積 | 改成 | 理由 |
| --- | --- | --- | --- | --- |
| `drive-motor-shell`、`drive-front-door` | 青綠 | 3.4% | 象牙白 `shell-ivory` | 規格寫「馬達箱用象牙白」 |
| `frame-corner-sleeve`、`roller-end-guide-cheek`、`tension-station-fork` | 青綠 | 3.3% | 藍灰 `shell-paint` | 次要面板 |
| `yellow-side-guide` | 黃 | 4.5% | 橘 `shell-red` | 規格寫「側欄用石墨加橘色識別」；側樑留石墨、導條改橘 |
| `adjuster-hex-head` | 黃 | 0.1% | 橘 `shell-red` | 規格指定橘色，看得出是要轉的地方 |
| `rotation-witness` | 黃 | <0.1% | 橘 `shell-red` | 兩個滾輪端面的轉動記號，在深色輪端上要看得出輪子在轉 |

2. **石墨太淺。** `graphite-frame` 占 62.9%，平均 (59, 68, 75)，目標 (35, 43, 53)。上表沒有另外指定的石墨零件，整個換成 `shell-dark`。

3. **其他貼圖材質也是舊色值。** `conveyor-running-rubber`、`bearing-steel`、`rubber-guard`、`bronze-carriage`、`machine-inscriptions`：照[共通說明](007-019-recolor.md#色值對照)的對照表換掉。

## 這個模型要注意

- 皮帶（`conveyor-running-rubber`）**只調深，不要換成 `shell-rubber`**：要保留它自己的橫紋貼圖和沿 X 重複 14 次的 UV，程式靠它捲動。

## 處理結果（Claude，2026-12-23）

v0.2：上面各項都照表改好，原始檔和壓縮檔都換了，重量的色值和金屬度符合目標。皮帶保留原本的貼圖和 UV，用 `baseColorFactor` 調深到平均 (22, 26, 30)。沒有調到 (16, 20, 24)，是因為橫紋本來就淡，再深會看不出皮帶在動。

Codex 要做的：把 Blender 原始檔同步改掉。

## Codex 回覆
