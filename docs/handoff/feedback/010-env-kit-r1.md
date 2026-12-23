# 010 環境套件：第 1 輪回饋（配色）

- 對應規格：`specs/010-environment-kit.md`
- 檢查的版本：bb883e2 交付的第一版（交付紀錄沒有填版本號），`models-src/env-kit.glb`
- **先讀 [007–019 配色盤點：共通說明](007-019-recolor.md)**，色值、材質來源、不能動的東西和驗收方式都在那裡。

## 問題

1. **舊配色的零件要重新指定材質。** 下表列出所有舊的青綠、黃、暗紅色零件；面積是占整個模型表面積的比例。

| 零件 | 現在 | 面積 | 改成 | 理由 |
| --- | --- | --- | --- | --- |
| `breaker-box`：`breaker-hinged-door` | 青綠 | 3.7% | 象牙白 `shell-ivory` | 規格寫「和 007 同一套材質」 |
| `crate-small`：`small-shell` | 青綠 | 4.2% | 象牙白 `shell-ivory` | 讓地面擺設有亮的物件 |
| `crate-small`：`small-lid` | 青綠 | 2.5% | 藍灰 `shell-paint` | 次要面板 |
| `gauge-panel`：`gauge-shell` | 青綠 | 4.7% | 藍灰 `shell-paint` | 讓象牙白錶面跳出來 |
| `barrel`：`drum-steel` | 青綠 | 4.9% | 藍灰 `shell-paint` | 規格允許藍灰或橘色；統一用藍灰 |
| `crate-large`：`large-shell`、`large-lid` | 石墨 | 12.3% | 藍灰 `shell-paint` | 目前是石墨。新石墨更深，整箱會變成一塊黑，所以改藍灰；`large-base` 留石墨 |
| `toolbox`：`tool-case`、`lid` | 暗紅 | 2.3% | 橘 `shell-red` | 目前是暗紅；規格寫橘色或藍灰 |
| `gauge-panel`：`panel-lever-grip-0`、`panel-lever-grip-1`、`panel-lever-grip-2` | 暗紅 | 0.1% | 橘 `shell-red` | 拉桿握把 |
| `gauge-panel`：`panel-control-dot-0`、`panel-control-dot-1`、`panel-control-dot-2` | 黃 | 0.1% | 橘 `shell-red` | 錶板下方那排小指示燈 |
| `work-lamp`：`work-tripod-mast`、`work-lamp-inner-surround` | 黃 | 1.0% | 橘 `shell-red` | 工作燈支架 |
| `warning-sign`：`sign-plate` | 黃 | 0.8% | 警示黃 `shell-yellow` | 警示牌 |
| `breaker-box`：`breaker-warning` | 黃 | 0.2% | 警示黃 `shell-yellow` | 警示牌 |
| `crate-large`：`large-identity` | 黃 | 0.2% | 警示黃 `shell-yellow` | 規格寫「黃黑斜紋標籤」 |
| `crate-small`：`small-identity` | 黃 | 0.1% | 警示黃 `shell-yellow` | 同上 |
| `cable-tray-1m`：`continuous-wire-*` | 暗紅、黃 | 0.5% | 維持三色 | 規格指定黑、紅、黃三色。紅、黃兩條各自用獨立的線束材質，沿用現在的色值，不列入 ±15 驗收 |

2. **石墨太淺。** `graphite` 占 37.1%，平均 (59, 68, 75)，目標 (35, 43, 53)。上表沒有另外指定的石墨零件，整個換成 `shell-dark`。

3. **其他貼圖材質也是舊色值。** `bare-steel`、`bare-copper`、`matte-rubber`、`bare-brass`、`ivory-ceramic`：照[共通說明](007-019-recolor.md#色值對照)的對照表換掉。

4. **彎頭的兩條管互相穿過。** `pipe-elbow-down` 的銅管從 y 0 彎到 x 0.117，鋼管從 y −0.158 彎到 x 0.259，兩條在 x 約 0.11、y 約 −0.16 交叉，前後只差 0.015，會插在一起。請讓鋼管在交叉處往後（靠牆）讓開，或讓銅管往前拱過去；四個接口的位置維持不變。遊戲距離不明顯，和配色一起改就好。

## 這個模型要注意

- 木頭（`weathered-wood`）和小窗（`smoked-window`）沒有目標值，維持現狀。
- 每個根節點仍要能單獨複製。
- 2026-12-23 起每一關都會載入這個模型，節點名稱、原點和尺寸不能變。程式會用倍率把它壓暗，倍率是照材質名稱對的，所以材質名稱也不要改。

## 處理結果（Claude，2026-12-23）

v1.1：第 1～3 點照表改好，原始檔和壓縮檔都換了，色值和金屬度符合目標。線槽的紅、黃兩條改用獨立材質 `wire-red`、`wire-yellow`，沿用舊貼圖；黑線用 `shell-rubber`。

`src/backdrop.js` 的壓暗倍率照新色值重算過：銅、鋼、黃銅、警示牌在遊戲裡的明暗和換色前差不多，配電箱門和牆板同色，貨箱和油桶用藍灰原色。

Codex 要做的：

- 把 Blender 原始檔同步改掉，材質名稱用 GLB 裡的這一套。
- 第 4 點的彎管也要照 v1.2 改。

v1.2（同日）：第 4 點修好了。`copper-bend`、`steel-bend` 照原本的正面走向重建，只在前後方向錯開：

| 彎管 | 前後位移 | 爬升 | 保持平行 | 收回 |
| --- | --- | --- | --- | --- |
| `copper-bend` | 往前 0.056 m | 0～0.22 m | 0.22～0.29 m | 0.29 m～終點前 0.024 m |
| `steel-bend` | 往牆 0.053 m | 0～0.09 m | 0.09～0.10 m | 0.10 m～終點前 0.024 m |

表中的距離是從左端接口沿管子中心線量。一條各 1,236 個三角面，`copper-out-clamp`、`steel-out-clamp` 仍包得住管子。

## Codex 回覆
