import test from "node:test";
import assert from "node:assert/strict";
import { renderPageDocument } from "../src/views/block-renderers.js";

const baseContext = {
  profile: { projects: [], experience: [], skills: [], socials: [] },
  site: { services: [], testimonials: [], posts: [], customElements: [] },
  nonce: "unit-test-nonce",
  locale: "fa"
};

test("renders page blocks from typed documents and escapes all editor text", () => {
  const document = {
    schemaVersion: 1, path: "/", locale: "fa", title: "Home", description: "",
    blocks: [
      { id: "hero", type: "hero", version: 1, data: { title: "<script>alert(1)</script>", body: "safe" } },
      { id: "copy", type: "richText", version: 1, data: { paragraphs: ["<img src=x onerror=alert(1)>"] } }
    ]
  };
  const html = renderPageDocument(document, baseContext);
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(html.includes("&lt;img src=x onerror=alert(1)&gt;"));
  assert.doesNotMatch(html, /<script>alert/);
});

test("renders trusted custom element definitions only inside an opaque sandbox frame", () => {
  const document = {
    schemaVersion: 1, path: "/", locale: "fa", title: "Home", description: "",
    blocks: [{ id: "custom", type: "customElement", version: 1, data: { elementId: "rating-card", props: { label: "Five" } } }]
  };
  const site = {
    ...baseContext.site,
    customElements: [{
      id: "rating-card", name: "rating-card", version: 1,
      inputSchema: { label: { type: "string" } },
      code: "return {tag:'p',text:props.label};",
      css: ".rating { color: var(--accent); }"
    }]
  };
  const html = renderPageDocument(document, { ...baseContext, site });
  assert.match(html, /sandbox="allow-scripts"/);
  assert.doesNotMatch(html, /sandbox="[^"]*allow-same-origin/);
  assert.ok(html.includes("connect-src &amp;#39;none&amp;#39;"));
  assert.match(html, /return {tag:/);
});

test("renders unresolved custom elements as a safe fallback", () => {
  const document = {
    schemaVersion: 1, path: "/", locale: "fa", title: "Home", description: "",
    blocks: [{ id: "custom", type: "customElement", version: 1, data: { elementId: "missing", props: {} } }]
  };
  const html = renderPageDocument(document, baseContext);
  assert.match(html, /المان سفارشی در دسترس نیست/);
});
