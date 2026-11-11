export function handleSystemRoute(req, res, url, {
  sendJson,
  startedAt,
  uptime = () => process.uptime(),
  metrics,
  isAdmin,
  authorize = (request) => isAdmin(request),
  dataDir,
  mkdir,
  stat,
  checkWritable,
  getProfile,
  getSite,
  log = () => {}
}) {
  if (req.method !== "GET") return false;

  if (url.pathname === "/healthz") {
    sendJson(res, 200, { status: "ok", service: "portfolio", startedAt });
    return true;
  }

  if (url.pathname === "/readyz") {
    return (async () => {
      try {
        mkdir(dataDir, { recursive: true });
        await new Promise((resolve, reject) => {
          stat(dataDir, (error) => error ? reject(error) : resolve());
        });
        checkWritable(dataDir);
        if (!getProfile() || !getSite()) throw new Error("configuration_unavailable");
        sendJson(res, 200, {
          status: "ready",
          service: "portfolio",
          checks: { storage: "ok", configuration: "ok" }
        });
      } catch (error) {
        log("error", "readiness.failed", {
          requestId: req.requestId,
          error: error.message
        });
        sendJson(res, 503, {
          status: "not_ready",
          service: "portfolio",
          checks: { storage: "failed", configuration: "failed" }
        });
      }
      return true;
    })();
  }

  if (url.pathname === "/metrics") {
    if (!authorize(req, "stats:read")) {
      sendJson(res, 401, { error: "نیاز به ورود ادمین است." });
      return true;
    }
    sendJson(res, 200, {
      uptimeSeconds: Math.round(uptime()),
      requests: metrics.requests,
      errors: metrics.errors
    });
    return true;
  }

  return false;
}
