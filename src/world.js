// 七號月台的環境：月台、維修溝、牆與舷窗、行星、星空、窗外軌道和列車。
// 可操作的設備（控制箱、平台、機器人）不在這裡，見 level.js。
import * as THREE from 'three';
import { box, mat } from './models.js';
import { ROOM, TRENCH, EXIT, CART } from './layout.js';

function floorTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#5a6f7d';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#3d505c';
  g.lineWidth = 4;
  g.strokeRect(2, 2, 124, 124);
  g.fillStyle = '#6a7f8c';
  g.fillRect(10, 10, 108, 3);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function buildWorld(scene) {
  const world = new THREE.Group();
  scene.add(world);
  const tex = floorTexture();

  // 月台地板（左右兩塊），中間是維修溝。
  const slabW = ROOM.halfWidth - TRENCH.halfWidth;
  for (const s of [-1, 1]) {
    const t = tex.clone();
    t.repeat.set(slabW / 0.75, 6.2 / 0.75);
    t.needsUpdate = true;
    const slab = box(slabW, 0.75, 6.2, mat('#ffffff', { map: t, roughness: 0.8 }), s * (TRENCH.halfWidth + slabW / 2), -0.375, 0);
    world.add(slab);
    // 溝邊的警示條
    for (let i = 0; i < 8; i++) {
      world.add(box(0.12, 0.02, 0.35, mat('#d89d47'), s * (TRENCH.halfWidth + 0.1), 0.01, -2.6 + i * 0.75));
    }
    world.add(box(0.06, 0.1, 6.2, mat('#3b7f88', { emissive: '#1d4a50' }), s * TRENCH.halfWidth, -0.36, 0));
  }
  // 溝底與導引燈
  world.add(box(TRENCH.halfWidth * 2, 0.1, 6.2, mat('#0d1c26'), 0, -TRENCH.depth - 0.05, 0));
  for (let i = 0; i < 6; i++) {
    world.add(box(0.08, 0.02, 0.6, mat('#2b7f90', { emissive: '#2b7f90', emissiveIntensity: 0.8 }), 0, -TRENCH.depth + 0.01, -2.6 + i * 1.04));
  }

  // 後牆：左段是長舷窗，右段是艙門。
  const wall = mat('#d9d4ba', { roughness: 0.7 });
  const trim = mat('#263c4c');
  const winL = -ROOM.halfWidth, winR = 3.45;
  const z = ROOM.backZ;
  world.add(box(winR - winL, 0.9, 0.3, wall, (winL + winR) / 2, 0.45, z));
  world.add(box(winR - winL, 0.55, 0.3, wall, (winL + winR) / 2, 2.6, z));
  for (const x of [winL + 0.12, -1.43, 2.05, winR - 0.05]) world.add(box(0.24, 1.6, 0.32, wall, x, 1.6, z));
  world.add(box(winR - winL, 0.08, 0.36, trim, (winL + winR) / 2, 0.92, z));
  world.add(box(winR - winL, 0.08, 0.36, trim, (winL + winR) / 2, 2.32, z));
  const doorWallW = ROOM.halfWidth - winR;
  world.add(box(doorWallW, 2.88, 0.3, wall, winR + doorWallW / 2, 1.44, z - 0.02));
  // 側牆（低矮，讓鏡頭看得進來）
  for (const s of [-1, 1]) world.add(box(0.2, 1.0, 6.2, wall, s * (ROOM.halfWidth + 0.1), 0.5, 0));

  // 對岸艙門：兩片門板，完成時向兩側滑開。
  const doorMat = mat('#263c4c', { metalness: 0.4 });
  const doorL = box(0.7, 2.0, 0.12, doorMat, EXIT.x - 0.35, 1.0, EXIT.doorZ + 0.12);
  const doorR = box(0.7, 2.0, 0.12, doorMat, EXIT.x + 0.35, 1.0, EXIT.doorZ + 0.12);
  const doorLamp = box(0.7, 0.12, 0.08, mat('#ffb84d', { emissive: '#ffb84d' }), EXIT.x, 2.2, EXIT.doorZ + 0.16);
  world.add(doorL, doorR, doorLamp);
  for (let i = 0; i < 4; i++) {
    world.add(box(1.2, 0.015, 0.08, mat('#657985'), EXIT.x, 0.008, EXIT.doorZ + 0.6 + i * 0.17));
  }

  // 備品推車：左格放備品，右格放拆下的零件
  world.add(box(CART.halfX * 2, 0.06, CART.halfZ * 2, mat('#3b7f88'), CART.x, CART.top - 0.03, CART.z));
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    world.add(box(0.05, CART.top - 0.06, 0.05, trim, CART.x + dx * (CART.halfX - 0.04), (CART.top - 0.06) / 2, CART.z + dz * (CART.halfZ - 0.04)));
  }
  world.add(box(0.03, 0.08, CART.halfZ * 2, trim, CART.x, CART.top + 0.04, CART.z));
  world.add(box(CART.halfX * 2, 0.1, 0.02, mat('#ffb84d'), CART.x, CART.top - 0.12, CART.z + CART.halfZ + 0.01));

  // 天花板支架與吊燈
  world.add(box(ROOM.halfWidth * 2, 0.24, 0.24, trim, 0, 3.0, z + 0.2));
  for (const x of [-3.5, 0, 3.5]) world.add(box(1.2, 0.08, 0.1, mat('#ffe2b0', { emissive: '#ffd18a', emissiveIntensity: 0.8 }), x, 2.82, z + 0.3));

  // 窗外：星空、行星、軌道與列車
  world.add(stars());
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(30, 64, 32),
    new THREE.MeshStandardMaterial({ color: '#2a6fa8', roughness: 0.9, emissive: '#0b2240', emissiveIntensity: 0.6 }),
  );
  planet.position.set(-26, -22, -62);
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(31.5, 64, 32),
    new THREE.MeshBasicMaterial({ color: '#6fe0ff', transparent: true, opacity: 0.12, side: THREE.BackSide, depthWrite: false }),
  );
  atmo.position.copy(planet.position);
  world.add(planet, atmo);

  // 軌道比月台低，從探索鏡頭才看得到列車停在舷窗後方
  const TRACK_Y = -0.7;
  const rail = box(60, 0.12, 0.3, mat('#3d505c', { metalness: 0.6 }), 0, 0.55 + TRACK_Y, -6.2);
  rail.castShadow = false;
  world.add(rail);
  const train = new THREE.Group();
  train.add(box(3.4, 0.8, 1.1, mat('#d9d4ba'), 0, 1.05, 0));
  for (let i = 0; i < 4; i++) {
    train.add(box(0.5, 0.25, 0.04, mat('#62f3eb', { emissive: '#62f3eb' }), -1.1 + i * 0.72, 1.2, 0.56));
  }
  train.add(box(3.4, 0.08, 1.12, mat('#ffb84d'), 0, 0.68, 0));
  train.position.set(-30, TRACK_Y, -6.2);
  train.visible = false;
  world.add(train);

  return {
    group: world,
    doorL, doorR, doorLamp, train,
    reset() {
      doorL.position.x = EXIT.x - 0.35;
      doorR.position.x = EXIT.x + 0.35;
      train.visible = false;
      train.position.x = -30;
    },
  };
}

function stars() {
  const n = 1400;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    // 只散在舷窗後方的半球
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI;
    const r = 120, s = Math.sqrt(1 - u * u);
    pos.set([Math.cos(a) * s * r * (Math.random() < 0.5 ? -1 : 1), u * r, -Math.abs(Math.sin(a) * s * r) - 20], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color: '#bedce6', size: 0.35, sizeAttenuation: true }));
}
