import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { transform as esbuildTransform } from 'esbuild';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function jsAsJsxPlugin() {
  return {
    name: 'treat-src-js-as-jsx',
    enforce: 'pre',
    async transform(code, id) {
      const [filepath] = id.split('?');
      if (!filepath.endsWith('.js') || filepath.includes('node_modules')) {
        return null;
      }
      if (!/(^|[\\/])src[\\/]/.test(filepath)) {
        return null;
      }
      const result = await esbuildTransform(code, {
        loader: 'jsx',
        jsx: 'automatic',
        sourcemap: true,
        sourcefile: filepath,
      });
      return {
        code: result.code,
        map: result.map || null,
      };
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      jsAsJsxPlugin(),
      react({ include: /\.[tj]sx?$/ }),
      tailwindcss(),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error) {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    optimizeDeps: {
      rolldownOptions: {
        moduleTypes: {
          '.js': 'jsx',
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
