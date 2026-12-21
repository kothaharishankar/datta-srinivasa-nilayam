// Serves the production build from dist/ to check it locally. Run after `npm run build`.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, extname, relative, resolve, sep, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../dist/", import.meta.url)));
const port = Number(process.env.PORT) || 4173;
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "application/javascript",
  ".webp": "image/webp", ".png": "image/png", ".webmanifest": "application/manifest+json",
  ".xml": "application/xml", ".txt": "text/plain",
};
createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path.endsWith("/")) path += "index.html";
  let file = resolve(root, `.${path}`);
  const relativePath = relative(root, file);
  if (relativePath === ".." || relativePath.startsWith(`..${sep}`) || isAbsolute(relativePath)) {
    res.writeHead(403).end(); return;
  }
  const ok = (await stat(file).catch(() => null))?.isFile();
  if (!ok) { res.statusCode = 404; file = join(root, "404.html"); }
  res.setHeader("Content-Type", TYPES[extname(file)] || "application/octet-stream");
  res.end(await readFile(file));
}).listen(port, () => console.log(`Preview: http://localhost:${port}`));
