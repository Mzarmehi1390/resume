const collectionLabels = { projects: "پروژه", experience: "تجربه", posts: "مطلب", navigation: "پیوند" };
const collectionFields = {
  projects: [
    ["title", "عنوان پروژه"], ["type", "نوع"], ["description", "توضیحات", true],
    ["tag", "برچسب"], ["accent", "رنگ accent"]
  ],
  experience: [
    ["period", "بازه زمانی"], ["company", "شرکت"], ["role", "عنوان شغلی"],
    ["description", "توضیحات", true]
  ],
  posts: [
    ["slug", "شناسه لاتین"], ["title", "عنوان"], ["excerpt", "خلاصه", true],
    ["content", "متن کامل", true], ["date", "تاریخ"], ["readTime", "زمان مطالعه"]
  ],
  navigation: [["label", "عنوان"], ["href", "نشانی / مسیر"]]
};
const collectionItems = new Map();
function setupCollectionEditor(name, label) {
  const textarea = document.querySelector(`[name="${name}"]`);
  if (!textarea) return;
  const editor = document.createElement("div");
  editor.className = "collection-editor";
  editor.setAttribute("aria-label", `ویرایشگر ${label}`);
  const toolbar = document.createElement("div");
  toolbar.className = "collection-toolbar";
  const count = document.createElement("span");
  count.className = "muted";
  const add = document.createElement("button");
  add.type = "button";
  add.textContent = `افزودن ${collectionLabels[name]}`;
  add.addEventListener("click", () => {
    const item = Object.fromEntries(collectionFields[name].map(([key]) => [key, ""]));
    collectionItems.get(name).push(item);
    syncCollection(name);
    renderCollection(name);
  });
  toolbar.append(count, add);
  const list = document.createElement("div");
  list.className = "collection-list";
  editor.append(toolbar, list);
  textarea.hidden = true;
  textarea.setAttribute("aria-hidden", "true");
  textarea.before(editor);
  collectionItems.set(name, []);
  editor.dataset.collection = name;
  editor._count = count;
  editor._list = list;
  editor.addEventListener("input", (event) => {
    const field = event.target.closest("[data-field]");
    if (!field) return;
    const item = collectionItems.get(name)[Number(field.dataset.index)];
    if (item) {
      item[field.dataset.field] = field.value;
      syncCollection(name);
    }
  });
}
function syncCollection(name) {
  const textarea = document.querySelector(`[name="${name}"]`);
  if (textarea) textarea.value = JSON.stringify(collectionItems.get(name) || []);
}
function setCollection(name, entries) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  collectionItems.set(name, safeEntries.map((entry) => ({ ...entry })));
  syncCollection(name);
  renderCollection(name);
}
function renderCollection(name) {
  const editor = document.querySelector(`.collection-editor[data-collection="${name}"]`);
  if (!editor) return;
  const items = collectionItems.get(name) || [];
  editor._count.textContent = `${items.length} مورد`;
  editor._list.replaceChildren();
  items.forEach((item, index) => {
    const card = document.createElement("fieldset");
    card.className = "collection-item";
    const legend = document.createElement("legend");
    legend.textContent = `${collectionLabels[name]} ${index + 1}`;
    card.append(legend);
    for (const [key, title, multiline] of collectionFields[name]) {
      const label = document.createElement("label");
      label.textContent = title;
      const field = document.createElement(multiline ? "textarea" : "input");
      if (multiline) field.rows = key === "content" ? 8 : 3;
      field.value = item[key] == null ? "" : String(item[key]);
      field.dataset.field = key;
      field.dataset.index = String(index);
      field.setAttribute("aria-label", `${title}، مورد ${index + 1}`);
      label.append(field);
      card.append(label);
    }
    const actions = document.createElement("div");
    actions.className = "collection-actions";
    for (const [action, title, disabled] of [
      ["up", "انتقال به بالا", index === 0],
      ["down", "انتقال به پایین", index === items.length - 1],
      ["remove", "حذف", false]
    ]) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = action === "remove" ? "ghost danger" : "ghost";
      button.textContent = title;
      button.disabled = disabled;
      button.addEventListener("click", () => {
        if (action === "remove") items.splice(index, 1);
        else {
          const target = action === "up" ? index - 1 : index + 1;
          [items[index], items[target]] = [items[target], items[index]];
        }
        syncCollection(name);
        renderCollection(name);
      });
      actions.append(button);
    }
    card.append(actions);
    editor._list.append(card);
  });
}
for (const [name, label] of [["projects", "پروژه‌ها"], ["experience", "تجربه‌ها"], ["posts", "مطالب"], ["navigation", "پیوندها"]]) {
  setupCollectionEditor(name, label);
}
const $ = (s) => document.querySelector(s);
const loginView = $("#login-view"), dashboard = $("#dashboard");
const status = (element, text, error = false) => { element.textContent = text; element.className = error ? "error" : "success"; element.setAttribute("role", error ? "alert" : "status"); };
let sessionExpired = false;
function expireAdminSession() {
  if (sessionExpired) return;
  sessionExpired = true;
  clearInterval(notificationTimer);
  currentSite = null;
  restorePreview = null;
  messageBackupPreview = null;
  messageItems = [];
  messageTotal = 0;
  $("#profile-form").reset();
  $("#settings-form").reset();
  $("#login-form").reset();
  $("#messages").replaceChildren();
  $("#users-list")?.replaceChildren();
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
let currentUser = null;
let capabilities = [];
const roleLabels = { admin: "مدیر", editor: "ویرایشگر", member: "عضو" };
function can(capability) {
  return capabilities.includes(capability);
}

async function loadIdentity() {
  const me = await request("/api/admin/me");
  currentUser = me.user;
  capabilities = me.capabilities || [];
  $("#dashboard-greeting").textContent = `سلام، ${me.user?.name || "مدیر"}`;
  $("#dashboard-role").textContent = roleLabels[me.role] || me.role;
  $("#users-tab-btn").hidden = !can("users:manage");
  $("#publish-draft").hidden = !can("content:publish");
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
function fillProfile(profile) {
  const form = $("#profile-form");
  for (const key of ["name", "role", "location", "bio", "avatar"]) form.elements[key].value = profile[key] || "";
  form.elements.skills.value = (profile.skills || []).join("\n");
  setCollection("projects", profile.projects || []);
  setCollection("experience", profile.experience || []);
}
function fillSite(site) {
  currentSite = site;
  fillProfile(site.profile);
  const form = $("#profile-form");
  form.elements.services.value = (site.services || []).join("\n");
  setCollection("posts", site.posts || []);
  const settings = $("#settings-form");
  for (const key of ["siteName", "tagline", "description", "accent", "defaultTheme"]) settings.elements[key].value = site.settings?.[key] || "";
  settings.elements.showAvailability.checked = site.settings?.showAvailability !== false;
  setCollection("navigation", site.navigation || []);
  window.updatePageBuilder?.(site);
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
    await loadRevisions();
    await loadMessages();
    await loadStats();
    await loadSessions();
    await loadNotifications();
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
    if (can("users:manage")) await loadUsers();
  } catch (error) {
    loginView.hidden = false;
    dashboard.hidden = true;
    status($("#login-status"), error.status === 401 || error.status === 403 ? "نشست مدیریت معتبر نیست. دوباره وارد شوید." : error.message || "بارگذاری پنل مدیریت ممکن نشد.", true);
  }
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
  $("#messages").innerHTML = messageItems.length ? messageItems.map((item) => `<article class="message"><strong>${escapeHtml(item.name)}</strong><a href="mailto:${escapeHtml(item.email)}">${escapeHtml(item.email)}</a><time>${new Date(item.createdAt).toLocaleString("fa-IR")} · ${escapeHtml(item.status || "unread")}</time><p>${escapeHtml(item.message)}</p><div class="message-actions"><button class="ghost message-action" data-id="${escapeHtml(item.id)}" data-status="read">علامت‌گذاری به‌عنوان خوانده‌شده</button><button class="ghost message-action" data-id="${escapeHtml(item.id)}" data-status="archived">بایگانی</button><button class="ghost message-delete" data-id="${escapeHtml(item.id)}">حذف</button></div></article>`).join("") : "<p class=\"muted\">پیامی با این فیلتر پیدا نشد.</p>";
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
  document.querySelectorAll(".message-delete").forEach((button) => button.addEventListener("click", async () => {
    if (!window.confirm("این پیام برای همیشه حذف شود؟ این عملیات قابل بازگشت نیست.")) return;
    button.disabled = true;
    try {
      await request(`/api/admin/messages/${encodeURIComponent(button.dataset.id)}`, { method: "DELETE" });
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
let notificationTimer;
async function loadNotifications() {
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
      if (item.link) {
        const link = document.createElement("a");
        link.href = item.link;
        link.textContent = "مشاهده ↗";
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
            status($("#backup-status"), error.message, true);
            button.disabled = false;
          }
        });
        actions.append(button);
      }
      row.append(title, time, body, actions);
      container.append(row);
    }
  } catch (error) {
    $("#notifications").textContent = error.message;
  }
}
$("#mark-notifications-read").addEventListener("click", async () => {
  try {
    await request("/api/notifications/read-all", { method: "POST", body: "{}" });
    await loadNotifications();
  } catch (error) {
    status($("#backup-status"), error.message, true);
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
    status(message, "تصویر بارگذاری شد؛ برای ذخیره، «ذخیره تغییرات» را بزنید.");
  } catch (error) {
    status(message, error.message, true);
  } finally {
    event.target.value = "";
  }
});

$("#save-profile").addEventListener("click", async () => { const form = $("#profile-form"); const settings = $("#settings-form"); try { const payload = Object.fromEntries(new FormData(form)); payload.skills = payload.skills.split("\n").map((item) => item.trim()).filter(Boolean); payload.services = payload.services.split("\n").map((item) => item.trim()).filter(Boolean); payload.projects = JSON.parse(payload.projects); payload.experience = JSON.parse(payload.experience); payload.posts = JSON.parse(payload.posts); const nextSettings = Object.fromEntries(new FormData(settings)); nextSettings.showAvailability = settings.elements.showAvailability.checked; nextSettings.navigation = JSON.parse(nextSettings.navigation); const saved = await request("/api/admin/site", { method: "PUT", body: JSON.stringify({ ...currentSite, ...payload, profile: { ...currentSite.profile, ...payload }, settings: { ...currentSite.settings, ...nextSettings }, services: payload.services, posts: payload.posts }) }); currentSite = { ...currentSite, ...(saved.site || {}), revision: saved.draftRevision, draftRevision: saved.draftRevision, publishedRevision: saved.publishedRevision }; status($("#save-status"), "پیش‌نویس ذخیره شد؛ برای اعمال روی سایت، آن را منتشر کنید."); status($("#settings-status"), "تنظیمات ذخیره شد."); } catch (error) { status($("#save-status"), error.message, true); status($("#settings-status"), error.message, true); } });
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

let userItems = [];
let userTotal = 0;
function renderUsers() {
  $("#user-count").textContent = `نمایش ${userItems.length} از ${userTotal} کاربر`;
  if (!userItems.length) {
    $("#users-list").innerHTML = '<p class="muted">کاربری با این فیلتر پیدا نشد.</p>';
    return;
  }
  $("#users-list").innerHTML = userItems.map((user) => `<article class="user-row" data-id="${escapeHtml(user.id)}" data-status="${escapeHtml(user.status)}">
    <div class="user-main"><strong>${escapeHtml(user.name)}</strong><span>${escapeHtml(user.email)}</span>
    <small>${roleLabels[user.role] || escapeHtml(user.role)} · ${user.status === "active" ? "فعال" : "غیرفعال"}${user.lastLoginAt ? " · آخرین ورود: " + escapeHtml(new Date(user.lastLoginAt).toLocaleString("fa-IR")) : " · بدون ورود"}</small></div>
    <div class="user-actions">
      <label>نقش<select class="user-role">${["admin", "editor", "member"].map((role) => `<option value="${role}" ${user.role === role ? "selected" : ""}>${roleLabels[role]}</option>`).join("")}</select></label>
      <button class="ghost" type="button" data-action="toggle-status">${user.status === "active" ? "غیرفعال‌سازی" : "فعال‌سازی"}</button>
      <button class="ghost" type="button" data-action="reset-password">بازنشانی رمز</button>
      <button class="ghost" type="button" data-action="delete">حذف</button>
    </div>
  </article>`).join("");
}
async function loadUsers() {
  if (!can("users:manage")) return;
  const query = new URLSearchParams({
    limit: "50",
    offset: "0",
    q: $("#user-search").value.trim(),
    role: $("#user-role-filter").value,
    status: $("#user-status-filter").value
  });
  try {
    const page = await request(`/api/admin/users?${query}`);
    userItems = page.items;
    userTotal = page.total;
    renderUsers();
  } catch (error) {
    status($("#user-status"), error.message, true);
  }
}
$("#user-create-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    const payload = Object.fromEntries(new FormData(form));
    const result = await request("/api/admin/users", { method: "POST", body: JSON.stringify(payload) });
    form.reset();
    status($("#user-status"), `کاربر ${result.user.email} با نقش ${roleLabels[result.user.role]} ساخته شد.`);
    await loadUsers();
  } catch (error) {
    status($("#user-status"), error.message, true);
  } finally {
    button.disabled = false;
  }
});
$("#users-list").addEventListener("change", async (event) => {
  const select = event.target.closest(".user-role");
  if (!select) return;
  const row = select.closest(".user-row");
  select.disabled = true;
  try {
    await request(`/api/admin/users/${encodeURIComponent(row.dataset.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ role: select.value })
    });
    status($("#user-status"), "نقش کاربر تغییر کرد و نشست‌های قبلی او باطل شد.");
    await loadUsers();
    await loadSessions();
  } catch (error) {
    status($("#user-status"), error.message, true);
    await loadUsers();
  } finally {
    select.disabled = false;
  }
});
$("#users-list").addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const row = button.closest(".user-row");
  const id = row.dataset.id;
  try {
    if (button.dataset.action === "toggle-status") {
      const nextStatus = row.dataset.status === "active" ? "disabled" : "active";
      if (!window.confirm(nextStatus === "disabled" ? "این حساب غیرفعال شود؟ نشست‌های فعال آن بسته می‌شود." : "این حساب دوباره فعال شود؟")) return;
      button.disabled = true;
      await request(`/api/admin/users/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ status: nextStatus }) });
      status($("#user-status"), nextStatus === "disabled" ? "حساب غیرفعال شد." : "حساب فعال شد.");
      await loadUsers();
      await loadSessions();
    } else if (button.dataset.action === "reset-password") {
      const newPassword = window.prompt("رمز عبور جدید (حداقل ۱۰ نویسه) را وارد کنید:");
      if (newPassword === null) return;
      if (newPassword.length < 10) {
        status($("#user-status"), "رمز جدید باید حداقل ۱۰ نویسه باشد.", true);
        return;
      }
      button.disabled = true;
      await request(`/api/admin/users/${encodeURIComponent(id)}/password`, { method: "POST", body: JSON.stringify({ newPassword }) });
      status($("#user-status"), "رمز عبور بازنشانی شد و نشست‌های کاربر باطل شدند.");
      await loadSessions();
    } else if (button.dataset.action === "delete") {
      if (!window.confirm("این کاربر برای همیشه حذف شود؟")) return;
      button.disabled = true;
      await request(`/api/admin/users/${encodeURIComponent(id)}`, { method: "DELETE" });
      status($("#user-status"), "کاربر حذف شد.");
      await loadUsers();
      await loadSessions();
    }
  } catch (error) {
    status($("#user-status"), error.message, true);
    button.disabled = false;
  }
});
$("#refresh-users").addEventListener("click", loadUsers);
$("#user-role-filter").addEventListener("change", loadUsers);
$("#user-status-filter").addEventListener("change", loadUsers);
let userSearchTimer;
$("#user-search").addEventListener("input", () => {
  clearTimeout(userSearchTimer);
  userSearchTimer = setTimeout(loadUsers, 300);
});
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
    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? list.length - 1 : (index + (event.key === "ArrowLeft" ? -1 : 1) + list.length) % list.length;
    list[nextIndex].focus();
    activateTab(list[nextIndex]);
  });
});

