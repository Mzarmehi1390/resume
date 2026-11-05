import { createServer } from "node:http";
import crypto from "node:crypto";
import { existsSync, mkdirSync, readFile, appendFile, writeFile, stat } from "node:fs";
import { extname, join, normalize, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { readFile as readFileAsync } from "node:fs/promises";

const root = fileURLToPath(new URL(".", import.meta.url));
const publicDir = join(root, "public");
const dataDir = join(root, "data");
const messagesFile = join(dataDir, "messages.ndjson");
const profileFile = join(dataDir, "profile.json");
const siteFile = join(dataDir, "site.json");
const logsFile = join(dataDir, "application.ndjson");
const auditFile = join(dataDir, "audit.ndjson");
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || "0.0.0.0";
const siteUrl = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const startedAt = new Date().toISOString();
const isProduction = process.env.NODE_ENV === "production";
const adminPassword = process.env.ADMIN_PASSWORD || (isProduction ? "" : "change-me-now");
const sessions = new Map();
const requestIdHeader = "X-Request-ID";
const recentRequests = new Map();
const requestWindowMs = 60_000;
const maxMessagesPerWindow = 5;
const cleanupTimer = setInterval(() => {
  const cutoff = Date.now() - requestWindowMs;
  for (const [client, timestamps] of recentRequests) {
    const active = timestamps.filter((time) => time > cutoff);
    if (active.length) recentRequests.set(client, active);
    else recentRequests.delete(client);
  }
}, requestWindowMs);
cleanupTimer.unref();

const defaultProfile = {
  name: "آریا نادری",
  role: "طراح محصول و مهندس فول‌استک",
  location: "تهران، ایران · آماده همکاری دورکاری",
  availability: "برای پروژه‌های جدید آماده‌ام",
  bio: "محصولات دیجیتال را از اولین اسکچ تا تجربه‌ای سریع، قابل اعتماد و دوست‌داشتنی می‌سازم. تمرکز من روی حل مسئله‌های پیچیده با طراحی ساده و کد تمیز است.",
  stats: [
    { value: "۸+", label: "سال تجربه" },
    { value: "۴۲", label: "پروژه موفق" },
    { value: "۱۲", label: "کشور / مشتری" }
  ],
  skills: ["TypeScript", "React / Next.js", "Node.js", "PostgreSQL", "Product Design", "Design Systems"],
  projects: [
    { title: "Luma Finance", type: "محصول فین‌تک · ۲۰۲۵", description: "بازطراحی تجربه مدیریت مالی برای بیش از ۱۲۰ هزار کاربر.", tag: "Product design", accent: "violet" },
    { title: "Nexa Health", type: "پلتفرم سلامت · ۲۰۲۴", description: "ساخت داشبوردی برای ارتباط ساده‌تر پزشک و بیمار.", tag: "Full-stack", accent: "cyan" },
    { title: "Mori Studio", type: "استودیو خلاق · ۲۰۲۳", description: "هویت بصری و وب‌سایت تعاملی برای یک تیم معماری آینده‌نگر.", tag: "Brand & web", accent: "peach" }
  ],
  experience: [
    { period: "۲۰۲۲ — اکنون", company: "استودیو آبان", role: "Lead Product Engineer", description: "رهبری تیم محصول و ساخت زیرساخت طراحی مشترک برای محصولات SaaS." },
    { period: "۲۰۱۹ — ۲۰۲۲", company: "راهکارهای آبی", role: "Senior Frontend Engineer", description: "توسعه تجربه‌های وب سریع و accessible برای مشتریان سازمانی." },
    { period: "۲۰۱۷ — ۲۰۱۹", company: "مستقل", role: "Product Designer & Developer", description: "همکاری با تیم‌های کوچک برای تبدیل ایده‌های خام به محصول قابل عرضه." }
  ],
  socials: [
    { label: "LinkedIn", href: "#" },
    { label: "GitHub", href: "#" },
    { label: "Dribbble", href: "#" }
  ]
};
let profile = defaultProfile;
if (existsSync(profileFile)) {
  try { profile = { ...defaultProfile, ...JSON.parse(await readFileAsync(profileFile, "utf8")) }; } catch { console.warn("Could not load saved profile; using defaults."); }
}
const defaultSite = {
  settings: {
    siteName: "آریا نادری",
    tagline: "ایده‌های بزرگ، تجربه‌های ماندگار.",
    description: "پورتفولیو و رزومه آریا نادری، طراح محصول و مهندس فول‌استک.",
    accent: "#c5b7ff",
    defaultTheme: "dark",
    showAvailability: true
  },
  navigation: [
    { label: "خانه", href: "/" },
    { label: "پروژه‌ها", href: "/work.html" },
    { label: "درباره من", href: "/about.html" },
    { label: "یادداشت‌ها", href: "/journal.html" },
    { label: "ارتباط", href: "/contact.html" }
  ],
  services: ["طراحی محصول و تجربه کاربری", "توسعه فول‌استک و معماری", "سیستم طراحی و هویت دیجیتال"],
  posts: [
    { slug: "designing-for-clarity", title: "چطور برای وضوح طراحی می‌کنم", excerpt: "چند اصل عملی برای تبدیل مسئله‌های پیچیده به تجربه‌های ساده.", content: "وضوح تصادفی نیست. از تعریف درست مسئله شروع می‌شود، با حذف تصمیم‌های اضافه ادامه پیدا می‌کند و در جزئیات کوچک محصول خودش را نشان می‌دهد.", date: "۲۰۲۵/۰۸/۱۲", readTime: "۵ دقیقه" },
    { slug: "building-calm-products", title: "ساختن محصولات آرام", excerpt: "چرا سرعت، فضا و جزئیات کوچک در تجربه محصول اهمیت دارند.", content: "محصول آرام محصولی است که کاربر را مجبور نمی‌کند با رابط بجنگد. سرعت پاسخ، زبان روشن و فضای بصری کافی سه ابزار مهم برای ساختن چنین تجربه‌ای هستند.", date: "۲۰۲۵/۰۵/۲۴", readTime: "۴ دقیقه" }
  ],
  testimonials: [
    { quote: "آریا فقط اجرا نمی‌کند؛ مسئله را عمیق می‌فهمد و محصول را بهتر از چیزی که تصور کرده بودیم تحویل می‌دهد.", author: "نیکا رضایی", role: "مدیر محصول، Luma" }
  ]
};
let site = defaultSite;
if (existsSync(siteFile)) {
  try { site = { ...defaultSite, ...JSON.parse(await readFileAsync(siteFile, "utf8")) }; } catch { console.warn("Could not load saved site settings; using defaults."); }
}

const contentTypes = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".xml": "application/xml; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json" };

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'"
  });
  res.end(JSON.stringify(payload));
}

