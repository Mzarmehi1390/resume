const $ = (s) => document.querySelector(s);
const loginView = $("#login-view"), dashboard = $("#dashboard");
const status = (element, text, error = false) => { element.textContent = text; element.className = error ? "error" : "success"; element.setAttribute("role", error ? "alert" : "status"); };
let sessionExpired = false;
function expireAdminSession() {
  if (sessionExpired) return;
  sessionExpired = true;
  currentSite = null;
  restorePreview = null;
  messageBackupPreview = null;
  messageItems = [];
  messageTotal = 0;
  $("#profile-form").reset();
  $("#settings-form").reset();
  $("#login-form").reset();
  $("#messages").replaceChildren();
  $("#metrics").replaceChildren();
  $("#message-count").textContent = "";
  $("#confirm-restore").disabled = true;
  $("#confirm-message-restore").disabled = true;
  $("#login-view").hidden = false;
  $("#dashboard").hidden = true;
  status($("#login-status"), "نشست مدیریت منقضی یا باطل شده است. برای ادامه دوباره وارد شوید.", true);
  $("#login-view").focus();
}
async function request(url, options = {}, timeoutMs = 8_000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal, headers: { "Content-Type": "application/json", ...(options.headers || {}) } });
    if (response.status === 401 && (url.startsWith("/api/admin/") && url !== "/api/admin/login" || url === "/metrics")) {
      expireAdminSession();
    }
    const data = await response.json();
    if (!response.ok) { const error = new Error(data.error || "خطایی رخ داد."); error.status = response.status; error.details = data; throw error; }
    return data;
  } catch (error) {
    if (error.name === "AbortError") throw new Error("پاسخ‌گویی سرور طول کشید. لطفاً دوباره تلاش کنید.");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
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
async function refreshBackups() {
  const result = await request("/api/admin/backups");
  const select = $("#backup-select");
  const selected = select.value;
  select.replaceChildren(new Option("انتخاب نسخه", ""));
  for (const backup of result.items) {
    const option = new Option(backup.valid ? new Date(backup.createdAt).toLocaleString("fa-IR") + " — نسخه " + backup.revision : "نسخهٔ ناسالم — " + backup.id, backup.id);
    option.disabled = !backup.valid;
    select.add(option);
  }
  if ([...select.options].some((option) => option.value === selected && !option.disabled)) select.value = selected;
}
let restorePreview = null;
async function loadDashboard() {
  try { const site = await request("/api/admin/site"); fillSite(site); loginView.hidden = true; dashboard.hidden = false; dashboard.focus(); await loadMessages(); await loadStats(); await refreshBackups(); await refreshMessageBackups(); await loadSessions(); }
  catch (error) { loginView.hidden = false; dashboard.hidden = true; status($("#login-status"), error.status === 401 ? "نشست مدیریت معتبر نیست. دوباره وارد شوید." : error.message || "بارگذاری پنل مدیریت ممکن نشد.", true); }
}
async function loadSessions() {
  const result = await request("/api/admin/sessions");
  const container = $("#active-sessions");
  container.replaceChildren();
  if (!result.items.length) {
    container.textContent = "نشست فعالی پیدا نشد.";
    return;
  }
  for (const session of result.items) {
    const row = document.createElement("article");
    row.className = "message";
    const detail = document.createElement("p");
    detail.textContent = new Date(session.createdAt).toLocaleString("fa-IR") + (session.current ? " — این مرورگر" : " — مرورگر دیگر");
    const revoke = document.createElement("button");
    revoke.className = "ghost";
    revoke.textContent = session.current ? "خروج از این نشست" : "ابطال این نشست";
    revoke.addEventListener("click", async () => {
      if (!window.confirm(session.current ? "از نشست فعلی خارج شوید؟" : "این نشست از دسترس خارج شود؟")) return;
      revoke.disabled = true;
      try {
        await request("/api/admin/sessions/" + encodeURIComponent(session.id), { method: "DELETE" });
        if (session.current) location.reload();
        else await loadSessions();
      } catch (error) { status($("#backup-status"), error.message, true); revoke.disabled = false; }
    });
    row.append(detail, revoke);
    container.append(row);
  }
}
$("#refresh-sessions").addEventListener("click", () => loadSessions().catch((error) => status($("#backup-status"), error.message, true)));

let messageBackupPreview = null;
async function refreshMessageBackups() {
  const result = await request("/api/admin/message-backups");
  const select = $("#message-backup-select");
  const selected = select.value;
  select.replaceChildren(new Option("انتخاب نسخه", ""));
  for (const backup of result.items) {
    const option = new Option(backup.valid ? new Date(backup.createdAt).toLocaleString("fa-IR") + " — " + backup.count + " پیام" : "نسخهٔ ناسالم — " + backup.id, backup.id);
    option.disabled = !backup.valid;
    select.add(option);
  }
  if ([...select.options].some((option) => option.value === selected && !option.disabled)) select.value = selected;
}
$("#create-message-backup").addEventListener("click", async () => {
  try {
    const result = await request("/api/admin/message-backups", { method: "POST", body: "{}" });
    messageBackupPreview = null;
    $("#confirm-message-restore").disabled = true;
    await refreshMessageBackups();
    $("#message-backup-select").value = result.backup.id;
    status($("#backup-status"), "پشتیبان پیام‌ها با " + result.backup.count + " پیام ساخته شد.");
  } catch (error) { status($("#backup-status"), error.message, true); }
});
$("#preview-message-restore").addEventListener("click", async () => {
  try {
    const id = $("#message-backup-select").value;
    if (!id) throw new Error("ابتدا یک پشتیبان پیام انتخاب کنید.");
    messageBackupPreview = await request("/api/admin/message-backups/" + encodeURIComponent(id) + "/restore", {
      method: "POST", body: JSON.stringify({ dryRun: true })
    });
    status($("#backup-status"), "پیش‌نمایش آماده است: " + messageBackupPreview.currentCount + " پیام فعلی؛ " + messageBackupPreview.nextCount + " پیام پس از بازیابی.");
    $("#confirm-message-restore").disabled = false;
  } catch (error) {
    messageBackupPreview = null;
    $("#confirm-message-restore").disabled = true;
    status($("#backup-status"), error.message, true);
  }
});
$("#confirm-message-restore").addEventListener("click", async () => {
  try {
    if (!messageBackupPreview) throw new Error("ابتدا پیش‌نمایش بازیابی را اجرا کنید.");
    if (!window.confirm("پیام‌های فعلی با نسخهٔ انتخاب‌شده جایگزین شوند؟")) return;
    const id = messageBackupPreview.backup.id;
    const result = await request("/api/admin/message-backups/" + encodeURIComponent(id) + "/restore", {
      method: "POST", body: JSON.stringify({ dryRun: false, expectedChecksum: messageBackupPreview.currentChecksum })
    });
    messageBackupPreview = null;
    $("#confirm-message-restore").disabled = true;
    status($("#backup-status"), "بازیابی پیام‌ها انجام شد؛ " + result.currentCount + " پیام بازیابی شد.");
    await loadMessages(true);
    await loadStats();
    await refreshMessageBackups();
  } catch (error) {
    messageBackupPreview = null;
    $("#confirm-message-restore").disabled = true;
    status($("#backup-status"), error.message, true);
  }
});
$("#message-backup-select").addEventListener("change", () => {
  messageBackupPreview = null;
  $("#confirm-message-restore").disabled = true;
});
let messageItems = [];
let messageTotal = 0;
const messagePageSize = 20;
function renderMessages() {
  $("#messages").innerHTML = messageItems.length ? messageItems.map((item) => `<article class="message"><strong>${escapeHtml(item.name)}</strong><a href="mailto:${escapeHtml(item.email)}">${escapeHtml(item.email)}</a><time>${new Date(item.createdAt).toLocaleString("fa-IR")} · ${escapeHtml(item.status || "unread")}</time><p>${escapeHtml(item.message)}</p><div class="message-actions"><button class="ghost message-action" data-id="${escapeHtml(item.id)}" data-status="read">علامت‌گذاری به‌عنوان خوانده‌شده</button><button class="ghost message-action" data-id="${escapeHtml(item.id)}" data-status="archived">بایگانی</button></div></article>`).join("") : "<p class=\"muted\">پیامی با این فیلتر پیدا نشد.</p>";
  $("#message-count").textContent = `نمایش ${messageItems.length} از ${messageTotal} پیام`;
  $("#load-more-messages").hidden = messageItems.length >= messageTotal;
  document.querySelectorAll(".message-action").forEach((button) => button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      await request(`/api/admin/messages/${encodeURIComponent(button.dataset.id)}`, { method: "PATCH", body: JSON.stringify({ status: button.dataset.status }) });
      await loadMessages(true);
      await loadStats();
    } catch (error) { status($("#save-status"), error.message, true); button.disabled = false; }
  }));
}
async function loadMessages(reset = true) {
  if (reset) messageItems = [];
  const filter = $("#message-filter").value;
  const query = new URLSearchParams({ limit: String(messagePageSize), offset: String(messageItems.length), status: filter });
  const page = await request(`/api/admin/messages?${query}`);
  messageTotal = page.total;
  messageItems.push(...page.items);
  renderMessages();
}
async function loadStats() {
  const [stats, metrics] = await Promise.all([request("/api/admin/stats"), request("/metrics")]);
  $("#metrics").innerHTML = `<div class="metric"><strong>${stats.messages.total}</strong><span>کل پیام‌ها</span></div><div class="metric"><strong>${stats.messages.unread}</strong><span>خوانده‌نشده</span></div><div class="metric"><strong>${metrics.uptimeSeconds}</strong><span>ثانیه uptime</span></div><div class="metric"><strong>${metrics.requests}</strong><span>درخواست‌ها</span></div><div class="metric"><strong>${metrics.errors}</strong><span>خطاهای سرور</span></div>`;
}
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]);
$("#login-form").addEventListener("submit", async (event) => { event.preventDefault(); const form = event.currentTarget; const button = form.querySelector("button"); button.disabled = true; try { await request("/api/admin/login", { method: "POST", body: JSON.stringify({ password: new FormData(form).get("password") }) }); sessionExpired = false; await $("#create-backup").addEventListener("click", async () => {
  try {
    const result = await request("/api/admin/backups", { method: "POST", body: "{}" });
    restorePreview = null;
    $("#confirm-restore").disabled = true;
    status($("#backup-status"), "نسخهٔ پشتیبان با موفقیت ساخته شد.");
    await refreshBackups();
    $("#backup-select").value = result.backup.id;
  } catch (error) { status($("#backup-status"), error.message, true); }
});
$("#preview-restore").addEventListener("click", async () => {
  try {
    const id = $("#backup-select").value;
    if (!id) throw new Error("ابتدا یک نسخهٔ پشتیبان انتخاب کنید.");
    restorePreview = await request("/api/admin/backups/" + encodeURIComponent(id) + "/restore", {
      method: "POST",
      body: JSON.stringify({ dryRun: true, expectedRevision: currentSite.revision })
    });
    const changes = Object.entries(restorePreview.changes).filter(([, changed]) => changed).map(([key]) => key === "profile" ? "پروفایل" : "محتوای صفحات");
    status($("#backup-status"), changes.length ? "پیش‌نمایش آماده است؛ بخش‌های تغییرکننده: " + changes.join(" و ") + ". برای اعمال، تأیید بازیابی را بزنید." : "پیش‌نمایش معتبر است؛ محتوای فعلی با این نسخه یکسان است.");
    $("#confirm-restore").disabled = false;
  } catch (error) {
    restorePreview = null;
    $("#confirm-restore").disabled = true;
    status($("#backup-status"), error.message, true);
  }
});
$("#confirm-restore").addEventListener("click", async () => {
  try {
    if (!restorePreview) throw new Error("ابتدا پیش‌نمایش بازیابی را اجرا کنید.");
    if (!window.confirm("محتوای فعلی سایت با نسخهٔ پشتیبان جایگزین شود؟")) return;
    const id = restorePreview.backup.id;
    const result = await request("/api/admin/backups/" + encodeURIComponent(id) + "/restore", {
      method: "POST",
      body: JSON.stringify({ dryRun: false, expectedRevision: currentSite.revision })
    });
    restorePreview = null;
    $("#confirm-restore").disabled = true;
    status($("#backup-status"), "بازیابی انجام شد. نسخهٔ محتوا اکنون " + result.currentRevision + " است.");
    await loadDashboard();
  } catch (error) {
    restorePreview = null;
    $("#confirm-restore").disabled = true;
    status($("#backup-status"), error.message, true);
  }
});
$("#backup-select").addEventListener("change", () => {
  restorePreview = null;
  $("#confirm-restore").disabled = true;
});
loadDashboard(); } catch (error) { status($("#login-status"), error.message, true); } finally { button.disabled = false; } });
$("#save-profile").addEventListener("click", async () => { const form = $("#profile-form"); const settings = $("#settings-form"); try { const payload = Object.fromEntries(new FormData(form)); payload.skills = payload.skills.split("\n").map((item) => item.trim()).filter(Boolean); payload.services = payload.services.split("\n").map((item) => item.trim()).filter(Boolean); payload.projects = JSON.parse(payload.projects); payload.experience = JSON.parse(payload.experience); payload.posts = JSON.parse(payload.posts); const nextSettings = Object.fromEntries(new FormData(settings)); nextSettings.showAvailability = settings.elements.showAvailability.checked; nextSettings.navigation = JSON.parse(nextSettings.navigation); const saved = await request("/api/admin/site", { method: "PUT", body: JSON.stringify({ ...currentSite, ...payload, profile: payload, settings: { ...currentSite.settings, ...nextSettings }, services: payload.services, posts: payload.posts }) }); currentSite.revision = saved.revision; status($("#save-status"), "تمام تغییرات ذخیره شد."); status($("#settings-status"), "تنظیمات ذخیره شد."); } catch (error) { status($("#save-status"), error.message, true); status($("#settings-status"), error.message, true); } });
$("#refresh-messages").addEventListener("click", () => loadMessages(true).catch((error) => status($("#save-status"), error.message, true)));
$("#load-more-messages").addEventListener("click", () => loadMessages(false).catch((error) => status($("#save-status"), error.message, true)));
$("#message-filter").addEventListener("change", () => loadMessages(true).catch((error) => status($("#save-status"), error.message, true)));
$("#logout-all").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  if (!window.confirm("از تمام نشست‌های فعال ادمین خارج شوید؟ سایر مرورگرها نیز نیاز به ورود دوباره خواهند داشت.")) return;
  button.disabled = true;
  try {
    const result = await request("/api/admin/logout-all", { method: "POST", body: "{}" });
    status($("#backup-status"), result.message + " تعداد نشست‌های باطل‌شده: " + result.revokedSessions);
    location.reload();
  } catch (error) {
    status($("#backup-status"), error.message || "خروج از همه نشست‌ها انجام نشد.", true);
    button.disabled = false;
  }
});
$("#logout").addEventListener("click", async () => { await request("/api/admin/logout", { method: "POST" }); location.reload(); });
$("#export-data").addEventListener("click", async () => { try { const data = await request("/api/admin/export"); const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }); const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(link.href); } catch (error) { status($("#save-status"), error.message, true); } });
loadDashboard();
const tabs = [...document.querySelectorAll(".tab")];
const activateTab = (tab) => {
  tabs.forEach((item) => { item.classList.toggle("active", item === tab); item.setAttribute("aria-selected", String(item === tab)); item.tabIndex = item === tab ? 0 : -1; });
  document.querySelectorAll(".tab-content").forEach((item) => { item.hidden = item.id !== tab.dataset.tab; });
};
tabs.forEach((tab) => {
  tab.addEventListener("click", () => activateTab(tab));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const index = tabs.indexOf(tab);
    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowLeft" ? -1 : 1) + tabs.length) % tabs.length;
    tabs[nextIndex].focus();
    activateTab(tabs[nextIndex]);
  });
});
