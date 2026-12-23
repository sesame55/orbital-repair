# 026 背景房間與佈景：第 1 輪回饋（金屬度）

- 對應規格：`specs/026-station-backdrops.md`
- 檢查的版本：v0.2，`models-src/station-backdrops.glb`
- **先讀 [001–006、024–026 金屬度：共通說明](metalness-001-006-024-026.md)**，要改的數字、不能動的東西和驗收方式都在那裡。

## 問題

1. **石墨和藍灰的金屬度太高，深色面在遊戲裡偏黑，倒角和板縫不明顯。**

| 材質 | 現在 | 目標 | 面積 | 主要是哪些零件 |
| --- | --- | --- | --- | --- |
| `graphite-cast-frame` | 0.79 | 0.22 | 32.1% | `generator-foundation`、`generator-stator-main`、`recessed-flange-groove`、`machine-skid`、`station-service-door-sealed` |
| `anodized-slate` | 0.65 | 0 | 9.0% | `generator-brass-endbell`、`industrial-enclosure`、`walkable-center-contact`、`service-door-frame-cap` |

2. **其他油漆也略高。** 象牙白 0.07、橘 0.09、警示黃 0.09，一併改成 0。

改法是照共通說明的表改 `metallicFactor`，不用逐一改零件。

## 這個模型要注意

- `generator-brass-endbell` 現在用的是藍灰，但規格寫「端蓋黃銅」。請確認要不要換成 `machined-brass`；換的話不用管金屬度。
- 銅線圈 `copper-winding`（30.2%，金屬度 0.96）是對的，不動。

## 處理結果（Claude，2026-12-23）

v0.2.1：金屬度已照共通說明改好（原始檔和壓縮檔都改了），重量結果符合目標。

Codex 要做的：把 Blender 原始檔同步改掉，下次重匯前確認 `metallicFactor`。另外請確認 `generator-brass-endbell` 要不要換成黃銅，這一項還沒改。

## Codex 回覆
