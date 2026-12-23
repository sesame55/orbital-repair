# 009 保險絲匣與繼電器匣：第 1 輪回饋（配色）

- 對應規格：`specs/009-parts-modules.md`
- 檢查的版本：bb883e2 交付的第一版（交付紀錄沒有填版本號），`models-src/parts-modules.glb`
- **先讀 [007–019 配色盤點：共通說明](007-019-recolor.md)**，色值、材質來源、不能動的東西和驗收方式都在那裡。

## 問題

1. **舊配色的零件要重新指定材質。** 下表列出所有舊的青綠、黃色零件；面積是占整個模型表面積的比例。

| 零件 | 現在 | 面積 | 改成 | 理由 |
| --- | --- | --- | --- | --- |
| `fuse-module`：`fuse-fascia`、`fuse-backplate` | 青綠 | 13.9% | 藍灰 `shell-paint` | 掉漆露出金屬，符合規格「舊化金屬外殼」 |
| `relay-module`：`relay-fascia`、`relay-backplate` | 青綠 | 13.9% | 藍灰 `shell-paint` | 同上 |
| `fuse-module`：`fuse-front-identification` | 黃 | 0.6% | 警示黃 `shell-yellow` | 規格指定的琥珀色色條，用警示黃的色值，**不要改橘色** |

2. **石墨太淺。** `graphite` 占 36.0%，平均 (59, 68, 75)，目標 (35, 43, 53)。上表沒有另外指定的石墨零件，整個換成 `shell-dark`。

3. **其他貼圖材質也是舊色值。** `bare-steel`、`bare-copper`、`bare-brass`、`ivory-ceramic`：照[共通說明](007-019-recolor.md#色值對照)的對照表換掉。

## 這個模型要注意

- `relay-cyan-marking` 是規格指定的青色識別，保留青色。底色換成藍灰後，如果 8 m 外不容易和琥珀色分開，可以提亮，並在交付紀錄寫下新色值。
- 保險絲的陶瓷管 `fuse-ceramic-core` 改用新的象牙白。

## 處理結果（Claude，2026-12-23）

v1.1：上面三項都照表改好，原始檔和壓縮檔都換了，重量的色值和金屬度符合目標。黃、青色條從 8 m 外的鏡頭分得出來，`relay-cyan-marking` 沒有提亮，維持原色。

Codex 要做的：把 Blender 原始檔同步改掉。

`relay-cyan-marking` 維持原貼圖，近看仍有舊的刮痕風格，下次重做時可以一起換。

## Codex 回覆
