// Production build: copies public/ to dist/, fills in configuration placeholders,
// and minifies CSS and JavaScript. Run with: npm run build
import { readFile, writeFile, mkdir, rm, cp, readdir, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { join, relative, extname } from "node:path";
import { transform } from "esbuild";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const PUBLIC = join(root, "public");
const DIST = join(root, "dist");

// Load .env (if present) then fall back to .env.example defaults for anything not set.
function readEnv(file) {
  const out = {};
  if (!existsSync(file)) return out;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !line.trim().startsWith("#")) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}
const example = readEnv(join(root, ".env.example"));
const local = readEnv(join(root, ".env"));
const cfg = { ...example, ...local, ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k in example)) };

const siteUrlCandidate = (cfg.SITE_URL || "").trim().replace(/\/+$/, "");
const publicSiteUrlPattern = /^https?:\/\/(?!(?:localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$))[^/\s?#]+\.[^/\s?#]+(?:\/.*)?$/i;
const siteUrl = publicSiteUrlPattern.test(siteUrlCandidate) && !siteUrlCandidate.endsWith(".example")
  ? siteUrlCandidate
  : "";
if (!siteUrl) {
  console.warn("[build] SITE_URL is still the placeholder. Set it in .env before deploying.");
}
const replacements = {
  __SITE_URL__: siteUrl,
  __GOOGLE_SITE_VERIFICATION__: cfg.GOOGLE_SITE_VERIFICATION?.trim()
    ? `<meta name="google-site-verification" content=${JSON.stringify(cfg.GOOGLE_SITE_VERIFICATION.trim())}>`
    : "",
  __WA_NUMBER__: cfg.WA_NUMBER,
  __TEL_NUMBER__: cfg.TEL_NUMBER,
  __PHONE_DISPLAY__: cfg.PHONE_DISPLAY,
  __STREET_LINE__: cfg.STREET_ADDRESS ? `"streetAddress": ${JSON.stringify(cfg.STREET_ADDRESS)},` : "",
  __POSTAL_CODE_LINE__: cfg.POSTAL_CODE ? `"postalCode": ${JSON.stringify(cfg.POSTAL_CODE)},` : "",
  __DIRECTIONS_URL__: cfg.DIRECTIONS_URL,
  __HAS_MAP_LINE__: cfg.DIRECTIONS_URL ? `"hasMap": ${JSON.stringify(cfg.DIRECTIONS_URL)},` : "",
  __GEO__: cfg.LATITUDE && cfg.LONGITUDE
    ? `"geo": { "@type": "GeoCoordinates", "latitude": ${Number(cfg.LATITUDE)}, "longitude": ${Number(cfg.LONGITUDE)} },`
    : "",
};
const aiSearchAllowed = cfg.AI_SEARCH_BOTS !== "false";
const aiUserFetchersAllowed = cfg.AI_USER_FETCHERS !== "false";
const aiTrainingAllowed = cfg.AI_TRAINING_BOTS === "true";
function robotsGroup(agents, allowed) {
  return `${agents.map((agent) => `User-agent: ${agent}`).join("\n")}\n${allowed ? "Allow: /" : "Disallow: /"}`;
}
// Location map and video: embedded only when configured, otherwise the approved placeholder stays.
function mapEmbedSrc() {
  const lat = cfg.LATITUDE?.trim(), lng = cfg.LONGITUDE?.trim(), addr = cfg.STREET_ADDRESS?.trim();
  if (lat && lng) return `https://www.google.com/maps?q=${encodeURIComponent(lat + "," + lng)}&z=16&output=embed`;
  if (addr) return `https://www.google.com/maps?q=${encodeURIComponent(addr + ", Pithapuram, Andhra Pradesh, India")}&z=16&output=embed`;
  return "";
}
function mapBlock() {
  const src = mapEmbedSrc();
  if (!src) return null;
  return `<iframe title="Map showing Datta Srinivasa Nilayam, Pithapuram" src="${src}" style="position:absolute;inset:0;width:100%;height:100%;border:0" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>`;
}
function videoBlock() {
  const url = cfg.VIDEO_URL?.trim();
  if (!url) return null;
  if (/\.(mp4|webm)(\?|$)/i.test(url) || url.startsWith("/")) {
    return `<div class="location-video" style="margin-top:40px;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#000"><video controls playsinline preload="metadata" src="${url}" style="width:100%;height:100%;display:block" aria-label="Hotel location video"></video></div>`;
  }
  if (/^https:\/\/(www\.youtube-nocookie\.com|www\.youtube\.com|player\.vimeo\.com)\//.test(url)) {
    return `<div class="location-video" style="margin-top:40px;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#000"><iframe title="Hotel location video" src="${url}" style="width:100%;height:100%;border:0" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`;
  }
  console.warn("[build] VIDEO_URL ignored: use a /media/ file path or a YouTube/Vimeo embed URL.");
  return null;
}
function fillMarker(text, name, html) {
  if (!html) return text;
  return text.replace(new RegExp(`<!--${name}:start-->[\\s\\S]*?<!--${name}:end-->`, "g"), html);
}

const TEXT_EXT = new Set([".html", ".js", ".css", ".xml", ".txt", ".webmanifest", ".json", ".md"]);

async function walk(dir) {
  const out = [];
  for (const name of await readdir(dir)) {
    const p = join(dir, name);
    (await stat(p)).isDirectory() ? out.push(...(await walk(p))) : out.push(p);
  }
  return out;
}

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });
await cp(PUBLIC, DIST, { recursive: true });

