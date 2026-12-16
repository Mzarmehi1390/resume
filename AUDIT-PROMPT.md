# پرامپت برای عامل بعدی: بازبینی کامل، رفع همه‌ی مشکلات و نمره‌ی کامل در آنالیز کروم

> این پرامپت را کامل بخوان و دقیقاً همین‌طور روی مخزن کار کن. تو به سایت دسترسی داری (می‌توانی رانش کنی، بازش کنی، از DevTools و آنالیزهای کروم/Lighthouse استفاده کنی) و باید سایت را سرتاسر بررسی کنی، همه‌ی مشکلات فنی، UI، UX، CMS، سئو، دسترس‌پذیری و امنیت را پیدا کنی و فیکس کنی تا نمره‌های آنالیز کروم (Performance، Accessibility، Best Practices، SEO و در صورت امکان PWA) در همه‌ی صفحات به حد کامل (۱۰۰ یا بیشترین نمره‌ی ممکن) برسه، بدون این‌که طراحی و منطق موجود آسیب ببیند.

## ۱) معرفی پروژه

- یک سایت رزومه/پورتفولیوی دوزبانه (فارسی راست‌چین در `/` و انگلیسی در `/en`) با ظاهر نئومورفیسم (Soft UI) و یک CMS اختصاصی شبیه وردپرس در `/admin`.
- **Stack:** Next.js 15.5.29 (App Router، Server Actions، middleware)، React 19.1.10، TypeScript 5.9، Tailwind CSS 3.4، SQLite با `better-sqlite3` 12.11.1، Tiptap 3.35، Zod 3.25، `sanitize-html`، `image-size` 2.4.0 (حداقل Node 22)، `lucide-react`.
- **داده‌ها و متن‌ها:** همه‌ی نام‌ها، متن‌ها، نوشته‌ها، پروژه‌ها و... داده‌ی نمونه/تستی هستند (`src/db/seed.ts`)؛ برای پیدا کردن و تست باگ‌ها می‌توانی هر چیزی را در CMS بسازی/عوض کنی، ولی نباید متن‌ها یا داده‌های نمونه را «بازنویسی» کنی. محتوای واقعی کاربر را هم پاک نکن.
- **ظاهر:** طراحی Soft UI را حفظ کن. تغییرات باید کم‌تهاجمی و هم‌راستا با همین زبان طراحی باشند (کلاس‌های `neu-*` در `src/app/globals.css`، متغیرهای accent/theme).
- **همه‌چیز داخل همین مخزن است:** بک‌اند، دیتابیس، پیشخوان و قالب.

### ساختار مهم فایل‌ها

