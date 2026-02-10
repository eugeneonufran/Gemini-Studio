import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

// Immediate start log
console.log('[Server] Starting up...');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = parseInt(process.env.PORT) || 8080;
const HOST = '0.0.0.0';

// Change to 'build' to match vite.config.ts
const BUILD_DIR = 'build';
const distPath = path.join(__dirname, BUILD_DIR);

console.log(`[Server] Expected build directory: ${distPath}`);

// Check if build directory exists
if (!fs.existsSync(distPath)) {
  console.error(`[Server] CRITICAL: Build directory '${distPath}' not found.`);
  try {
     const rootFiles = fs.readdirSync(__dirname);
     console.log(`[Server] Root directory contents:`, rootFiles);
  } catch(e) { console.error('[Server] Failed to list root directory', e); }
} else {
  console.log(`[Server] Build directory found.`);
}

// Health check endpoint for Cloud Run probes
app.get('/health', (req, res) => {
  res.status(200).send('OK');
});

// Serve static files
app.use(express.static(distPath));

// SPA Fallback
app.get('*', (req, res) => {
  const indexPath = path.join(distPath, 'index.html');
  
  if (!fs.existsSync(indexPath)) {
     console.error(`[Server] Error: index.html not found at ${indexPath}`);
     return res.status(500).send('Application build artifact not found. Deployment error.');
  }

  fs.readFile(indexPath, 'utf8', (err, htmlData) => {
    if (err) {
      console.error('[Server] Error reading index.html', err);
      return res.status(500).send('Error loading application');
    }

    const envScript = `
      <script>
        window.process = window.process || {};
        window.process.env = window.process.env || {};
        window.process.env.API_KEY = "${process.env.API_KEY || ''}";
      </script>
    `;

    const injectedHtml = htmlData.replace('<!--ENV_INJECTION-->', envScript);
    res.send(injectedHtml);
  });
});

const server = app.listen(PORT, HOST, () => {
  console.log(`[Server] Listening on http://${HOST}:${PORT}`);
});

server.on('error', (e) => {
  console.error('[Server] Fatal Error:', e);
});

// Signal handling
process.on('SIGTERM', () => {
  console.log('[Server] SIGTERM received, shutting down...');
  server.close(() => {
    console.log('[Server] Closed.');
  });
});