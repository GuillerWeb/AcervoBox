// Roda as funções de /api no computador, no lugar da Vercel. Iniciado pelo `npm start`.
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';

const PORT = 3100;

createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const [, path] = /^\/api\/([a-z]+(?:\/[a-z]+)*)$/.exec(url.pathname) ?? [];
  const file = path && new URL(`../api/${path}.ts`, import.meta.url);
  if (req.method !== 'GET' || !file || !existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const { GET } = await import(file.href);
    const response = await GET(new Request(url));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  } catch (error) {
    console.error(error);
    res.writeHead(500).end();
  }
}).listen(PORT, '127.0.0.1', () => {
  const missing = ['TMDB_API_TOKEN', 'GOOGLE_BOOKS_API_KEY'].filter((name) => !process.env[name]);
  console.log(`API de busca em http://127.0.0.1:${PORT}`);
  if (missing.length) console.log(`Faltam no .env.local: ${missing.join(', ')}`);
});
