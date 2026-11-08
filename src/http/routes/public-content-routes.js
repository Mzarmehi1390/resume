export function handlePublicContentRoute(req, res, url, { sendJson, getProfile, getSite }) {
  if (req.method !== "GET") return false;

  if (url.pathname === "/api/profile") {
    sendJson(res, 200, getProfile());
    return true;
  }

  if (url.pathname === "/api/site") {
    sendJson(res, 200, { ...getSite(), profile: getProfile() });
    return true;
  }

  return false;
}
