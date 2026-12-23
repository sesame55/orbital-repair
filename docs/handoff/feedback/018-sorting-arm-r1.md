# 018 分揀機械臂：第 1 輪回饋（配色）

- 對應規格：`specs/018-sorting-arm.md`
- 檢查的版本：v0.1，`models-src/sorting-arm.glb`
- **先讀 [007–019 配色盤點：共通說明](007-019-recolor.md)**，色值、材質來源、不能動的東西和驗收方式都在那裡。

## 問題

1. **舊配色的零件要重新指定材質。** 下表列出所有舊的青綠、黃色零件；面積是占整個模型表面積的比例。

| 零件 | 現在 | 面積 | 改成 | 理由 |
| --- | --- | --- | --- | --- |
| `yellow-link-side`、`rotating-shoulder-pedestal` | 黃 | 10.8% | 象牙白 `shell-ivory` | 規格寫「手臂用象牙白加橘色識別」 |
| `base-forged-body` | 青綠 | 15.4% | 石墨 `shell-dark` | 規格寫「底座金屬」；石墨底座也能襯出藍灰接線盒 |
| `hinged-teal-hatch`、`junction-side-wall`、`junction-top-bottom` | 青綠 | 6.2% | 藍灰 `shell-paint` | 規格寫「接線盒藍灰色系」 |
| `fork-finger`、`hatch-thumb-latch` | 黃 | 0.6% | 橘 `shell-red` | 夾爪和護蓋扣，當作手臂的橘色識別 |
| `plug-polarity-stripe`、`socket-polarity-guide` | 黃 | 0.1% | 橘 `shell-red` | 規格寫「橘色條」，兩邊要同一個橘 |

2. **石墨太淺。** `graphite-frames` 占 41.9%，平均 (59, 68, 75)，目標 (35, 43, 53)。上表沒有另外指定的石墨零件，整個換成 `shell-dark`。

3. **其他貼圖材質也是舊色值。** `brushed-structural-steel`、`bronze-fittings`、`black-isolator`、`cream-dial-enamel`：照[共通說明](007-019-recolor.md#色值對照)的對照表換掉。

## 這個模型要注意

- `motor-1`～`motor-3` 的外殼各是單獨材質，程式會讓它們發紅光。可以換新的鋼色，但三個材質不能合併。
- 色條對不對齊是這關判斷接反的線索，改色後要和石墨插座有清楚對比。

## 處理結果（Claude，2026-12-23）

v0.2：上面各項都照表改好，原始檔和壓縮檔都換了，重量的色值和金屬度符合目標。`motor-1`～`motor-3` 換成新鋼色，名稱照舊、三個材質各自獨立，過熱發紅只有該顆會亮。接頭和插座的色條是同一個橘色，接反時看得出來。

Codex 要做的：把 Blender 原始檔同步改掉。

## Codex 回覆