function log(level, event, details = {}) {
  const entry = { timestamp: new Date().toISOString(), level, event, ...details };
  const line = JSON.stringify(entry) + "\n";
  console.log(line.trim());
  if (!isProduction) return;
  mkdirSync(dataDir, { recursive: true });
  appendFile(logsFile, line, () => {});
}

function audit(req, action, details = {}) {
  const entry = { timestamp: new Date().toISOString(), action, requestId: req.requestId, ip: req.socket.remoteAddress, ...details };
  mkdirSync(dataDir, { recursive: true });
  appendFile(auditFile, JSON.stringify(entry) + "\n", () => {});
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 10_000) reject(new Error("body_too_large"));
    });
    req.on("end", () => { try { resolve(JSON.parse(body || "{}")); } catch { reject(new Error("invalid_json")); } });
    req.on("error", reject);
  });
}

function cookies(req) {
  return Object.fromEntries((req.headers.cookie || "").split(";").filter(Boolean).map((part) => {
    const [key, ...value] = part.trim().split("=");
    return [key, decodeURIComponent(value.join("="))];
  }));
}

function isAdmin(req) {
  const token = cookies(req).admin_session;
  const createdAt = token && sessions.get(token);
  return Boolean(createdAt && Date.now() - createdAt < 8 * 60 * 60 * 1000);
}

