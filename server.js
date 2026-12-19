const path = require('node:path');
const fs = require('node:fs');
const express = require('express');

function createApp() {
  const app = express();
  const rootDir = __dirname;
  const distDir = path.join(rootDir, 'dist');

  app.disable('x-powered-by');

  app.get('/naddu.js', (_req, res) => {
    res.type('application/javascript');
    res.sendFile(path.join(rootDir, 'naddu.js'));
  });

  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir, { dotfiles: 'ignore', index: 'index.html' }));
  }

  app.use('/examples', express.static(path.join(rootDir, 'examples'), { dotfiles: 'ignore' }));

  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use((_req, res) => {
    const indexFile = fs.existsSync(path.join(distDir, 'index.html'))
      ? path.join(distDir, 'index.html')
      : path.join(rootDir, 'index.html');
    res.sendFile(indexFile);
  });

  return app;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const host = '0.0.0.0';
  const app = createApp();
  app.listen(port, host, () => {
    console.log(`Naddu server listening on http://${host}:${port}`);
  });
}

module.exports = { createApp };
