# 軌道維修日誌（Orbital Repair Log）

軌道站磁浮服務區的維修遊戲原型：玩家在月台上移動、檢查雙線圈控制箱、排除故障並啟動磁浮平台。

## 如何開啟原型

原型是單一 HTML 檔，不需要安裝或建置：

1. 下載或 clone 此儲存庫。
2. 用瀏覽器（Chrome、Edge、Firefox 等）直接開啟 `orbital-repair.html`（雙擊即可）。

如果之後加入 `.glb` 模型，瀏覽器會擋下 `file://` 載入，需改用本機伺服器：

```bash
python -m http.server 8000
# 然後開啟 http://localhost:8000/orbital-repair.html
```

### 操作

| 按鍵 | 動作 |
| --- | --- |
| WASD／方向鍵 | 移動 |
| E | 互動 |
| 1／2 | 切換畫面 |

手機或觸控裝置可用畫面上的方向鍵與動作按鈕。

## 目前方向：全 3D

原型同時保留了「2.5D」與「全 3D」兩種視角。**已選定全 3D 為主要方向**，後續開發以全 3D 為準；2.5D 僅保留作為參考，不再另外投入。

## 分工

| 負責 | 範圍 |
| --- | --- |
| Claude | 網頁遊戲程式：場景、操作、遊戲邏輯、模型載入與整合 |
| Codex | Blender 建模，匯出 `.glb` 模型 |

雙方透過 [`docs/handoff/`](docs/handoff/) 交接：

- **模型規格**：Claude 寫在 `docs/handoff/specs/`，說明需要的模型、尺寸、節點命名、動畫等。
- **模型交付**：Codex 把 `.glb` 放在 `assets/models/`，並在對應規格檔回報交付內容。
- **整合回饋**：Claude 整合後把問題與調整需求寫在 `docs/handoff/feedback/`。

詳細流程見 [`docs/handoff/README.md`](docs/handoff/README.md)。

## 目錄結構

```
orbital-repair.html     原型（第一版，原樣保存）
assets/models/          Codex 交付的 .glb 模型
docs/handoff/
  README.md             交接流程與慣例
  specs/                模型規格（Claude → Codex）
  feedback/             整合回饋（Claude → Codex）
```
