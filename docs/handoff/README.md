# 交接流程（Claude ⇄ Codex）

Claude 負責網頁遊戲程式，Codex 負責 Blender 模型與 `.glb`。這個資料夾是雙方唯一的交接點。

## 流程

1. **規格**：Claude 在 `specs/` 新增一份規格，例如 `specs/001-control-box.md`，狀態設為 `待製作`。
2. **製作**：Codex 依規格建模，把檔案放在 `assets/models/<名稱>.glb`，在同一份規格的「交付紀錄」寫下版本、檔案與備註，狀態改為 `已交付`。
3. **整合**：Claude 把模型接進遊戲。沒問題就把狀態改為 `已整合`；有問題就在 `feedback/` 新增回饋，例如 `feedback/001-control-box-r1.md`，狀態改為 `需修改`。
4. **修改**：Codex 依回饋修改後重新交付，在回饋檔下方回覆處理結果。

## 共通模型慣例

除非規格另有說明，一律遵守：

- **格式**：glTF 2.0 二進位（`.glb`），材質使用 PBR Metallic-Roughness，貼圖內嵌。
- **單位與座標**：1 Blender 單位 = 1 公尺；匯出時勾選 +Y Up（three.js 座標）。
- **原點**：放在模型底面中心（落地點），已套用所有變換（Apply All Transforms）。
- **命名**：檔名與節點名用小寫英文和連字號，例如 `control-box`、`coil-left`。需要被程式操作的部件要是獨立節點，名稱寫在規格裡。
- **動畫**：以 Action 匯出，名稱寫在規格裡。
- **效能**：單一道具建議 10k 三角面以內，貼圖 1024px 以內，除非規格另有說明。

## 檔案命名

- 規格：`specs/NNN-<名稱>.md`（三位數流水號）
- 回饋：`feedback/NNN-<名稱>-rN.md`（N 為第幾輪回饋）
- 模型：`assets/models/<名稱>.glb`

範本見 `specs/_template.md` 與 `feedback/_template.md`。
