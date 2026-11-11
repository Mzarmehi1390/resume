import test from "node:test";
import assert from "node:assert/strict";
import { isSafeHref, validProfile, validSite } from "../src/domain/validation.js";

const profile = {
  name: "نمونه", role: "توسعه‌دهنده", location: "دورکار", availability: "آماده همکاری",
  bio: "متن معرفی نمونه", skills: ["JavaScript"],
  stats: [{ value: "۵+", label: "سال تجربه" }],
  projects: [{ title: "پروژه", type: "وب", description: "توضیح", tag: "Frontend", accent: "violet" }],
  experience: [{ period: "۱۴۰۴", company: "شرکت نمونه", role: "توسعه‌دهنده", description: "شرح" }],
  socials: [{ label: "GitHub", href: "https://github.com/example" }]
};

const site = {
  settings: { siteName: "نمونه", tagline: "شعار", description: "توضیح", accent: "#c5b7ff", defaultTheme: "dark", showAvailability: true },
  navigation: [{ label: "خانه", href: "/" }],
  services: ["طراحی وب"],
  posts: [{ slug: "sample-post", title: "عنوان", excerpt: "خلاصه", content: "متن", date: "۱۴۰۴/۰۱/۰۱", readTime: "۳ دقیقه" }],
  testimonials: [{ quote: "نقل‌قول", author: "نام", role: "سمت" }]
};

test("allows safe internal and web links", () => {
  for (const href of ["/", "/about.html", "#", "https://example.com", "mailto:hello@example.com"]) {
    assert.equal(isSafeHref(href), true, href);
  }
});

test("rejects unsafe or ambiguous links", () => {
  for (const href of ["javascript:alert(1)", "data:text/html,hello", "//evil.example", "/\\\\evil.example", "https://example.com\\\\@evil.example", ""]) {
    assert.equal(isSafeHref(href), false, href);
  }
});

test("accepts valid profile and site payloads", () => {
  assert.equal(validProfile(profile), true);
  assert.equal(validSite(site), true);
});

test("rejects malformed profile records and oversized collections", () => {
  assert.equal(validProfile({ ...profile, stats: [{ value: "ok", label: "" }] }), false);
  assert.equal(validProfile({ ...profile, socials: [{ label: "bad", href: "javascript:alert(1)" }] }), false);
  assert.equal(validProfile({ ...profile, skills: Array(31).fill("skill") }), false);
});

test("validates optional project destinations before publishing", () => {
  assert.equal(validProfile({ ...profile, projects: [{ ...profile.projects[0], href: "https://example.com/work" }] }), true);
  assert.equal(validProfile({ ...profile, projects: [{ ...profile.projects[0], href: "javascript:alert(1)" }] }), false);
  assert.equal(validProfile({ ...profile, projects: [{ ...profile.projects[0], href: "//evil.example" }] }), false);
});

test("rejects invalid site links, slugs, and testimonials", () => {
  assert.equal(validSite({ ...site, navigation: [{ label: "خارجی", href: "//evil.example" }] }), false);
  assert.equal(validSite({ ...site, posts: [{ ...site.posts[0], slug: "../admin" }] }), false);
  assert.equal(validSite({ ...site, testimonials: [{ quote: 1, author: "نام", role: "سمت" }] }), false);
});

test("accepts uploaded or HTTPS avatar images and rejects unsafe sources", () => {
  assert.equal(validProfile({ ...profile, avatar: "/uploads/0f0e0d0c-0b0a-4a49-8b8c-0d0e0f101112.png" }), true);
  assert.equal(validProfile({ ...profile, avatar: "https://example.com/avatar.png" }), true);
  assert.equal(validProfile({ ...profile, avatar: "javascript:alert(1)" }), false);
  assert.equal(validProfile({ ...profile, avatar: "/uploads/../../secret.png" }), false);
});

test("validates English overrides against the canonical schema", () => {
  const translatedProfile = {
    ...profile,
    i18n: { en: { bio: "English bio", socials: [{ label: "GitHub", href: "https://github.com/example" }] } }
  };
  assert.equal(validProfile(translatedProfile), true);
  assert.equal(validProfile({
    ...translatedProfile,
    i18n: { en: { socials: [{ label: "bad", href: "javascript:alert(1)" }] } }
  }), false);
  assert.equal(validProfile({ ...translatedProfile, i18n: { de: {} } }), false);

  const translatedSite = {
    ...site,
    i18n: { en: { settings: { tagline: "English" }, navigation: [{ label: "Home", href: "/" }] } }
  };
  assert.equal(validSite(translatedSite), true);
  assert.equal(validSite({
    ...translatedSite,
    i18n: { en: { posts: [{ slug: "bad slug", title: "t", excerpt: "", content: "", date: "", readTime: "" }] } }
  }), false);
});
