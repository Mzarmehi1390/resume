/* Production entry point.
   Starts the real Next server on an internal port and serves it through a tiny
   proxy. Public HTML pages keep their server-rendered markup and /site.js, but
   lose the Next/React hydration bundles, so the public site needs no React JS.
   Admin, API and asset requests pass through unchanged. */
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const zlib = require('node:zlib');

const listenPort = Number(process.env.PORT || 3000);
const host = process.env.HOSTNAME || '0.0.0.0';
const internalPort = listenPort === 3001 ? 3002 : 3001;

function startNext() {
  const env = { ...process.env, PORT: String(internalPort), HOSTNAME: '0.0.0.0' };
  const cwd = process.cwd();
  if (fs.existsSync(path.join(cwd, 'server.js'))) {
    return spawn(process.execPath, ['server.js'], { cwd, env, stdio: 'inherit' });
  }
  const nextBin = path.join(cwd, 'node_modules', 'next', 'dist', 'bin', 'next');
  if (fs.existsSync(nextBin)) {
    return spawn(process.execPath, [nextBin, 'start', '-H', '127.0.0.1', '-p', String(internalPort)], { cwd, env, stdio: 'inherit' });
  }
  const standalone = path.join(cwd, '.next', 'standalone', 'server.js');
  if (fs.existsSync(standalone)) {
    return spawn(process.execPath, [standalone], { cwd: path.dirname(standalone), env, stdio: 'inherit' });
  }
  console.error('server-wrapper: cannot find Next server entry');
  process.exit(1);
}

const BLOCKED = /^\/(admin|api|uploads|_next)(\/|$)/;
const ASSET_EXT = /\.(js|mjs|css|map|svg|png|ico|webp|jpe?g|gif|xml|txt|json|webmanifest|woff2?|ttf|pdf)$/i;

function isPublicPage(pathname) {
  return !BLOCKED.test(pathname) && !ASSET_EXT.test(pathname);
}

function stripNextScripts(html) {
  return html
    .replace(/<script\b[^>]*\bsrc="\/_next\/[^"]*"[^>]*>\s*<\/script>/gi, '')
    .replace(/<link\b[^>]*\bas="script"[^>]*>/gi, '')
    .replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, function (all, attrs, body) {
      if (/\btype="application\/ld\+json"/i.test(attrs)) return all;
      if (/\bsrc="\/site\.js"/i.test(attrs)) return all;
      // Keep the tiny inline theme script; drop RSC payload/bootstrap scripts.
      if (body.indexOf('dataset.theme') !== -1 && body.indexOf('__next_f') === -1) return all;
      return '';
    });
}

function decodeBody(buf, encoding) {
  try {
    if (encoding === 'gzip') return zlib.gunzipSync(buf);
    if (encoding === 'deflate') return zlib.inflateSync(buf);
    if (encoding === 'br') return zlib.brotliDecompressSync(buf);
  } catch (err) {}
  return buf;
}

function proxy(req, res) {
  const url = req.url || '/';
  const pathname = url.split('?')[0];
  const publicPage = isPublicPage(pathname);
  const extHost = req.headers.host || `localhost:${listenPort}`;
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim() || 'http';
  const internalOrigin = new RegExp(`^https?://(localhost|127\\.0\\.0\\.1|0\\.0\\.0\\.0):${internalPort}`);
  const internalOriginAny = new RegExp(`https?://(localhost|127\\.0\\.0\\.1|0\\.0\\.0\\.0):${internalPort}`, 'g');
  function fixHeaders(src) {
    const h = { ...src };
    if (typeof h.location === 'string') h.location = h.location.replace(internalOrigin, `${proto}://${extHost}`);
    if (typeof h.refresh === 'string') h.refresh = h.refresh.replace(internalOriginAny, `${proto}://${extHost}`);
    delete h['x-middleware-rewrite'];
    return h;
  }
  const headers = { ...req.headers };
  headers.host = `localhost:${internalPort}`;
  headers['x-forwarded-host'] = extHost;
  headers['x-forwarded-proto'] = proto;
  if (publicPage) headers['accept-encoding'] = 'identity';

  const up = http.request(
    { host: '127.0.0.1', port: internalPort, path: url, method: req.method, headers },
    (r) => {
      const contentType = String(r.headers['content-type'] || '');
      if (!publicPage || !/text\/html/i.test(contentType) || req.method === 'HEAD') {
        res.writeHead(r.statusCode || 502, fixHeaders(r.headers));
        r.pipe(res);
        return;
      }
      const chunks = [];
      r.on('data', (c) => chunks.push(c));
      r.on('end', () => {
        const raw = decodeBody(Buffer.concat(chunks), r.headers['content-encoding']);
        // Error documents (e.g. 404) are rendered by the client runtime; keep their scripts.
        if (r.statusCode && r.statusCode >= 400) {
          const out = raw;
          const h = fixHeaders(r.headers);
          delete h['content-encoding'];
          delete h['etag'];
          delete h['transfer-encoding'];
          h['content-length'] = String(out.length);
          res.writeHead(r.statusCode || 502, h);
          res.end(out);
          return;
        }
        const html = stripNextScripts(raw.toString('utf8'));
        const out = Buffer.from(html, 'utf8');
        const h = fixHeaders(r.headers);
        delete h['content-encoding'];
        delete h['etag'];
        delete h['transfer-encoding'];
        h['content-length'] = String(out.length);
        res.writeHead(r.statusCode || 502, h);
        res.end(out);
      });
    },
  );
  up.on('error', (err) => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Bad gateway: ' + err.message);
  });
  req.pipe(up);
}

const child = startNext();
child.on('exit', (code) => {
  console.error('server-wrapper: Next server exited with code', code);
  process.exit(code || 1);
});

let tries = 0;
function waitReady() {
  const req = http.get({ host: '127.0.0.1', port: internalPort, path: '/api/health', timeout: 1000 }, (r) => {
    r.resume();
    const server = http.createServer(proxy);
    server.listen(listenPort, host, () => {
      console.log(`server-wrapper: listening on http://${host}:${listenPort} (next on ${internalPort})`);
    });
  });
  req.on('error', retry);
  req.on('timeout', () => {
    req.destroy();
    retry();
  });
  function retry() {
    if (++tries > 150) {
      console.error('server-wrapper: Next server did not become ready');
      child.kill();
      process.exit(1);
    }
    setTimeout(waitReady, 200);
  }
}
waitReady();
