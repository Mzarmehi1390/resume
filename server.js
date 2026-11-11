import { createServer } from "node:http";
import crypto from "node:crypto";
import { accessSync, constants, existsSync, mkdirSync, readFile, stat } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { validProfile, validSite } from "./src/domain/validation.js";
import { can, isStaff } from "./src/domain/roles.js";
import { createFileMessageRepository } from "./src/infrastructure/persistence/file-message-repository.js";
import { createFileContentRepository } from "./src/infrastructure/persistence/file-content-repository.js";
import { createFileUserRepository } from "./src/infrastructure/persistence/file-user-repository.js";
import { createFileNotificationRepository } from "./src/infrastructure/persistence/file-notification-repository.js";
import { createFileUploadStore } from "./src/infrastructure/storage/file-upload-store.js";
import { createFileContentBackupManager } from "./src/infrastructure/persistence/file-content-backup.js";
import { createFileMessageBackupManager } from "./src/infrastructure/persistence/file-message-backup.js";
import { createFileSessionStore } from "./src/infrastructure/security/file-session-store.js";
import { hashPassword, passwordHashNeedsRehash, verifyPassword } from "./src/infrastructure/security/passwords.js";
import { createFileAuditLog } from "./src/infrastructure/logging/file-audit-log.js";
import { createFileJsonLog } from "./src/infrastructure/logging/file-json-log.js";
import { defaultProfile, defaultSite } from "./src/config/default-content.js";
import { createServerConfig } from "./src/config/server-config.js";
import {
  sendJson, readBody, escapeXml, clientAddress,
  originAllowed, jsonRequestAllowed, requestId, cookies, readBinaryBody
} from "./src/http/http-utils.js";
import { handleAdminMessageRoutes } from "./src/http/routes/admin-message-routes.js";
import { handleAdminContentRoutes } from "./src/http/routes/admin-content-routes.js";
import { handleAdminAuthRoute } from "./src/http/routes/admin-auth-routes.js";
import { handleAdminUserRoutes } from "./src/http/routes/admin-user-routes.js";
import { handleAuthRoutes } from "./src/http/routes/auth-routes.js";
import { handleNotificationRoutes } from "./src/http/routes/notification-routes.js";
import { handleUploadRoutes } from "./src/http/routes/upload-routes.js";
import { handleContactRoute } from "./src/http/routes/contact-routes.js";
import { configureHttpServer, createGracefulShutdown } from "./src/http/server-lifecycle.js";
import { handleStaticFile } from "./src/http/static-file-handler.js";
import { createSecurityHeaders } from "./src/http/security-headers.js";
import { beginRequestContext } from "./src/http/request-context.js";
import { handlePublicMetadataRoute } from "./src/http/routes/public-metadata-routes.js";
import { handleSystemRoute } from "./src/http/routes/system-routes.js";
import { handlePublicContentRoute } from "./src/http/routes/public-content-routes.js";
import { handlePublicSearchRoute } from "./src/http/routes/public-search-routes.js";
import { handlePublicPageRoute } from "./src/http/routes/public-page-routes.js";
import { handlePublicModuleRoute, handleThemeRoute } from "./src/http/routes/public-module-routes.js";
import { createHttpHandler } from "./src/http/create-http-handler.js";
import { handleRequestError } from "./src/http/request-error-handler.js";
import { createContentService } from "./src/application/content-service.js";
import { createMessageService } from "./src/application/message-service.js";
import { createAuthService } from "./src/application/auth-service.js";
import { createUserService } from "./src/application/user-service.js";
import { createNotificationService } from "./src/application/notification-service.js";
import { createSearchService } from "./src/application/search-service.js";
import { createRateLimitService } from "./src/application/rate-limit-service.js";
import { createResendEmailService } from "./src/infrastructure/notifications/resend-email-service.js";
import { appendFile as appendFileAsync, chmod as chmodAsync, readFile as readFileAsync, rename as renameAsync, stat as statFileAsync, unlink as unlinkAsync, writeFile as writeFileAsync } from "node:fs/promises";

