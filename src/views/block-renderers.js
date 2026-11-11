function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function safeHref(value) {
  if (typeof value !== "string" || !value || /[\u0000-\u001f\u007f\\]/.test(value)) return false;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try { return ["http:", "https:", "mailto:"].includes(new URL(value).protocol); } catch { return false; }
}

function safeJsonForScript(value) {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (character) => ({
    "<": "\\u003c", ">": "\\u003e", "&": "\\u0026", "\u2028": "\\u2028", "\u2029": "\\u2029"
  })[character]);
}

function wrap(type, content, block, extra = "") {
  const alignment = block.styles?.alignment ? ` cms-align-${block.styles.alignment}` : "";
  const background = block.styles?.background && block.styles.background !== "default" ? ` cms-bg-${block.styles.background}` : "";
  const spacing = block.styles?.spacing ? ` cms-space-${block.styles.spacing}` : "";
  return `<section class="cms-block cms-block--${type}${alignment}${background}${spacing}" data-block-id="${escapeHtml(block.id)}"${extra}>${content}</section>`;
}

function renderCustomElement(block, context) {
  const definition = context.site.customElements?.find((item) => item.id === block.data.elementId);
  if (!definition || !context.nonce) return '<section class="cms-block cms-block--customElement"><p>المان سفارشی در دسترس نیست.</p></section>';
  const nonce = /^[A-Za-z0-9_-]{8,128}$/.test(context.nonce) ? context.nonce : "";
  if (!nonce) return '<section class="cms-block cms-block--customElement"><p>المان سفارشی در دسترس نیست.</p></section>';
  const csp = `default-src 'none'; script-src 'nonce-${nonce}' blob:; style-src 'nonce-${nonce}'; worker-src blob:; connect-src 'none'; img-src data:; object-src 'none'; base-uri 'none'; form-action 'none'`;
  const payload = safeJsonForScript({ code: definition.code, css: definition.css, props: block.data.props });
  const script = `(() => {
    const definition = ${payload};
    const workerSource = "onmessage=e=>{try{const props=e.data;const result=(function(props){" + definition.code + "\\n})(props);postMessage({ok:true,result})}catch(e){postMessage({ok:false})}}";
    const workerUrl = URL.createObjectURL(new Blob([workerSource], { type: "text/javascript" }));
    const worker = new Worker(workerUrl);
    let settled = false;
    const finish = () => { if (settled) return; settled = true; worker.terminate(); URL.revokeObjectURL(workerUrl); };
    const validHref = (value) => { if (typeof value !== "string" || /[\\u0000-\\u001f\\u007f\\\\]/.test(value)) return false; if (value.startsWith("/") && !value.startsWith("//")) return true; try { return ["http:","https:","mailto:"].includes(new URL(value).protocol); } catch { return false; } };
    const render = (node, depth, budget) => {
      if (depth > 8 || ++budget.count > 100 || !node || typeof node !== "object" || Array.isArray(node)) throw new Error("invalid tree");
      if (!["div","span","p","strong","em","small","h2","h3","ul","ol","li","a","blockquote"].includes(node.tag)) throw new Error("invalid tag");
      const element = document.createElement(node.tag);
      if (typeof node.className === "string" && node.className.length <= 100 && /^[A-Za-z0-9 _-]*$/.test(node.className)) element.className = node.className;
      if (node.tag === "a" && validHref(node.href)) { element.href = node.href; if (/^https?:/i.test(node.href)) { element.target = "_blank"; element.rel = "noopener noreferrer"; } }
      if (node.tag === "a" && typeof node.label === "string" && node.label.length <= 160) element.setAttribute("aria-label", node.label);
      if (typeof node.text === "string") { if (node.text.length > 3000) throw new Error("text too long"); element.textContent = node.text; }
      if (node.children !== undefined) {
        if (!Array.isArray(node.children) || node.children.length > 50) throw new Error("children too large");
        for (const child of node.children) element.append(render(child, depth + 1, budget));
      }
      return element;
    };
    worker.onmessage = (event) => {
      if (settled) return;
      finish();
      try {
        if (!event.data?.ok || JSON.stringify(event.data.result).length > 20_000) throw new Error("render failed");
        document.getElementById("mount").replaceChildren(render(event.data.result, 0, { count: 0 }));
        parent.postMessage({ type: "cms-element-height", height: Math.min(document.documentElement.scrollHeight, 2000) }, "*");
      } catch { document.getElementById("mount").textContent = "المان سفارشی قابل نمایش نیست."; }
    };
    worker.onerror = () => { finish(); document.getElementById("mount").textContent = "المان سفارشی قابل نمایش نیست."; };
    setTimeout(() => { if (!settled) { finish(); document.getElementById("mount").textContent = "زمان اجرای المان سفارشی تمام شد."; } }, 250);
    worker.postMessage(definition.props);
  })();`;
  const frame = `<!doctype html><html lang="fa"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${escapeHtml(csp)}"><meta name="viewport" content="width=device-width,initial-scale=1"><style nonce="${nonce}">${definition.css}</style></head><body><div id="mount"></div><script nonce="${nonce}">${script}</script></body></html>`;
  return `<iframe class="cms-custom-element" title="${escapeHtml(definition.name)}" sandbox="allow-scripts" referrerpolicy="no-referrer" srcdoc="${escapeHtml(frame)}"></iframe>`;
}

