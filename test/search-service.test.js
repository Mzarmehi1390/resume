import test from "node:test";
import assert from "node:assert/strict";
import { createSearchService, normalizeSearchText } from "../src/application/search-service.js";
import { handlePublicSearchRoute } from "../src/http/routes/public-search-routes.js";

const profile = {
  projects: [
    { title: "طراحی رابط کاربری", type: "محصول", description: "ساده‌سازی مسیر خرید کاربران", tag: "UX", accent: "a" },
    { title: "داشبورد مالی", type: "وب‌اپ", description: "نمودارهای زنده و گزارش", tag: "React", accent: "b" }
  ],
  experience: [
    { period: "۱۴۰۳", company: "استودیو نور", role: "طراح محصول", description: "پژوهش کاربر و طراحی جریان" }
  ],
  stats: [{ value: "۸", label: "پروژه" }]
};

const site = {
  posts: [
    { slug: "clarity", title: "طراحی برای وضوح", excerpt: "کاهش پیچیدگی رابط", content: "رابط کاربری خوب مسیر روشن دارد و بازخورد می‌دهد.", date: "۱۴۰۴/۰۱/۰۱", readTime: "۴ دقیقه" },
    { slug: "responsive", title: "طراحی واکنش‌گرا", excerpt: "چیدمان در اندازه‌های مختلف", content: "محتوا باید در هر اندازه منطقی بماند.", date: "۱۴۰۴/۰۲/۰۱", readTime: "۵ دقیقه" }
  ],
  services: ["توسعه وب‌سایت واکنش‌گرا", "طراحی تجربه کاربری"],\n  pages: [{schemaVersion:1,path:"/pages/case-study",locale:"fa",title:"مطالعه موردی",description:"طراحی یک داشبورد",blocks:[{id:"intro",type:"richText",version:1,data:{paragraphs:["بهبود تجربه خرید"]}}]}]
};

function service() {
  return createSearchService({ getProfile: () => profile, getSite: () => site });
}

test("normalizes Persian variants, ZWNJ, and diacritics", () => {
  assert.equal(normalizeSearchText("كاربر‌ی"), "کاربری");
  assert.equal(normalizeSearchText("  كِیفیت  "), "کیفیت");
  assert.equal(normalizeSearchText("رابط\u200cکاربری"), "رابطکاربری");
});

test("finds projects and posts with normalized multi-word queries", () => {
  const result = service().search({ query: "رابط کاربری" });
  assert.ok(result.total >= 2);
  assert.ok(result.items.some((item) => item.type === "project"));
  assert.ok(result.items.some((item) => item.type === "post"));
  assert.ok(result.items.every((item) => item.href.startsWith("/")));
});

test("requires every query term to match", () => {
  const result = service().search({ query: "داشبورد ناموجود" });
  assert.equal(result.total, 0);
  assert.deepEqual(result.items, []);
});

test("filters by content type", () => {
  const posts = service().search({ query: "طراحی", type: "post" });
  assert.ok(posts.items.every((item) => item.type === "post"));
  const projects = service().search({ query: "طراحی", type: "project" });
  assert.ok(projects.items.every((item) => item.type === "project"));
});

test("paginates results with bounded page metadata", () => {
  const first = service().search({ query: "طراحی", page: 1, limit: 1 });
  assert.equal(first.limit, 1);
  assert.equal(first.items.length, 1);
  assert.ok(first.pages >= 2);
  const second = service().search({ query: "طراحی", page: 2, limit: 1 });
  assert.notEqual(first.items[0].href, second.items[0].href);
  const beyond = service().search({ query: "طراحی", page: 99, limit: 5 });
  assert.equal(beyond.items.length, 0);
});

test("returns an empty result for an empty query and rejects invalid input", () => {
  assert.deepEqual(service().search({ query: "   " }), { query: "", type: "all", page: 1, limit: 10, total: 0, pages: 0, items: [] });
  assert.throws(() => service().search({ query: "x".repeat(201) }), /query is invalid/);
  assert.throws(() => service().search({ query: "x", page: 0 }), /page/);
  assert.throws(() => service().search({ query: "x", limit: 51 }), /limit/);
  assert.throws(() => service().search({ query: "x", type: "unknown" }), /type/);
});

