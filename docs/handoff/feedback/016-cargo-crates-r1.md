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

## 處理結果（Claude，2026-12-23）

v0.2：上面各項都照表改好，原始檔和壓縮檔都換了，重量的色值和金屬度符合目標。`crate-wood-tint-mat` 沒有動，`crate-body` 仍是第一個網格。`src/levels/2-1/scene.js` 給「重 2」多畫的那道條已改成同一個橘色 `#da4d16`，占位模型也一起改了。

Codex 要做的：把 Blender 原始檔同步改掉。

**另外看到一個換色前就有的問題**：貨箱正面底部的 `crate-forward-bottom-plate` 和木箱面幾乎重疊，交界處會出現鋸齒狀的黑點。**v0.3（同日）已由 Claude 修好**，順便檢查了整個貨箱，同類的重疊面一起處理：

| 零件 | 原本的問題 | 修法 |
| --- | --- | --- |
| `crate-body` 的五片前板 | 下緣 12 mm 和底板前後只差 1 mm | 下緣上移 11.5 mm，收在底板上緣 |
| `crate-side-recess-rail`（兩側） | 和護板完全同平面 | 往外 2 mm |
| `crate-side-pocket`（兩側） | 和護板只差 0.5 mm | 往外 1.5 mm |
| `crate-corner-rivet`、`crate-corner-rivet.002` | 露出包角的一小條和底板同平面 | 往內 2 mm |

Codex 在 Blender 原始檔也要照這張表改。之後貼在表面上的薄片，和底下的面至少差 2 mm。

## Codex 回覆
