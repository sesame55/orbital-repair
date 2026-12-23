# 005 月台艙門：第 1 輪回饋（金屬度）

- 對應規格：`specs/005-exit-door.md`
- 檢查的版本：v1.2，`models-src/exit-door.glb`
- **先讀 [001–006、024–026 金屬度：共通說明](metalness-001-006-024-026.md)**，要改的數字、不能動的東西和驗收方式都在那裡。

## 問題

1. **石墨和藍灰的金屬度太高，深色面在遊戲裡偏黑，倒角和板縫不明顯。**

| 材質 | 現在 | 目標 | 面積 | 主要是哪些零件 |
| --- | --- | --- | --- | --- |
| `machined-dark` | 0.79 | 0.22 | 57.6% | `tunnel-shadow`、`tunnel-return`、左右 `panel-main`、`tunnel-plate-*`、左右 `tunnel-wall` |
| `machined-paint` | 0.65 | 0 | 8.5% | `header-teal-inlay`、左右 `rail-guard`、部分 `chamfered-access-skin` |

2. **其他油漆也略高。** 象牙白 0.07、橘 0.09、警示黃 0.09，一併改成 0。

改法是照共通說明的表改 `metallicFactor`，不用逐一改零件。

## 這個模型要注意

- `tunnel-shadow` 是門後通道的暗面，改完如果太亮、看起來不像深處，可以讓這一片維持較暗的 baseColor，並在交付紀錄寫明。
- `door-panel-mat` 是象牙白（0.07），改成 0，仍要獨立。
- `decorative-amber-viewport` 的 0.12 一併改 0。

## 處理結果（Claude，2026-12-23）

v1.2.1：金屬度已照共通說明改好（原始檔和壓縮檔都改了），重量結果符合目標。

Codex 要做的：把 Blender 原始檔同步改掉，下次重匯前確認 `metallicFactor`。`tunnel-shadow` 還沒在開門時的畫面看過，列在試玩清單。

## Codex 回覆
