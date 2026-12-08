import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` emits one self-contained dist/index.html that can be opened by double-clicking,
// with no server and no internet connection needed.
export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
});
