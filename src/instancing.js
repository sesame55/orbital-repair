// 模型零件的重複擺放：房間結構（030，room.js）和環境套件（010，envKit.js）共用。
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const tmpM = new THREE.Matrix4();

/** 一段模型放在哪裡：位置、繞 Y 轉、沿各軸縮放。 */
export const place = (x, y, z, { ry = 0, sx = 1, sy = 1, sz = 1 } = {}) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(sx, sy, sz));

/** 把 x0 到 x1 切成約 1 m 的段：[{ x: 左端, w: 寬 }]，每段一樣寬（0.75 到 1.25 m 之間）。 */
export function segs(x0, x1) {
  const n = Math.max(1, Math.round(x1 - x0));
  const w = (x1 - x0) / n;
  return Array.from({ length: n }, (_, i) => ({ x: x0 + i * w, w }));
}

/**
 * 節點照 list（每段的擺放矩陣）畫很多份：節點底下每個網格各一個 InstancedMesh，共用幾何和材質。
 * 節點自己在檔案裡的位置不算。
 */
export function instancesOf(node, list, { cast = true } = {}) {
  const g = new THREE.Group();
  if (!node || !list.length) return g;
  node.updateWorldMatrix(true, true);
  const inv = node.matrixWorld.clone().invert();
  node.traverse((o) => {
    if (!o.isMesh) return;
    const rel = inv.clone().multiply(o.matrixWorld);
    const im = new THREE.InstancedMesh(o.geometry, o.material, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, tmpM.multiplyMatrices(m, rel)));
    im.castShadow = cast;
    im.receiveShadow = true;
    im.computeBoundingSphere();
    g.add(im);
  });
  return g;
}
