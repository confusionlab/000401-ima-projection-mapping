import http from 'node:http';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT) || 3000;
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
};

const ROUTES = { '/': 'kiosk.html', '/kiosk': 'kiosk.html', '/display': 'display.html' };

const clients = new Set();
const BOOT = Date.now().toString(36);
let orderNo = 0;
let lastOrder = null; // re-sent to pages that (re)connect so the display keeps showing it

async function loadMenu() {
  return JSON.parse(await fs.readFile(path.join(ROOT, 'menu.json'), 'utf8'));
}

function broadcast(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) res.write(msg);
}

function readBody(req, limit = 10_000) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > limit) reject(new Error('too large'));
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

async function serveStatic(res, rel) {
  const file = path.resolve(ROOT, '.' + path.sep + rel);
  if (!file.startsWith(ROOT + path.sep)) return notFound(res);
  try {
    const data = await fs.readFile(file);
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  } catch {
    notFound(res);
  }
}

function notFound(res) {
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const pathname = decodeURIComponent(url.pathname);

  if (req.method === 'GET' && pathname === '/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    res.write('retry: 1500\n\n');
    res.write(`event: hello\ndata: ${JSON.stringify({ boot: BOOT })}\n\n`);
    if (lastOrder) res.write(`event: order\ndata: ${JSON.stringify(lastOrder)}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  if (req.method === 'POST' && pathname === '/order') {
    try {
      const { id } = JSON.parse(await readBody(req));
      const menu = await loadMenu();
      const item = menu.items.find((i) => i.id === id);
      if (!item) throw new Error('unknown item');
      const order = (lastOrder = { no: ++orderNo, item, at: Date.now() });
      broadcast('order', order);
      console.log(`#${order.no} ${item.name}`);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, no: order.no }));
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'GET') return serveStatic(res, ROUTES[pathname] || pathname.slice(1));

  res.writeHead(405).end();
});

// Hot reload: tell every connected page to refresh when anything in public/ changes.
let reloadTimer;
fsSync.watch(ROOT, { recursive: true }, (_type, file) => {
  if (!file || path.basename(file).startsWith('.')) return;
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => {
    console.log(`↻ ${file}`);
    broadcast('reload', { file });
  }, 150);
});

// Keep SSE connections alive through idle Wi-Fi / proxies.
setInterval(() => {
  for (const res of clients) res.write(': ping\n\n');
}, 15_000);

server.listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(os.networkInterfaces())
    .flat()
    .filter((n) => n && n.family === 'IPv4' && !n.internal)
    .map((n) => n.address);
  console.log('\nKiosk    → http://localhost:' + PORT + '/');
  console.log('Display  → http://localhost:' + PORT + '/display');
  for (const ip of ips) {
    console.log(`\nOn Wi-Fi (${ip}):`);
    console.log(`  Kiosk   → http://${ip}:${PORT}/`);
    console.log(`  Display → http://${ip}:${PORT}/display`);
  }
  console.log('');
});
