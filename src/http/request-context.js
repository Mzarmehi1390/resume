/**
 * Attach request-scoped identity, baseline headers, metrics, and completion logging.
 * This is deliberately framework-free so the HTTP boundary can be tested in isolation.
 */
export function beginRequestContext(req, res, {
  createRequestId,
  requestIdHeader = "X-Request-ID",
  headers,
  metrics,
  log,
  now = Date.now
}) {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  req.requestId = createRequestId(req);
  res.setHeader(requestIdHeader, req.requestId);
  const startedAt = now();
  metrics.requests += 1;
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);

  res.once("finish", () => {
    if (res.statusCode >= 500) metrics.errors += 1;
    log("info", "http.request", {
      requestId: req.requestId,
      method: req.method,
      path: url.pathname,
      status: res.statusCode,
      durationMs: Math.max(0, now() - startedAt)
    });
  });

  return { url, startedAt };
}
