# 軌道維修日誌（Orbital Repair Log）

軌道站磁浮服務區的維修遊戲原型：玩家在月台上移動、檢查雙線圈控制箱、排除故障並啟動磁浮平台。

## 如何開啟

### 3D 版本（開發中，目前可玩關卡 1-1、1-2）

需要先安裝 [Node.js](https://nodejs.org/)（20 版以上）。第一次在專案資料夾執行：

```bash
npm install
```

之後每次開啟：

```bash
npm run dev
```

再用瀏覽器打開終端機顯示的網址（通常是 http://localhost:5173/）。

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 開發伺服器，改程式會自動重新整理 |
| `npm test` | 執行遊戲規則測試（對照企劃的驗收場景） |
| `npm run build` | 打包到 `dist/`，可放到任何靜態網站 |

**操作：**WASD／方向鍵移動，E（或空白鍵）互動，Q 用測電筆量電（1-2 起）。維修是親手做的：走到定點按鍵，機器人會自動站好位再動手。也可以只用滑鼠：左鍵點設備或零件，機器人會自己繞路走過去動手；右鍵點是量電；點地板就走過去；滑鼠移到設備上會顯示左右鍵各會做什麼。按住拖曳小幅旋轉視角、用滾輪縮放，雙擊回到預設視角。右上角可以選關卡，網址加 `?level=1-2` 也能直接開某一關；過關後按「下一關」。

- **1-1 雙線圈控制箱**：走到控制箱的左右插槽、推車格位或測試台前按 E，抽出、插入、拿起、放下線圈，或送電測試、啟動平台。一次只能拿一枚線圈。
- **1-2 月台閘門馬達**：閘門不動。用測電筆沿「電源 → 保險絲 → 繼電器 → 馬達接頭」逐點量電，找出斷點，再換保險絲匣、換繼電器匣或插緊接頭。故障每次隨機一處。

**模型：**遊戲會讀取 `assets/models/` 裡的 `.glb`，這是由 `models-src/` 的原始檔用 `scripts/compress-models.mjs` 壓縮產生的（用法寫在腳本開頭）。還沒交付或缺少規格要求的節點時，會自動改用同名節點的方塊占位模型，並在瀏覽器主控台說明原因。

### 原始原型

`orbital-repair.html` 是第一版原型，保留作為參考。它是單一 HTML 檔，用瀏覽器直接開啟即可（雙擊）。操作：WASD／方向鍵移動，E 互動，1／2 切換畫面。

## 目前方向：全 3D

原型同時保留了「2.5D」與「全 3D」兩種視角。**已選定全 3D 為主要方向**，後續開發以全 3D 為準；2.5D 僅保留作為參考，不再另外投入。

## 分工

| 負責 | 範圍 |
| --- | --- |
| Claude | 網頁遊戲程式：場景、操作、遊戲邏輯、模型載入與整合 |
| Codex | Blender 建模，匯出 `.glb` 模型 |

雙方透過 [`docs/handoff/`](docs/handoff/) 交接：

- **模型規格**：Claude 寫在 `docs/handoff/specs/`，說明需要的模型、尺寸、節點命名、動畫等。
- **模型交付**：Codex 把原始 `.glb` 放在 `models-src/`，Claude 壓縮後放進 `assets/models/`，並在對應規格檔回報交付內容。
- **整合回饋**：Claude 整合後把問題與調整需求寫在 `docs/handoff/feedback/`。

詳細流程見 [`docs/handoff/README.md`](docs/handoff/README.md)。

## 目錄結構

```
index.html              3D 版本入口
src/
  main.js               共用引擎：渲染、鏡頭、輸入、機器人移動、動作流程、介面
  robot.js              機器人骨架（伸縮夾臂）與搬運補間
  room.js               服務艙環境（地板、牆、舷窗、護欄、窗外列車），各關用參數調整
  models.js             .glb 載入與占位模型
  levels/
    index.js            關卡清單與關卡控制器介面
    1-1/、1-2/          各關：state.js 規則（不依賴畫面，可單獨測試）、layout.js 配置與碰撞、
                        scene.js 設備演出、index.js 接成控制器
tests/                  規則測試
models-src/             Codex 交付的原始 .glb（母檔）
assets/models/          壓縮後的 .glb，遊戲讀這份
scripts/                工具腳本（模型壓縮）
orbital-repair.html     原型（第一版，原樣保存）
docs/
  handoff/
    README.md           交接流程與慣例
    world-and-level-plan.md  世界觀與關卡企劃
    specs/              模型規格（Claude → Codex）
    feedback/           整合回饋（Claude → Codex）
```