- `src/middleware.ts` — بازنویسی مسیرها: فارسی در ریشه، انگلیسی زیر `/en`؛ `/fa/...` با ۳۰۸ به ریشه؛ `/admin`، `/api`، `/uploads`، `_next`، `sitemap.xml`، `robots.txt`، `manifest.webmanifest`، `icon.svg`، `favicon.ico` و `opengraph-image` عبور مستقیم.
- `src/app/[locale]/layout.tsx` — ریشه‌ی صفحات عمومی (`<html lang dir>`، فونت‌ها، Header، Footer، RevealObserver، Tracker، متادیتا).
- `src/app/[locale]/page.tsx` — صفحه اصلی؛ `[slug]` برگه‌ی دلخواه؛ `blog/` و `blog/[slug]/`؛ `category/[slug]/`؛ `tag/[slug]/`؛ `projects/` و `projects/[slug]/`؛ `resume/`؛ `search/`؛ `not-found.tsx`؛ `feed.xml/route.ts`.
- `src/app/admin/` — `(auth)/login` و `(auth)/setup`؛ `(panel)/*` پیشخوان (داشبورد، نوشته‌ها، برگه‌ها، دسته‌ها/برچسب‌ها، رسانه، دیدگاه‌ها، پیام‌ها، پروفایل، پروژه‌ها، تجربه، مهارت‌ها، خدمات، توصیه‌نامه‌ها، نمایش، منو، تنظیمات، کاربران، حساب من، ابزارها، فعالیت).
- `src/app/api/` — `admin/upload`، `admin/media`، `admin/export`، `admin/backup`، `health`، `track`، `og` (کارت اجتماعی پیش‌فرض ۱۲۰۰×۶۳۰).
- `src/app/manifest.ts`، `robots.ts`، `sitemap.ts` — روت‌های متادیتا.
- `src/app/uploads/[...path]/route.ts` — سرو فایل‌های آپلودی.
- `src/components/site/*` — Header، Footer، کارت‌ها، PageHero، BlogList، Comments، Share، Tracker، ProjectFilter، بخش‌های صفحه اصلی (`sections/*`).
- `src/components/admin/*` — فرم‌های ورود/نصب، ویرایشگر Tiptap، ویرایشگر نوشته/برگه، کتابخانه‌رسانه (MediaField/MediaModal/Uploader)، ویرایشگر منو، `client.tsx` (`SubmitButton`، `SelectAll`، `AutoSubmitSelect`).
- `src/components/ui/*` — `Icon`، `RevealObserver`، `ThemeToggle`، `ThemeScript`.
- `src/lib/actions/*` — Server Actions (عمومی: تماس/دیدگاه؛ `admin/*`: نوشته‌ها، محتوا، پورتفولیو، سایت، کاربران، ابزارها؛ `auth.ts`).
- `src/lib/repo/*` — کوئری‌های SQLite (پارامتری؛ بدون SQL تزریقی).
- `src/lib/auth.ts` — scrypt، نشست‌های امضاشده در DB، کوکی `sid` (HttpOnly, SameSite=Lax)، `clientIp()`، `ipHash()` (HMAC با `APP_SECRET`)، `roleCaps`/`can`/`requireUser`.
- `src/lib/rate-limit.ts` — محدودکننده‌ی پنجره‌ی ثابت در حافظه.
- `src/lib/sanitize.ts` — سیاست HTML (`sanitizeRich`) و متن ساده (`sanitizePlain`).
- `src/lib/site.ts` — `getSite` (cache شده)، `pageMeta` (canonical، hreflang، OG/Twitter، robots، pagination، keywords).
- `src/lib/seo.ts` — سازنده‌های JSON-LD (`graph`، `webSite`، `person`، `webPage`، `breadcrumb`، `itemList`).
- `src/lib/utils.ts` — `slugify`، `stripHtml`، `safeHref`/`isSafeHref`، `decodeSlug`، `pageNumber`، `siteUrl()` (اول `SITE_URL` در زمان اجرا، بعد `NEXT_PUBLIC_SITE_URL`)، `ogImageUrl`.
- `src/db/index.ts` — `DATA_DIR` (پیش‌فرض `./data`)، `site.db` (WAL)، `UPLOAD_DIR`، `BACKUP_DIR`؛ مهاجرت‌ها و seed در اولین اجرا.
- `src/db/schema.ts` — جدول‌ها: `users`, `sessions`, `settings`, `media`, `posts` (type=post|page، status=draft|pending|published|trash، `trashed_from`)، `terms`، `post_terms`، `revisions`، `comments`، `projects`، `experiences`، `skills`، `services`، `testimonials`، `menu_items`، `messages`، `audit_log`، `page_views`.
- `.github/workflows/ci.yml` — جاب `build` (npm ci، `npm audit` گزارشی، `npm run typecheck`، `npm run build`، smoke test سرور standalone شامل بررسی‌های سئو) و جاب `docker` (docker build + اجرا + health/restart).
- `Dockerfile`، `.env.example`، `README.md`.

## ۲) وضعیت فعلی (کارهایی که تازه انجام شده و نباید پس بگیرند)

آخرین commitها (همه روی `main` و CI سبز):

