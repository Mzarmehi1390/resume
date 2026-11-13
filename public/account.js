const $ = (selector) => document.querySelector(selector);
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[character]);
const formatDate = (value) => new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

const authView = $("#auth-view");
const dashboardView = $("#dashboard-view");
const authStatus = $("#auth-status");
dashboardView.tabIndex = -1;

function setStatus(element, text, isError = false) {
  element.textContent = text;
  element.className = isError ? "error" : "success";
  element.setAttribute("role", isError ? "alert" : "status");
}

function showInlineError(container, error) {
  container.replaceChildren();
  const message = document.createElement("p");
  message.className = "error";
  message.setAttribute("role", "alert");
  message.textContent = error.message;
  container.append(message);
}

async function request(url, options = {}, timeoutMs = 10_000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || "درخواست انجام نشد.");
      error.status = response.status;
      throw error;
    }
    return data;
  } catch (error) {
    if (error.name === "AbortError") throw new Error("پاسخ‌گویی سرور طول کشید. دوباره تلاش کنید.");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function activateTab(name) {
  const tabs = [...document.querySelectorAll("[data-auth-tab]")];
  const selected = tabs.find((tab) => tab.dataset.authTab === name);
  if (!selected) return;

  tabs.forEach((tab) => {
    const active = tab === selected;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  $("#login-form").hidden = name !== "login";
  $("#register-form").hidden = name !== "register";
}

function showAuth(message = "", isError = false) {
  authView.hidden = false;
  dashboardView.hidden = true;
  activateTab("login");
  authStatus.textContent = "";
  authStatus.className = "";
  if (message) setStatus(authStatus, message, isError);
  document.title = "ورود به حساب — پورتفولیو";
}

const authTabs = [...document.querySelectorAll("[data-auth-tab]")];
authTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    authStatus.textContent = "";
    activateTab(tab.dataset.authTab);
  });
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const index = authTabs.indexOf(tab);
    const rtl = document.documentElement.dir === "rtl";
    const delta = rtl ? (event.key === "ArrowLeft" ? 1 : -1) : (event.key === "ArrowRight" ? 1 : -1);
    const nextIndex = event.key === "Home" ? 0
      : event.key === "End" ? authTabs.length - 1
      : (index + delta + authTabs.length) % authTabs.length;
    authTabs[nextIndex].focus();
    activateTab(authTabs[nextIndex].dataset.authTab);
  });
});
activateTab(authTabs.find((tab) => tab.getAttribute("aria-selected") === "true")?.dataset.authTab || "login");

let currentUser = null;
let capabilities = [];

function showDashboard(me) {
  currentUser = me.user;
  capabilities = me.capabilities || [];
  authView.hidden = true;
  dashboardView.hidden = false;
  $("#welcome").textContent = `سلام، ${me.user.name}`;
  $("#account-email").textContent = me.user.email;
  $("#profile-form").elements.name.value = me.user.name;
  $("#profile-form").elements.email.value = me.user.email;
  document.title = `حساب ${me.user.name} — پورتفولیو`;
  dashboardView.focus();
  loadSessions();
  loadNotifications();
}

async function loadSessions() {
  const container = $("#sessions");
  try {
    const result = await request("/api/auth/sessions");
    container.replaceChildren();
    if (!result.items.length) {
      container.textContent = "نشست فعالی پیدا نشد.";
      return;
    }
    for (const session of result.items) {
      const row = document.createElement("div");
      row.className = "session-row";
      const detail = document.createElement("span");
      detail.innerHTML = `${escapeHtml(formatDate(session.createdAt))}${session.current ? '<span class="session-badge">این مرورگر</span>' : ""}`;
      const revoke = document.createElement("button");
      revoke.className = "ghost";
      revoke.type = "button";
      revoke.textContent = session.current ? "خروج از این نشست" : "ابطال نشست";
      revoke.addEventListener("click", async () => {
        revoke.disabled = true;
        try {
          await request(`/api/auth/sessions/${encodeURIComponent(session.id)}`, { method: "DELETE" });
          if (session.current) {
            showAuth("از این نشست خارج شدید.");
            return;
          }
          await loadSessions();
        } catch (error) {
          revoke.disabled = false;
          showInlineError($("#sessions"), error);
        }
      });
      row.append(detail, revoke);
      container.append(row);
    }
  } catch (error) {
    showInlineError(container, error);
  }
}

