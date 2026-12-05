import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;
const HOST = '0.0.0.0';

// Enforce strict 64kb payload limit to prevent DoS attacks
app.use(express.json({ limit: '64kb' }));

// Restrict CORS to explicit legitimate origins (development, Cloud Run, Android WebViewAssetLoader)
const allowedOriginPatterns = [
  /^https?:\/\/localhost(:[0-9]+)?$/,
  /^https?:\/\/127\.0\.0\.1(:[0-9]+)?$/,
  /^https?:\/\/0\.0\.0\.0(:[0-9]+)?$/,
  /^https:\/\/([a-z0-9-]+\.)*run\.app$/,
  /^https:\/\/([a-z0-9-]+\.)*ai\.studio$/,
  /^https:\/\/appassets\.androidplatform\.net$/
];

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (!origin) {
    // Same-origin or non-browser request
    res.header('Access-Control-Allow-Origin', '*');
  } else {
    const isAllowed = allowedOriginPatterns.some(pattern => pattern.test(origin));
    if (isAllowed) {
      res.header('Access-Control-Allow-Origin', origin);
    }
  }
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

// Explicit static routes for data files with correct JSON headers
app.use('/data', express.static(path.join(__dirname, 'data'), {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.json')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
  }
}));

// Support sub-path /quran-vocab if referenced
app.use('/quran-vocab/data', express.static(path.join(__dirname, 'data'), {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.json')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
  }
}));
app.use('/quran-vocab', express.static(__dirname));

// Serve static assets from root directory
app.use(express.static(__dirname));

// AI Tutor (v1.5.1): the tutor no longer uses a server endpoint. The app
// calls the free Google Gemini API directly with the learner's own AI
// Studio key (see js/tutor.js), so this dev server only serves static
// files and data.

// SPA fallback for HTML navigation routes only
app.get('*', (req, res) => {
  // If the request is for data, API, or has a file extension, return a 404 JSON instead of HTML
  if (req.path.startsWith('/api/') || req.path.startsWith('/data/') || path.extname(req.path)) {
    return res.status(404).json({ error: `Not found: ${req.path}` });
  }
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