1. سخت‌سازی امنیتی و ورودی‌ها:
   - `isSafeHref`/`safeHref` (بلاک `//host`، `\` و `javascript:`؛ فقط http(s)/mailto/tel/مسیر داخلی/hash)، استفاده در پروژه‌ها، کارت‌ها، منو (فیلتر در `saveMenuAction`) و سربرگ/پاورقی/socials.
   - `clientIp()` اول `CF-Connecting-IP`، `True-Client-IP`، `X-Real-IP` و بعد آخرین هاپ معتبر `X-Forwarded-For` (برای دور زدن محدودیت نرخ با هدر جعلی).
   - `safeNext` و `go()` فقط مسیرهای `/admin...` (بدون `//`، بک‌اسلش و کاراکتر کنترلی).
   - پیش‌نمایش نوشته/برگه/پروژه فقط برای کسی که دسترسی داره یا نویسنده‌ی خودش.
   - `createFirstAdmin` اتمیک برای نصب مدیر اول؛ گارد `verifyPassword`؛ `deleteMedia` با `UPLOAD_DIR + path.sep`؛ سقف `content-length` آپلود (۱۲MB)؛ `pageNumber()` برای صفحه‌بندی همه‌ی ریپوها (جلوگیری از کرش `?page=Infinity`)؛ `decodeSlug()` بدون `URIError`؛ `submitComment` فقط والدِ همون نوشته و غیرحذف/اسپم؛ `/api/track` با محدودیت نرخ ۱۲۰ در ۱۰ دقیقه، سقف بدنه ۱KB و اعتبارسنجی مسیر؛ هدر HSTS.
2. سئو:
   - `pageMeta`: canonical، hreflang (`fa`/`en`/`x-default`)، `hasAlternate` (لینک زبان دیگر فقط اگر ترجمه‌ی منتشرشده وجود داشته باشه) + `og:locale:alternate`، تصویر پیش‌فرض `/api/og?locale=fa|en` (و ابعاد/alt تصویر شاخص از جدول `media`)، `type: article` با `publishedTime`/`modifiedTime`/`section`/`tags`، `keywords`، `pagination` (prev/next)، `robots` (و `googleBot` با `max-image-preview:large`، `max-snippet:-1`، `max-video-preview:-1`).
   - `src/lib/seo.ts` و `JsonLd`: گراف‌های JSON-LD در خانه (WebSite+SearchAction, Person, ProfilePage)، نوشته (BreadcrumbList + BlogPosting با wordCount/keywords/publisher)، پروژه (CreativeWork+BreadcrumbList)، برگه‌ی دلخواه (WebPage+BreadcrumbList)، رزومه (ProfilePage+Person)، فهرست‌ها (CollectionPage+ItemList+BreadcrumbList)؛ `JsonLd` کاراکتر `<` را در JSON escape می‌کند.
   - `sitemap.ts`: همه‌ی صفحات با hreflang متقابل (فقط وقتی ترجمه وجود داره)، `lastmod`، دسته‌ها/برچسب‌ها (همراه `last_updated`)، URLهای `encodeURI`.
   - `robots.ts` با `force-dynamic` (آدرس sitemap از env در زمان اجرا) و `Disallow: /en/search` هم.
   - `feed.xml`: زبان درست (`fa-IR`/`en-US`)، `lastBuildDate`، URLهای `encodeURI` و escapeشده.
   - `manifest.ts` (`/manifest.webmanifest`، `dynamic`) و لینک آن در layout؛ `applicationName`/`authors`/`creator`/`publisher` و آیکون با `type`.
   - `SITE_URL` برای آدرس canonical در زمان اجرا (در `.env.example` و README مستند شده)؛ `siteUrl()` در برابر مقدار بی‌اسکیم/نامعتبر مقاوم است.
   - لینک صفحه‌ی ۱ در صفحه‌بندی بدون `?page=1` (در `cards.tsx`).
3. رفع باگ‌های UI/CMS:
   - `Header`: فعال‌شدن لینک‌های بخش‌های صفحه‌ی اصلی (`/#about`، `/#skills`، `/#experience`، `/#contact`) با کلیک و با موقعیت اسکرول؛ فقط لینک‌های همین صفحه فعال می‌شن.
   - `RevealObserver`: با تغییر مسیر دوباره اسکن می‌کنه و `MutationObserver` محتوای تازه را می‌گیره (قبلاً بعد از جابه‌جایی سمت کلاینت محتوای `.reveal` با `opacity: 0` نامرئی می‌موند).
   - `SubmitButton`: همیشه نام/مقدار دکمه‌ی کلیک‌شده را با یک input مخفی به فرم می‌فرسته (قبلاً `intent=انتشار/پیش‌نویس/ارسال برای بررسی` و اکشن‌های سریع دیدگاه‌ها نمی‌رسید).
   - `setStatus`: انتشار گروهی حالا `published_at` را هم ست می‌کنه (قبلاً نوشته‌های منتشرشده‌ی گروهی در سایت نمایش داده نمی‌شدن).
   - `Comments`: هر دیدگاه `id="comment-N"` دارد تا لینک‌های `#comment-N` از پیشخوان درست اسکرول کنن.
4. CI: `build` و `docker` هر دو روی `e341d8d` سبز هستند. `npm audit` سه مورد باقی‌مانده دارد: `postcss` داخل خود `next` (ابزار بیلد، فقط با Next 16 رفع می‌شه) و `zod<4.6.6` (کالکشن‌های محدودشده‌ی بزرگ؛ فعلاً اسکیماهای ما ساده‌اند) — اگر بدون شکستن چیزی می‌شود، در نظر بگیر، ولی اولویت نیست.

**خلاصه‌ی این‌که چه چیزهایی الان کار می‌کند:** ورود/نصب `/admin/setup`، نوشته‌ها و برگه‌ها (ساخت، ویرایش، پیش‌نویس، انتظار بررسی، زمان‌بندی، انتشار، زباله‌دان/بازیابی/حذف، رونوشت، نسخه‌های قبلی، عملیات گروهی)، دسته‌ها/برچسب‌ها، کتابخانه‌ی رسانه و آپلود، دیدگاه‌ها (تأیید/پاسخ/ویرایش/اسپم/زباله‌دان)، پیام‌ها (و خروجی CSV)، پروفایل/پروژه‌ها/تجربه/مهارت‌ها/خدمات/توصیه‌نامه‌ها، نمایش (رنگ/قالب/بخش‌ها/منو)، کاربران و نقش‌ها، حساب من (گذرواژه/نشست‌ها)، ابزارها (JSON، پشتیبان، فعالیت)، جست‌وجو، فرم تماس، RSS، sitemap، robots، manifest، کارت OG و JSON-LD.

## ۳) هدف تو

1. سایت را **ران کن و کامل ببین** (صفحه‌های عمومی فارسی و انگلیسی، دسکتاپ و موبایل، تم روشن و تاریک، با تم‌های accent مختلف) و پیشخوان را کامل تست کن.
2. از **آنالیز کروم / DevTools / Lighthouse** روی همه‌ی صفحات عمومی (و در صورت مرتبط بودن پیشخوان) استفاده کن: Performance، Accessibility، Best Practices، SEO و PWA (در صورت پشتیبانی). **نمره‌ها باید به بالاترین حد ممکن برسه (هدف ۱۰۰ یا ۹۵+ در هر دسته) بدون تغییر ظاهر و منطق فعلی.**
3. **همه‌ی مشکلات فنی، UI، CMS، دسترس‌پذیری، سئو، کارایی و امنیت** را پیدا و فیکس کن؛ نه فقط نمره‌های Lighthouse (آنالیز کروم همه‌چیز را نمی‌بیند، مثلاً فرم‌ها و مسیرهای CMS را باید خودت تست کنی).
4. **هیچ منطق یا ظاهر موجود را نشکن**: تغییرات باید یکپارچگی سایت را حفظ کنند و باعث ارور یا پس‌رفت نشند. هر تغییر را با CI بسنج.

## ۴) کارهایی که باید انجام بدهی (چک‌لیست)

### الف) تست‌های کروم (Lighthouse/DevTools) — نمره‌ی کامل

روی هر صفحه‌ی زیر در هر دو زبان، موبایل و دسکتاپ و تم روشن/تیره (و چند accent) آنالیز بگیر: `/`، `/en`، `/blog`، `/blog/<slug>`، `/category/<slug>`، `/tag/<slug>`، `/projects`، `/projects/<slug>`، `/resume`، `/search`، `/about`، `/privacy`، یک برگه‌ی تازه که خودت می‌سازی، یک نوشته‌ی تازه که منتشر می‌کنی، صفحه‌ی ۴۰۴، و `robots.txt`/`sitemap.xml`/`feed.xml`/`manifest.webmanifest`/`api/og`.

موارد معمول که باید تا رسیدن به نمره‌ی کامل رفع شوند:

- **Performance:** LCP (بارگذاری فونت‌ها با `next/font/local` و `display: swap` هست؛ تصویر LCP/Hero را بررسی کن: ابعاد مشخص `width`/`height` یا `aspect-ratio` برای جلوگیری از CLS؛ `loading="lazy"` برای تصاویر پایین صفحه، `fetchpriority="high"` برای تصویر/متن LCP؛ کاهش CLS از انیمیشن‌های reveal با `opacity/transform` و ارتفاع‌های پایدار؛ حذف JS بی‌استفاده؛ بررسی حجم CSS/JS؛ `preconnect` در صورت نیاز؛ جلوگیری از رندر مسدودکننده؛ بررسی فونت `preload`).
- **Accessibility:** کنتراست رنگ (همه‌ی متن‌ها AA؛ accent-ink روی سطح‌ها در هر شش accent و هر دو تم روشن/تیره چک شود)، `aria-label`/`aria-current`/`aria-expanded`/`aria-controls`، `role`ها، ترتیب سرتیترها (یک `h1` در هر صفحه، بدون پرش سطح)، لینک‌های بدون متن، دکمه‌های فقط-آیکون با نام، `alt` تصاویر تزئینی `alt=""` و تصاویر محتوایی `alt` توصیفی، برچسب همه‌ی inputها (`htmlFor`/`id`)، پیام‌های خطا با `aria-describedby`/`aria-invalid`، `lang`/`dir` درست روی `<html>` و متن‌های `lang="en"`/`dir="ltr"`، focus visible واضح، `inert`/`aria-hidden` برای منوی موبایل بسته و مودال‌ها، تله‌ی فوکوس در `MediaModal` و منوی موبایل (Esc بستن، برگشت فوکوس به دکمه‌ی بازکننده)، اندازه‌ی هدف لمسی ≥ ۴۴px در موبایل، `skip link`، `prefers-reduced-motion`، `scroll-padding`، `role="status"`/`aria-live` برای پیام‌های فرم.
- **Best Practices:** بدون خطای کنسول/هیدریشن/۴۰۴ در شبکه، تصاویر با نسبت درست، هدرهای امنیتی (`nosniff`، `X-Frame-Options`، `Referrer-Policy`، `Permissions-Policy`، `COOP`، `HSTS` هست؛ در صورت امکان CSP)، بدون کتابخانه‌ی آسیب‌پذیر/قدیمی، `doctype`، `charset`، HTTPS/بدون محتوای مختلط، `noopener` روی `target="_blank"`.
- **SEO:** `title`/`description` یگانه و معنادار در همه‌ی صفحات، `<link rel="canonical">`، `hreflang` (`fa`/`en`/`x-default`)، `robots` (صفحات خصوصی/جست‌وجو/پیش‌نمایش `noindex`؛ بقیه ایندکس‌پذیر با `max-image-preview:large`)، `og:*` و `twitter:*` با تصویر معتبر (ابعاد)، `meta viewport` بدون `user-scalable=no`، `manifest`، `structured data` معتبر (JSON-LD بدون خطا؛ با Rich Results Test/آنالیز چک کن)، لینک‌های قابل خزش (`<a href>` واقعی برای لینک‌های داخلی؛ `next/link` → `<a>` تولید می‌کند)، `sitemap.xml` معتبر و کامل، `robots.txt` معتبر، RSS معتبر، ۴۰۴ واقعی با وضعیت ۴۰۴ و `noindex`، صفحه‌بندی با `rel=prev/next` و canonical خودی.
- **PWA (اگر پنل کروم PWA را نشان می‌دهد):** `manifest.webmanifest` کامل (name/short_name/description/start_url/scope/display/theme_color/background_color/icons با اندازه‌های مختلف از جمله ۱۹۲ و ۵۱۲ و maskable؛ `id`). آیکون فعلی SVG است؛ ممکن است برای نصب PWA آیکون PNG ۱۹۲/۵۱۲ لازم باشد — در صورت لزوم آیکون PNG بساز (بدون تغییر ظاهر SVG فعلی) و در manifest اضافه کن؛ سرویس‌ورکر فقط اگر لازم شد (ساده و بی‌خطر).
- **نکته:** تحلیل‌های Chrome DevTools را روی **سرور واقعی** بگیر (همان preview/standalone، نه فقط dev) چون تفاوت‌هایی دارد (مثلاً فونت‌ها/کش/فشرده‌سازی).

### ب) تست کامل CMS و فرم‌ها (چون آنالیز کروم این‌ها را نمی‌بیند)

سناریوها را واقعاً در مرورگر اجرا کن و نتیجه را در سایت عمومی چک کن (هر دو زبان):

1. `/admin/setup` (اگر کاربری نیست) یا ورود `/admin/login`؛ خروج/ورود؛ «مرا به خاطر بسپار».
2. ساخت نوشته‌ی تازه (فارسی و انگلیسی) → «انتشار» → باید در `/blog` و بخش وبلاگ خانه بیاید؛ عنوان/خلاصه/متن/دسته/برچسب/تصویر شاخص درست؛ شمارش بازدید؛ دیدگاه.
3. پیش‌نویس، «ارسال برای بررسی» (با کاربر نقش نویسنده)، انتشار با حساب ویرایشگر/مدیر، انتشار گروهی از لیست، زمان‌بندی انتشار برای آینده (و بعدش نمایش بعد از رسیدن زمان)، بازگرداندن به پیش‌نویس.
4. زباله‌دان/بازیابی/حذف همیشگی (تکی و گروهی)، رونوشت، بازگردانی نسخه‌ی قبلی، جست‌وجو/فیلتر زبان/دسته/مرتب‌سازی در لیست نوشته‌ها و برگه‌ها.
5. برگه‌ی دلخواه: ساخت/انتشار و دیدنش در `/{slug}` و `/{slug}` در `/en`؛ قالب `full-width`؛ لینک آن در منو.
6. پروژه‌ها: ساخت/ویرایش با تصویر کاور، لینک‌ها، پیش‌نمایش و نمایش در `/projects` و خانه و JSON-LD.
7. تجربه/تحصیلات، مهارت‌ها، خدمات، توصیه‌نامه‌ها، پروفایل، تنظیمات، نمایش (رنگ/قالب/بخش‌ها/منو سربرگ و پانویس)، کاربران (نقش‌ها، آخرین مدیر، انتقال نوشته‌ها هنگام حذف، تغییر گذرواژه و خروج نشست‌ها)، حساب من.
8. کتابخانه‌ی رسانه: آپلود (کشیدن‌ورهاکردن، چندتایی، خطای نوع/حجم)، انتخاب تصویر در نوشته/پروژه/پروفایل، حذف (و اثرش در جاهایی که استفاده شده)، جایگزینی، جست‌وجو/فیلتر.
9. دیدگاه‌ها: ثبت از سایت (مهمان/مدیر)، تأیید/لغو تأیید/اسپم/زباله‌دان/بازیابی/حذف، پاسخ، ویرایش، لینک `#comment-N` از پیشخوان به سایت، شمارش دیدگاه‌ها.
10. پیام‌ها: فرم تماس (اعتبارسنجی، honeypot، محدودیت نرخ)، صندوق پیام‌ها، خوانده/ستاره/بایگانی/بازگردانی/حذف، پاسخ با ایمیل، خروجی CSV.
11. ابزارها: خروجی JSON، درون‌ریزی JSON (و بررسی این‌که اسکریپت/لینک خطرناک وارد نشه)، پشتیبان‌گیری/حذف/دریافت پشتیبان، گزارش فعالیت.
12. صفحه‌ی `search`، فید RSS، `sitemap.xml`، `robots.txt`، `manifest.webmanifest`، `/api/og`، صفحه‌ی ۴۰۴، هدر ۳۰۸ برای `/fa/...`، سرویس فایل‌های `/uploads/...`.
13. ناوبری: دکمه‌های بخش‌های صفحه‌ی اصلی فعال می‌شن (کلیک و اسکرول)؛ جابه‌جایی بین صفحه‌ها/زبان‌ها سریع و بدون محتوای نامرئی/سفید؛ منوی موبایل؛ مودال رسانه؛ تغییر زبان در صفحات مختلف (از جمله جست‌وجو).
14. حالت روشن/تیره/سیستم و شش accent؛ بدون پرش/کلیک بد؛ فونت فارسی/انگلیسی و راست‌چین/چپ‌چین بودن همه‌ی بخش‌ها (پیشخوان و سایت).

هر عنصر ناخواسته/جاافتاده را پیدا کردی جمع کن: ۴۰۴/۵۰۰ در شبکه، خطای کنسول، هیدریشن، لینک بی‌مقصد، لینک کهنه، تصویر شکسته، متن جاافتاده، برچسب/ترجمه‌ی جامانده، حالت غیرفعال اشتباه، خطای بازگشت، فرمی که بعد از ارسال ریست نمی‌شود، پیام موفقیت/خطای اشتباه، و هر جای دیگری که رفتار نادرست دارد.

### ج) بررسی کد (سمت خودت)

- تمام فایل‌ها را بخوان و دنبال باگ‌های منطقی بگرد (مثلاً شرط‌های `status/published_at`، نقش‌ها، محدودیت‌های نرخ، escape، canonical/hreflang، لینک‌ها، `SubmitButton` و `formAction` در React 19 که name/value دکمه را در `formAction` حذف می‌کند، …).
- مسائل امنیتی: SQL Injection (کوئری‌ها باید پارامتری باشند)، XSS (هر HTML باید از `sanitizeRich`/`sanitizePlain` بگذرد؛ URLها از `safeHref`/`isSafeHref`؛ JSON-LD باید `<` را escape کند)، CSRF (SameSite=Lax + Server Actions)، نشست‌ها (HttpOnly/Secure/SameSite، هش توکن، حذف نشست‌های منقضی)، گذرواژه (scrypt + `timingSafeEqual` + `DUMMY_HASH`)، دور زدن محدودیت نرخ با هدرهای IP، آپلود (بررسی نوع واقعی با magic bytes، سقف حجم، مسیر امن بدون path traversal)، open redirect (`safeNext`/`go`)، دسترسی نقش‌ها روی هر اکشن و صفحه‌ی پیشخوان، IDOR، اطلاعات حساس در `/api/health` یا پیام‌های خطا.
- کارایی: تعداد کوئری‌های DB در هر صفحه، ایندکس‌ها، کش `getSite`، حجم تصاویر/فونت‌ها، JS/CSS اضافه.

## ۵) قوانین و محدودیت‌ها

- **ظاهر و منطق را حفظ کن:** تغییرات UI باید کم‌اثر و هم‌راستا با Soft UI باشد؛ هیچ قابلیت موجودی را حذف یا خراب نکن.
- **متن‌ها/داده‌های نمونه را بازنویسی نکن:** برای تست می‌توانی در CMS چیز بسازی/عوض کنی؛ در پایان داده‌های نمونه/seed را دست‌نخورده نگه دار (یا اگر لازم شد با `DATA_DIR` تازه ریست کن) و تغییرات کد باید روی نصب تازه هم درست کار کند.
- **بدون وابستگی تازه** مگر این‌که ضروری باشد؛ اگر لازم شد، در پاسخ صریح بگو چه و چرا.
- **سبک کد پروژه** را نگه دار: TypeScript strict، بدون `any` غیرضروری، کامنت‌های کوتاه انگلیسی مثل بقیه، فایل‌بندی موجود، کوئری‌های پارامتری در `src/lib/repo`، Server Actionها با `'use server'`، کامپوننت‌های کلاینت با `'use client'`.
- **بعد از هر تغییر:** commit با پیام کوتاه انگلیسی مثل تاریخچه‌ی مخزن (`git log` را ببین)، push، و **CI را سبز کن** (هر دو جاب `build` و `docker`؛ اگر جاب `docker` فقط به‌خاطر محدودیت Docker Hub روی IP رانر رد شد، دوباره امتحان کن یا بگو که زیرساختی بوده، ولی خطای کد را فیکس کن).
- **در پایان کار چیزی را ناتمام/غیرقابل‌کامپایل نگذار**؛ working tree باید تمیز و هم‌گام با `origin/main` باشد.
- در پایان، خلاصه‌ی کوتاهی بده: چه چیزهایی پیدا و فیکس شد، نمره‌های آنالیز کروم قبل/بعد (در هر دسته)، چه چیزهایی تست شد و چه چیزهایی باقی ماند (با دلیل).

## ۶) اجرا و محیط

- راه‌اندازی محلی: `npm install`، `npm run dev` (یا `npm run build && npm start`). دیتابیس/جدول‌ها/محتوای نمونه در اولین اجرا در `DATA_DIR` (پیش‌فرض `./data`) ساخته می‌شوند.
- **مدیر اول:** یا `/admin/setup` باز کن و بساز، یا `ADMIN_EMAIL`/`ADMIN_PASSWORD` را تنظیم کن (گذرواژه ≥ ۸ نویسه) تا خودکار ساخته شود. اگر برای تست در نسخه‌ی اجراشده env بگذاری، بعداً حواست باشد داده‌ی تست را پاک/ریست کنی.
- **متغیرها:** `SITE_URL` (آدرس canonical در زمان اجرا؛ پیشنهاد: آدرس واقعی سایت یا preview)، `NEXT_PUBLIC_SITE_URL` (اگر هنگام بیلد ست شود در بیلد ثابت می‌شود)، `DATA_DIR`، `APP_SECRET`، `ADMIN_EMAIL`/`ADMIN_PASSWORD`، `RESEND_API_KEY`/`CONTACT_TO_EMAIL`/`CONTACT_FROM_EMAIL` (اختیاری)، `INSECURE_COOKIES=1` فقط برای تست HTTP در production local.
- **تست خودکار:** `.github/workflows/ci.yml` — `npm run typecheck` و `npm run build` و smoke test سرور standalone با curl (همه‌ی مسیرهای عمومی، robots، manifest، sitemap، feed، OG و وجود canonical/x-default/og:image/ld+json/manifest). هر باگ جدیدی که پیدا کردی، یک بررسی/تست در همین smoke یا در کد اضافه کن تا دیگر برنگردد (بدون کند کردن زیاد CI).
- **نکته:** اگر جایی از سایت را با `?page=Infinity`، اسلاگ بدفرم، `%` نامعتبر، هدر جعلی IP، لینک `javascript:`، آپلود بزرگ یا فایل بدبو تست کردی، باید بی‌خطر جواب بده (نه ۵۰۰ و نه نشت). این‌ها قبلاً فیکس شده‌اند؛ برنگردون.
- **دسترسی به سرور:** اگر جایی از محیط فقط با Docker/`npm start` اجرا می‌شود، همان را برای آنالیز کروم استفاده کن و مطمئن شو `SITE_URL` درست ست شده تا canonical/OG/sitemap آدرس درست بدهند.

## ۷) معیار پذیرش

1. CI (`build` و `docker`) روی آخرین commit سبز.
2. نمره‌های آنالیز کروم (Lighthouse/DevTools) روی صفحات عمومی در موبایل و دسکتاپ: **SEO، Accessibility، Best Practices، Performance و PWA تا جایی که ممکن است کامل/۱۰۰**؛ هر مورد باقی‌مانده با دلیل روشن ذکر شود.
3. هیچ خطای کنسول/هیدریشنی/۴۰۴/۵۰۰ در هیچ مسیر و هیچ گام CMS نباشد.
4. همه‌ی سناریوهای بخش «ب» درست کار کنند (ایجاد/انتشار/نمایش در سایت، ویرایش، حذف، رسانه، دیدگاه، پیام، کاربران، منو، تنظیمات، ابزارها، فید/سایت‌مپ/robots/manifest/OG/JSON-LD).
5. ظاهر Soft UI و داده‌های نمونه دست‌نخورده و یکپارچه بمانند.
