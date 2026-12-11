import { defineConfig } from 'vite';

export default defineConfig({
  // 相對路徑，打包後可以放在任何子目錄（例如 GitHub Pages）。
  base: './',
  // assets/ 底下的檔案原樣提供，所以模型網址是 models/<名稱>.glb。
  publicDir: 'assets',
  // three.js 本身約 600 kB，單一檔案即可
  build: { chunkSizeWarningLimit: 1000 },
});
