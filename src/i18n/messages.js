/**
 * UI message catalogue for the public site.
 *
 * Content (biography, projects, posts) is localized through `site.i18n` and
 * `profile.i18n`; this catalogue only covers interface strings. Persian is the
 * default and the fallback for any missing key.
 */
export const LOCALES = Object.freeze(["fa", "en"]);
export const DEFAULT_LOCALE = "fa";
export const LOCALE_META = Object.freeze({
  fa: Object.freeze({ dir: "rtl", label: "فارسی", short: "FA", htmlLang: "fa", ogLocale: "fa_IR", switchLabel: "English" }),
  en: Object.freeze({ dir: "ltr", label: "English", short: "EN", htmlLang: "en", ogLocale: "en_US", switchLabel: "فارسی" })
});

const FA = {
  "header.cta": "همکاری کنیم",
  "header.search": "جستجو",
  "header.account": "حساب کاربری",
  "theme.toggle": "تغییر تم",
  "theme.dark": "تغییر به تم تیره",
  "theme.light": "تغییر به تم روشن",
  "menu.open": "باز کردن منو",
  "menu.close": "بستن منو",
  "skip": "پرش به محتوای اصلی",
  "hero.work": "مشاهده پروژه‌ها",
  "hero.about": "بیشتر درباره من",
  "hero.print": "ذخیره رزومه",
  "section.work": "منتخب کارها",
  "section.about": "درباره من",
  "section.experience": "مسیر حرفه‌ای",
  "section.contact": "تماس",
  "contact.title": "بیایید چیزی خوب بسازیم.",
  "contact.intro": "یک ایده، پروژه یا حتی یک سؤال دارید؟ من با اشتیاق می‌شنوم.",
  "form.name": "نام شما",
  "form.email": "ایمیل",
  "form.message": "پیام شما",
  "form.submit": "ارسال پیام",
  "form.sending": "در حال ارسال...",
  "form.success": "پیام شما با موفقیت ارسال شد.",
  "form.error": "ارسال پیام ممکن نشد. دوباره تلاش کنید.",
  "form.timeout": "پاسخ‌گویی سرور طول کشید. دوباره تلاش کنید.",
  "page.work.title": "کارهایی که اثر می‌گذارند.",
  "page.about.title": "یک نگاه دقیق به مسیر من.",
  "page.journal.title": "یادداشت‌هایی درباره ساختن.",
  "page.contact.title": "بیایید درباره ایده شما حرف بزنیم.",
  "page.search.title": "جستجو در سایت.",
  "page.post.title": "یادداشت",
  "page.notFound.title": "این صفحه اینجا نیست.",
  "search.label": "عبارت جستجو",
  "search.loading": "در حال جستجو…",
  "search.viewAll": "مشاهده همه نتایج",
  "search.submit": "جستجو",
  "search.placeholder": "مثلاً طراحی رابط کاربری",
  "search.empty": "نتیجه‌ای پیدا نشد. عبارت دیگری را امتحان کنید.",
  "search.error": "جستجو ممکن نشد. دوباره تلاش کنید.",
  "search.results": "نتیجه برای",
  "footer.terms": "شرایط استفاده",
  "footer.privacy": "حریم خصوصی",
  "footer.account": "حساب کاربری",
  "footer.rights": "همه حقوق محفوظ است.",
  "notFound.back": "بازگشت به صفحه اصلی",
  "lang.switch": "تغییر زبان",
  "home.setupTitle": "پورتفولیوی شما از اینجا شروع می‌شود",
  "home.setupCopy": "محتوای این وب‌سایت هنوز تکمیل نشده است. اطلاعات واقعی خود را از پنل مدیریت اضافه کنید.",
  "home.setupAction": "ورود به پنل مدیریت",
  "home.readMore": "مشاهده همه",
  "home.contactCta": "شروع گفتگو",
  "work.empty": "هنوز پروژه‌ای برای نمایش ثبت نشده است.",
  "about.empty": "اطلاعات این بخش هنوز ثبت نشده است.",
  "home.workKicker": "منتخب کارها",
  "home.aboutKicker": "درباره من",
  "home.expKicker": "مسیر حرفه‌ای",
  "home.contactKicker": "تماس",
  "home.work1": "پروژه‌هایی که",
  "home.work2": "حرف می‌زنند.",
  "home.about1": "کنجکاو،",
  "home.about2": "همدل، سازنده.",
  "home.exp1": "تجربه‌ای که",
  "home.exp2": "رشد می‌کند.",
  "home.contact1": "بیایید چیزی",
  "home.contact2": "خوب بسازیم.",
  "home.workIntro": "هر پروژه فرصتی است برای ساده‌تر کردن یک مسئله پیچیده و ساختن چیزی که واقعاً ارزش استفاده کردن داشته باشد.",
  "home.visual1": "طراحی با دقت",
  "home.visual2": "ساخت با هدف",
  "about.services": "خدمات",
  "about.skills": "مهارت‌ها",
  "about.experience": "تجربه‌های حرفه‌ای",
  "about.socials": "راه‌های ارتباطی",
  "journal.readMore": "ادامه مطلب",
  "journal.pagination": "صفحه‌بندی یادداشت‌ها",
  "journal.empty": "یادداشت جدیدی منتشر نشده است.",
  "post.back": "بازگشت به یادداشت‌ها",
  "post.missing": "این یادداشت پیدا نشد.",
  "search.pagination": "صفحه‌بندی نتایج",
  "contact.response": "از این فرم برای ارسال پیام و درخواست همکاری استفاده کنید.",
  "footer.rights": "همه حقوق محفوظ است."
};

