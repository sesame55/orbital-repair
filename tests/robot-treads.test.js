// 機器人履帶：跑道座標換算來回一致，往前走時下段往後、繞一圈回到原位；佔位模型（沒有履帶貼圖）不會出錯。
import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { toLoop, fromLoop, createRobot } from '../src/robot.js';
import { robotPlaceholder } from '../src/models.js';

const out = new THREE.Vector2();
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} vs ${b}`);

it('跑道座標換算來回一致（下段、前後半圓、上段，外側節片的厚度也算）', () => {
  for (const [y, z] of [[0, 0.1], [-0.01, -0.2], [0.31, 0.05], [0.33, -0.25], [0.155, 0.42], [0.05, 0.38], [0.25, -0.4], [0.155, -0.43]]) {
    const { s, d } = toLoop(y, z);
    fromLoop(s, d, out);
    near(out.x, y, `y ${y},${z}`);
    near(out.y, z, `z ${y},${z}`);
  }
});

it('往前走（s 變小）時下段往 −z、上段往 +z；繞一整圈回到原位', () => {
  const bottom = toLoop(0, 0), top = toLoop(0.31, 0);
  fromLoop(bottom.s - 0.05, bottom.d, out);
  near(out.y, -0.05, '下段');
  fromLoop(top.s - 0.05, top.d, out);
  near(out.y, 0.05, '上段');
  const front = toLoop(0.155, 0.418);
  const loop = 2 * 2 * 0.263 + 2 * Math.PI * 0.155;
  fromLoop(front.s + loop, front.d, out);
  near(out.x, 0.155, '一圈 y');
  near(out.y, 0.418, '一圈 z');
});

it('佔位模型沒有履帶貼圖和節片：機器人照樣能走能轉', () => {
  const bot = createRobot({ 'robot-y07': { root: robotPlaceholder() } });
  for (let i = 0; i < 10; i++) {
    bot.root.position.z += 0.05;
    bot.root.rotation.y += 0.02;
    bot.update(1 / 60, { holding: false });
  }
});
