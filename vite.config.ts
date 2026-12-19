import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function nadduStaticPlugin(): Plugin {
  const rootDir = __dirname;

  return {
    name: 'naddu-static-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url || '').split('?')[0];
        if (urlPath === '/naddu.js') {
          const filePath = path.join(rootDir, 'naddu.js');
          if (fs.existsSync(filePath)) {
            res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
            res.end(fs.readFileSync(filePath));
            return;
          }
        }
        next();
      });
    },
    closeBundle() {
      const distDir = path.join(rootDir, 'dist');
      const nadduSrc = path.join(rootDir, 'naddu.js');
      if (fs.existsSync(nadduSrc) && fs.existsSync(distDir)) {
        fs.copyFileSync(nadduSrc, path.join(distDir, 'naddu.js'));
      }
      const examplesSrc = path.join(rootDir, 'examples');
      const examplesDst = path.join(distDir, 'examples');
      if (fs.existsSync(examplesSrc) && fs.existsSync(distDir)) {
        fs.cpSync(examplesSrc, examplesDst, { recursive: true });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), nadduStaticPlugin()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    hmr: false,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
  },
});