function saveProfile(nextProfile) {
  profile = { ...defaultProfile, ...nextProfile };
  mkdirSync(dataDir, { recursive: true });
  return new Promise((resolve, reject) => writeFile(profileFile, JSON.stringify(profile, null, 2), reject, resolve));
}

function saveSite(nextSite) {
  site = { ...defaultSite, ...nextSite };
  mkdirSync(dataDir, { recursive: true });
  return new Promise((resolve, reject) => writeFile(siteFile, JSON.stringify(site, null, 2), reject, resolve));
}

async function readMessages() {
  if (!existsSync(messagesFile)) return [];
  const content = await readFileAsync(messagesFile, "utf8");
  return content.split("\n").filter(Boolean).reverse().slice(0, 100).map((line) => JSON.parse(line));
}

async function writeMessages(messages) {
  mkdirSync(dataDir, { recursive: true });
  await new Promise((resolve, reject) => writeFile(messagesFile, messages.map((message) => JSON.stringify(message)).join("\n") + (messages.length ? "\n" : ""), reject, resolve));
}

async function readNdjson(file, limit = 100) {
  if (!existsSync(file)) return [];
  const content = await readFileAsync(file, "utf8");
  return content.split("\n").filter(Boolean).reverse().slice(0, limit).map((line) => JSON.parse(line));
}

