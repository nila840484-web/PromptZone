import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'prepare-standalone-admin-dist',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'admin-dist');
          const adminHtml = path.resolve(distDir, 'admin.html');
          const indexHtml = path.resolve(distDir, 'index.html');
          if (fs.existsSync(adminHtml)) {
            fs.renameSync(adminHtml, indexHtml);
          }
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const htaccessSrc = path.resolve(__dirname, 'public/.htaccess');
          const htaccessDest = path.resolve(distDir, '.htaccess');
          if (fs.existsSync(htaccessSrc)) {
            fs.copyFileSync(htaccessSrc, htaccessDest);
          }
          const publicAistudio = path.resolve(distDir, 'assets/aistudio');
          if (fs.existsSync(publicAistudio)) {
            fs.rmSync(publicAistudio, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      outDir: 'admin-dist',
      emptyOutDir: true,
      target: 'chrome75',
      cssTarget: 'chrome75',
      rollupOptions: {
        input: path.resolve(__dirname, 'admin.html'),
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
  };
});
