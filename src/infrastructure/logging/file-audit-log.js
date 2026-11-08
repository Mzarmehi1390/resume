// Append-only audit event writer. Filesystem operations are injected for isolation.
export function createFileAuditLog({
  filePath,
  mkdir,
  appendFile,
  now = () => new Date().toISOString(),
  onError = () => {}
}) {
  if (!filePath || typeof mkdir !== "function" || typeof appendFile !== "function") {
    throw new TypeError("Audit log requires a file path and filesystem operations");
  }

  let queue = Promise.resolve();

  function record(req, action, details = {}) {
    if (!req || typeof action !== "string" || !action.trim()) {
      return Promise.reject(new TypeError("Audit event requires a request and action"));
    }
    const entry = {
      timestamp: now(),
      action,
      requestId: req.requestId,
      ip: req.socket?.remoteAddress,
      ...details
    };
    const line = JSON.stringify(entry) + "\n";
    const write = queue.catch(() => {}).then(async () => {
      await mkdir();
      await appendFile(filePath, line, "utf8");
    });
    queue = write.catch((error) => {
      onError(error, entry);
    });
    return queue;
  }

  async function flush() {
    await queue;
  }

  return { record, flush };
}
