import { createServer } from "node:http";
import crypto from "node:crypto";
import { existsSync, mkdirSync, readFile, appendFile, stat } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { validProfile, validSite } from "./src/domain/validation.js";
import { createFileMessageRepository } from "./src/infrastructure/persistence/file-message-repository.js";
import { createFileContentRepository } from "./src/infrastructure/persistence/file-content-repository.js";
import { createFileContentBackupManager } from "./src/infrastructure/persistence/file-content-backup.js";
import { createFileMessageBackupManager } from "./src/infrastructure/persistence/file-message-backup.js";
import { createFileSessionStore } from "./src/infrastructure/security/file-session-store.js";
import { createFileAuditLog } from "./src/infrastructure/logging/file-audit-log.js";
import { defaultProfile, defaultSite } from "./src/config/default-content.js";
import { createServerConfig } from "./src/config/server-config.js";
import {
  sendJson, readBody, escapeXml, secureStringEqual, clientAddress,
  originAllowed, jsonRequestAllowed, requestId, cookies
} from "./src/http/http-utils.js";
import { handleAdminMessageRoutes } from "./src/http/routes/admin-message-routes.js";
import { handleAdminContentRoutes } from "./src/http/routes/admin-content-routes.js";
import { handleAdminAuthRoute } from "./src/http/routes/admin-auth-routes.js";
import { handleContactRoute } from "./src/http/routes/contact-routes.js";
import { configureHttpServer, createGracefulShutdown } from "./src/http/server-lifecycle.js";
import { handleStaticFile } from "./src/http/static-file-handler.js";
import { createSecurityHeaders } from "./src/http/security-headers.js";
import { beginRequestContext } from "./src/http/request-context.js";
import { handlePublicMetadataRoute } from "./src/http/routes/public-metadata-routes.js";
import { handleSystemRoute } from "./src/http/routes/system-routes.js";
import { handlePublicContentRoute } from "./src/http/routes/public-content-routes.js";
import { createHttpHandler } from "./src/http/create-http-handler.js";
import { handleRequestError } from "./src/http/request-error-handler.js";
import { createContentService } from "./src/application/content-service.js";
import { createMessageService } from "./src/application/message-service.js";
import { createAuthService } from "./src/application/auth-service.js";
import { createRateLimitService } from "./src/application/rate-limit-service.js";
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
const { port, host, siteUrl, isProduction, trustProxy, trustedProxyHops, trustedProxyAddresses, adminPassword } = config;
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
const contentService = createContentService({ repository: contentRepository, initialContent });
const contentTypes = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".xml": "application/xml; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json" };

function log(level, event, details = {}) {
  const entry = { timestamp: new Date().toISOString(), level, event, ...details };
  const line = JSON.stringify(entry) + "\n";
  console.log(line.trim());
  if (!isProduction) return;
  mkdirSync(dataDir, { recursive: true });
  appendFile(logsFile, line, () => {});
}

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
  return authService.isAuthenticated(cookies(req)[sessionCookieName]);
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

const cleanupTimer = setInterval(() => {
  contactRateLimiter.pruneExpired();
  loginRateLimiter.pruneExpired();
  authService.pruneExpiredSessions().catch((error) => {
    log("error", "session.cleanup_persist_failed", { error: error.message });
  });
}, requestWindowMs);
cleanupTimer.unref();

async function readNdjson(file, limit = 100) {
  if (!existsSync(file)) return [];
  const content = await readFileAsync(file, "utf8");
  return content.split("\n").filter(Boolean).reverse().slice(0, limit).map((line) => JSON.parse(line));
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
      getProfile: contentService.getProfile, getSite: contentService.getSite, log
    }),
    (req, res, url, headers) => handlePublicMetadataRoute(req, res, url, {
      siteUrl, headers, escapeXml, getSite: contentService.getSite
    }),
    (req, res, url) => handlePublicContentRoute(req, res, url, {
      sendJson, getProfile: contentService.getProfile, getSite: contentService.getSite
    }),
    (req, res, url) => handleAdminAuthRoute(req, res, url, {
      sendJson, readBody, jsonRequestAllowed, originAllowed,
      clientAddress: (request) => clientAddress(request, trustProxy, trustedProxyHops, trustedProxyAddresses),
      sessionCookieName,
      secureStringEqual, cookies, authService, audit, loginRateLimiter,
      maxLoginAttempts, adminPassword, isProduction, log
    }),
    (req, res, url) => handleAdminContentRoutes(req, res, url, {
      sendJson, readBody, jsonRequestAllowed, originAllowed, isAdmin,
      validProfile, validSite, contentRepository, saveProfile: contentService.saveProfile, saveSite: contentService.saveSite,
      contentBackupManager, audit, log, getProfile: contentService.getProfile, getSite: contentService.getSite, refreshContent: contentService.refresh
    }),
    (req, res, url) => handleAdminMessageRoutes(req, res, url, {
      sendJson, readBody, jsonRequestAllowed, originAllowed, isAdmin,
      messageService, audit, log, readNdjson,
      readAuditEvents: () => readNdjson(auditFile, 200),
      getProfile: contentService.getProfile, getSite: contentService.getSite
    }),
    (req, res, url) => handleContactRoute(req, res, url, {
      sendJson, readBody, jsonRequestAllowed, originAllowed, clientAddress,
      messageService, contactRateLimiter, maxMessagesPerWindow,
      createId: () => crypto.randomUUID(), log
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
server.listen(port, host, () => console.log(`Portfolio running on ${host}:${port}`));

const shutdown = createGracefulShutdown({
  server,
  cleanup: () => clearInterval(cleanupTimer),
  flush: () => auditLog.flush()
});

process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));