const EN = {
  "header.cta": "Let's work together",
  "header.search": "Search",
  "header.account": "Account",
  "theme.toggle": "Toggle theme",
  "theme.dark": "Switch to dark theme",
  "theme.light": "Switch to light theme",
  "menu.open": "Open menu",
  "menu.close": "Close menu",
  "skip": "Skip to main content",
  "hero.work": "View projects",
  "hero.about": "More about me",
  "hero.print": "Save résumé",
  "section.work": "Selected work",
  "section.about": "About me",
  "section.experience": "Career path",
  "section.contact": "Contact",
  "contact.title": "Let's build something good.",
  "contact.intro": "Have an idea, a project, or even a question? I'm happy to listen.",
  "form.name": "Your name",
  "form.email": "Email",
  "form.message": "Your message",
  "form.submit": "Send message",
  "form.sending": "Sending...",
  "form.success": "Your message was sent successfully.",
  "form.error": "The message could not be sent. Please try again.",
  "form.timeout": "The server took too long to respond. Please try again.",
  "page.work.title": "Work that makes a difference.",
  "page.about.title": "A closer look at my path.",
  "page.journal.title": "Notes on building things.",
  "page.contact.title": "Let's talk about your idea.",
  "page.search.title": "Search the site.",
  "page.post.title": "Journal entry",
  "page.notFound.title": "This page isn't here.",
  "search.label": "Search query",
  "search.loading": "Searching…",
  "search.viewAll": "View all results",
  "search.submit": "Search",
  "search.placeholder": "e.g. interface design",
  "search.empty": "No results found. Try a different phrase.",
  "search.error": "Search is unavailable. Please try again.",
  "search.results": "results for",
  "footer.terms": "Terms",
  "footer.privacy": "Privacy",
  "footer.account": "Account",
  "footer.rights": "All rights reserved.",
  "notFound.back": "Back to home",
  "lang.switch": "Change language",
  "home.setupTitle": "Your portfolio starts here",
  "home.setupCopy": "This portfolio has not been completed yet. Add your verified information in the admin panel.",
  "home.setupAction": "Open the admin panel",
  "home.readMore": "View all",
  "home.contactCta": "Start a conversation",
  "work.empty": "No projects have been added yet.",
  "about.empty": "This section has not been completed yet.",
  "home.workKicker": "Selected work",
  "home.aboutKicker": "About me",
  "home.expKicker": "Career path",
  "home.contactKicker": "Contact",
  "home.work1": "Projects that",
  "home.work2": "speak for themselves.",
  "home.about1": "Curious,",
  "home.about2": "empathetic, a builder.",
  "home.exp1": "Experience that",
  "home.exp2": "keeps growing.",
  "home.contact1": "Let's build",
  "home.contact2": "something good.",
  "home.workIntro": "Every project is a chance to make a complex problem simpler and build something genuinely worth using.",
  "home.visual1": "Designed with care",
  "home.visual2": "Built with purpose",
  "about.services": "Services",
  "about.skills": "Skills",
  "about.experience": "Professional experience",
  "about.socials": "Find me online",
  "journal.readMore": "Read more",
  "journal.pagination": "Journal pagination",
  "journal.empty": "No journal entries have been published yet.",
  "post.back": "Back to journal",
  "post.missing": "This entry could not be found.",
  "search.pagination": "Search result pages",
  "contact.response": "Use this form to send a message or collaboration enquiry.",
  "footer.rights": "All rights reserved."
};

export const MESSAGES = Object.freeze({ fa: Object.freeze(FA), en: Object.freeze(EN) });

export function isLocale(value) {
  return typeof value === "string" && LOCALES.includes(value);
}

export function resolveLocale(...candidates) {
  for (const candidate of candidates) {
    if (isLocale(candidate)) return candidate;
  }
  return DEFAULT_LOCALE;
}

export function messagesFor(locale, fallbackLocale = DEFAULT_LOCALE) {
  return { ...(MESSAGES[fallbackLocale] || {}), ...(MESSAGES[locale] || {}) };
}

export function createTranslator(locale) {
  const active = isLocale(locale) ? locale : DEFAULT_LOCALE;
  const messages = messagesFor(active);
  return function translate(key, variables = {}) {
    const template = messages[key] ?? MESSAGES[DEFAULT_LOCALE][key] ?? key;
    return String(template).replace(/\{(\w+)\}/g, (match, name) => (name in variables ? String(variables[name]) : match));
  };
}

/** Build the locale-prefixed path used by the public site. */
export function localePath(pathname, locale) {
  const path = pathname === "/" ? "/" : pathname;
  return isLocale(locale) && locale !== DEFAULT_LOCALE ? `/en${path === "/" ? "/" : path}` : path;
}

/** Strip the `/en` prefix (if present) and report the requested locale. */
export function parseLocalePrefix(pathname) {
  if (pathname === "/en") return { pathname: "/", locale: "en" };
  if (pathname.startsWith("/en/")) return { pathname: pathname.slice(3) || "/", locale: "en" };
  return { pathname, locale: null };
}