async function loadNotifications() {
  const container = $("#notifications");
  try {
    const result = await request("/api/notifications?limit=10");
    container.replaceChildren();
    if (!result.items.length) {
      container.innerHTML = '<p class="muted">اعلان جدیدی ندارید.</p>';
      return;
    }
    for (const item of result.items) {
      const row = document.createElement("div");
      row.className = `session-row notification${item.read ? " is-read" : ""}`;
      const detail = document.createElement("span");
      detail.textContent = item.title;
      const time = document.createElement("time");
      time.textContent = formatDate(item.createdAt);
      const actions = document.createElement("span");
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
            button.disabled = false;
            showInlineError($("#notifications"), error);
          }
        });
        actions.append(button);
      }
      row.append(detail, time, actions);
      container.append(row);
    }
  } catch (error) {
    showInlineError(container, error);
  }
}

$("#mark-notifications-read").addEventListener("click", async () => {
  try {
    await request("/api/notifications/read-all", { method: "POST", body: "{}" });
    await loadNotifications();
  } catch (error) {
    showInlineError($("#notifications"), error);
  }
});

$("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  button.disabled = true;
  setStatus(authStatus, "در حال ورود...");
  try {
    const payload = Object.fromEntries(new FormData(form));
    const me = await request("/api/auth/login", { method: "POST", body: JSON.stringify(payload) });
    setStatus(authStatus, "");
    showDashboard(me);
  } catch (error) {
    setStatus(authStatus, error.status === 401 ? "ایمیل یا رمز عبور نادرست است." : error.message, true);
  } finally {
    button.disabled = false;
  }
});

$("#register-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  button.disabled = true;
  setStatus(authStatus, "در حال ساخت حساب...");
  try {
    const payload = Object.fromEntries(new FormData(form));
    const me = await request("/api/auth/register", { method: "POST", body: JSON.stringify(payload) });
    setStatus(authStatus, "");
    showDashboard(me);
  } catch (error) {
    setStatus(authStatus, error.message, true);
  } finally {
    button.disabled = false;
  }
});

$("#profile-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    const payload = Object.fromEntries(new FormData(form));
    const result = await request("/api/auth/me", { method: "PATCH", body: JSON.stringify(payload) });
    currentUser = result.user;
    $("#welcome").textContent = `سلام، ${result.user.name}`;
    $("#account-email").textContent = result.user.email;
    setStatus($("#profile-status"), "مشخصات ذخیره شد.");
  } catch (error) {
    setStatus($("#profile-status"), error.message, true);
  } finally {
    button.disabled = false;
  }
});

$("#password-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    const payload = Object.fromEntries(new FormData(form));
    const result = await request("/api/auth/password", { method: "POST", body: JSON.stringify(payload) });
    form.reset();
    setStatus($("#password-status"), result.message);
    setTimeout(() => showAuth("رمز عبور تغییر کرد. دوباره وارد شوید.", false), 1_200);
  } catch (error) {
    setStatus($("#password-status"), error.message, true);
  } finally {
    button.disabled = false;
  }
});

$("#logout").addEventListener("click", async () => {
  try {
    await request("/api/auth/logout", { method: "POST", body: "{}" });
  } catch {
    /* The cookie is cleared locally even if the server call failed. */
  }
  $("#login-form").reset();
  $("#register-form").reset();
  showAuth("از حساب خارج شدید.");
});

$("#refresh-sessions").addEventListener("click", loadSessions);

try {
  const me = await request("/api/auth/me");
  showDashboard(me);
} catch (error) {
  if (error.status === 401) showAuth();
  else showAuth(error.message, true);
}
