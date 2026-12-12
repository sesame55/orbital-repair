// 壓縮遊戲用的模型：models-src/<名稱>.glb（Codex 交付的原始檔）→ assets/models/<名稱>.glb（遊戲讀這份）。
//
// - 貼圖轉 WebP：顏色、ORM 等品質 90；法線貼圖無失真，刮痕與接縫不會糊掉。
// - 形狀資料用 meshopt 無失真壓縮，不做量化，所以節點名稱、父子關係、位置／旋轉／縮放都和原檔一樣
//   （量化會在有網格的節點加上縮放，程式直接改縮放的部件會出錯，例如艙門門扇）。
//
// 工具不列在 package.json，用時臨時安裝：
//   npm i --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp
// 再執行：
//   node scripts/compress-models.mjs            （全部）
//   node scripts/compress-models.mjs robot-y07  （指定模型）
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { textureCompress, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const SRC = 'models-src', OUT = 'assets/models';
const names = process.argv.slice(2);
const files = names.length
  ? names.map((n) => `${n.replace(/\.glb$/, '')}.glb`)
  : fs.readdirSync(SRC).filter((f) => f.endsWith('.glb'));

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

fs.mkdirSync(OUT, { recursive: true });
for (const file of files) {
  const src = path.join(SRC, file), out = path.join(OUT, file);
  const doc = await io.read(src);
  await doc.transform(
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 90, slots: /^(?!normalTexture$).*/ }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', lossless: true, slots: /^normalTexture$/ }),
    reorder({ encoder: MeshoptEncoder }),
  );
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(out, doc);
  const mb = (f) => (fs.statSync(f).size / 1e6).toFixed(2);
  console.log(`${file.padEnd(20)} ${mb(src)} MB → ${mb(out)} MB`);
}
