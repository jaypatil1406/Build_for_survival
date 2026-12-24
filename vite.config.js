import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ base: './', plugins: [react()], build: {outDir: 'dist/app',rollupOptions:{output:{entryFileNames:'common/js/bundle.js',chunkFileNames:'common/js/[name]-[hash].js',assetFileNames:'common/assets/[name]-[hash][extname]'}}}, server:{host:'127.0.0.1',open:true} });
