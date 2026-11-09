/**
 * Shared size-based log rotation.
 *
 * Both the audit log and the application log keep a bounded footprint on disk.
 * Filesystem operations are injected so rotation can be tested without touching
 * a real disk.
 */
async function fileExists(filePath, statFile) {
  try {
    await statFile(filePath);
    return true;
  } catch (error) {
    if (error?.code === "ENOENT") return false;
    throw error;
  }
}

export async function rotateLogIfNeeded({
  filePath,
  incomingBytes,
  maxBytes,
  maxBackups,
  statFile,
  renameFile,
  removeFile
}) {
  if (typeof filePath !== "string" || !filePath) throw new TypeError("filePath is required");
  if (!Number.isSafeInteger(incomingBytes) || incomingBytes < 0) throw new TypeError("incomingBytes must be a non-negative integer");
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new TypeError("maxBytes must be a positive integer");
  if (!Number.isSafeInteger(maxBackups) || maxBackups < 0) throw new TypeError("maxBackups must be a non-negative integer");
  for (const [name, operation] of Object.entries({ statFile, renameFile, removeFile })) {
    if (typeof operation !== "function") throw new TypeError(`${name} must be a function`);
  }

  let currentSize = 0;
  try {
    currentSize = (await statFile(filePath)).size;
    if (!Number.isSafeInteger(currentSize) || currentSize < 0) {
      throw new TypeError("Log file size is invalid");
    }
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  if (currentSize + incomingBytes <= maxBytes) return false;

  if (maxBackups === 0) {
    if (await fileExists(filePath, statFile)) await removeFile(filePath);
    return true;
  }

  const oldest = `${filePath}.${maxBackups}`;
  if (await fileExists(oldest, statFile)) await removeFile(oldest);
  for (let index = maxBackups - 1; index >= 1; index -= 1) {
    const source = `${filePath}.${index}`;
    if (await fileExists(source, statFile)) await renameFile(source, `${filePath}.${index + 1}`);
  }
  if (await fileExists(filePath, statFile)) await renameFile(filePath, `${filePath}.1`);
  return true;
}