let bytesIn = 0, bytesOut = 0;
for (const file of await walk(DIST)) {
  const ext = extname(file);
  const before = (await stat(file)).size;
  bytesIn += before;
  if (!TEXT_EXT.has(ext)) { bytesOut += before; continue; }
  let text = await readFile(file, "utf8");
  if (ext === ".txt" && file.endsWith("robots.txt")) {
    text = fillMarker(text, "ai-search", robotsGroup(["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot"], aiSearchAllowed));
    text = fillMarker(text, "ai-user", robotsGroup(["ChatGPT-User", "Claude-User", "Perplexity-User"], aiUserFetchersAllowed));
    text = fillMarker(text, "ai-training", robotsGroup(["GPTBot", "ClaudeBot"], aiTrainingAllowed));
    text = fillMarker(text, "sitemap", siteUrl ? `Sitemap: ${siteUrl}/sitemap.xml` : "");
    text = text.replace(/<!--[\s\S]*?-->/g, "");
  }
  if (ext === ".html" && file.endsWith("index.html")) {
    text = fillMarker(text, "map", mapBlock());
    text = fillMarker(text, "video", videoBlock());
    text = text.replace(/<!--(map|video):(start|end)-->/g, "");
  }
  for (const [key, value] of Object.entries(replacements)) text = text.split(key).join(value ?? "");
  if (!siteUrl && ext === ".txt" && file.endsWith("robots.txt")) {
    text = text.replace(/^Sitemap:\s*.*\r?\n?/gm, "");
  }
  if (!siteUrl && ext === ".html" && file.endsWith("index.html")) {
    text = text.replace(/^\s*<link rel="canonical" href="\/">\r?\n/gm, "");
    text = text.replace(/^\s*<meta property="og:url" content="\/">\r?\n/gm, "");
    text = text.replace(/^\s*<meta property="og:image" content="\/images\/building\.webp">\r?\n/gm, "");
    text = text.replace(/^\s*<meta name="twitter:image" content="\/images\/building\.webp">\r?\n/gm, "");
    text = text.replace(/^\s*"url": "\/",\r?\n/gm, "");
    text = text.replace(/^\s*"image": "\/images\/building\.webp",\r?\n/gm, "");
  }
  if (!siteUrl && file.endsWith("sitemap.xml")) {
    text = text.replace(/\s*<url>[\s\S]*?<\/url>/g, "");
  }
  if (ext === ".css") text = (await transform(text, { loader: "css", minify: true })).code;
  if (ext === ".js") text = (await transform(text, { loader: "js", minify: true, target: "es2019" })).code;
  await writeFile(file, text, "utf8");
  bytesOut += Buffer.byteLength(text);
  console.log("[build]", relative(root, file), before, "->", Buffer.byteLength(text), "bytes");
}
// The shipped sitemap and robots.txt must not carry unresolved placeholders.
const leftover = [];
for (const file of await walk(DIST)) {
  if (!TEXT_EXT.has(extname(file))) continue;
  const t = await readFile(file, "utf8");
  if (/__[A-Z_]+__/.test(t)) leftover.push(relative(DIST, file));
}
if (leftover.length) console.warn("[build] placeholders still present in:", leftover.join(", "));
console.log(`[build] done: ${DIST} (text and assets ${bytesIn} -> ${bytesOut} bytes)`);
