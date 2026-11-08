export function handleRequestError(error, res, { log, sendJson }) {
  if (typeof log !== "function" || typeof sendJson !== "function") {
    throw new TypeError("log and sendJson dependencies are required");
  }

  log("error", "request.unhandled_error", {
    error: error instanceof Error ? error.message : String(error)
  });

  if (!res.headersSent) {
    sendJson(res, 500, { error: "خطای داخلی سرور." });
    return;
  }

  res.destroy();
}
