import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, 'dist');
const MEDIA_DIR = path.resolve(__dirname, 'data/media');
const PORT = Number(process.env.PORT ?? 4173);
const HOST = process.env.HOST ?? '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

function serveFile(req, res, filePath, cacheControl) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.statusCode = 404;
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.setHeader('Content-Type', MIME_TYPES[ext] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', cacheControl);
    res.setHeader('Accept-Ranges', 'bytes');

    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (match) {
        const start = match[1] ? Number(match[1]) : 0;
        const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
        if (start >= 0 && start <= end && end < stat.size) {
          res.statusCode = 206;
          res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
          res.setHeader('Content-Length', String(end - start + 1));
          fs.createReadStream(filePath, { start, end }).pipe(res);
          return;
        }
        res.statusCode = 416;
        res.setHeader('Content-Range', `bytes */${stat.size}`);
        res.end();
        return;
      }
    }

    res.statusCode = 200;
    res.setHeader('Content-Length', String(stat.size));
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url ?? '/').split('?')[0];

  if (urlPath.startsWith('/media/')) {
    let decoded;
    try {
      decoded = decodeURIComponent(urlPath.slice('/media/'.length));
    } catch {
      res.statusCode = 400;
      res.end('Bad Request');
      return;
    }

    if (!decoded || decoded.includes('/') || decoded.includes('\\') || decoded.includes('..')) {
      res.statusCode = 403;
      res.end('Forbidden');
      return;
    }

    const safeName = path.basename(decoded);
    const fullPath = path.resolve(MEDIA_DIR, safeName);
    if (!fullPath.startsWith(MEDIA_DIR + path.sep)) {
      res.statusCode = 403;
      res.end('Forbidden');
      return;
    }
    serveFile(req, res, fullPath, 'public, max-age=31536000, immutable');
    return;
  }

  let relPath;
  try {
    relPath = decodeURIComponent(urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, ''));
  } catch {
    res.statusCode = 400;
    res.end('Bad Request');
    return;
  }

  const candidate = path.resolve(DIST_DIR, relPath);
  if (!candidate.startsWith(DIST_DIR + path.sep) && candidate !== DIST_DIR) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  fs.stat(candidate, (err, stat) => {
    if (!err && stat.isFile()) {
      const isImmutable = urlPath.startsWith('/assets/') || urlPath.startsWith('/fonts/');
      serveFile(req, res, candidate, isImmutable ? 'public, max-age=31536000, immutable' : 'no-cache');
      return;
    }

    // SPA fallback for client routes without extension
    if (!path.extname(relPath)) {
      serveFile(req, res, path.join(DIST_DIR, 'index.html'), 'no-cache');
      return;
    }

    res.statusCode = 404;
    res.end('Not Found');
  });
});

server.listen(PORT, HOST, () => {
  console.log(`EasyBunpou server running at http://${HOST}:${PORT}`);
});