test("truncates long excerpts around the match", () => {
  const longSite = {
    ...site,
    posts: [{ ...site.posts[0], content: `${"متن ".repeat(80)}طراحی پیچیده` }]
  };
  const search = createSearchService({ getProfile: () => profile, getSite: () => longSite });
  const [item] = search.search({ query: "طراحی", type: "post" }).items;
  assert.ok(item.excerpt.length <= 200);
});

test("serves search results over HTTP and validates filters", async () => {
  const calls = [];
  const deps = {
    sendJson(_res, status, body) { calls.push({ status, body }); },
    searchService: service()
  };
  const handled = await handlePublicSearchRoute({ method: "GET" }, {}, new URL("http://localhost/api/search?q=طراحی&type=post&page=1&limit=5"), deps);
  assert.equal(handled, true);
  assert.equal(calls[0].status, 200);
  assert.equal(calls[0].body.type, "post");

  await handlePublicSearchRoute({ method: "GET" }, {}, new URL("http://localhost/api/search?limit=500"), deps);
  assert.equal(calls[1].status, 400);

  assert.equal(await handlePublicSearchRoute({ method: "GET" }, {}, new URL("http://localhost/api/profile"), deps), false);
});


test("searches localized content and returns links in the requested locale", () => {
  const translatedProfile = {
    ...profile,
    i18n: {
      en: {
        projects: [{ title: "Checkout redesign", type: "Product", description: "Simplified checkout", tag: "UX", accent: "a" }]
      }
    }
  };
  const translatedSite = {
    ...site,
    i18n: {
      en: {
        posts: [{ ...site.posts[0], title: "Designing for clarity", excerpt: "Clear interaction patterns", content: "A practical design article" }],
        services: ["Responsive website development"]
      }
    }
  };
  const search = createSearchService({ getProfile: () => translatedProfile, getSite: () => translatedSite });
  const englishPost = search.search({ query: "Designing for clarity", type: "post", locale: "en" });
  assert.equal(englishPost.total, 1);
  assert.equal(englishPost.items[0].title, "Designing for clarity");
  assert.equal(englishPost.items[0].href, "/en/post.html?slug=clarity");

  const persianPost = search.search({ query: "طراحی برای وضوح", type: "post", locale: "fa" });
  assert.equal(persianPost.total, 1);
  assert.equal(persianPost.items[0].title, "طراحی برای وضوح");

  const englishProject = search.search({ query: "Checkout redesign", type: "project", locale: "en" });
  assert.equal(englishProject.items[0].title, "Checkout redesign");
  assert.equal(englishProject.items[0].href, "/en/work.html#project-1");
});

test("passes the requested locale from the public search API", async () => {
  const translatedSite = {
    ...site,
    i18n: { en: { posts: [{ ...site.posts[0], title: "Designing for clarity" }] } }
  };
  const calls = [];
  const deps = {
    sendJson(_res, status, body) { calls.push({ status, body }); },
    searchService: createSearchService({ getProfile: () => profile, getSite: () => translatedSite })
  };
  await handlePublicSearchRoute({ method: "GET" }, {}, new URL("http://localhost/api/search?q=Designing%20for%20clarity&type=post&lang=en"), deps);
  assert.equal(calls[0].status, 200);
  assert.equal(calls[0].body.items[0].title, "Designing for clarity");
  assert.equal(calls[0].body.items[0].href, "/en/post.html?slug=clarity");
});
test("indexes only current-locale CMS pages and their authored block text", () => {
  const results = service().search({query:"بهبود تجربه خرید",type:"page",locale:"fa"});
  assert.equal(results.total,1);
  assert.equal(results.items[0].href,"/pages/case-study");
  assert.equal(service().search({query:"بهبود تجربه خرید",type:"page",locale:"en"}).total,0);
});
