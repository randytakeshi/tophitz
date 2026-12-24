// Serves the public folder to phones on the same Wi-Fi.
// HTTPS because iPhones only share the tilt sensor with secure pages.
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import path from 'node:path';

const here = import.meta.dirname;
const root = path.join(here, 'public');
// Music videos refuse to play on pages opened by number (192.168…), so the phone needs a name.
const NAME = 'tophitz.local';
const certDir = path.join(here, '.cert');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };

const ips = Object.values(networkInterfaces()).flat()
  .filter((n) => n.family === 'IPv4' && !n.internal && !n.address.startsWith('169.254.')).map((n) => n.address);

async function handler(req, res) {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    const file = path.join(root, p);
    if (!file.startsWith(root + path.sep)) throw new Error('outside');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}

async function certificate() {
  await mkdir(certDir, { recursive: true });
  const [key, crt, forFile] = ['key.pem', 'cert.pem', 'for.txt'].map((f) => path.join(certDir, f));
  const san = [`DNS:${NAME}`, 'DNS:localhost', 'IP:127.0.0.1', ...ips.map((i) => `IP:${i}`)].join(',');
  // Remake it when the Mac's address changes.
  if (!existsSync(crt) || !existsSync(forFile) || readFileSync(forFile, 'utf8') !== san) {
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '365', '-subj', '/CN=topHitz',
      '-addext', `subjectAltName=${san}`, '-addext', 'extendedKeyUsage=serverAuth', '-keyout', key, '-out', crt], { stdio: 'ignore' });
    writeFileSync(forFile, san);
  }
  return { key: readFileSync(key), cert: readFileSync(crt) };
}

const PORT = Number(process.env.PORT ?? 8443);
const LOCAL = Number(process.env.LOCAL_PORT ?? 8080);
http.createServer(handler).listen(LOCAL, '127.0.0.1');
const secure = https.createServer(await certificate(), handler);
const redirect = http.createServer((req, res) => {
  const host = (req.headers.host ?? NAME).replace(/:\d+$/, '');
  res.writeHead(302, { Location: `https://${host}:${PORT}/` }).end();
});
// Browsers try plain http when "https://" is left off. Same port, so look at the first byte:
// 22 starts a secure connection; anything else gets sent to the https address.
net.createServer((socket) => {
  socket.on('error', () => socket.destroy());
  socket.once('data', (first) => {
    socket.pause();
    socket.unshift(first);
    (first[0] === 22 ? secure : redirect).emit('connection', socket);
    process.nextTick(() => socket.resume());
  });
}).listen(PORT, () => {
  console.log('\ntopHitz is running. On your iPhone (same Wi-Fi), open Safari and go to:\n');
  if (ips.length) {
    console.log(`   https://${NAME}:${PORT}`);
    // macOS's own Bonjour tool announces the name on the Wi-Fi until this program stops.
    const announcer = spawn('dns-sd', ['-P', 'topHitz', '_https._tcp', 'local', String(PORT), NAME, ips[0]], { stdio: 'ignore' });
    announcer.on('error', () => console.log('   (could not announce that name on the Wi-Fi)'));
    process.on('exit', () => announcer.kill());
    for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => process.exit());
  } else console.log('   (no Wi-Fi address found; connect this Mac to Wi-Fi and restart)');
  console.log(`\nOn this Mac: http://localhost:${LOCAL}\nPress Control-C to stop.\n`);
});
