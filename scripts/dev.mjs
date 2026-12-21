// Local development server for public/ (no build step). Run with: npm run dev
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, extname, relative, resolve, sep, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../public/", import.meta.url)));
const port = Number(process.env.PORT) || 5175;
const projectRoot = resolve(root, "..");
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "application/javascript",
  ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json", ".xml": "application/xml", ".txt": "text/plain",
};

async function readEnv(file, optional) {
  try {
    const text = await readFile(file, "utf8");
    const values = {};
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
      if (match && !line.trim().startsWith("#")) values[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
    return values;
  } catch (error) {
    if (optional && error.code === "ENOENT") return {};
    throw error;
  }
}

const config = {
  ...await readEnv(join(projectRoot, ".env.example"), false),
  ...await readEnv(join(projectRoot, ".env"), true),
};
const siteUrlCandidate = (config.SITE_URL || "").trim().replace(/\/+$/, "");
const publicSiteUrlPattern = /^https?:\/\/(?!(?:localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$))[^/\s?#]+\.[^/\s?#]+(?:\/.*)?$/i;
const siteUrl = publicSiteUrlPattern.test(siteUrlCandidate) && !siteUrlCandidate.endsWith(".example")
  ? siteUrlCandidate
  : "";
const replacements = {
  "__SITE_URL__": siteUrl,
  "__WA_NUMBER__": config.WA_NUMBER || "",
  "__TEL_NUMBER__": config.TEL_NUMBER || "",
  "__PHONE_DISPLAY__": config.PHONE_DISPLAY || "",
  "__DIRECTIONS_URL__": config.DIRECTIONS_URL || "",
  "__STREET_LINE__": config.STREET_ADDRESS ? `"streetAddress": ${JSON.stringify(config.STREET_ADDRESS)},` : "",
  "__POSTAL_CODE_LINE__": config.POSTAL_CODE ? `"postalCode": ${JSON.stringify(config.POSTAL_CODE)},` : "",
  "__HAS_MAP_LINE__": config.DIRECTIONS_URL ? `"hasMap": ${JSON.stringify(config.DIRECTIONS_URL)},` : "",
  "__GEO__": config.LATITUDE && config.LONGITUDE
    ? `"geo": { "@type": "GeoCoordinates", "latitude": ${Number(config.LATITUDE)}, "longitude": ${Number(config.LONGITUDE)} },`
    : "",
  "__GOOGLE_SITE_VERIFICATION__": config.GOOGLE_SITE_VERIFICATION?.trim()
    ? `<meta name="google-site-verification" content=${JSON.stringify(config.GOOGLE_SITE_VERIFICATION.trim())}>`
    : "",
};
const aiSearchAllowed = config.AI_SEARCH_BOTS !== "false";
const aiUserFetchersAllowed = config.AI_USER_FETCHERS !== "false";
const aiTrainingAllowed = config.AI_TRAINING_BOTS === "true";
function robotsGroup(agents, allowed) {
  return `${agents.map((agent) => `User-agent: ${agent}`).join("\n")}\n${allowed ? "Allow: /" : "Disallow: /"}`;
}

createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (path.endsWith("/")) path += "index.html";
    let file = resolve(root, `.${path}`);
    const relativePath = relative(root, file);
    if (relativePath === ".." || relativePath.startsWith(`..${sep}`) || isAbsolute(relativePath)) {
      res.writeHead(403).end(); return;
    }
    if (!(await stat(file).catch(() => null))?.isFile()) file = join(root, "404.html"), res.statusCode = 404;
    let body = await readFile(file);
    const ext = extname(file);
    if (ext === ".html" || ext === ".js" || ext === ".txt" || ext === ".xml") {
      let text = body.toString("utf8");
      if (ext === ".txt" && file.endsWith("robots.txt")) {
        text = text.replace(/<!--ai-search:start-->[\s\S]*?<!--ai-search:end-->/,
          robotsGroup(["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot"], aiSearchAllowed));
        text = text.replace(/<!--ai-user:start-->[\s\S]*?<!--ai-user:end-->/,
          robotsGroup(["ChatGPT-User", "Claude-User", "Perplexity-User"], aiUserFetchersAllowed));
        text = text.replace(/<!--ai-training:start-->[\s\S]*?<!--ai-training:end-->/,
          robotsGroup(["GPTBot", "ClaudeBot"], aiTrainingAllowed));
        text = text.replace(/<!--sitemap:start-->[\s\S]*?<!--sitemap:end-->/,
          siteUrl ? `Sitemap: ${siteUrl}/sitemap.xml` : "");
      }
      for (const [marker, value] of Object.entries(replacements)) text = text.split(marker).join(value);
      if (ext === ".txt" && file.endsWith("robots.txt") && !siteUrl) {
        text = text.replace(/^Sitemap:\s*.*\r?\n?/gm, "");
      }
      if (ext === ".xml" && file.endsWith("sitemap.xml") && !siteUrl) {
        text = text.replace(/\s*<url>[\s\S]*?<\/url>/g, "");
      }
      if (ext === ".html" && file.endsWith("index.html") && !siteUrl) {
        text = text.replace(/^\s*<link rel="canonical" href="\/">\r?\n/gm, "");
        text = text.replace(/^\s*<meta property="og:url" content="\/">\r?\n/gm, "");
        text = text.replace(/^\s*<meta property="og:image" content="\/images\/building\.webp">\r?\n/gm, "");
        text = text.replace(/^\s*<meta name="twitter:image" content="\/images\/building\.webp">\r?\n/gm, "");
        text = text.replace(/^\s*"url": "\/",\r?\n/gm, "");
        text = text.replace(/^\s*"image": "\/images\/building\.webp",\r?\n/gm, "");
      }
      if (ext === ".txt") text = text.replace(/<!--[\s\S]*?-->/g, "");
      body = Buffer.from(text);
    }
    res.setHeader("Content-Type", TYPES[ext] || "application/octet-stream");
    res.setHeader("Cache-Control", "no-store");
    res.end(body);
  } catch (err) {
    res.writeHead(500).end("Server error");
  }
}).listen(port, () => console.log(`Dev server: http://localhost:${port}`));
