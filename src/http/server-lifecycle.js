/**
 * Configure conservative HTTP server limits and expose an idempotent shutdown
 * handler so process lifecycle behavior can be tested without starting a process.
 */
export function configureHttpServer(server) {
  server.keepAliveTimeout = 5_000;
  server.headersTimeout = 10_000;
  server.requestTimeout = 15_000;
  server.maxRequestsPerSocket = 100;
  return server;
}

export function createGracefulShutdown({
  server,
  cleanup = () => {},
  flush = async () => {},
  log = console,
  exit = (code) => process.exit(code)
}) {
  let shutdownPromise;

  return function shutdown(signal = "shutdown") {
    if (shutdownPromise) return shutdownPromise;

    shutdownPromise = new Promise((resolve) => {
      log.log(`${signal} received, shutting down`);
      try {
        cleanup();
      } catch (error) {
        log.error("Shutdown cleanup failed", error);
      }

      server.close(async (closeError) => {
        let exitCode = closeError ? 1 : 0;
        if (closeError) log.error("Graceful shutdown failed", closeError);
        try {
          await flush();
        } catch (error) {
          log.error("Could not flush pending events during shutdown", error);
          exitCode = 1;
        }
        exit(exitCode);
        resolve(exitCode);
      });
    });

    return shutdownPromise;
  };
}
