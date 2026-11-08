import { createServer } from "node:http";
import crypto from "node:crypto";
import { existsSync, mkdirSync, readFile, appendFile, stat } from "node:fs";
import { extname, join, normalize, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { chmod as chmodAsync, readFile as readFileAsync, rename as renameAsync, unlink as unlinkAsync, writeFile as writeFileAsync } from "node:fs/promises";

const root = fileURLToPath(new URL(".", import.meta.url));
const publicDir = join(root, "public");
const dataDir = join(root, "data");
const messagesFile = join(dataDir, "messages.ndjson");
const profileFile = join(dataDir, "profile.json");
const siteFile = join(dataDir, "site.json");
const logsFile = join(dataDir, "application.ndjson");
const auditFile = join(dataDir, "audit.ndjson");
const sessionsFile = join(dataDir, "sessions.json");
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || "0.0.0.0";
const siteUrl = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const startedAt = new Date().toISOString();
const isProduction = process.env.NODE_ENV === "production";
const trustProxy = process.env.TRUST_PROXY === "true";
const adminPassword = process.env.ADMIN_PASSWORD || (isProduction ? "" : "change-me-now");
const sessions = new Map();
if (existsSync(sessionsFile)) {
  try {
    const savedSessions = JSON.parse(await readFileAsync(sessionsFile, "utf8"));
    if (Array.isArray(savedSessions)) {
      for (const [token, createdAt] of savedSessions) {
        if (/^[0-9a-f-]{36}$/i.test(token) && Number.isFinite(createdAt)) sessions.set(token, createdAt);
      }
    }
  } catch {
    console.warn("Could not load saved admin sessions; starting with no active sessions.");
  }
}
const requestIdHeader = "X-Request-ID";
const recentRequests = new Map();
const loginAttempts = new Map();
const writeQueues = new Map();
const metrics = { requests: 0, errors: 0 };
const requestWindowMs = 60_000;
const maxMessagesPerWindow = 5;
const maxLoginAttempts = 10;
const cleanupTimer = setInterval(() => {
  const cutoff = Date.now() - requestWindowMs;
  for (const [client, timestamps] of recentRequests) {
    const active = timestamps.filter((time) => time > cutoff);
    if (active.length) recentRequests.set(client, active);
    else recentRequests.delete(client);
  }
  for (const [client, timestamps] of loginAttempts) {
    const active = timestamps.filter((time) => time > cutoff);
    if (active.length) loginAttempts.set(client, active);
    else loginAttempts.delete(client);
  }
  const sessionCutoff = Date.now() - 8 * 60 * 60 * 1000;
  let sessionsChanged = false;
  for (const [token, createdAt] of sessions) {
    if (createdAt <= sessionCutoff) {
      sessions.delete(token);
      sessionsChanged = true;
    }
  }
  if (sessionsChanged) persistSessions().catch((error) => console.error("Could not persist session cleanup", error));
}, requestWindowMs);
cleanupTimer.unref();

const defaultProfile = {
  "name": "آریا نادری",
  "role": "توسعه‌دهنده وب و طراح محصول",
  "location": "تهران، ایران · آماده همکاری دورکاری",
  "availability": "پروفایل نمونه — آماده نمایش و شخصی‌سازی",
  "bio": "من یک توسعه‌دهنده وب و طراح محصول هستم که به ساخت تجربه‌های دیجیتال ساده، سریع و کاربردی علاقه دارم. از شناخت مسئله و طراحی رابط تا پیاده‌سازی فرانت‌اند و بک‌اند، تلاش می‌کنم هر ایده را به محصولی قابل استفاده و قابل اعتماد تبدیل کنم. این رزومه یک محتوای نمایشی است و اطلاعات آن برای نمونه‌سازی نوشته شده است.",
  "stats": [
    {
      "value": "۵+",
      "label": "سال تجربه نمونه"
    },
    {
      "value": "۱۸",
      "label": "پروژه نمایشی"
    },
    {
      "value": "۶",
      "label": "تیم همکار"
    }
  ],
  "skills": [
    "JavaScript",
    "TypeScript",
    "React",
    "Next.js",
    "Node.js",
    "HTML & CSS",
    "REST API",
    "UI/UX Design"
  ],
  "projects": [
    {
      "title": "فروشگاه آنلاین نُوا",
      "type": "تجارت الکترونیک · ۲۰۲۵",
      "description": "طراحی و پیاده‌سازی فروشگاه اینترنتی نمونه با جست‌وجوی محصولات، سبد خرید و فرایند ثبت سفارش ساده.",
      "tag": "Full-stack",
      "accent": "violet"
    },
    {
      "title": "داشبورد دیدار",
      "type": "مدیریت و تحلیل داده · ۲۰۲۴",
      "description": "ساخت داشبورد مدیریتی واکنش‌گرا برای مشاهده شاخص‌ها، گزارش‌ها و وضعیت فعالیت‌های یک تیم فرضی.",
      "tag": "Frontend",
      "accent": "cyan"
    },
    {
      "title": "سامانه رزروینو",
      "type": "رزرو آنلاین · ۲۰۲۳",
      "description": "طراحی تجربه رزرو خدمات با تقویم تعاملی، فرم‌های ساده و پنل مدیریت زمان‌بندی.",
      "tag": "Product design",
      "accent": "peach"
    }
  ],
  "experience": [
    {
      "period": "۱۴۰۳ — اکنون",
      "company": "استودیو سپهر (نمونه)",
      "role": "توسعه‌دهنده ارشد وب",
      "description": "توسعه رابط‌های واکنش‌گرا، طراحی API و همکاری با تیم طراحی برای بهبود تجربه محصولات دیجیتال."
    },
    {
      "period": "۱۴۰۱ — ۱۴۰۳",
      "company": "راهکار داده‌نگار (نمونه)",
      "role": "توسعه‌دهنده فرانت‌اند",
      "description": "پیاده‌سازی کامپوننت‌های قابل استفاده مجدد، اتصال به سرویس‌های بک‌اند و بهینه‌سازی عملکرد صفحات."
    },
    {
      "period": "۱۳۹۹ — ۱۴۰۱",
      "company": "پروژه‌های مستقل (نمونه)",
      "role": "طراح رابط کاربری و توسعه‌دهنده",
      "description": "طراحی و ساخت وب‌سایت‌های معرفی، صفحات فرود و نمونه‌های اولیه برای کسب‌وکارهای فرضی."
    }
  ],
  "socials": [
    {
      "label": "LinkedIn",
      "href": "#"
    },
    {
      "label": "GitHub",
      "href": "#"
    },
    {
      "label": "Dribbble",
      "href": "#"
    }
  ]
};
let profile = defaultProfile;
if (existsSync(profileFile)) {
  try { profile = { ...defaultProfile, ...JSON.parse(await readFileAsync(profileFile, "utf8")) }; } catch { console.warn("Could not load saved profile; using defaults."); }
}
const defaultSite = {
  "settings": {
    "siteName": "آریا نادری",
    "tagline": "از ایده تا تجربه‌ای ساده و ماندگار.",
    "description": "نمونه نمایشی رزومه و پورتفولیوی آریا نادری؛ توسعه‌دهنده وب و طراح محصول. تمام اطلاعات این وب‌سایت ساختگی و قابل ویرایش هستند.",
    "accent": "#c5b7ff",
    "defaultTheme": "dark",
    "showAvailability": true
  },
  "navigation": [
    {
      "label": "خانه",
      "href": "/"
    },
    {
      "label": "پروژه‌ها",
      "href": "/work.html"
    },
    {
      "label": "درباره من",
      "href": "/about.html"
    },
    {
      "label": "یادداشت‌ها",
      "href": "/journal.html"
    },
    {
      "label": "ارتباط",
      "href": "/contact.html"
    }
  ],
  "services": [
    "طراحی و توسعه وب‌سایت واکنش‌گرا",
    "پیاده‌سازی رابط کاربری با React و Next.js",
    "طراحی تجربه کاربری و نمونه اولیه محصول",
    "توسعه API و اتصال سرویس‌ها"
  ],
  "posts": [
    {
      "slug": "designing-for-clarity",
      "title": "چطور یک رابط کاربری ساده و قابل فهم بسازیم؟",
      "excerpt": "چند اصل کاربردی برای کاهش پیچیدگی و کمک به کاربران در رسیدن به هدفشان.",
      "content": "یک رابط خوب قرار نیست همه قابلیت‌ها را هم‌زمان نمایش دهد؛ باید مسیر اصلی کاربر را روشن کند. ابتدا مسئله را دقیق تعریف کنید، سپس اطلاعات را اولویت‌بندی کنید و در هر صفحه فقط اقدام‌های مرتبط را برجسته نگه دارید. استفاده از واژه‌های آشنا، بازخورد روشن و الگوهای یکسان باعث می‌شود کاربر با اطمینان بیشتری از محصول استفاده کند.",
      "date": "۱۴۰۴/۰۸/۲۱",
      "readTime": "۴ دقیقه"
    },
    {
      "slug": "building-responsive-websites",
      "title": "چرا طراحی واکنش‌گرا فقط کوچک کردن صفحه نیست؟",
      "excerpt": "نگاهی کوتاه به چیدمان، اولویت محتوا و تجربه کاربری در اندازه‌های مختلف نمایشگر.",
      "content": "طراحی واکنش‌گرا یعنی محتوا و تعامل‌ها در هر اندازه نمایشگر منطقی باقی بمانند. گاهی لازم است ترتیب بخش‌ها تغییر کند، فاصله‌ها بازتنظیم شوند یا یک الگوی تعاملی ساده‌تر انتخاب شود. بهتر است تصمیم‌ها را بر اساس نیاز محتوا و رفتار واقعی کاربر بگیریم، نه صرفاً بر اساس چند عرض ثابت.",
      "date": "۱۴۰۴/۰۶/۱۲",
      "readTime": "۵ دقیقه"
    }
  ],
  "testimonials": [
    {
      "quote": "همکاری در این پروژه نمونه نشان داد که توجه به جزئیات و ارتباط شفاف چقدر می‌تواند روند ساخت محصول را بهتر کند.",
      "author": "نگار محمدی (نمونه)",
      "role": "مدیر محصول، پروژه دیدار"
    }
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
    let settled = false;
    const declaredLength = Number(req.headers["content-length"]);
    if (Number.isFinite(declaredLength) && declaredLength > 10_000) {
      settled = true;
      req.resume();
      reject(new Error("body_too_large"));
      return;
    }
    req.on("data", (chunk) => {
      if (settled) return;
      body += chunk;
      if (body.length > 10_000) {
        settled = true;
        reject(new Error("body_too_large"));
        req.resume();
      }
    });
    req.on("end", () => {
      if (settled) return;
      settled = true;
      try { resolve(JSON.parse(body || "{}")); } catch { reject(new Error("invalid_json")); }
    });
    req.on("error", (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
  });
}

function isSafeHref(value) {
  return typeof value === "string" && (value === "#" || value.startsWith("/") || /^https?:\/\//i.test(value) || /^mailto:/i.test(value));
}

function escapeXml(value) {
  return String(value).replace(/[<>&'"]/g, (character) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    '"': "&quot;"
  })[character]);
}

function secureStringEqual(left, right) {
  const leftBuffer = Buffer.from(String(left));
  const rightBuffer = Buffer.from(String(right));
  if (leftBuffer.length !== rightBuffer.length) return false;
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function clientAddress(req) {
  if (trustProxy && req.headers["x-forwarded-for"]) return String(req.headers["x-forwarded-for"]).split(",")[0].trim();
  return req.socket.remoteAddress || "unknown";
}

function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function jsonRequestAllowed(req) {
  return String(req.headers["content-type"] || "").toLowerCase().split(";")[0].trim() === "application/json";
}

function requestId(req) {
  const candidate = String(req.headers["x-request-id"] || "");
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(candidate)
    ? candidate
    : crypto.randomUUID();
}

function isStringArray(value, maxItems = 50, maxLength = 500) {
  return Array.isArray(value) && value.length <= maxItems && value.every((item) => typeof item === "string" && item.trim() && item.length <= maxLength);
}

function validProfile(value) {
  return value && typeof value === "object"
    && ["name", "role", "location", "availability", "bio"].every((key) => typeof value[key] === "string" && value[key].length <= 2_000)
    && isStringArray(value.skills, 30, 100)
    && Array.isArray(value.stats) && value.stats.length <= 20 && value.stats.every((item) => item && typeof item.value === "string" && typeof item.label === "string")
    && Array.isArray(value.projects) && value.projects.length <= 50 && value.projects.every((item) => item && ["title", "type", "description", "tag", "accent"].every((key) => typeof item[key] === "string" && item[key].length <= 500))
    && Array.isArray(value.experience) && value.experience.length <= 50 && value.experience.every((item) => item && ["period", "company", "role", "description"].every((key) => typeof item[key] === "string" && item[key].length <= 500))
    && Array.isArray(value.socials) && value.socials.length <= 20 && value.socials.every((item) => item && typeof item.label === "string" && isSafeHref(item.href));
}

function validSite(value) {
  return value && typeof value === "object"
    && value.settings && typeof value.settings === "object"
    && ["siteName", "tagline", "description", "defaultTheme"].every((key) => typeof value.settings[key] === "string" && value.settings[key].length <= 500)
    && typeof value.settings.accent === "string" && /^#[0-9a-f]{6}$/i.test(value.settings.accent)
    && ["dark", "light"].includes(value.settings.defaultTheme)
    && typeof value.settings.showAvailability === "boolean"
    && Array.isArray(value.navigation) && value.navigation.length <= 20 && value.navigation.every((item) => item && typeof item.label === "string" && isSafeHref(item.href))
    && isStringArray(value.services, 30, 300)
    && Array.isArray(value.posts) && value.posts.length <= 100 && value.posts.every((item) => item && ["slug", "title", "excerpt", "content", "date", "readTime"].every((key) => typeof item[key] === "string" && item[key].length <= 10_000) && /^[a-z0-9-]+$/i.test(item.slug));
}

function atomicWrite(file, content) {
  const previous = writeQueues.get(file) || Promise.resolve();
  const next = previous.catch(() => {}).then(async () => {
    const temporaryFile = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
    try {
      await writeFileAsync(temporaryFile, content, "utf8");
      await renameAsync(temporaryFile, file);
    } catch (error) {
      await unlinkAsync(temporaryFile).catch(() => {});
      throw error;
    }
  });
  writeQueues.set(file, next);
  return next.finally(() => {
    if (writeQueues.get(file) === next) writeQueues.delete(file);
  });
}

function cookies(req) {
  const parsed = {};
  for (const part of (req.headers.cookie || "").split(";").filter(Boolean)) {
    const [key, ...value] = part.trim().split("=");
    if (!key) continue;
    try {
      parsed[key] = decodeURIComponent(value.join("="));
    } catch {
      parsed[key] = "";
    }
  }
  return parsed;
}

function isAdmin(req) {
  const token = cookies(req).admin_session;
  const createdAt = token && sessions.get(token);
  return Boolean(createdAt && Date.now() - createdAt < 8 * 60 * 60 * 1000);
}

function saveProfile(nextProfile) {
  profile = { ...defaultProfile, ...nextProfile };
  mkdirSync(dataDir, { recursive: true });
  return atomicWrite(profileFile, JSON.stringify(profile, null, 2));
}

function saveSite(nextSite) {
  site = { ...defaultSite, ...nextSite };
  mkdirSync(dataDir, { recursive: true });
  return atomicWrite(siteFile, JSON.stringify(site, null, 2));
}

function persistSessions() {
  mkdirSync(dataDir, { recursive: true });
  return atomicWrite(sessionsFile, JSON.stringify([...sessions.entries()], null, 2)).then(() => chmodAsync(sessionsFile, 0o600));
}

async function readMessages() {
  if (!existsSync(messagesFile)) return [];
  const content = await readFileAsync(messagesFile, "utf8");
  return content.split("\n").filter(Boolean).reverse().slice(0, 100).map((line) => JSON.parse(line));
}

async function writeMessages(messages) {
  mkdirSync(dataDir, { recursive: true });
  await atomicWrite(messagesFile, messages.map((message) => JSON.stringify(message)).join("\n") + (messages.length ? "\n" : ""));
}

async function readNdjson(file, limit = 100) {
  if (!existsSync(file)) return [];
  const content = await readFileAsync(file, "utf8");
  return content.split("\n").filter(Boolean).reverse().slice(0, limit).map((line) => JSON.parse(line));
}

async function handle(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  req.requestId = requestId(req);
  res.setHeader(requestIdHeader, req.requestId);
  const requestStarted = Date.now();
  metrics.requests += 1;
  const headers = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy": "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self' 'sha256-cXfVi7CtKK3vj9PAQ1oB5SZ6Hs8QCHTdLxH3qvThsDw='; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self'"
  };
  if (isProduction) headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
  headers["Cross-Origin-Opener-Policy"] = "same-origin";
  headers["Cross-Origin-Resource-Policy"] = "same-origin";
  headers["X-Permitted-Cross-Domain-Policies"] = "none";
  headers["Origin-Agent-Cluster"] = "?1";
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
  res.once("finish", () => {
    if (res.statusCode >= 500) metrics.errors += 1;
    log("info", "http.request", { requestId: req.requestId, method: req.method, path: url.pathname, status: res.statusCode, durationMs: Date.now() - requestStarted });
  });
  if (url.pathname === "/healthz" && req.method === "GET") {
    return sendJson(res, 200, { status: "ok", service: "portfolio", startedAt });
  }
  if (url.pathname === "/readyz" && req.method === "GET") {
    try {
      mkdirSync(dataDir, { recursive: true });
      await new Promise((resolve, reject) => stat(dataDir, (error) => error ? reject(error) : resolve()));
      if (!profile || !site) throw new Error("configuration_unavailable");
      return sendJson(res, 200, { status: "ready", service: "portfolio", checks: { storage: "ok", configuration: "ok" } });
    } catch (error) {
      log("error", "readiness.failed", { requestId: req.requestId, error: error.message });
      return sendJson(res, 503, { status: "not_ready", service: "portfolio", checks: { storage: "failed", configuration: "failed" } });
    }
  }
  if (url.pathname === "/metrics" && req.method === "GET") {
    if (!isAdmin(req)) return sendJson(res, 401, { error: "نیاز به ورود ادمین است." });
    return sendJson(res, 200, { uptimeSeconds: Math.round(process.uptime()), requests: metrics.requests, errors: metrics.errors });
  }
  if (url.pathname === "/sitemap.xml" && req.method === "GET") {
    const sitemapPaths = ["/", "/work.html", "/about.html", "/journal.html", "/contact.html", "/privacy.html", "/terms.html", ...site.posts.map((post) => `/post.html?slug=${encodeURIComponent(post.slug)}`)];
    const sitemap = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemapPaths.map((path) => `<url><loc>${escapeXml(`${siteUrl}${path}`)}</loc></url>`).join("")}</urlset>`;
    res.writeHead(200, { ...headers, "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" });
    return res.end(sitemap);
  }
  if (url.pathname === "/robots.txt" && req.method === "GET") {
    const robots = `User-agent: *\nAllow: /\nDisallow: /admin.html\nDisallow: /api/\nDisallow: /metrics\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
    res.writeHead(200, { ...headers, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" });
    return res.end(robots);
  }
  if (url.pathname === "/api/profile" && req.method === "GET") return sendJson(res, 200, profile);
  if (url.pathname === "/api/site" && req.method === "GET") return sendJson(res, 200, { ...site, profile });
  if (url.pathname === "/api/admin/login" && req.method === "POST") {
    if (!jsonRequestAllowed(req)) return sendJson(res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return sendJson(res, 403, { error: "مبدأ درخواست معتبر نیست." });
    try {
      const client = clientAddress(req);
      const now = Date.now();
      const attempts = (loginAttempts.get(client) || []).filter((time) => now - time < requestWindowMs);
      if (attempts.length >= maxLoginAttempts) return sendJson(res, 429, { error: "تلاش‌های ورود بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید." });
      const body = await readBody(req);
      if (!adminPassword) return sendJson(res, 503, { error: "ورود ادمین هنوز در محیط production تنظیم نشده است." });
      if (!secureStringEqual(body.password || "", adminPassword)) {
        loginAttempts.set(client, [...attempts, now]);
        return sendJson(res, 401, { error: "رمز عبور نادرست است." });
      }
      loginAttempts.delete(client);
      const token = crypto.randomUUID();
      sessions.set(token, Date.now());
      try {
        await persistSessions();
      } catch (error) {
        sessions.delete(token);
        log("error", "session.persist_failed", { requestId: req.requestId, error: error.message });
        return sendJson(res, 503, { error: "ورود موقتاً ممکن نیست. دوباره تلاش کنید." });
      }
      res.setHeader("Set-Cookie", `admin_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${isProduction ? "; Secure" : ""}`);
      return sendJson(res, 200, { message: "ورود موفق بود." });
    } catch (error) { return sendJson(res, error.message === "body_too_large" ? 413 : 400, { error: "اطلاعات ورود معتبر نیست." }); }
  }
  if (url.pathname === "/api/admin/logout" && req.method === "POST") {
    if (!originAllowed(req)) return sendJson(res, 403, { error: "مبدأ درخواست معتبر نیست." });
    const token = cookies(req).admin_session;
    if (token) sessions.delete(token);
    if (token) {
      try {
        await persistSessions();
      } catch (error) {
        log("error", "session.logout_persist_failed", { requestId: req.requestId, error: error.message });
        return sendJson(res, 503, { error: "خروج موقتاً ممکن نیست. دوباره تلاش کنید." });
      }
    }
    res.setHeader("Set-Cookie", `admin_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${isProduction ? "; Secure" : ""}`);
    return sendJson(res, 200, { message: "خروج انجام شد." });
  }
  if (url.pathname === "/api/admin/profile" && req.method === "GET") {
    if (!isAdmin(req)) return sendJson(res, 401, { error: "نیاز به ورود ادمین است." });
    return sendJson(res, 200, profile);
  }
  if (url.pathname === "/api/admin/profile" && req.method === "PUT") {
    if (!jsonRequestAllowed(req)) return sendJson(res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return sendJson(res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!isAdmin(req)) return sendJson(res, 401, { error: "نیاز به ورود ادمین است." });
    try {
      const nextProfile = await readBody(req);
      if (!validProfile(nextProfile)) return sendJson(res, 400, { error: "ساختار پروفایل معتبر نیست." });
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
    if (!jsonRequestAllowed(req)) return sendJson(res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return sendJson(res, 403, { error: "مبدأ درخواست معتبر نیست." });
    if (!isAdmin(req)) return sendJson(res, 401, { error: "نیاز به ورود ادمین است." });
    try {
      const nextSite = await readBody(req);
      if (!validSite(nextSite) || (nextSite.profile && !validProfile(nextSite.profile))) return sendJson(res, 400, { error: "ساختار محتوای سایت معتبر نیست." });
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
    if (!jsonRequestAllowed(req)) return sendJson(res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return sendJson(res, 403, { error: "مبدأ درخواست معتبر نیست." });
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
    } catch (error) { return sendJson(res, error.message === "body_too_large" ? 413 : 400, { error: "به‌روزرسانی پیام ممکن نشد." }); }
  }
  if (url.pathname === "/api/contact" && req.method === "POST") {
    if (!jsonRequestAllowed(req)) return sendJson(res, 415, { error: "نوع محتوای درخواست باید JSON باشد." });
    if (!originAllowed(req)) return sendJson(res, 403, { error: "مبدأ درخواست معتبر نیست." });
    try {
      const client = clientAddress(req);
      const now = Date.now();
      const recent = (recentRequests.get(client) || []).filter((time) => now - time < requestWindowMs);
      if (recent.length >= maxMessagesPerWindow) return sendJson(res, 429, { error: "تعداد درخواست‌ها زیاد است. لطفاً کمی بعد دوباره تلاش کنید." });
      recentRequests.set(client, [...recent, now]);
      const body = await readBody(req);
      if (String(body.website || "").trim()) return sendJson(res, 400, { error: "درخواست معتبر نیست." });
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
  if (url.pathname.startsWith("/api/")) return sendJson(res, 404, { error: "مسیر API پیدا نشد." });
  const requested = url.pathname === "/" ? "/index.html" : url.pathname;
  const filePath = normalize(join(publicDir, requested));
  if (relative(publicDir, filePath).startsWith("..") || !existsSync(filePath)) {
    const notFound = await new Promise((resolve) => readFile(join(publicDir, "404.html"), "utf8", (_, content) => resolve(content)));
    res.writeHead(404, { ...headers, "Content-Type": "text/html; charset=utf-8" });
    return res.end(notFound || "Not found");
  }
  readFile(filePath, (error, content) => {
    if (error) return sendJson(res, 500, { error: "Could not read file" });
    const cacheControl = url.pathname.startsWith("/admin") ? "no-store" : extname(filePath) === ".html" ? "no-cache" : "public, max-age=86400";
    res.writeHead(200, { ...headers, "Content-Type": contentTypes[extname(filePath)] || "application/octet-stream", "Cache-Control": cacheControl });
    res.end(req.method === "HEAD" ? undefined : content);
  });
}

const server = createServer((req, res) => {
  handle(req, res).catch((error) => {
    log("error", "request.unhandled_error", { error: error.message });
    if (!res.headersSent) sendJson(res, 500, { error: "خطای داخلی سرور." });
    else res.destroy();
  });
});
server.keepAliveTimeout = 5_000;
server.headersTimeout = 10_000;
server.requestTimeout = 15_000;
server.maxRequestsPerSocket = 100;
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