async function loadRevisions() {
  if (!can("content:read")) return;
  const select = $("#revision-select");
  const previous = select.value;
  try {
    const result = await request("/api/admin/revisions");
    select.replaceChildren(new Option("انتخاب نسخه", ""));
    for (const revision of result.items) {
      select.add(new Option(`نسخه ${revision.revision} — ${new Date(revision.createdAt).toLocaleString("fa-IR")}`, revision.id));
    }
    if ([...select.options].some((option) => option.value === previous)) select.value = previous;
  } catch (error) { status($("#revision-status"), error.message, true); }
}
$("#publish-draft").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  if (!currentSite || !can("content:publish")) return;
  if (!window.confirm("این پیش‌نویس پس از انتشار برای همهٔ بازدیدکنندگان نمایش داده شود؟")) return;
  button.disabled = true;
  try {
    const result = await request("/api/admin/publish", {
      method: "POST",
      body: JSON.stringify({ expectedRevision: currentSite.draftRevision })
    });
    currentSite.revision = result.draftRevision;
    currentSite.draftRevision = result.draftRevision;
    currentSite.publishedRevision = result.publishedRevision;
    status($("#save-status"), `نسخهٔ ${result.publishedRevision} منتشر شد.`);
    await loadRevisions();
  } catch (error) { status($("#save-status"), error.message, true); }
  finally { button.disabled = false; }
});
$("#refresh-revisions").addEventListener("click", loadRevisions);
$("#restore-revision").addEventListener("click", async () => {
  const revisionId = $("#revision-select").value;
  if (!revisionId || !currentSite) {
    status($("#revision-status"), "ابتدا یک نسخه انتخاب کنید.", true);
    return;
  }
  if (!window.confirm("این نسخه به پیش‌نویس فعلی بازگردانده شود؟ برای عمومی شدن، انتشار جداگانه لازم است.")) return;
  try {
    const result = await request(`/api/admin/revisions/${encodeURIComponent(revisionId)}/restore`, {
      method: "POST",
      body: JSON.stringify({ expectedRevision: currentSite.draftRevision })
    });
    status($("#revision-status"), `نسخه به پیش‌نویس ${result.draftRevision} بازگردانده شد.`);
    await loadDashboard();
  } catch (error) { status($("#revision-status"), error.message, true); }
});