async function handle(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  req.requestId = req.headers["x-request-id"] || crypto.randomUUID();
  res.setHeader(requestIdHeader, req.requestId);
  const requestStarted = Date.now();
  const headers = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy": "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self' 'sha256-cXfVi7CtKK3vj9PAQ1oB5SZ6Hs8QCHTdLxH3qvThsDw='; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self'"
  };
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
  res.once("finish", () => log("info", "http.request", { requestId: req.requestId, method: req.method, path: url.pathname, status: res.statusCode, durationMs: Date.now() - requestStarted }));
  if (url.pathname === "/healthz" && req.method === "GET") {
    return sendJson(res, 200, { status: "ok", service: "portfolio", startedAt });
  }
  if (url.pathname === "/readyz" && req.method === "GET") {
    try {
      await new Promise((resolve, reject) => stat(dataDir, (error) => error && error.code !== "ENOENT" ? reject(error) : resolve()));
      return sendJson(res, 200, { status: "ready", service: "portfolio" });
    } catch { return sendJson(res, 503, { status: "not_ready", service: "portfolio" }); }
  }
  if (url.pathname === "/sitemap.xml" && req.method === "GET") {
    const sitemap = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${siteUrl}/</loc></url></urlset>`;
    res.writeHead(200, { ...headers, "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" });
    return res.end(sitemap);
  }
  if (url.pathname === "/robots.txt" && req.method === "GET") {
    const robots = `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
    res.writeHead(200, { ...headers, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" });
    return res.end(robots);
  }
  if (url.pathname === "/api/profile" && req.method === "GET") return sendJson(res, 200, profile);
  if (url.pathname === "/api/site" && req.method === "GET") return sendJson(res, 200, { ...site, profile });
  if (url.pathname === "/api/admin/login" && req.method === "POST") {
    try {
      const body = await readBody(req);
      if (!adminPassword) return sendJson(res, 503, { error: "ورود ادمین هنوز در محیط production تنظیم نشده است." });
      if (String(body.password || "") !== adminPassword) return sendJson(res, 401, { error: "رمز عبور نادرست است." });
      const token = crypto.randomUUID();
      sessions.set(token, Date.now());
      res.setHeader("Set-Cookie", `admin_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${isProduction ? "; Secure" : ""}`);
      return sendJson(res, 200, { message: "ورود موفق بود." });
    } catch { return sendJson(res, 400, { error: "اطلاعات ورود معتبر نیست." }); }
  }
  if (url.pathname === "/api/admin/logout" && req.method === "POST") {
    const token = cookies(req).admin_session;
    if (token) sessions.delete(token);
    res.setHeader("Set-Cookie", "admin_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");
    return sendJson(res, 200, { message: "خروج انجام شد." });
  }
  if (url.pathname === "/api/admin/profile" && req.method === "GET") {
    if (!isAdmin(req)) return sendJson(res, 401, { error: "نیاز به ورود ادمین است." });
    return sendJson(res, 200, profile);
  }
  if (url.pathname === "/api/admin/profile" && req.method === "PUT") {
    if (!isAdmin(req)) return sendJson(res, 401, { error: "نیاز به ورود ادمین است." });
    try {
      const nextProfile = await readBody(req);
      if (typeof nextProfile.bio !== "string" || !Array.isArray(nextProfile.projects) || !Array.isArray(nextProfile.experience)) return sendJson(res, 400, { error: "ساختار پروفایل معتبر نیست." });
      await saveProfile(nextProfile);
      audit(req, "profile.updated");
      return sendJson(res, 200, { message: "پروفایل ذخیره شد.", profile });
    } catch (error) {
      return sendJson(res, error.message === "body_too_large" ? 413 : 400, { error: "اطلاعات پروفایل معتبر نیست." });
    }
  }
  if (url.pathname === "/api/admin/site" && req.method === "GET") {
    if (!isAdmin(req)) return sendJson(res, 401, { error: "نیاز به ورود ادمین است." });
    return sendJson(res, 200, { ...site, profile });
  }
  if (url.pathname === "/api/admin/site" && req.method === "PUT") {
    if (!isAdmin(req)) return sendJson(res, 401, { error: "نیاز به ورود ادمین است." });
    try {
      const nextSite = await readBody(req);
      if (!nextSite.settings || !Array.isArray(nextSite.navigation) || !Array.isArray(nextSite.posts)) return sendJson(res, 400, { error: "ساختار محتوای سایت معتبر نیست." });
      await saveSite(nextSite);
      if (nextSite.profile) await saveProfile(nextSite.profile);
      audit(req, "site.updated", { sections: Object.keys(nextSite) });
      return sendJson(res, 200, { message: "محتوای کامل سایت ذخیره شد.", site: { ...site, profile } });
    } catch (error) {
      return sendJson(res, error.message === "body_too_large" ? 413 : 400, { error: "اطلاعات سایت معتبر نیست." });
    }
  }
  if (url.pathname === "/api/admin/messages" && req.method === "GET") {
    if (!isAdmin(req)) return sendJson(res, 401, { error: "نیاز به ورود ادمین است." });
    try { return sendJson(res, 200, await readMessages()); } catch { return sendJson(res, 500, { error: "خواندن پیام‌ها ممکن نشد." }); }
  }
  if (url.pathname === "/api/admin/stats" && req.method === "GET") {
    if (!isAdmin(req)) return sendJson(res, 401, { error: "نیاز به ورود ادمین است." });
    try {
      const messages = await readMessages();
      const auditEvents = await readNdjson(auditFile, 200);
      return sendJson(res, 200, { messages: { total: messages.length, unread: messages.filter((item) => item.status !== "read").length }, audit: auditEvents.slice(0, 20), uptimeSeconds: Math.round(process.uptime()) });
    } catch (error) { log("error", "admin.stats_failed", { requestId: req.requestId, error: error.message }); return sendJson(res, 500, { error: "خواندن آمار ممکن نشد." }); }
  }
  if (url.pathname === "/api/admin/export" && req.method === "GET") {
    if (!isAdmin(req)) return sendJson(res, 401, { error: "نیاز به ورود ادمین است." });
    try {
      audit(req, "backup.exported");
      return sendJson(res, 200, { exportedAt: new Date().toISOString(), profile, site, messages: await readMessages() });
    } catch { return sendJson(res, 500, { error: "خروجی‌گیری ممکن نشد." }); }
  }
  if (url.pathname.startsWith("/api/admin/messages/") && req.method === "PATCH") {
    if (!isAdmin(req)) return sendJson(res, 401, { error: "نیاز به ورود ادمین است." });
    const messageIndex = Number(url.pathname.split("/").pop());
    try {
      const messages = await readMessages();
      if (!Number.isInteger(messageIndex) || messageIndex < 0 || messageIndex >= messages.length) return sendJson(res, 404, { error: "پیام پیدا نشد." });
      const body = await readBody(req);
      if (!["read", "archived"].includes(body.status)) return sendJson(res, 400, { error: "وضعیت پیام معتبر نیست." });
      messages[messageIndex].status = body.status;
      await writeMessages(messages.reverse());
      audit(req, "message.status_updated", { status: body.status });
      return sendJson(res, 200, { message: "وضعیت پیام به‌روزرسانی شد." });
    } catch { return sendJson(res, 400, { error: "به‌روزرسانی پیام ممکن نشد." }); }
  }
  if (url.pathname === "/api/contact" && req.method === "POST") {
    try {
      const client = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown";
      const now = Date.now();
      const recent = (recentRequests.get(client) || []).filter((time) => now - time < requestWindowMs);
      if (recent.length >= maxMessagesPerWindow) return sendJson(res, 429, { error: "تعداد درخواست‌ها زیاد است. لطفاً کمی بعد دوباره تلاش کنید." });
      recentRequests.set(client, [...recent, now]);
      const body = await readBody(req);
      const name = String(body.name || "").trim();
      const email = String(body.email || "").trim();
      const message = String(body.message || "").trim();
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!name || !emailPattern.test(email) || !message || name.length > 120 || email.length > 254 || message.length > 4_000) {
        return sendJson(res, 400, { error: "لطفاً نام، ایمیل معتبر و پیام خود را وارد کنید." });
      }
      mkdirSync(dataDir, { recursive: true });
      await new Promise((resolve, reject) => appendFile(messagesFile, JSON.stringify({ name, email, message, createdAt: new Date().toISOString() }) + "\n", reject, resolve));
      log("info", "contact.created", { requestId: req.requestId });
      return sendJson(res, 201, { message: "پیام شما با موفقیت ارسال شد." });
    } catch (error) {
      if (error.message === "body_too_large") return sendJson(res, 413, { error: "حجم اطلاعات ارسالی زیاد است." });
      if (error.message === "invalid_json") return sendJson(res, 400, { error: "اطلاعات ارسالی معتبر نیست." });
      return sendJson(res, 500, { error: "ارسال پیام ممکن نشد. دوباره تلاش کنید." });
    }
  }
  if (!["GET", "HEAD"].includes(req.method)) return sendJson(res, 405, { error: "Method not allowed" });
  const requested = url.pathname === "/" ? "/index.html" : url.pathname;
  const filePath = normalize(join(publicDir, requested));
  if (relative(publicDir, filePath).startsWith("..") || !existsSync(filePath)) {
    const notFound = await new Promise((resolve) => readFile(join(publicDir, "404.html"), "utf8", (_, content) => resolve(content)));
    res.writeHead(404, { ...headers, "Content-Type": "text/html; charset=utf-8" });
    return res.end(notFound || "Not found");
  }
  readFile(filePath, (error, content) => {
    if (error) return sendJson(res, 500, { error: "Could not read file" });
    const cacheControl = extname(filePath) === ".html" ? "no-cache" : "public, max-age=86400";
    res.writeHead(200, { ...headers, "Content-Type": contentTypes[extname(filePath)] || "application/octet-stream", "Cache-Control": cacheControl });
    res.end(req.method === "HEAD" ? undefined : content);
  });
}

const server = createServer(handle);
server.keepAliveTimeout = 5_000;
server.headersTimeout = 10_000;
server.listen(port, host, () => console.log(`Portfolio running on ${host}:${port}`));

function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  clearInterval(cleanupTimer);
  server.close((error) => {
    if (error) {
      console.error("Graceful shutdown failed", error);
      process.exitCode = 1;
    }
    process.exit();
  });
}

process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));
