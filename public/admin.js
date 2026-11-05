const $ = (s) => document.querySelector(s);
const loginView = $("#login-view"), dashboard = $("#dashboard");
const status = (element, text, error = false) => { element.textContent = text; element.className = error ? "error" : "success"; };
async function request(url, options = {}) { const response = await fetch(url, { ...options, headers: { "Content-Type": "application/json", ...(options.headers || {}) } }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "خطایی رخ داد."); return data; }
let currentSite;
function fillProfile(profile) {
  const form = $("#profile-form");
  for (const key of ["name", "role", "location", "bio"]) form.elements[key].value = profile[key] || "";
  form.elements.skills.value = (profile.skills || []).join("\n");
  form.elements.projects.value = JSON.stringify(profile.projects || [], null, 2);
  form.elements.experience.value = JSON.stringify(profile.experience || [], null, 2);
}
function fillSite(site) {
  currentSite = site;
  fillProfile(site.profile);
  const form = $("#profile-form");
  form.elements.services.value = (site.services || []).join("\n");
  form.elements.posts.value = JSON.stringify(site.posts || [], null, 2);
  const settings = $("#settings-form");
  for (const key of ["siteName", "tagline", "description", "accent", "defaultTheme"]) settings.elements[key].value = site.settings?.[key] || "";
  settings.elements.showAvailability.checked = site.settings?.showAvailability !== false;
  settings.elements.navigation.value = JSON.stringify(site.navigation || [], null, 2);
}
async function loadDashboard() {
  try { const site = await request("/api/admin/site"); fillSite(site); loginView.hidden = true; dashboard.hidden = false; await loadMessages(); await loadStats(); }
  catch { loginView.hidden = false; dashboard.hidden = true; }
}
async function loadMessages() {
  const messages = await request("/api/admin/messages");
  $("#messages").innerHTML = messages.length ? messages.map((item, index) => `<article class="message"><strong>${escapeHtml(item.name)}</strong><a href="mailto:${escapeHtml(item.email)}">${escapeHtml(item.email)}</a><time>${new Date(item.createdAt).toLocaleString("fa-IR")} · ${escapeHtml(item.status || "unread")}</time><p>${escapeHtml(item.message)}</p><button class="ghost mark-read" data-index="${index}">علامت‌گذاری به‌عنوان خوانده‌شده</button></article>`).join("") : '<p class="muted">هنوز پیامی دریافت نشده است.</p>';
  document.querySelectorAll(".mark-read").forEach((button) => button.addEventListener("click", async () => { await request(`/api/admin/messages/${button.dataset.index}`, { method: "PATCH", body: JSON.stringify({ status: "read" }) }); await loadMessages(); await loadStats(); }));
}
async function loadStats() { const stats = await request("/api/admin/stats"); $("#metrics").innerHTML = `<div class="metric"><strong>${stats.messages.total}</strong><span>کل پیام‌ها</span></div><div class="metric"><strong>${stats.messages.unread}</strong><span>خوانده‌نشده</span></div><div class="metric"><strong>${stats.uptimeSeconds}</strong><span>ثانیه uptime</span></div>`; }
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]);
$("#login-form").addEventListener("submit", async (event) => { event.preventDefault(); try { await request("/api/admin/login", { method: "POST", body: JSON.stringify({ password: new FormData(event.currentTarget).get("password") }) }); await loadDashboard(); } catch (error) { status($("#login-status"), error.message, true); } });
$("#save-profile").addEventListener("click", async () => { const form = $("#profile-form"); const settings = $("#settings-form"); try { const payload = Object.fromEntries(new FormData(form)); payload.skills = payload.skills.split("\n").map((item) => item.trim()).filter(Boolean); payload.services = payload.services.split("\n").map((item) => item.trim()).filter(Boolean); payload.projects = JSON.parse(payload.projects); payload.experience = JSON.parse(payload.experience); payload.posts = JSON.parse(payload.posts); const nextSettings = Object.fromEntries(new FormData(settings)); nextSettings.showAvailability = settings.elements.showAvailability.checked; nextSettings.navigation = JSON.parse(nextSettings.navigation); await request("/api/admin/site", { method: "PUT", body: JSON.stringify({ ...currentSite, ...payload, profile: payload, settings: { ...currentSite.settings, ...nextSettings }, services: payload.services, posts: payload.posts }) }); status($("#save-status"), "تمام تغییرات ذخیره شد."); } catch (error) { status($("#save-status"), error.message, true); } });
$("#refresh-messages").addEventListener("click", () => loadMessages().catch((error) => status($("#save-status"), error.message, true)));
$("#logout").addEventListener("click", async () => { await request("/api/admin/logout", { method: "POST" }); location.reload(); });
$("#export-data").addEventListener("click", async () => { try { const data = await request("/api/admin/export"); const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }); const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(link.href); } catch (error) { status($("#save-status"), error.message, true); } });
loadDashboard();
document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => { document.querySelectorAll(".tab").forEach((item) => item.classList.remove("active")); document.querySelectorAll(".tab-content").forEach((item) => { item.hidden = item.id !== tab.dataset.tab; }); tab.classList.add("active"); }));
