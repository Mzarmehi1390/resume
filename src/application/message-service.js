export function createMessageService({ repository, backupManager }) {
  if (!repository || !backupManager) throw new TypeError("Message repository and backup manager are required");
  for (const method of ["listPage", "readAll", "updateStatus", "append"]) {
    if (typeof repository[method] !== "function") throw new TypeError(`Message repository must implement ${method}`);
  }
  for (const method of ["list", "create", "restore"]) {
    if (typeof backupManager[method] !== "function") throw new TypeError(`Message backup manager must implement ${method}`);
  }

  return Object.freeze({
    list: (options) => repository.listPage(options),
    getAll: () => repository.readAll(),
    updateStatus: (id, status) => repository.updateStatus(id, status),
    remove: (id) => repository.remove(id),
    pruneOlderThan: (cutoff) => repository.removeOlderThan(cutoff),
    append: (message) => repository.append(message),
    listBackups: () => backupManager.list(),
    createBackup: () => backupManager.create(),
    restoreBackup: (id, options) => backupManager.restore(id, options)
  });
}