function renderBlock(block, context, depth = 0) {
  const data = block.data || {};
  const heading = (value, tag = "h2") => value ? `<${tag}>${escapeHtml(value)}</${tag}>` : "";
  const site = context.site || {};
  const profile = context.profile || {};
  switch (block.type) {
    case "hero":
      return wrap("hero", `<div class="cms-hero-copy">${heading(data.eyebrow, "p")}${heading(data.title)}${data.body ? `<p>${escapeHtml(data.body)}</p>` : ""}${data.ctaLabel && safeHref(data.ctaHref) ? `<a class="button" href="${escapeHtml(data.ctaHref)}">${escapeHtml(data.ctaLabel)}</a>` : ""}</div>`, block);
    case "richText":
      return wrap("richText", `${heading(data.heading)}${(data.paragraphs || []).map((item) => `<p>${escapeHtml(item)}</p>`).join("")}`, block);
    case "projectGrid":
      return wrap("projectGrid", `${heading(data.heading)}<div class="project-grid">${(profile.projects || []).slice(0, data.limit || 50).map((item) => `<article class="project-card"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.description)}</p>${item.href && safeHref(item.href) ? `<a href="${escapeHtml(item.href)}">مشاهده پروژه</a>` : ""}</article>`).join("")}</div>`, block);
    case "experienceTimeline":
      return wrap("experienceTimeline", `${heading(data.heading)}<ol class="timeline-list">${(profile.experience || []).slice(0, data.limit || 50).map((item) => `<li><time>${escapeHtml(item.period)}</time><h3>${escapeHtml(item.role)} — ${escapeHtml(item.company)}</h3><p>${escapeHtml(item.description)}</p></li>`).join("")}</ol>`, block);
    case "skills":
      return wrap("skills", `${heading(data.heading)}<ul class="skill-list">${(profile.skills || []).slice(0, data.limit || 50).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`, block);
    case "services":
      return wrap("services", `${heading(data.heading)}<ul class="service-list">${(site.services || []).slice(0, data.limit || 50).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`, block);
    case "testimonials":
      return wrap("testimonials", `${heading(data.heading)}<div class="testimonial-list">${(site.testimonials || []).slice(0, data.limit || 50).map((item) => `<blockquote><p>${escapeHtml(item.quote)}</p><footer>${escapeHtml(item.author)} · ${escapeHtml(item.role)}</footer></blockquote>`).join("")}</div>`, block);
    case "postList":
      return wrap("postList", `${heading(data.heading)}<div class="post-list">${(site.posts || []).slice(0, data.limit || 10).map((item) => `<article><h3><a href="/post.html?slug=${encodeURIComponent(item.slug)}">${escapeHtml(item.title)}</a></h3><p>${escapeHtml(item.excerpt)}</p></article>`).join("")}</div>`, block);
    case "contactCta":
      return wrap("contactCta", `${heading(data.title)}<p>${escapeHtml(data.body || "")}</p><a class="button" href="${escapeHtml(data.href)}">${escapeHtml(data.label)}</a>`, block);
    case "spacer": {
      const height = Math.round(Math.min(240, Math.max(8, Number(data.height) || 24)) / 8) * 8;
      return wrap("spacer", `<div class="cms-spacer cms-spacer--${height}" aria-hidden="true"></div>`, block);
    }
    case "image":
      return wrap("image", `<figure><img src="${escapeHtml(data.src)}" alt="${escapeHtml(data.alt)}" loading="lazy">${data.caption ? `<figcaption>${escapeHtml(data.caption)}</figcaption>` : ""}</figure>`, block);
    case "columns":
      if (depth >= 4 || !Array.isArray(data.columns)) return wrap("columns", "<p>این چیدمان در دسترس نیست.</p>", block);
      return wrap("columns", `<div class="cms-columns">${data.columns.map((column) => `<div class="cms-column">${column.map((child) => renderBlock(child, context, depth + 1)).join("")}</div>`).join("")}</div>`, block);
    case "customElement":
      return wrap("customElement", renderCustomElement(block, context), block);
    default:
      return `<section class="cms-block cms-block--fallback"><p>این بخش پشتیبانی نمی‌شود.</p></section>`;
  }
}

export function renderPageDocument(document, context = {}) {
  if (!document || !Array.isArray(document.blocks)) return "";
  return document.blocks.map((block) => renderBlock(block, context)).join("");
}
