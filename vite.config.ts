import { defineConfig, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const MEDIA_MIME: Record<string, string> = {
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

function createMediaMiddleware(mediaDir: string): Connect.NextHandleFunction {
  const resolvedRoot = path.resolve(mediaDir);

  return (req: IncomingMessage, res: ServerResponse, next: Connect.NextFunction) => {
    const rawUrl = req.url ?? '';
    const pathname = rawUrl.split('?')[0];
    if (!pathname.startsWith('/media/')) {
      next();
      return;
    }

    let decoded: string;
    try {
      decoded = decodeURIComponent(pathname.slice('/media/'.length));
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
    const fullPath = path.resolve(resolvedRoot, safeName);
    if (!fullPath.startsWith(resolvedRoot + path.sep)) {
      res.statusCode = 403;
      res.end('Forbidden');
      return;
    }

    fs.stat(fullPath, (err, stat) => {
      if (err || !stat.isFile()) {
        res.statusCode = 404;
        res.end('Not Found');
        return;
      }

      const ext = path.extname(safeName).toLowerCase();
      const contentType = MEDIA_MIME[ext] ?? 'application/octet-stream';
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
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
            fs.createReadStream(fullPath, { start, end }).pipe(res);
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
      fs.createReadStream(fullPath).pipe(res);
    });
  };
}

function serveMediaPlugin(): Plugin {
  const mediaDir = path.resolve(__dirname, 'data/media');
  return {
    name: 'easybunpou-media-server',
    configureServer(server) {
      server.middlewares.use(createMediaMiddleware(mediaDir));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createMediaMiddleware(mediaDir));
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), serveMediaPlugin()],
  build: {
    target: 'es2022',
  },
});
