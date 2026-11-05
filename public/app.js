const $ = (selector) => document.querySelector(selector);
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]);

async function loadProfile() {
  const response = await fetch("/api/site");
  if (!response.ok) throw new Error("profile_load_failed");
  const { profile, settings } = await response.json();
  document.title = `${settings.siteName} — ${profile.role}`;
  document.querySelector('meta[name="description"]')?.setAttribute("content", settings.description);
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
  $("#socials").innerHTML = profile.socials.map((social) => `<a href="${escapeHtml(social.href)}">${escapeHtml(social.label)} ↗</a>`).join("");
}

$("#theme-toggle").addEventListener("click", () => {
  document.body.classList.toggle("light");
  $("#theme-toggle").textContent = document.body.classList.contains("light") ? "☾" : "☼";
});
const menuToggle = $("#menu-toggle");
const mobileNav = $("#mobile-nav");
menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "باز کردن منو" : "بستن منو");
  mobileNav.hidden = isOpen;
});
mobileNav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "باز کردن منو");
  mobileNav.hidden = true;
}));
$("#print-resume").addEventListener("click", () => window.print());
$("#contact-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const status = $(".form-status");
  const button = form.querySelector("button");
  button.disabled = true; status.textContent = "در حال ارسال...";
  try {
    const response = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    status.textContent = result.message; form.reset();
  } catch (error) { status.textContent = error.message || "خطایی رخ داد."; }
  finally { button.disabled = false; }
});
loadProfile().catch(() => { $(".form-status").textContent = "بارگذاری اطلاعات ممکن نشد."; });