const root = fileURLToPath(new URL(".", import.meta.url));
const config = createServerConfig(process.env, root);
const publicDir = join(root, "public");
const dataDir = config.dataDir;
const messagesFile = join(dataDir, "messages.ndjson");
const messageRepository = createFileMessageRepository({ filePath: messagesFile });
const profileFile = join(dataDir, "profile.json");
const siteFile = join(dataDir, "site.json");
const logsFile = join(dataDir, "application.ndjson");
const auditFile = join(dataDir, "audit.ndjson");
const sessionsFile = join(dataDir, "sessions.json");
const usersFile = join(dataDir, "users.json");
const notificationsFile = join(dataDir, "notifications.json");
const {
  port, host, siteUrl, isProduction, trustProxy, trustedProxyHops, trustedProxyAddresses,
  adminPassword, adminEmail, adminName, allowRegistration, logLevel, messageRetentionDays,
  emailApiKey, emailFrom, contactNotificationEmail
} = config;
const startedAt = new Date().toISOString();
const sessions = new Map();
const requestIdHeader = "X-Request-ID";
const sessionCookieName = isProduction ? "__Host-admin_session" : "admin_session";

const writeQueues = new Map();
const metrics = { requests: 0, errors: 0 };
const requestWindowMs = 60_000;
const maxMessagesPerWindow = 5;
const maxLoginAttempts = 10;
const maxAdminSessions = 10;
const contactRateLimiter = createRateLimitService({ windowMs: requestWindowMs });
const loginRateLimiter = createRateLimitService({ windowMs: requestWindowMs });
const registerRateLimiter = createRateLimitService({ windowMs: 10 * 60_000 });
const maxRegistrations = 3;


const contentRepository = createFileContentRepository({
  stateFile: join(dataDir, "content-state.json"),
  profileFile,
  siteFile,
  defaultProfile,
  defaultSite
});
const initialContent = await contentRepository.load();
const contentBackupManager = createFileContentBackupManager({ directory: join(dataDir, "backups"), contentRepository });
const messageBackupManager = createFileMessageBackupManager({ directory: join(dataDir, "message-backups"), messageRepository });
const messageService = createMessageService({ repository: messageRepository, backupManager: messageBackupManager });
const contactEmailService = createResendEmailService({
  apiKey: emailApiKey,
  from: emailFrom,
  to: contactNotificationEmail
});
const contentService = createContentService({ repository: contentRepository, initialContent });

async function pruneOldMessages() {
  if (!messageRetentionDays) return;
  try {
    const cutoff = new Date(Date.now() - messageRetentionDays * 24 * 60 * 60 * 1000).toISOString();
    const removed = await messageService.pruneOlderThan(cutoff);
    if (removed > 0) log("info", "messages.retention_pruned", { removed, cutoff, retentionDays: messageRetentionDays });
  } catch (error) {
    log("error", "messages.retention_failed", { error: error.message });
  }
}
await pruneOldMessages();
const retentionTimer = setInterval(pruneOldMessages, 24 * 60 * 60 * 1000);
retentionTimer.unref();
const searchService = createSearchService({
  getProfile: contentService.getProfile,
  getSite: contentService.getSite
});
const contentTypes = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".xml": "application/xml; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json" };

const LOG_LEVEL_WEIGHT = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };

function log(level, event, details = {}) {
  if ((LOG_LEVEL_WEIGHT[level] ?? LOG_LEVEL_WEIGHT.info) < LOG_LEVEL_WEIGHT[logLevel]) return;
  const entry = { timestamp: new Date().toISOString(), level, event, ...details };
  console.log(JSON.stringify(entry));
  if (!isProduction) return;
  applicationLog.write(level, event, entry).catch(() => {});
}

