import http from 'http';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_FILE = path.join(__dirname, 'local_db.json');
const PORT = 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

// --- DB HELPERS ---
async function readDB() {
  try {
    const data = await readFile(DB_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (e) {
    console.error("Database error:", e);
    return [];
  }
}

async function writeDB(data) {
  await writeFile(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

// --- SERVER ---
const server = http.createServer(async (req, res) => {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);
  let reqPath = url.pathname;
  if (reqPath === '/') reqPath = '/template.html';

  console.log(`${req.method} ${reqPath}`);

  // --- API ROUTES ---

  // 1. GET MENU (Για το Site)
  if ((reqPath === '/api/get-menu' || reqPath === '/get-menu') && req.method === 'GET') {
    const shopId = url.searchParams.get('shopId') || 'rakoumel';
    const db = await readDB();
    const shop = db.find(s => s.shopId === shopId);
    
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(shop ? shop.menu : []));
    return;
  }

  // 2. LOGIN (Για το App) - Match path: /login
  if ((reqPath === '/api/login' || reqPath === '/login') && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', async () => {
      // Parse shopId (camelCase) to match api.js
      const { shopId, password } = JSON.parse(body || '{}');
      console.log(`Login attempt for: ${shopId}`);

      const db = await readDB();
      const shop = db.find(s => s.shopId === shopId);

      if (shop && shop.password === password) {
        console.log("LOGIN SUCCESS");
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true }));
      } else {
        console.log("LOGIN FAILED");
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'Wrong credentials' }));
      }
    });
    return;
  }

  // 3. GET FULL DATA - Match path: /get-full-data
  if ((reqPath === '/api/get-full-data' || reqPath === '/get-full-data') && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', async () => {
      const { shopId, password } = JSON.parse(body || '{}');
      const db = await readDB();
      const shop = db.find(s => s.shopId === shopId);

      if (shop && shop.password === password) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ menu: shop.menu, settings: shop.settings }));
      } else {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unauthorized' }));
      }
    });
    return;
  }

  // 4. SAVE MENU - Match path: /save-menu
  if ((reqPath === '/api/save-menu' || reqPath === '/save-menu') && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', async () => {
      const { shopId, password, data } = JSON.parse(body || '{}');
      const db = await readDB();
      const shopIndex = db.findIndex(s => s.shopId === shopId);

      if (shopIndex !== -1 && db[shopIndex].password === password) {
        db[shopIndex].menu = data.menu;
        db[shopIndex].settings = data.settings || db[shopIndex].settings;
        await writeDB(db);
        console.log("Data Saved!");
        
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true }));
      } else {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false }));
      }
    });
    return;
  }

  // Static Files...
  const filePath = path.join(__dirname, reqPath);
  const ext = path.extname(filePath).toLowerCase();
  // ... (ο υπόλοιπος κώδικας αρχείων παραμένει ίδιος) ...
  // Απλοποιημένο για το παράδειγμα:
  try {
      const d = await readFile(filePath);
      res.writeHead(200, {'Content-Type': MIME[ext]});
      res.end(d);
  } catch {
      res.writeHead(404);
      res.end();
  }
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});