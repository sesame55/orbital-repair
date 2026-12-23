# 016 貨箱與配重塊：第 1 輪回饋（配色）

- 對應規格：`specs/016-cargo-crates.md`
- 檢查的版本：v0.1，`models-src/cargo-crates.glb`
- **先讀 [007–019 配色盤點：共通說明](007-019-recolor.md)**，色值、材質來源、不能動的東西和驗收方式都在那裡。

## 問題

1. **舊配色的零件要重新指定材質。** 下表列出所有舊的青綠、黃色零件；面積是占整個模型表面積的比例。

| 零件 | 現在 | 面積 | 改成 | 理由 |
| --- | --- | --- | --- | --- |
| `counterweight`：`engineering-yellow-id-stripe` | 黃 | 0.9% | 橘 `shell-red` | 規格寫「一道橘色標示條」 |

2. **石墨太淺。** `graphite-steel` 占 51.0%，平均 (59, 68, 75)，目標 (35, 43, 53)。上表沒有另外指定的石墨零件，整個換成 `shell-dark`。

3. **其他貼圖材質也是舊色值。** `rolled-steel`、`textured-rubber`、`eggshell-inscription`：照[共通說明](007-019-recolor.md#色值對照)的對照表換掉。

## 這個模型要注意

- `crate-wood-tint-mat` 是程式染 A–D 用的淺色底，(228, 224, 218) 正確，**不要改**；`crate-body` 仍要是 `cargo-crate` 的第一個網格。
- Claude 整合時要一起改：`src/levels/2-1/scene.js` 給「重 2」多畫的那道條是寫死的舊黃色 `#efae48`，要改成同一個橘色，不然兩道條會一橘一黃。

## Codex 回覆