const applicationLog = createFileJsonLog({
  filePath: logsFile,
  mkdir: () => mkdirSync(dataDir, { recursive: true }),
  appendFile: appendFileAsync,
  statFile: statFileAsync,
  renameFile: renameAsync,
  removeFile: unlinkAsync,
  maxBytes: 5 * 1024 * 1024,
  maxBackups: 3,
  onError: (error) => console.error(JSON.stringify({ level: "error", event: "log.write_failed", error: error.message }))
});

const auditLog = createFileAuditLog({
  filePath: auditFile,
  mkdir: () => mkdirSync(dataDir, { recursive: true }),
  appendFile: appendFileAsync,
  statFile: statFileAsync,
  renameFile: renameAsync,
  removeFile: unlinkAsync,
  maxBytes: 5 * 1024 * 1024,
  maxBackups: 5,
  onError: (error, entry) => log("error", "audit.append_failed", { action: entry.action, error: error.message })
});
const audit = auditLog.record;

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

function isAdmin(req) {
  return authorize(req, "users:manage");
}

const sessionStore = createFileSessionStore({
  filePath: sessionsFile,
  sessions,
  exists: existsSync,
  readFile: readFileAsync,
  mkdir: () => mkdirSync(dataDir, { recursive: true }),
  atomicWrite,
  chmod: chmodAsync,
  log
});
const { migrated: legacySessionsNeedMigration } = await sessionStore.load();
function persistSessions() {
  return sessionStore.persist();
}
if (legacySessionsNeedMigration) await persistSessions();
const authService = createAuthService({
  sessionStore,
  persistSessions,
  createToken: () => crypto.randomUUID(),
  maxSessions: maxAdminSessions
});

const userRepository = createFileUserRepository({ filePath: usersFile });
await userRepository.load();
const userService = createUserService({
  repository: userRepository,
  hashPassword,
  verifyPassword,
  passwordHashNeedsRehash,
  onAudit: (entry) => log("warn", "user.audit", entry)
});

if (userRepository.count() === 0) {
  if (adminPassword) {
    try {
      const bootstrapAdmin = await userService.bootstrapAdmin({ email: adminEmail, password: adminPassword, name: adminName });
      if (bootstrapAdmin) log("info", "users.bootstrap_admin_created", { userId: bootstrapAdmin.id, email: bootstrapAdmin.email });
    } catch (error) {
      log("error", "users.bootstrap_failed", { error: error.message, reason: error.reason });
    }
  } else {
    log("warn", "users.admin_unconfigured", { message: "Set ADMIN_PASSWORD (and optionally ADMIN_EMAIL) to enable staff login." });
  }
}

const notificationRepository = createFileNotificationRepository({ filePath: notificationsFile });
await notificationRepository.load();
const notificationService = createNotificationService({
  repository: notificationRepository,
  listStaff: () => userRepository
    .list({ limit: 200, role: "all", status: "active" })
    .items
    .filter((user) => user.role === "admin" || user.role === "editor"),
  log
});

const uploadStore = createFileUploadStore({ directory: join(dataDir, "uploads") });
await uploadStore.load();

function sessionFromRequest(req) {
  const token = cookies(req)[sessionCookieName];
  return token ? authService.getSession(token) : null;
}

function authorize(req, capability) {
  const session = sessionFromRequest(req);
  return Boolean(session) && can(session.role, capability);
}

function actorOf(req) {
  return sessionFromRequest(req);
}

const cleanupTimer = setInterval(() => {
  contactRateLimiter.pruneExpired();
  loginRateLimiter.pruneExpired();
  registerRateLimiter.pruneExpired();
  authService.pruneExpiredSessions().catch((error) => {
    log("error", "session.cleanup_persist_failed", { error: error.message });
  });
}, requestWindowMs);
cleanupTimer.unref();

