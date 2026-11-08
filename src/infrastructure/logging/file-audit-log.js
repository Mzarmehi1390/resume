// Serialized, bounded NDJSON audit writer with injectable filesystem operations.
export function createFileAuditLog({
  filePath,
  mkdir,
  appendFile,
  statFile = async () => ({ size: 0 }),
  renameFile = async () => {},
  removeFile = async () => {},
  now = () => new Date().toISOString(),
  onError = () => {},
  maxBytes = 5 * 1024 * 1024,
  maxBackups = 5,
  maxEventBytes = 8 * 1024
}) {
  if (typeof filePath !== "string" || !filePath.trim() ||
      typeof mkdir !== "function" || typeof appendFile !== "function" ||
      typeof statFile !== "function" || typeof renameFile !== "function" ||
      typeof removeFile !== "function" ||
      !Number.isSafeInteger(maxBytes) || maxBytes < 1 ||
      !Number.isSafeInteger(maxBackups) || maxBackups < 0 || maxBackups > 20 ||
      !Number.isSafeInteger(maxEventBytes) || maxEventBytes < 256 || maxEventBytes > maxBytes ||
      typeof now !== "function" || typeof onError !== "function") {
    throw new TypeError("Audit log configuration is invalid");
  }

  let queue = Promise.resolve();
  const reservedFields = new Set(["timestamp", "action", "requestId", "ip"]);

  function validateEvent(req, action, details) {
    if (!req || typeof req !== "object" ||
        typeof action !== "string" || !/^[a-z][a-z0-9_.-]{0,119}$/i.test(action) ||
        !details || typeof details !== "object" || Array.isArray(details) ||
        Object.getPrototypeOf(details) !== Object.prototype) {
      throw new TypeError("Audit event requires a request, a valid action, and plain-object details");
    }
    for (const key of Object.keys(details)) {
      if (reservedFields.has(key)) throw new TypeError(`Audit details cannot override ${key}`);
    }
    const timestamp = now();
    if (typeof timestamp !== "string" || !Number.isFinite(Date.parse(timestamp))) {
      throw new TypeError("Audit timestamp must be a valid date string");
    }
    const requestId = req.requestId;
    const ip = req.socket?.remoteAddress;
    if ((requestId !== undefined && (typeof requestId !== "string" || requestId.length > 128)) ||
        (ip !== undefined && (typeof ip !== "string" || ip.length > 128))) {
      throw new TypeError("Audit request metadata is invalid");
    }
    const entry = { timestamp, action, requestId, ip, ...details };
    let line;
    try {
      line = JSON.stringify(entry) + "\n";
    } catch {
      throw new TypeError("Audit event details must be JSON serializable");
    }
    if (Buffer.byteLength(line, "utf8") > maxEventBytes) {
      throw new TypeError("Audit event exceeds the configured size limit");
    }
    return { entry, line };
  }

  async function exists(path) {
    try {
      await statFile(path);
      return true;
    } catch (error) {
      if (error?.code === "ENOENT") return false;
      throw error;
    }
  }

  async function rotateIfNeeded(lineBytes) {
    let currentSize = 0;
    try {
      currentSize = (await statFile(filePath)).size;
      if (!Number.isSafeInteger(currentSize) || currentSize < 0) {
        throw new TypeError("Audit log file size is invalid");
      }
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    if (currentSize + lineBytes <= maxBytes) return;

    if (maxBackups === 0) {
      if (await exists(filePath)) await removeFile(filePath);
      return;
    }

    const oldest = `${filePath}.${maxBackups}`;
    if (await exists(oldest)) await removeFile(oldest);
    for (let index = maxBackups - 1; index >= 1; index -= 1) {
      const source = `${filePath}.${index}`;
      if (await exists(source)) await renameFile(source, `${filePath}.${index + 1}`);
    }
    if (await exists(filePath)) await renameFile(filePath, `${filePath}.1`);
  }

  function record(req, action, details = {}) {
    let event;
    try {
      event = validateEvent(req, action, details);
    } catch (error) {
      return Promise.reject(error);
    }

    const write = queue.then(async () => {
      await mkdir();
      await rotateIfNeeded(Buffer.byteLength(event.line, "utf8"));
      await appendFile(filePath, event.line, "utf8");
    });
    queue = write.catch((error) => {
      try { onError(error, event.entry); } catch { /* Reporting must not break the write queue. */ }
    });
    return queue;
  }

  async function flush() {
    await queue;
  }

  return Object.freeze({ record, flush });
}
