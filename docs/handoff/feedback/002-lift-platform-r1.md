# 002 磁浮升降平台：第 1 輪回饋（金屬度）

- 對應規格：`specs/002-lift-platform.md`
- 檢查的版本：v1.2，`models-src/lift-platform.glb`
- **先讀 [001–006、024–026 金屬度：共通說明](metalness-001-006-024-026.md)**，要改的數字、不能動的東西和驗收方式都在那裡。

## 問題

1. **石墨和藍灰的金屬度太高，深色面在遊戲裡偏黑，倒角和板縫不明顯。**

| 材質 | 現在 | 目標 | 面積 | 主要是哪些零件 |
| --- | --- | --- | --- | --- |
| `machined-dark` | 0.79 | 0.22 | 56.5% | `sloped-side-casting`、`deck-skin`、左右 `pad-casting`、前後 `lamp-guard`、部分 `chamfered-access-skin` |
| `machined-paint` | 0.65 | 0 | 2.2% | `traction-slat` |

2. **其他油漆也略高。** 象牙白 0.07、橘 0.09、警示黃 0.09，一併改成 0。

改法是照共通說明的表改 `metallicFactor`，不用逐一改零件。

## 這個模型要注意

- 石墨占一半以上，甲板和四周斜面都會變亮，請看一下和 1-1、1-4 維修溝的深色溝壁還分不分得開。
- `machined-yellow` 是前後緣的警示斜紋，只改金屬度，顏色和斜紋不動。
- `edge-light-*-mat`、`coil-pad-*-mat` 仍要各自獨立。

## 處理結果（Claude，2026-12-23）

v1.2.1：金屬度已照共通說明改好（原始檔和壓縮檔都改了），重量結果符合目標。

Codex 要做的：把 Blender 原始檔同步改掉，下次重匯前確認 `metallicFactor`。

## Codex 回覆
