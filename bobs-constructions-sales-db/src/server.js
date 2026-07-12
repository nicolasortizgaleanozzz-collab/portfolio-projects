const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { openDb, listMonths, getMonthlyStats, getYearOverview } = require('./stats');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const MIME = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
};

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function serveStatic(req, res) {
  const reqPath = req.url === '/' ? '/index.html' : req.url;
  const filePath = path.join(PUBLIC_DIR, reqPath);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end('Not found');
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const db = openDb();
  try {
    if (req.url === '/api/months') {
      return sendJson(res, 200, listMonths(db));
    }
    if (req.url === '/api/stats/overview') {
      return sendJson(res, 200, getYearOverview(db));
    }
    if (req.url.startsWith('/api/stats/')) {
      const month = decodeURIComponent(req.url.replace('/api/stats/', ''));
      const stats = getMonthlyStats(db, month);
      if (!stats) return sendJson(res, 404, { error: `No data for month ${month}` });
      return sendJson(res, 200, stats);
    }
    return serveStatic(req, res);
  } catch (err) {
    console.error(err);
    sendJson(res, 500, { error: 'Internal server error' });
  } finally {
    db.close();
  }
});

server.listen(PORT, () => {
  console.log(`Bob's Constructions dashboard running at http://localhost:${PORT}`);
});
