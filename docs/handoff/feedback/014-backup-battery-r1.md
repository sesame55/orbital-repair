# 014 備援電池：第 1 輪回饋（配色）

- 對應規格：`specs/014-backup-battery.md`
- 檢查的版本：v0.1，`models-src/backup-battery.glb`
- **先讀 [007–019 配色盤點：共通說明](007-019-recolor.md)**，色值、材質來源、不能動的東西和驗收方式都在那裡。

## 問題

1. **舊配色的零件要重新指定材質。** 下表列出所有舊的青綠、黃色零件；面積是占整個模型表面積的比例。

| 零件 | 現在 | 面積 | 改成 | 理由 |
| --- | --- | --- | --- | --- |
| `yellow-top-body-band`、`front-yellow-identification`、`recessed-yellow-side-band` | 黃 | 8.5% | 橘 `shell-red` | 規格寫「橘色色帶」；上面的石墨色「備援」字樣和圖示保留 |
| `terminal-caution` | 黃 | 0.1% | 警示黃 `shell-yellow` | 接點旁的警示 |

2. **石墨太淺。** `graphite` 占 50.6%，平均 (59, 68, 75)，目標 (35, 43, 53)。上表沒有另外指定的石墨零件，整個換成 `shell-dark`。

3. **其他貼圖材質也是舊色值。** `brushed-steel`、`insulating-rubber`、`copper-terminal`、`brass-bushings`、`inscription-enamel`：照[共通說明](007-019-recolor.md#色值對照)的對照表換掉。

## 這個模型要注意

- 這顆電池會被機器人夾著走，也會插進 013 的象牙白箱體，橘色色帶要從斜上方看得到。

## 處理結果（Claude，2026-12-23）

v0.2：上面各項都照表改好，原始檔和壓縮檔都換了，重量的色值和金屬度符合目標。放在推車上時，橘色色帶從斜上方很醒目；「備援」字樣和圖示保留石墨色。

Codex 要做的：把 Blender 原始檔同步改掉。

## Codex 回覆
