import test from "node:test";
import assert from "node:assert/strict";
import {
  LOCALE_META,
  createTranslator,
  localePath,
  parseLocalePrefix,
  resolveLocale
} from "../src/i18n/messages.js";
import { localizeContent, localizeProfile, localizeSite } from "../src/application/content-localization.js";
import { defaultProfile, defaultSite } from "../src/config/default-content.js";

const profile = {
  name: "آریا",
  role: "طراح",
  bio: "متن فارسی",
  skills: ["طراحی"],
  stats: [],
  projects: [{ title: "پروژه", type: "وب", description: "توضیح", tag: "UX", accent: "a" }],
  experience: [],
  socials: [],
  i18n: {
    en: {
      name: "Aria",
      role: "Designer",
      bio: "English bio",
      skills: ["Design"],
      projects: [{ title: "Project", type: "Web", description: "Description", tag: "UX", accent: "a" }]
    }
  }
};

const site = {
  settings: { siteName: "آریا", tagline: "شعار", description: "توضیح", accent: "#c5b7ff", defaultTheme: "dark", showAvailability: true },
  navigation: [{ label: "خانه", href: "/" }],
  services: ["طراحی"],
  posts: [{ slug: "one", title: "یادداشت", excerpt: "خلاصه", content: "متن", date: "۱", readTime: "۲" }],
  i18n: {
    en: {
      settings: { siteName: "Aria", tagline: "Tagline", description: "Description" },
      navigation: [{ label: "Home", href: "/" }],
      services: ["Design"],
      posts: [{ slug: "one", title: "Note", excerpt: "Summary", content: "Text", date: "1", readTime: "2" }]
    }
  }
};

test("resolves and switches locales", () => {
  assert.equal(resolveLocale("en"), "en");
  assert.equal(resolveLocale("de", "en"), "en");
  assert.equal(resolveLocale(undefined, null), "fa");
  assert.equal(localePath("/about.html", "en"), "/en/about.html");
  assert.equal(localePath("/", "en"), "/en/");
  assert.equal(localePath("/about.html", "fa"), "/about.html");
  assert.deepEqual(parseLocalePrefix("/en"), { pathname: "/", locale: "en" });
  assert.deepEqual(parseLocalePrefix("/en/work.html"), { pathname: "/work.html", locale: "en" });
  assert.deepEqual(parseLocalePrefix("/work.html"), { pathname: "/work.html", locale: null });
  assert.equal(LOCALE_META.en.dir, "ltr");
});

test("translates interface strings with a Persian fallback", () => {
  const fa = createTranslator("fa");
  const en = createTranslator("en");
  assert.equal(fa("form.submit"), "ارسال پیام");
  assert.equal(en("form.submit"), "Send message");
  assert.equal(en("missing.key"), "missing.key");
  assert.equal(fa("search.results"), "نتیجه برای");
});

test("localizes profile fields and strips translation metadata", () => {
  const english = localizeProfile(profile, "en");
  assert.equal(english.name, "Aria");
  assert.equal(english.bio, "English bio");
  assert.equal(english.skills[0], "Design");
  assert.equal(english.projects[0].title, "Project");
  assert.equal("i18n" in english, false);
  assert.equal(localizeProfile(profile, "fa").name, "آریا");
  assert.equal(localizeProfile(profile, "fa").i18n, undefined);
});

test("falls back field by field for missing translations", () => {
  const partial = { ...profile, i18n: { en: { name: "Aria" } } };
  const english = localizeProfile(partial, "en");
  assert.equal(english.name, "Aria");
  assert.equal(english.bio, "متن فارسی");
});

test("localizes site sections and merges settings", () => {
  const english = localizeSite(site, "en");
  assert.equal(english.settings.siteName, "Aria");
  assert.equal(english.settings.accent, "#c5b7ff", "non-translated settings survive the merge");
  assert.equal(english.navigation[0].label, "Home");
  assert.equal(english.posts[0].title, "Note");
  assert.equal("i18n" in english, false);

  const content = localizeContent({ profile, site }, "en");
  assert.equal(content.locale, "en");
  assert.equal(content.profile.name, "Aria");
  assert.equal(content.site.settings.siteName, "Aria");
});


test("untranslated default collections fall back to canonical content", () => {
  const profileWithProjects = {
    ...defaultProfile,
    projects: [{ title: "A real project", type: "Web", description: "Verified project", tag: "Web", accent: "blue" }]
  };
  const siteWithPosts = {
    ...defaultSite,
    posts: [{ slug: "real-note", title: "A real note", excerpt: "Summary", content: "Content", date: "2026-11-13", readTime: "2 min" }]
  };
  assert.equal(localizeProfile(defaultProfile, "en").name, "نام شما");
  assert.equal(localizeProfile(profileWithProjects, "en").projects[0].title, "A real project");
  assert.equal(localizeSite(siteWithPosts, "en").posts[0].title, "A real note");
});
