import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
export default defineConfig({ plugins: [tailwindcss()], build: { rollupOptions: { input: { index: resolve('index.html'), account: resolve('account.html'), admin: resolve('admin.html'), verify: resolve('verify.html') } } } });
