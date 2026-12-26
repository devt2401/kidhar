// Opens the site at http://localhost:4180 while you work on it. Run: node serve.mjs
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, normalize, extname } from "node:path";
const root = import.meta.dirname;
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp" };
createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
  const file = join(root, path.endsWith("\\") || path.endsWith("/") ? path + "index.html" : path);
  try {
    if (!types[extname(file)]) throw 0;
    res.writeHead(200, { "Content-Type": types[extname(file)] }).end(await readFile(file));
  } catch { if (!res.headersSent) res.writeHead(404); res.end("Not found"); }
}).listen(4180, "127.0.0.1", () => console.log("http://localhost:4180"));
