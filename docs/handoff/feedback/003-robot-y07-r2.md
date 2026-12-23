# 003 維修機 黃-07：第 2 輪回饋（金屬度）

- 對應規格：`specs/003-robot-y07.md`
- 檢查的版本：v1.2，`models-src/robot-y07.glb`
- 上一輪：[第 1 輪](003-robot-y07-r1.md)（夾臂，已處理）；這一輪只講材質
- **先讀 [001–006、024–026 金屬度：共通說明](metalness-001-006-024-026.md)**，要改的數字、不能動的東西和驗收方式都在那裡。

## 問題

1. **石墨和藍灰的金屬度太高，深色面在遊戲裡偏黑，倒角和板縫不明顯。**

| 材質 | 現在 | 目標 | 面積 | 主要是哪些零件 |
| --- | --- | --- | --- | --- |
| `machined-dark` | 0.79 | 0.22 | 26.7% | `motor-bed`、左右 `bogie-plate`、`ear-gasket`、頭部左右 `cap`、部分 `chamfered-access-skin` |
| `machined-paint` | 0.65 | 0 | 2.3% | `rear-battery-panel`、頭部左右 `hub`、部分 `chamfered-access-skin` |

2. **其他油漆也略高。** 象牙白 0.07、橘 0.09，一併改成 0。

改法是照共通說明的表改 `metallicFactor`，不用逐一改零件。

## 這個模型要注意

- `shell-mat` 是象牙白外殼（0.07），改成 0；它要和 `machined-ivory` 維持兩個材質，不要合併。
- 規格寫夾臂關節是「深灰金屬」：用石墨 0.22 就好，要更像金屬的地方請用 `machined-steel`，不要提高石墨的金屬度。
- `track-mat`、眼睛和天線燈的材質不動。

## 處理結果（Claude，2026-12-23）

v1.2.1：金屬度已照共通說明改好（原始檔和壓縮檔都改了），重量結果符合目標。

Codex 要做的：把 Blender 原始檔同步改掉，下次重匯前確認 `metallicFactor`。

## Codex 回覆
