import { rotateLogIfNeeded } from "./log-rotation.js";

/**
 * Serialized, size-bounded NDJSON application log.
 *
 * Writes never block the request path: entries are appended through a promise
 * queue and every failure is reported through `onError` instead of crashing the
 * server. The directory is created once per process rather than on every line.
 */
export function createFileJsonLog({
  filePath,
  mkdir,
  appendFile,
  statFile = async () => ({ size: 0 }),
  renameFile = async () => {},
  removeFile = async () => {},
  onError = () => {},
  maxBytes = 5 * 1024 * 1024,
  maxBackups = 3,
  now = () => new Date().toISOString()
}) {
  if (typeof filePath !== "string" || !filePath.trim() ||
      typeof mkdir !== "function" || typeof appendFile !== "function" ||
      typeof statFile !== "function" || typeof renameFile !== "function" ||
      typeof removeFile !== "function" || typeof onError !== "function" ||
      typeof now !== "function" ||
      !Number.isSafeInteger(maxBytes) || maxBytes < 1 ||
      !Number.isSafeInteger(maxBackups) || maxBackups < 0 || maxBackups > 20) {
    throw new TypeError("Application log configuration is invalid");
  }

  let queue = Promise.resolve();
  let directoryReady = false;

  function report(error, entry) {
    try {
      onError(error, entry);
    } catch {
      /* Reporting must never break the write queue. */
    }
  }

  function write(level, event, details = {}) {
    if (typeof level !== "string" || typeof event !== "string") {
      return Promise.reject(new TypeError("Log level and event must be strings"));
    }
    let line;
    const entry = { timestamp: now(), level, event, ...details };
    try {
      line = `${JSON.stringify(entry)}\n`;
    } catch {
      return Promise.reject(new TypeError("Log details must be JSON serializable"));
    }

    const operation = queue.then(async () => {
      if (!directoryReady) {
        await mkdir();
        directoryReady = true;
      }
      await rotateLogIfNeeded({
        filePath,
        incomingBytes: Buffer.byteLength(line, "utf8"),
        maxBytes,
        maxBackups,
        statFile,
        renameFile,
        removeFile
      });
      await appendFile(filePath, line, "utf8");
    });
    queue = operation.catch((error) => report(error, entry));
    return queue;
  }

  async function flush() {
    await queue;
  }

  return Object.freeze({ write, flush });
}
