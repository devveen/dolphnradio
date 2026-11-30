// node tools/offline-preview/serve.mjs [outDir] [port]: a static server with a page fallback.
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname, resolve } from "node:path";
const root = resolve(process.argv[2] ?? ".preview");
const port = Number(process.argv[3] ?? 8090);
const types = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".wav": "audio/wav", ".txt": "text/plain; charset=utf-8", ".map": "application/json", ".webmanifest": "application/manifest+json" };
createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const candidates = [join(root, path), join(root, "public", path)];
  const file = candidates.find((f) => f.startsWith(root) && existsSync(f) && statSync(f).isFile());
  if (file) {
    const body = readFileSync(file);
    const range = req.headers.range;
    const type = types[extname(file)] ?? "application/octet-stream";
    if (range) {
      const [s, e] = range.replace("bytes=", "").split("-");
      const start = Number(s), end = e ? Number(e) : body.length - 1;
      res.writeHead(206, { "content-type": type, "content-range": `bytes ${start}-${end}/${body.length}`, "accept-ranges": "bytes", "content-length": end - start + 1 });
      return res.end(body.subarray(start, end + 1));
    }
    res.writeHead(200, { "content-type": type, "accept-ranges": "bytes" });
    return res.end(body);
  }
  if (extname(path)) { res.writeHead(404); return res.end("not found"); }
  res.writeHead(200, { "content-type": "text/html" });
  res.end(readFileSync(join(root, "index.html")));
}).listen(port, "127.0.0.1", () => console.log("serving", root, port));
