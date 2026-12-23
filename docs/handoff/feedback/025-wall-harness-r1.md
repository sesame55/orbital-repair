# 025 外壁線束、接線盒、燈號盤與燈號：第 1 輪回饋（金屬度）

- 對應規格：`specs/025-wall-harness.md`
- 檢查的版本：v0.2，`models-src/wall-harness.glb`
- **先讀 [001–006、024–026 金屬度：共通說明](metalness-001-006-024-026.md)**，要改的數字、不能動的東西和驗收方式都在那裡。

## 問題

1. **石墨和藍灰的金屬度太高，深色面在遊戲裡偏黑，倒角和板縫不明顯。**

| 材質 | 現在 | 目標 | 面積 | 主要是哪些零件 |
| --- | --- | --- | --- | --- |
| `graphite-cast-frame` | 0.79 | 0.22 | 27.2% | `gray-faceplate`、`recessed-plinth`、`junction-back-wall`、`junction-base-foot`、`lid-recessed-panel` |
| `anodized-slate` | 0.65 | 0 | 38.2% | `industrial-enclosure`、`junction-side-wall`、`junction-horizontal-frame`、`junction-hinged-lid`、`junction-pedestal`、`lamp-front-casting` |

2. **其他油漆也略高。** 象牙白 0.07、橘 0.09、警示黃 0.09，一併改成 0。

改法是照共通說明的表改 `metallicFactor`，不用逐一改零件。

## 這個模型要注意

- `wall-lamp-light-mat`、`panel-lamp-mat`、`box-lamp-mat`、`panel-switch-mat` 已經是 0，不動。

## 處理結果（Claude，2026-12-23）

v0.2.1：金屬度已照共通說明改好（原始檔和壓縮檔都改了），重量結果符合目標。

Codex 要做的：把 Blender 原始檔同步改掉，下次重匯前確認 `metallicFactor`。

## Codex 回覆