async function readNdjson(file, limit = 100) {
  if (!existsSync(file)) return [];
  const content = await readFileAsync(file, "utf8");
  const rows = [];
  for (const line of content.split("\n")) {
    if (!line) continue;
    try {
      rows.push(JSON.parse(line));
    } catch {
      // A partially written or corrupt audit line must not break the admin
      // statistics endpoint; skip it and keep the remaining events.
    }
  }
  return rows.slice(-limit).reverse();
}

const handle = createHttpHandler({
  createSecurityHeaders,
  isProduction,
  beginRequestContext,
  requestContextOptions: {
    createRequestId: requestId, requestIdHeader, metrics, log
  },
  routes: [
    (req, res, url) => handleSystemRoute(req, res, url, {
      sendJson, startedAt, uptime: () => process.uptime(), metrics, isAdmin,
      dataDir, mkdir: mkdirSync, stat,
      checkWritable: (directory) => accessSync(directory, constants.W_OK),
      getProfile: contentService.getProfile, getSite: contentService.getSite, log
    }),
    (req, res, url, headers) => handlePublicMetadataRoute(req, res, url, {
      siteUrl, headers, escapeXml, getSite: contentService.getSite
    }),
    (req, res, url) => handlePublicContentRoute(req, res, url, {
      sendJson, getProfile: contentService.getProfile, getSite: contentService.getSite
    }),
    (req, res, url) => handlePublicSearchRoute(req, res, url, { sendJson, searchService }),
    (req, res, url, headers) => handlePublicModuleRoute(req, res, url, {
      readFile: readFileAsync, rootDirectory: root, headers
    }),
    (req, res, url, headers) => handleThemeRoute(req, res, url, {
      getSite: contentService.getSite, getDraftSite: contentService.getDraftSite, authorize, headers
    }),
    (req, res, url, headers) => handlePublicPageRoute(req, res, url, {
      publicDir, readFile: readFileAsync, siteUrl, headers, log,
      getSite: contentService.getSite, getProfile: contentService.getProfile,
      getDraftSite: contentService.getDraftSite, getDraftProfile: contentService.getDraftProfile, authorize
    }),
    (req, res, url) => handleNotificationRoutes(req, res, url, {
      sendJson, readBody, jsonRequestAllowed, originAllowed,
      sessionOf: sessionFromRequest, notificationService
    }),
    (req, res, url) => handleAuthRoutes(req, res, url, {
      sendJson, readBody, jsonRequestAllowed, originAllowed,
      clientAddress: (request) => clientAddress(request, trustProxy, trustedProxyHops, trustedProxyAddresses),
      cookies, authService, userService, sessionCookieName, isProduction, allowRegistration,
      loginRateLimiter, registerRateLimiter, maxLoginAttempts, maxRegistrations, audit, log,
      onUserRegistered: async (user) => {
        await notificationService.notifyStaff({
          type: "user.registered",
          title: "حساب کاربری جدید",
          body: `${user.name} (${user.email}) ثبت‌نام کرد.`,
          link: "/admin.html"
        });
      }
    }),
    (req, res, url) => handleAdminAuthRoute(req, res, url, {
      sendJson, readBody, jsonRequestAllowed, originAllowed,
      clientAddress: (request) => clientAddress(request, trustProxy, trustedProxyHops, trustedProxyAddresses),
      sessionCookieName, cookies, authService, userService, defaultAdminEmail: adminEmail,
      audit, loginRateLimiter, maxLoginAttempts, isProduction, log
    }),
    (req, res, url) => handleAdminUserRoutes(req, res, url, {
      sendJson, readBody, jsonRequestAllowed, originAllowed, authorize,
      userService, authService, actorOf, audit, log
    }),
    (req, res, url) => handleUploadRoutes(req, res, url, {
      sendJson, readBinaryBody, readFile: readFileAsync, authorize,
      uploadStore, actorOf, audit, log
    }),
    (req, res, url) => handleAdminContentRoutes(req, res, url, {
      sendJson, readBody, jsonRequestAllowed, originAllowed, authorize,
      validProfile, validSite, contentRepository, saveProfile: contentService.saveProfile, saveSite: contentService.saveSite,
      getDraftProfile: contentService.getDraftProfile, getDraftSite: contentService.getDraftSite,
      publishContent: contentService.publish, listRevisions: contentService.listRevisions, restoreRevision: contentService.restoreRevision, actorOf,
      contentBackupManager, audit, log, getProfile: contentService.getProfile, getSite: contentService.getSite, refreshContent: contentService.refresh
    }),
    (req, res, url) => handleAdminMessageRoutes(req, res, url, {
      sendJson, readBody, jsonRequestAllowed, originAllowed, authorize,
      messageService, audit, log, readNdjson,
      readAuditEvents: () => readNdjson(auditFile, 200),
      getProfile: contentService.getProfile, getSite: contentService.getSite,
      onMessageUpdated: async (message) => {
        if (!message?.userId) return;
        const labels = { read: "خوانده‌شده", archived: "بایگانی‌شده", unread: "خوانده‌نشده" };
        await notificationService.notify(message.userId, {
          type: "message.status",
          title: "وضعیت پیام شما به‌روزرسانی شد",
          body: `پیام شما اکنون ${labels[message.status] || message.status} است.`,
          link: "/account.html"
        });
      }
    }),
    (req, res, url) => handleContactRoute(req, res, url, {
      sendJson, readBody, jsonRequestAllowed, originAllowed,
      clientAddress: (request) => clientAddress(request, trustProxy, trustedProxyHops, trustedProxyAddresses),
      messageService, contactRateLimiter, maxMessagesPerWindow,
      createId: () => crypto.randomUUID(),
      resolveUserId: (request) => sessionFromRequest(request)?.userId ?? null,
      onMessageCreated: async (message) => {
        await notificationService.notifyStaff({
          type: "message.received",
          title: "پیام جدید از فرم تماس",
          body: `${message.name} — ${message.message.slice(0, 160)}`,
          link: "/admin.html"
        });
        if (message.userId) {
          await notificationService.notify(message.userId, {
            type: "message.receipt",
            title: "پیام شما ثبت شد",
            body: "پیام شما دریافت شد و به‌زودی بررسی می‌شود.",
            link: "/account.html"
          });
        }
        if (contactEmailService.enabled) {
          contactEmailService.sendContactMessage(message)
            .then(() => log("info", "contact.email_sent", { messageId: message.id }))
            .catch((error) => log("error", "contact.email_failed", {
              messageId: message.id,
              code: error.code || "EMAIL_DELIVERY_FAILED"
            }));
        }
      },
      log
    })
  ],
  handleStaticFile,
  staticOptions: {
    publicDir, contentTypes, existsSync, readFile, sendJson
  }
});

const server = createServer((req, res) => {
  handle(req, res).catch((error) => handleRequestError(error, res, { log, sendJson }));
});
configureHttpServer(server);
server.on("error", (error) => {
  log("error", "server.listen_failed", { code: error.code, error: error.message });
  process.exitCode = 1;
});
server.listen(port, host, () => log("info", "server.started", { host, port, production: isProduction }));

const shutdown = createGracefulShutdown({
  server,
  cleanup: () => {
    clearInterval(cleanupTimer);
    clearInterval(retentionTimer);
  },
  flush: async () => {
    await Promise.all([auditLog.flush(), applicationLog.flush()]);
  }
});

process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));

process.on("unhandledRejection", (reason) => {
  log("error", "process.unhandled_rejection", {
    error: reason instanceof Error ? reason.message : String(reason)
  });
});

process.once("uncaughtException", (error) => {
  log("error", "process.uncaught_exception", { error: error.message, stack: error.stack });
  Promise.allSettled([auditLog.flush(), applicationLog.flush()]).finally(() => process.exit(1));
});
