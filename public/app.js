import { t, currentLocale } from "/i18n.js";

const $ = (selector) => document.querySelector(selector);
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
const safeStorageGet = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const safeStorageSet = (key, value) => { try { localStorage.setItem(key, value); } catch { /* Storage may be unavailable in private or restricted contexts. */ } };
const fetchWithTimeout = (url, options = {}, timeoutMs = 8_000) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timeout));
};

async function loadProfile() {
  const response = await fetchWithTimeout(`/api/site?lang=${encodeURIComponent(currentLocale)}`);
  if (!response.ok) throw new Error("profile_load_failed");
  const { profile, settings } = await response.json();
  const savedTheme = safeStorageGet("theme") || settings.defaultTheme;
  document.documentElement.style.setProperty("--accent", settings.accent);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", settings.accent);
  document.body.classList.toggle("light", savedTheme === "light");
  $("#theme-toggle").textContent = savedTheme === "light" ? "☾" : "☼";
  $("#theme-toggle").setAttribute("aria-label", savedTheme === "light" ? t("theme.dark") : t("theme.light"));
  document.title = `${settings.siteName} — ${profile.role}`;
  document.querySelector('meta[name="description"]')?.setAttribute("content", settings.description);
  document.querySelector('meta[property="og:title"]')?.setAttribute("content", document.title);
  document.querySelector('meta[property="og:description"]')?.setAttribute("content", settings.description);
  document.querySelector('meta[name="twitter:title"]')?.setAttribute("content", document.title);
  document.querySelector('meta[name="twitter:description"]')?.setAttribute("content", settings.description);
  $("#brand-name").textContent = settings.siteName;
  $("#hero-tagline").innerHTML = escapeHtml(settings.tagline).replace("،", "،<br><em>") + (settings.tagline.includes("،") ? "</em>" : "");
  $("#work-intro").textContent = settings.description;
  $("#about-copy").textContent = profile.bio;
  if (!settings.showAvailability) $(".eyebrow").style.display = "none";
  $("#availability").textContent = profile.availability;
  $("#bio").textContent = profile.bio;
  $("#stats").innerHTML = profile.stats.map((stat) => `<div class="stat"><strong>${escapeHtml(stat.value)}</strong><span>${escapeHtml(stat.label)}</span></div>`).join("");
  $("#skills").innerHTML = profile.skills.map((skill, index) => `<span class="skill"><i>0${index + 1}</i>${escapeHtml(skill)}</span>`).join("");
  $("#projects").innerHTML = profile.projects.map((project, index) => `<article class="project-card ${escapeHtml(project.accent)}"><div class="project-visual"><span>0${index + 1}</span><div class="project-shape"></div></div><div class="project-meta"><div><h3>${escapeHtml(project.title)}</h3><span>${escapeHtml(project.type)}</span></div><span class="project-tag">${escapeHtml(project.tag)}</span></div><p>${escapeHtml(project.description)}</p></article>`).join("");
  $("#experience-list").innerHTML = profile.experience.map((item) => `<article class="timeline-item"><span class="period">${escapeHtml(item.period)}</span><div><h3>${escapeHtml(item.role)}</h3><strong>${escapeHtml(item.company)}</strong><p>${escapeHtml(item.description)}</p></div></article>`).join("");
  $("#socials").innerHTML = profile.socials.map((social) => social.href === "#"
    ? `<span class="social-link is-disabled" aria-disabled="true" title="لینک هنوز تنظیم نشده">${escapeHtml(social.label)} <span aria-hidden="true">↗</span></span>`
    : `<a class="social-link" href="${escapeHtml(social.href)}"${/^https?:\/\//i.test(social.href) ? ' target="_blank" rel="noopener noreferrer"' : ""}>${escapeHtml(social.label)} <span aria-hidden="true">↗</span></a>`).join("");
  const visual = document.querySelector(".hero-visual");
  if (visual && profile.avatar && !visual.querySelector(".hero-avatar")) {
    const image = document.createElement("img");
    image.className = "hero-avatar";
    image.src = profile.avatar;
    image.alt = "";
    image.loading = "lazy";
    visual.append(image);
  }
}

$("#theme-toggle").addEventListener("click", () => {
  const theme = document.body.classList.contains("light") ? "dark" : "light";
  safeStorageSet("theme", theme);
  document.body.classList.toggle("light", theme === "light");
  $("#theme-toggle").textContent = theme === "light" ? "☾" : "☼";
  $("#theme-toggle").setAttribute("aria-label", theme === "light" ? t("theme.dark") : t("theme.light"));
});
const menuToggle = $("#menu-toggle");
const mobileNav = $("#mobile-nav");
menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? t("menu.open") : t("menu.close"));
  mobileNav.hidden = isOpen;
});
mobileNav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", t("menu.open"));
  mobileNav.hidden = true;
}));
$("#print-resume").addEventListener("click", () => window.print());
$("#contact-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const status = $(".form-status");
  const button = form.querySelector("button");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  button.disabled = true; status.textContent = t("form.sending");
  try {
    const response = await fetchWithTimeout("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    status.textContent = t("form.success"); form.reset();
  } catch (error) { status.textContent = error.name === "AbortError" ? t("form.timeout") : (error.message || t("form.error")); }
  finally { button.disabled = false; }
});
loadProfile().catch(() => {
  const status = $(".form-status");
  if (status) status.textContent = t("form.error");
});
