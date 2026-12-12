// 關卡清單（依順序）。每一關匯出一個物件：
//
//   { id, eyebrow, title, models: [模型名稱], qTool?, tip, done: { eyebrow, title, text }, create(scene, assets) → 控制器 }
//   qTool：Q／右鍵用的工具或動作名稱（顯示在底部按鍵說明；沒有 Q 動作的關卡省略）
//   qMiss：右鍵點到沒有 Q 動作的地方時，機器人頭上的說明（省略時用「右鍵（Q）在這裡沒有作用」）
//
// 控制器是 main.js 和關卡之間的介面：
//   start { x, z, heading }      機器人起點
//   robotY(pos)（可省略）        機器人站在 pos 時的高度，例如站在甲板上、被平台載著上升時
//   state / robot / pickables    目前狀態、機器人 Object3D、可以用滑鼠指的物件
//   busy / finished              動畫進行中／完成演出結束（顯示完成卡）
//   reset()                      重新開局（規則與場景都回到初始）
//   walkable(x, z)               機器人中心能不能站在這裡
//   carryClear(x, z, heading)    手上的東西會不會撞到東西
//   nearestSpot(pos)             附近的定點 { id, x, z, faceX, faceZ }
//   spots                        全部定點（滑鼠點設備時用）
//   targets                      滑鼠點得到的設備 [{ object, spots: [定點 id] }]
//   itemSpot(object)             點到的零件放在哪個定點（不是零件 → undefined，拿在手上 → null）
//   exitTarget                   出口 { object, x, z }：點出口時走到 (x, z) 再呼叫 exit()
//   actionAt(spotId, key)        在定點按 'e'／'q' 會做什麼 { kind, label, ok }
//   focus(pos)                   在維修區時鏡頭要拉近的位置 { x, z, y?, zoom? }，不在就 null
//                                y：看的高度（預設 0.4）；zoom：拉近多少，0–1（預設 0.45，越大越近）
//   begin(action, pose)          站好後開始動作，回傳 { duration, at?, button? }；at 時呼叫 apply(action)
//   apply(action) / workingText(action)
//   exitPrompt(pos) / exit()     出口提示與完成
//   update(dt, ctx)              每一格：ctx = { time, pose, reach, press, action, current }
//   ui(pos)                      { panel, objective, status, readout, hand, log }
//   labels(pos)                  [{ key, text, cls, at: [x, y, z], show, click? }]；click = { spot, key }：點標籤就去做那個動作
//   hover(object)                滑鼠指到的零件 → 提示文字（點擊會做什麼由 main.js 補上）
//   dispose()
import level11 from './1-1/index.js';
import level12 from './1-2/index.js';
import level13 from './1-3/index.js';
import level14 from './1-4/index.js';
import level21 from './2-1/index.js';
import level22 from './2-2/index.js';
import level23 from './2-3/index.js';
import level24 from './2-4/index.js';
import level31 from './3-1/index.js';
import level32 from './3-2/index.js';
import level33 from './3-3/index.js';
import level34 from './3-4/index.js';
import level41 from './4-1/index.js';
import level42 from './4-2/index.js';

export const LEVELS = [level11, level12, level13, level14, level21, level22, level23, level24, level31, level32, level33, level34, level41, level42];
