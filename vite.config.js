import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { randomUUID } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const pdfDirectory = path.resolve('.shared-pdfs');
const maxPdfBytes = 100 * 1024 * 1024;

function getLanAddress() {
  for (const interfaces of Object.values(networkInterfaces())) {
    for (const address of interfaces || []) {
      if (address.family === 'IPv4' && !address.internal && !address.address.startsWith('169.254.')) {
        return address.address;
      }
    }
  }
  return null;
}

function localPdfSharing() {
  async function middleware(req, res, next) {
    const requestUrl = new URL(req.url || '/', 'http://localhost');
    const match = requestUrl.pathname.match(/^\/api\/pdfs\/([\da-f-]+)(?:\/(content))?$/i);
    const isUpload = requestUrl.pathname === '/api/pdfs' && req.method === 'POST';
    if (!match && !isUpload) return next();

    try {
      await mkdir(pdfDirectory, { recursive: true });
      if (isUpload) {
        if (!/^application\/pdf(?:;|$)/i.test(req.headers['content-type'] || '')) {
          res.writeHead(415).end('Only PDF files can be shared.');
          return;
        }
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > maxPdfBytes) {
            res.writeHead(413).end('PDF exceeds the 100 MB limit.');
            return;
          }
          chunks.push(chunk);
        }
        if (!size) {
          res.writeHead(400).end('The PDF file is empty.');
          return;
        }
        const id = randomUUID();
        let name = 'publication.pdf';
        try { name = decodeURIComponent(req.headers['x-file-name'] || name); } catch {}
        name = path.basename(name).replace(/[\\/\x00-\x1f]/g, '').slice(0, 180) || 'publication.pdf';
        const host = req.headers.host || 'localhost:3000';
        const port = host.match(/:\d+$/)?.[0] || '';
        const lanAddress = getLanAddress();
        const shareHost = lanAddress ? `${lanAddress}${port}` : host;
        const shareUrl = `http://${shareHost}/shared/${id}`;
        const metadata = { id, name, title: name.replace(/\.pdf$/i, ''), subtitle: '', shareUrl };
        await writeFile(path.join(pdfDirectory, `${id}.pdf`), Buffer.concat(chunks));
        await writeFile(path.join(pdfDirectory, `${id}.json`), JSON.stringify(metadata));
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(metadata));
        return;
      }

      const [, id, content] = match;
      const metadata = JSON.parse(await readFile(path.join(pdfDirectory, `${id}.json`), 'utf8'));
      if (req.method === 'PATCH' && !content) {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 16 * 1024) {
            res.writeHead(413).end('Settings payload is too large.');
            return;
          }
          chunks.push(chunk);
        }
        const updates = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
        if (typeof updates.title === 'string') metadata.title = updates.title.slice(0, 160);
        if (typeof updates.subtitle === 'string') metadata.subtitle = updates.subtitle.slice(0, 240);
        await writeFile(path.join(pdfDirectory, `${id}.json`), JSON.stringify(metadata));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(metadata));
        return;
      }
      if (!content) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(metadata));
        return;
      }
      const pdf = await readFile(path.join(pdfDirectory, `${id}.pdf`));
      const downloadName = encodeURIComponent(metadata.name || 'publication.pdf').replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
      const disposition = requestUrl.searchParams.has('download') ? 'attachment' : 'inline';
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Length': pdf.length,
        'Content-Disposition': `${disposition}; filename*=UTF-8''${downloadName}`,
        'X-Content-Type-Options': 'nosniff'
      });
      res.end(pdf);
    } catch (error) {
      if (error.code === 'ENOENT') {
        res.writeHead(404).end('Shared PDF not found.');
        return;
      }
      console.error('Local PDF sharing error:', error);
      res.writeHead(500).end('Could not process this PDF.');
    }
  }

  return {
    name: 'local-pdf-sharing',
    configureServer(server) { server.middlewares.use(middleware); },
    configurePreviewServer(server) { server.middlewares.use(middleware); }
  };
}

export default defineConfig({
  plugins: [react(), localPdfSharing()],
  server: { port: 3000 }
});
