const $ = (s) => document.querySelector(s);
const loginView = $("#login-view"), dashboard = $("#dashboard");
const status = (element, text, error = false) => { element.textContent = text; element.className = error ? "error" : "success"; element.setAttribute("role", error ? "alert" : "status"); };
let sessionExpired = false;
function expireAdminSession() {
  if (sessionExpired) return;
  sessionExpired = true;
  clearInterval(notificationTimer);
  currentSite = null;
  mediaItems = [];
  mediaVisibleCount = 24;
  restorePreview = null;
  messageBackupPreview = null;
  messageItems = [];
  messageTotal = 0;
  $("#profile-form").reset();
  $("#settings-form").reset();
  $("#owner-password-form")?.reset();
  if ($("#owner-password-status")) $("#owner-password-status").textContent = "";
  $("#login-form").reset();
  $("#messages").replaceChildren();
  $("#metrics").replaceChildren();
  $("#message-count").textContent = "";
  capabilities = [];
  currentUser = null;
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
let mediaItems = [];
let mediaVisibleCount = 24;
let currentUser = null;
let capabilities = [];
const roleLabels = { admin: "مالک سایت" };
function safeAdminLink(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value, location.origin);
    if (url.origin !== location.origin || !["http:", "https:"].includes(url.protocol)) return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

function can(capability) {
  return capabilities.includes(capability);
}

async function loadIdentity() {
  const me = await request("/api/admin/me");
  currentUser = me.user;
  capabilities = me.capabilities || [];
  $("#dashboard-greeting").textContent = `سلام، ${me.user?.name || "مالک سایت"}`;
  $("#dashboard-role").textContent = roleLabels[me.role] || me.role;
  $("#settings-tab-tab").hidden = !can("settings:write");
  const backupsAllowed = can("backups:manage");
  for (const id of ["create-backup", "preview-restore", "confirm-restore", "backup-select",
    "create-message-backup", "preview-message-restore", "confirm-message-restore", "message-backup-select"]) {
    const element = document.getElementById(id);
    if (element) element.disabled = !backupsAllowed;
  }
  if (!can("settings:write") && !$("#settings-tab").hidden) {
    activateTab(document.querySelector('[data-tab="editor"]'));
  }
}

const COLLECTIONS = Object.freeze({
  projects: {
    form: "#profile-form", container: "#projects-editor", empty: "هنوز پروژه‌ای ثبت نشده است.", itemLabel: "پروژه",
    fields: [["title", "عنوان پروژه", "input"], ["type", "دسته‌بندی و تاریخ", "input"], ["description", "توضیحات", "textarea"], ["tag", "برچسب", "input"], ["accent", "رنگ تأکیدی", "input"]],
    blank: { title: "", type: "", description: "", tag: "", accent: "blue" }
  },
  experience: {
    form: "#profile-form", container: "#experience-editor", empty: "هنوز سابقه‌ای ثبت نشده است.", itemLabel: "تجربه",
    fields: [["period", "بازهٔ زمانی", "input"], ["company", "سازمان یا مجموعه", "input"], ["role", "عنوان مسئولیت", "input"], ["description", "شرح فعالیت", "textarea"]],
    blank: { period: "", company: "", role: "", description: "" }
  },
  posts: {
    form: "#profile-form", container: "#posts-editor", empty: "هنوز یادداشتی ثبت نشده است.", itemLabel: "یادداشت",
    fields: [["slug", "شناسهٔ نشانی (فقط حروف انگلیسی و خط تیره)", "input"], ["title", "عنوان", "input"], ["excerpt", "خلاصه", "textarea"], ["content", "متن کامل", "textarea"], ["date", "تاریخ انتشار", "input"], ["readTime", "زمان مطالعه", "input"]],
    blank: { slug: "", title: "", excerpt: "", content: "", date: "", readTime: "" }
  },
  stats: {
    form: "#profile-form", container: "#stats-editor", empty: "هنوز شاخصی ثبت نشده است.", itemLabel: "شاخص",
    fields: [["value", "مقدار", "input"], ["label", "عنوان شاخص", "input"]],
    blank: { value: "", label: "" }
  },
  socials: {
    form: "#profile-form", container: "#socials-editor", empty: "هنوز پیوندی ثبت نشده است.", itemLabel: "پیوند",
    fields: [["label", "عنوان پیوند", "input"], ["href", "نشانی (URL)", "input"]],
    blank: { label: "", href: "" }
  },
  navigation: {
    form: "#settings-form", container: "#navigation-editor", empty: "پیوندی در منو ثبت نشده است.", itemLabel: "پیوند منو",
    fields: [["label", "عنوان", "input"], ["href", "مسیر یا نشانی", "input"]],
    blank: { label: "", href: "/" }
  },
  testimonials: {
    form: "#profile-form", container: "#testimonials-editor", empty: "دیدگاهی ثبت نشده است.", itemLabel: "دیدگاه",
    fields: [["quote", "متن دیدگاه", "textarea"], ["author", "نام نویسنده", "input"], ["role", "عنوان یا ارتباط", "input"]],
    blank: { quote: "", author: "", role: "" }
  }
});

function collectionForm(name) {
  return $(COLLECTIONS[name].form);
}

function readCollection(name) {
  const hidden = collectionForm(name).elements[name];
  try {
    const parsed = JSON.parse(hidden.value || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function syncCollection(name) {
  const config = COLLECTIONS[name];
  const container = $(config.container);
  const items = [...container.querySelectorAll(".collection-card")].map((card) => {
    let item = {};
    try { item = JSON.parse(card.dataset.original || "{}"); } catch { item = {}; }
    card.querySelectorAll("[data-collection-field]").forEach((field) => {
      item[field.dataset.collectionField] = field.value;
    });
    return item;
  });
  collectionForm(name).elements[name].value = JSON.stringify(items, null, 2);
}

function renderCollection(name, items) {
  const config = COLLECTIONS[name];
  const container = $(config.container);
  if (!container) return;
  container.replaceChildren();
  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "collection-empty";
    empty.textContent = config.empty;
    container.append(empty);
  }
  items.forEach((item, index) => {
    const card = document.createElement("fieldset");
    card.className = "collection-card";
    card.dataset.original = JSON.stringify(item);
    const legend = document.createElement("legend");
    legend.textContent = config.itemLabel + " " + (index + 1);
    card.append(legend);
    const grid = document.createElement("div");
    grid.className = "collection-fields";
    for (const [key, labelText, elementType] of config.fields) {
      const label = document.createElement("label");
      label.textContent = labelText;
      const field = document.createElement(elementType);
      field.dataset.collectionField = key;
      field.value = item[key] ?? "";
      field.maxLength = key === "content" || key === "description" || key === "quote" ? 10000 : 500;
      if (elementType === "textarea") field.rows = key === "content" ? 6 : 3;
      if (key === "slug") {
        field.maxLength = 100;
        field.pattern = "[a-zA-Z0-9-]+";
        field.autocapitalize = "off";
        field.spellcheck = false;
      }
      field.addEventListener("input", () => syncCollection(name));
      label.append(field);
      grid.append(label);
    }
    const actions = document.createElement("div");
    actions.className = "collection-card-actions";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "ghost danger-action";
    remove.textContent = "حذف " + config.itemLabel;
    remove.setAttribute("aria-label", "حذف " + config.itemLabel + " " + (index + 1));
    remove.addEventListener("click", () => {
      const next = readCollection(name);
      next.splice(index, 1);
      renderCollection(name, next);
    });
    actions.append(remove);
    card.append(grid, actions);
    container.append(card);
  });
  syncCollection(name);
}

document.querySelectorAll("[data-add-collection]").forEach((button) => {
  button.addEventListener("click", () => {
    const name = button.dataset.addCollection;
    if (!COLLECTIONS[name]) return;
    const items = readCollection(name);
    items.push({ ...COLLECTIONS[name].blank });
    renderCollection(name, items);
    const container = $(COLLECTIONS[name].container);
    container.querySelector(".collection-card:last-child [data-collection-field]")?.focus();
  });
});

function fillProfile(profile) {
  const form = $("#profile-form");
  for (const key of ["name", "role", "location", "bio", "avatar"]) form.elements[key].value = profile[key] || "";
  form.elements.skills.value = (profile.skills || []).join("\n");
  renderCollection("stats", profile.stats || []);
  renderCollection("socials", profile.socials || []);
  renderCollection("projects", profile.projects || []);
  renderCollection("experience", profile.experience || []);
  renderCollection("testimonials", currentSite.testimonials || []);
}

function fillSite(site) {
  currentSite = site;
  fillProfile(site.profile);
  fillEnglishOverrides(site);
  const form = $("#profile-form");
  form.elements.services.value = (site.services || []).join("\n");
  renderCollection("posts", site.posts || []);
  const settings = $("#settings-form");
  for (const key of ["siteName", "tagline", "description", "accent", "defaultTheme"]) settings.elements[key].value = site.settings?.[key] || "";
  settings.elements.showAvailability.checked = site.settings?.showAvailability !== false;
  renderCollection("navigation", site.navigation || []);
}
function formatMediaBytes(bytes) {
  const parsed = Number(bytes);
  const value = Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
  const number = (amount, digits) => amount.toLocaleString("fa-IR", { maximumFractionDigits: digits });
  if (value < 1024) return number(value, 0) + " بایت";
  if (value < 1024 * 1024) return number(value / 1024, 1) + " کیلوبایت";
  return number(value / (1024 * 1024), 2) + " مگابایت";
}

function mediaUrlIsReferenced(url) {
  const profileForm = $("#profile-form");
  const settingsForm = $("#settings-form");
  const englishForm = $("#english-content-form");
  const pending = {
    saved: currentSite,
    profile: profileForm ? Object.fromEntries(new FormData(profileForm)) : null,
    settings: settingsForm ? Object.fromEntries(new FormData(settingsForm)) : null,
    english: englishForm ? Object.fromEntries(new FormData(englishForm)) : null
  };
  return JSON.stringify(pending).includes(url);
}

function renderMediaLibrary() {
  const container = $("#media-library-items");
  const loadMore = $("#load-more-media");
  if (!container) return;
  container.replaceChildren();
  if (!mediaItems.length) {
    container.textContent = "کتابخانه رسانه خالی است. با بارگذاری تصویر پروفایل، فایل‌ها اینجا نمایش داده می‌شوند.";
    if (loadMore) loadMore.hidden = true;
    return;
  }
  for (const file of mediaItems.slice(0, mediaVisibleCount)) {
    if (!file || typeof file.url !== "string") continue;
    const card = document.createElement("article");
    card.className = "media-card";
    const image = document.createElement("img");
    image.src = file.url;
    image.alt = "پیش‌نمایش " + String(file.id || "تصویر") + "." + String(file.extension || "");
    image.loading = "lazy";
    image.decoding = "async";
    const details = document.createElement("div");
    details.className = "media-card-details";
    const name = document.createElement("strong");
    name.textContent = String(file.id || "") + "." + String(file.extension || "");
    const meta = document.createElement("small");
    meta.textContent = String(file.mimeType || "image") + " · " + formatMediaBytes(file.size) + " · " + new Date(file.createdAt).toLocaleDateString("fa-IR");
    details.append(name, meta);
    const actions = document.createElement("div");
    actions.className = "media-card-actions";
    const select = document.createElement("button");
    select.type = "button";
    select.className = "ghost";
    select.setAttribute("data-media-select", file.id);
    select.textContent = "انتخاب برای تصویر پروفایل";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "ghost danger";
    remove.setAttribute("data-media-delete", file.id);
    remove.textContent = "حذف فایل";
    actions.append(select, remove);
    card.append(image, details, actions);
    container.append(card);
  }
  if (loadMore) loadMore.hidden = mediaVisibleCount >= mediaItems.length;
}

async function loadMediaLibrary() {
  const container = $("#media-library-items");
  const usage = $("#media-usage");
  const refresh = $("#refresh-media");
  const message = $("#media-library-status");
  if (!container || !usage || !refresh || !message) return;
  refresh.disabled = true;
  status(message, "");
  try {
    const result = await request("/api/admin/uploads");
    mediaItems = Array.isArray(result.items) ? result.items : [];
    mediaVisibleCount = 24;
    const totalBytes = mediaItems.reduce((sum, file) => sum + (Number(file.size) || 0), 0);
    const maxFiles = Number.isSafeInteger(result.maxFiles) ? result.maxFiles : 0;
    const maxBytes = Number.isSafeInteger(result.maxBytes) ? result.maxBytes : 0;
    usage.textContent = mediaItems.length + " / " + maxFiles + " فایل · مجموع " + formatMediaBytes(totalBytes) + " · سقف هر فایل " + formatMediaBytes(maxBytes);
    renderMediaLibrary();
  } catch (error) {
    container.textContent = "بارگذاری کتابخانه رسانه ممکن نشد.";
    status(message, error.message, true);
    throw error;
  } finally {
    refresh.disabled = false;
  }
}
function fillEnglishOverrides(site) {
  const form = $("#english-content-form");
  if (!form) return;
  form.elements.profileOverride.value = JSON.stringify(site.profile?.i18n?.en || {}, null, 2);
  form.elements.siteOverride.value = JSON.stringify(site.i18n?.en || {}, null, 2);
}

function parseOverrideObject(value, label) {
  let parsed;
  try { parsed = JSON.parse(value || "{}"); } catch { throw new Error("JSON ترجمهٔ " + label + " معتبر نیست."); }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("ترجمهٔ " + label + " باید یک شیء JSON باشد.");
  }
  return parsed;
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
  try {
    const site = await request("/api/admin/site");
    fillSite(site);
    loginView.hidden = true;
    dashboard.hidden = false;
    dashboard.focus();
    await loadIdentity();
    await Promise.all([
      loadMessages().catch((error) => status($("#messages-status"), error.message, true)),
      loadStats().catch((error) => status($("#metrics-status"), error.message, true)),
      loadSessions().catch((error) => status($("#sessions-status"), error.message, true)),
      loadNotifications(),
      loadMediaLibrary().catch((error) => status($("#media-library-status"), error.message, true))
    ]);
    clearInterval(notificationTimer);
    notificationTimer = setInterval(loadNotifications, 60_000);
    if (can("backups:manage")) {
      try {
        await refreshBackups();
        await refreshMessageBackups();
      } catch (error) {
        status($("#backup-status"), error.message, true);
      }
    }
  } catch (error) {
    loginView.hidden = false;
    dashboard.hidden = true;
    status($("#login-status"), error.status === 401 || error.status === 403 ? "نشست مدیریت معتبر نیست. دوباره وارد شوید." : error.message || "بارگذاری پنل مدیریت ممکن نشد.", true);
  }
}
async function loadSessions() {
  status($("#sessions-status"), "");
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
      } catch (error) { status($("#sessions-status"), error.message, true); revoke.disabled = false; }
    });
    row.append(detail, revoke);
    container.append(row);
  }
}
$("#refresh-sessions").addEventListener("click", () => loadSessions().catch((error) => status($("#sessions-status"), error.message, true)));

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
  $("#messages").innerHTML = messageItems.length ? messageItems.map((item) => `<article class="message"><strong>${escapeHtml(item.name)}</strong><a href="mailto:${escapeHtml(item.email)}">${escapeHtml(item.email)}</a><time>${new Date(item.createdAt).toLocaleString("fa-IR")} · ${escapeHtml(item.status || "unread")}</time><p>${escapeHtml(item.message)}</p><div class="message-actions"><button class="ghost message-action" data-id="${escapeHtml(item.id)}" data-status="read">علامت‌گذاری به‌عنوان خوانده‌شده</button><button class="ghost message-action" data-id="${escapeHtml(item.id)}" data-status="archived">بایگانی</button><button class="ghost message-delete" data-id="${escapeHtml(item.id)}">حذف</button></div></article>`).join("") : "<p class=\"muted\">پیامی با این فیلتر پیدا نشد.</p>";
  status($("#messages-status"), "");
  $("#message-count").textContent = `نمایش ${messageItems.length} از ${messageTotal} پیام`;
  $("#load-more-messages").hidden = messageItems.length >= messageTotal;
  document.querySelectorAll(".message-action").forEach((button) => button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      await request(`/api/admin/messages/${encodeURIComponent(button.dataset.id)}`, { method: "PATCH", body: JSON.stringify({ status: button.dataset.status }) });
      await loadMessages(true);
      await loadStats();
    } catch (error) { status($("#messages-status"), error.message, true); button.disabled = false; }
  }));
  document.querySelectorAll(".message-delete").forEach((button) => button.addEventListener("click", async () => {
    if (!window.confirm("این پیام برای همیشه حذف شود؟ این عملیات قابل بازگشت نیست.")) return;
    button.disabled = true;
    try {
      await request(`/api/admin/messages/${encodeURIComponent(button.dataset.id)}`, { method: "DELETE" });
      await loadMessages(true);
      await loadStats();
    } catch (error) { status($("#messages-status"), error.message, true); button.disabled = false; }
  }));
}
async function loadMessages(reset = true) {
  status($("#messages-status"), "");
  if (reset) messageItems = [];
  const filter = $("#message-filter").value;
  const query = new URLSearchParams({ limit: String(messagePageSize), offset: String(messageItems.length), status: filter });
  const page = await request(`/api/admin/messages?${query}`);
  messageTotal = page.total;
  messageItems.push(...page.items);
  renderMessages();
}
async function loadStats() {
  status($("#metrics-status"), "");
  const [stats, metrics] = await Promise.all([request("/api/admin/stats"), request("/metrics")]);
  $("#metrics").innerHTML = `<div class="metric"><strong>${stats.messages.total}</strong><span>کل پیام‌ها</span></div><div class="metric"><strong>${stats.messages.unread}</strong><span>خوانده‌نشده</span></div><div class="metric"><strong>${metrics.uptimeSeconds}</strong><span>ثانیه uptime</span></div><div class="metric"><strong>${metrics.requests}</strong><span>درخواست‌ها</span></div><div class="metric"><strong>${metrics.errors}</strong><span>خطاهای سرور</span></div>`;
}
let notificationTimer;
async function loadNotifications() {
  status($("#notifications-status"), "");
  try {
    const result = await request("/api/notifications?limit=8");
    const container = $("#notifications");
    container.replaceChildren();
    if (!result.items.length) {
      container.innerHTML = '<p class="muted">اعلان جدیدی ندارید.</p>';
      return;
    }
    for (const item of result.items) {
      const row = document.createElement("article");
      row.className = `message notification${item.read ? " is-read" : ""}`;
      const title = document.createElement("strong");
      title.textContent = item.title;
      const time = document.createElement("time");
      time.textContent = new Date(item.createdAt).toLocaleString("fa-IR");
      const body = document.createElement("p");
      body.textContent = item.body;
      const actions = document.createElement("div");
      actions.className = "message-actions";
      const safeLink = safeAdminLink(item.link);
      if (safeLink) {
        const link = document.createElement("a");
        link.href = safeLink;
        link.textContent = "مشاهده";
        actions.append(link);
      }
      if (!item.read) {
        const button = document.createElement("button");
        button.className = "ghost";
        button.type = "button";
        button.textContent = "خوانده شد";
        button.addEventListener("click", async () => {
          button.disabled = true;
          try {
            await request(`/api/notifications/${encodeURIComponent(item.id)}`, { method: "PATCH", body: JSON.stringify({ read: true }) });
            await loadNotifications();
          } catch (error) {
            status($("#notifications-status"), error.message, true);
            button.disabled = false;
          }
        });
        actions.append(button);
      }
      row.append(title, time, body, actions);
      container.append(row);
    }
  } catch (error) {
    status($("#notifications-status"), error.message, true);
    $("#notifications").textContent = error.message;
  }
}
$("#mark-notifications-read").addEventListener("click", async () => {
  try {
    await request("/api/notifications/read-all", { method: "POST", body: "{}" });
    await loadNotifications();
  } catch (error) {
    status($("#notifications-status"), error.message, true);
  }
});

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]);
$("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    const data = new FormData(form);
    const email = String(data.get("email") || "").trim();
    const password = data.get("password");
    await request("/api/admin/login", {
      method: "POST",
      body: JSON.stringify(email ? { email, password } : { password })
    });
    sessionExpired = false;
    status($("#login-status"), "ورود موفق بود. در حال بارگذاری پنل…");
    await loadDashboard();
  } catch (error) {
    status($("#login-status"), error.message, true);
  } finally {
    button.disabled = false;
  }
});
$("#create-backup").addEventListener("click", async () => {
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
$("#refresh-media").addEventListener("click", () => loadMediaLibrary().catch((error) => status($("#media-library-status"), error.message, true)));
$("#load-more-media").addEventListener("click", () => {
  mediaVisibleCount = Math.min(mediaItems.length, mediaVisibleCount + 24);
  renderMediaLibrary();
});
$("#media-library-items").addEventListener("click", async (event) => {
  const selectButton = event.target.closest("[data-media-select]");
  if (selectButton) {
    const file = mediaItems.find((item) => item.id === selectButton.getAttribute("data-media-select"));
    if (!file) return;
    $("#profile-form").elements.avatar.value = file.url;
    status($("#save-status"), "تصویر انتخاب شد؛ برای اعمال در سایت، تغییرات پروفایل را ذخیره کنید.");
    return;
  }
  const deleteButton = event.target.closest("[data-media-delete]");
  if (!deleteButton) return;
  const file = mediaItems.find((item) => item.id === deleteButton.getAttribute("data-media-delete"));
  if (!file) return;
  if (mediaUrlIsReferenced(file.url)) {
    status($("#media-library-status"), "این فایل در محتوای ذخیره‌شده یا فرم فعلی استفاده می‌شود؛ ابتدا نشانی آن را از محتوا حذف و ذخیره کنید.", true);
    return;
  }
  if (!confirm("این تصویر برای همیشه حذف شود؟")) return;
  deleteButton.disabled = true;
  try {
    await request("/api/admin/uploads/" + encodeURIComponent(file.id), { method: "DELETE" });
    await loadMediaLibrary();
    status($("#media-library-status"), "فایل رسانه حذف شد.");
  } catch (error) {
    status($("#media-library-status"), error.message, true);
    deleteButton.disabled = false;
  }
});
$("#avatar-upload").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  const message = $("#save-status");
  try {
    status(message, "در حال بارگذاری تصویر...");
    const response = await fetch("/api/admin/uploads", {
      method: "POST",
      headers: { "Content-Type": file.type },
      body: file
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "بارگذاری تصویر انجام نشد.");
    $("#profile-form").elements.avatar.value = data.file.url;
    await loadMediaLibrary().catch((refreshError) => status($("#media-library-status"), refreshError.message, true));
    status(message, "تصویر بارگذاری شد؛ برای ذخیره، «ذخیره تغییرات» را بزنید.");
  } catch (error) {
    status(message, error.message, true);
  } finally {
    event.target.value = "";
  }
});

$("#save-english-content").addEventListener("click", async () => {
  const button = $("#save-english-content");
  try {
    button.disabled = true;
    const form = $("#english-content-form");
    const profileOverride = parseOverrideObject(form.elements.profileOverride.value, "پروفایل");
    const siteOverride = parseOverrideObject(form.elements.siteOverride.value, "سایت");
    status($("#english-content-status"), "در حال ذخیره ترجمه‌ها…");
    const nextSite = {
      ...currentSite,
      profile: {
        ...currentSite.profile,
        i18n: { ...(currentSite.profile.i18n || {}), en: profileOverride }
      },
      i18n: { ...(currentSite.i18n || {}), en: siteOverride }
    };
    const saved = await request("/api/admin/site", { method: "PUT", body: JSON.stringify(nextSite) });
    currentSite = { ...saved.site, revision: saved.revision };
    fillEnglishOverrides(currentSite);
    status($("#english-content-status"), "ترجمه‌های انگلیسی ذخیره شد.");
  } catch (error) {
    status($("#english-content-status"), error.message, true);
  } finally {
    button.disabled = false;
  }
});
$("#save-profile").addEventListener("click", async () => {
  const button = $("#save-profile");
  const form = $("#profile-form");
  const settings = $("#settings-form");
  button.disabled = true;
  status($("#save-status"), "در حال ذخیره تغییرات…");
  try {
    const payload = Object.fromEntries(new FormData(form));
    payload.skills = payload.skills.split("\n").map((item) => item.trim()).filter(Boolean);
    payload.stats = JSON.parse(payload.stats);
    payload.socials = JSON.parse(payload.socials);
    payload.projects = JSON.parse(payload.projects);
    payload.experience = JSON.parse(payload.experience);
    payload.services = payload.services.split("\n").map((item) => item.trim()).filter(Boolean);
    payload.posts = JSON.parse(payload.posts);
    payload.testimonials = JSON.parse(payload.testimonials);

    const nextSettings = Object.fromEntries(new FormData(settings));
    nextSettings.showAvailability = settings.elements.showAvailability.checked;
    const navigation = JSON.parse(nextSettings.navigation);
    delete nextSettings.navigation;

    const { services, posts, testimonials, ...profileFields } = payload;
    if (posts.some((post) => !/^[a-z0-9-]+$/i.test(post.slug) || !post.title.trim())) {
      throw new Error("برای هر یادداشت، شناسهٔ انگلیسی معتبر و عنوان وارد کنید.");
    }
    const slugs = posts.map((post) => post.slug.toLowerCase());
    if (new Set(slugs).size !== slugs.length) throw new Error("شناسهٔ یادداشت‌ها باید یکتا باشد.");
    if (payload.projects.some((project) => !project.title.trim())) throw new Error("عنوان همهٔ پروژه‌ها را وارد کنید.");
    if (payload.experience.some((item) => !item.company.trim() || !item.role.trim())) throw new Error("سازمان و عنوان مسئولیت هر تجربه را وارد کنید.");
    if (payload.stats.some((item) => !item.value.trim() || !item.label.trim())) throw new Error("مقدار و عنوان همهٔ شاخص‌ها را کامل کنید.");
    if (payload.socials.some((item) => !item.label.trim() || !item.href.trim())) throw new Error("عنوان و نشانی همهٔ پیوندهای اجتماعی را کامل کنید.");
    if (navigation.some((item) => !item.label.trim() || !item.href.trim())) throw new Error("عنوان و مسیر همهٔ پیوندهای منو را کامل کنید.");
    if (testimonials.some((item) => !item.quote.trim() || !item.author.trim())) throw new Error("متن و نام نویسندهٔ همهٔ دیدگاه‌ها را کامل کنید.");

    const nextSite = {
      ...currentSite,
      settings: { ...currentSite.settings, ...nextSettings },
      navigation,
      services,
      posts,
      testimonials,
      profile: { ...currentSite.profile, ...profileFields }
    };
    const saved = await request("/api/admin/site", { method: "PUT", body: JSON.stringify(nextSite) });
    currentSite = { ...nextSite, revision: saved.revision };
    status($("#save-status"), "تمام تغییرات ذخیره شد.");
    status($("#settings-status"), "تنظیمات ذخیره شد.");
  } catch (error) {
    status($("#save-status"), error.message, true);
    status($("#settings-status"), error.message, true);
  } finally {
    button.disabled = false;
  }
});
$("#refresh-messages").addEventListener("click", () => loadMessages(true).catch((error) => status($("#messages-status"), error.message, true)));
$("#load-more-messages").addEventListener("click", () => loadMessages(false).catch((error) => status($("#messages-status"), error.message, true)));
$("#message-filter").addEventListener("change", () => loadMessages(true).catch((error) => status($("#messages-status"), error.message, true)));
$("#owner-password-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const currentPassword = form.elements.currentPassword.value;
  const newPassword = form.elements.newPassword.value;
  const confirmPassword = form.elements.confirmPassword.value;
  const button = form.querySelector('button[type="submit"]');
  if (newPassword !== confirmPassword) {
    status($("#owner-password-status"), "تکرار رمز جدید با رمز واردشده یکسان نیست.", true);
    return;
  }
  button.disabled = true;
  try {
    const result = await request("/api/admin/password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword })
    });
    form.reset();
    status($("#owner-password-status"), result.message);
    setTimeout(() => location.reload(), 900);
  } catch (error) {
    status($("#owner-password-status"), error.message, true);
    button.disabled = false;
  }
});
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
$("#logout").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await request("/api/admin/logout", { method: "POST" });
    location.reload();
  } catch (error) {
    status($("#save-status"), error.message, true);
    button.disabled = false;
  }
});
$("#export-data").addEventListener("click", async () => { try { const data = await request("/api/admin/export"); const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }); const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(link.href); } catch (error) { status($("#save-status"), error.message, true); } });

loadDashboard();
const tabs = [...document.querySelectorAll(".tab")];
const visibleTabs = () => tabs.filter((tab) => !tab.hidden);
const activateTab = (tab) => {
  if (!tab) return;
  tabs.forEach((item) => { item.classList.toggle("active", item === tab); item.setAttribute("aria-selected", String(item === tab)); item.tabIndex = item === tab ? 0 : -1; });
  document.querySelectorAll(".tab-content").forEach((item) => { item.hidden = item.id !== tab.dataset.tab; });
};
tabs.forEach((tab) => {
  tab.addEventListener("click", () => activateTab(tab));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const list = visibleTabs();
    const index = list.indexOf(tab);
    if (index < 0) return;
    const rtl = document.documentElement.dir === "rtl";
    const delta = rtl ? (event.key === "ArrowLeft" ? 1 : -1) : (event.key === "ArrowRight" ? 1 : -1);
    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? list.length - 1 : (index + delta + list.length) % list.length;
    list[nextIndex].focus();
    activateTab(list[nextIndex]);
  });
});
const initialTab = visibleTabs().find((tab) => tab.getAttribute("aria-selected") === "true") || visibleTabs()[0];
if (initialTab) activateTab(initialTab);
