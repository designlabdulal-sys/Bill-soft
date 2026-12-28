/* Design Lab — Optional LAN Sync Server (Node.js built-ins only, no dependencies)
   Purpose: office-LAN multi-device sync helper (Windows/Android/Web on same network).
   The primary cloud sync path in the app is Google Drive (Settings → Google Drive).
   This server only stores per-device sync bundles + merges by updatedAt/version on the client.
   It is NOT the business database: each app keeps its own local IndexedDB database.
   Run:  node server/server.js        (PORT env optional, default 8090)
   API:
     GET  /health
     POST /api/register  { syncCode }                 -> { token }
     POST /api/push      { token, deviceId, generatedAt, bundle } -> { ok, stored }
     GET  /api/pull?token=...&since=ISO               -> { bundles: [{deviceId, generatedAt, bundle}] }
   Security: one shared business sync code creates a token (SHA-256). Use only on trusted LAN.
   For internet use, put this behind HTTPS (reverse proxy) — see server/README.md.
*/
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = parseInt(process.env.PORT || '8090', 10);
const DATA_DIR = path.join(__dirname, 'server-data');
const FILE = path.join(DATA_DIR, 'sync-bundles.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

function load() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return { tokenHash: '', bundles: {} }; }
}
function save(state) {
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state));
  fs.renameSync(tmp, FILE);
}
function sha(s) { return crypto.createHash('sha256').update(String(s)).digest('hex'); }
function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 30 * 1024 * 1024) { reject(new Error('Body too large')); req.destroy(); } chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return sendJson(res, 204, {});
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/health' && req.method === 'GET') return sendJson(res, 200, { ok: true, app: 'DesignLab-Sync', time: new Date().toISOString() });

    if (url.pathname === '/api/register' && req.method === 'POST') {
      const body = await readBody(req);
      const code = String(body.syncCode || '').trim();
      if (code.length < 6) return sendJson(res, 400, { ok: false, error: 'syncCode must be at least 6 characters' });
      const state = load();
      if (!state.tokenHash) state.tokenHash = sha(code);
      if (sha(code) !== state.tokenHash) return sendJson(res, 403, { ok: false, error: 'Wrong sync code' });
      save(state);
      return sendJson(res, 200, { ok: true, token: state.tokenHash });
    }

    const state = load();
    const auth = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const queryToken = url.searchParams.get('token') || '';
    // Push carries the token in the JSON body ({token, deviceId, bundle}) — read it first, validate after.
    let pushBody = null;
    if (url.pathname === '/api/push' && req.method === 'POST') { try { pushBody = await readBody(req); } catch (e) { pushBody = null; } }
    const token = auth || queryToken || (pushBody && pushBody.token) || '';
    if (!state.tokenHash || token !== state.tokenHash) return sendJson(res, 401, { ok: false, error: 'Unauthorized: register first with POST /api/register {syncCode}' });

    if (url.pathname === '/api/push' && req.method === 'POST') {
      const body = pushBody || await readBody(req);
      const deviceId = String(body.deviceId || 'unknown').slice(0, 64);
      const generatedAt = String(body.generatedAt || new Date().toISOString());
      if (!body.bundle || body.bundle.app !== 'DesignLab') return sendJson(res, 400, { ok: false, error: 'Invalid DesignLab bundle' });
      const cur = state.bundles[deviceId];
      if (!cur || generatedAt >= cur.generatedAt) {
        state.bundles[deviceId] = { generatedAt, bundle: body.bundle };
        save(state);
      }
      return sendJson(res, 200, { ok: true, stored: deviceId });
    }

    if (url.pathname === '/api/pull' && req.method === 'GET') {
      const since = url.searchParams.get('since') || '';
      const exclude = url.searchParams.get('deviceId') || '';
      const bundles = Object.keys(state.bundles)
        .map((k) => ({ deviceId: k, generatedAt: state.bundles[k].generatedAt, bundle: state.bundles[k].bundle }))
        .filter((b) => b.deviceId !== exclude && b.generatedAt > since);
      return sendJson(res, 200, { ok: true, bundles });
    }

    return sendJson(res, 404, { ok: false, error: 'Not found' });
  } catch (e) {
    return sendJson(res, 500, { ok: false, error: String(e.message || e) });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('Design Lab Sync Server listening on http://0.0.0.0:' + PORT);
  console.log('Data file: ' + FILE);
});
