export function createHttpHandler({
  createSecurityHeaders,
  isProduction = false,
  beginRequestContext,
  requestContextOptions,
  routes = [],
  handleStaticFile,
  staticOptions
}) {
  if (typeof createSecurityHeaders !== "function") throw new TypeError("createSecurityHeaders is required");
  if (typeof beginRequestContext !== "function") throw new TypeError("beginRequestContext is required");
  if (typeof handleStaticFile !== "function") throw new TypeError("handleStaticFile is required");
  if (!Array.isArray(routes) || routes.some((route) => typeof route !== "function")) {
    throw new TypeError("routes must be an array of handlers");
  }

  return async function handleHttpRequest(req, res) {
    const headers = createSecurityHeaders({ isProduction });
    const { url } = beginRequestContext(req, res, {
      ...requestContextOptions,
      headers
    });

    for (const route of routes) {
      if (await route(req, res, url, headers)) return;
    }

    return handleStaticFile(req, res, url, {
      ...staticOptions,
      headers
    });
  };
}
