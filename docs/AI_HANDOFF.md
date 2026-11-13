# AI Handoff — Resume / Portfolio Platform

> این فایل نقطهٔ شروع اصلی برای هر عامل هوش مصنوعی یا توسعه‌دهندهٔ بعدی است. قبل از هر تغییری، وضعیت شاخه و commit را دوباره از Git بررسی کنید؛ این سند snapshot مستندات در 2026-11-13 است و جای بررسی کد جاری را نمی‌گیرد.

## 1. وضعیت قطعی مخزن و شاخه‌ها

- Repository: `Mzarmehi1390/resume` (خصوصی)
- Default branch: `main`
- تنها شاخهٔ توسعه و نسخهٔ مرجع: `design/modern-editorial-overhaul`
- PR انتقال: [#3 — Promote canonical editorial overhaul to main](https://github.com/Mzarmehi1390/resume/pull/3)
- baseline کد ممیزی‌شده: `2b3f919fd432c5c7422c290bea7a36f7bd88196c`؛ یک merge commit با والد اول شاخهٔ canonical و والد دوم `main` در SHA `4637e7cb93c15a340a65ef5c38bb145bcf8ee186`.
- آخرین snapshot زنده در 2026-11-13: HEAD شاخهٔ canonical و PR #3 برابر `68fed57d655581cbdb9842739a3bddc4cb1d50b4` است؛ مقایسه با `main` برابر 551 commit جلو و صفر عقب، merge-base برابر HEAD فعلی `main` است. این عدد snapshot است و با هر commit تغییر می‌کند.
- درخت نسخهٔ canonical پس از reconcile حفظ شده و چهار commit مستنداتی `main` در تاریخچه باقی مانده‌اند؛ هیچ کد feature از شاخه‌های تاریخی وارد نشده است.
- چهار commit جدید main صرفاً اسناد handoff/status و لینک‌های README را تغییر می‌دادند. محتوای آن‌ها بررسی شد؛ بخش‌های چندکاربره و حساب عضو با تصمیم single-owner ناسازگار بودند و به‌جای جایگزینی اسناد canonical، از `docs/AI_HANDOFF.md` و `docs/BRANCH-INTEGRATION-STATUS.md` استفاده می‌شود.
- شاخه‌های تاریخی فعلی: `codex/stabilize-deploy-defaults-20261110` و `content/sample-portfolio-profile`. هیچ کدی از آن‌ها نباید merge/cherry-pick/port شود.
- PR #3 اکنون از نظر GitHub قابل merge است، اما به‌دلیل CI ناپایدار/تأییدنشده هنوز Draft باقی می‌ماند. merge نهایی فقط پس از عبور همهٔ quality gates انجام شود.
- مالک هدف نهایی انتقال canonical به `main` و سپس حذف شاخه‌های تاریخی را تأیید کرده است. شاخهٔ canonical و main هرگز حذف نشوند. Deploy مجوز جداگانه می‌خواهد.

## 2. هدف و تصمیم‌های محصول

این پروژه یک رزومه/پورتفولیوی شخصی دوزبانه (فارسی RTL و انگلیسی LTR) با سرور Node.js، SSR و CMS اختصاصی است.

تصمیم معماری/محصولی قطعی در شاخهٔ فعال:
- **مدل تک‌مالک**: دقیقاً یک هویت مالک فعال مجاز به ورود به CMS و اجرای عملیات مدیریتی است.
- ثبت‌نام عمومی، ورود عضو، صفحهٔ حساب بازدیدکننده، حساب editor/collaborator و مدیریت کاربران در محصول نهایی وجود ندارند.
- احراز هویت امن مالک، تغییر رمز، مشاهده/ابطال نشست‌ها، خروج از همه نشست‌ها، مدیریت محتوا، پیام‌ها، رسانه و پشتیبان‌گیری حفظ می‌شوند.
- اطلاعات seed عمداً خالی‌اند؛ هیچ رزومه، سابقه، پروژه، آمار یا testimonial ساختگی نباید به‌عنوان دادهٔ واقعی نمایش داده شود.
- حفظ محتوای موجود و مهاجرت امن داده‌های هویتی قدیمی الزامی است؛ حذف یا بازنویسی داده بدون backup و migration صریح ممنوع است.
- توسعه باید تدریجی و vertical-slice باشد؛ بازنویسی کامل فریم‌ورک یا مهاجرت تکنولوژی بدون دلیل فنی تأییدشده انجام نشود.

## 3. فناوری و اجرای محلی

- Node.js ESM، حداقل نسخهٔ اعلام‌شده در `package.json`: `>=20.11`.
- سرور HTTP مبتنی بر Node native modules؛ پروژه در وضعیت فعلی dependency زمان اجرای خارجی ندارد.
- HTML/CSS/JavaScript سمت مرورگر، SSR سمت سرور؛ تست‌ها با `node:test`.
- فرمان‌ها:
  ```bash
  npm ci
  npm run dev       # توسعه با watch، پیش‌فرض http://localhost:3000
  npm start         # اجرای عادی سرور
  npm run check     # پیمایش و syntax-check فایل‌های JavaScript
  npm test          # تست‌های Node
  npm run verify    # check + test
  ```
- پیکربندی نمونه در `.env.example` است. فایل واقعی `.env`، رمزها، sessionها، محتوای خصوصی و فایل‌های runtime را commit نکنید.
- در محیط تازه، برای ساخت مالک `ADMIN_PASSWORD` لازم است؛ رمز پیش‌فرض/بای‌پس مجاز نیست. `ADMIN_EMAIL` در صورت نیاز برای تعیین هویت مالک استفاده می‌شود. برای جزئیات و رفتار migration، کد جاری `src/infrastructure/persistence/single-owner-migration.js` و `src/config/server-config.js` را بخوانید.
- `data/` باید روی volume پایدار و قابل‌نوشتن باشد. حذف آن می‌تواند محتوای سایت، پیام‌ها، نشست‌ها، کاربران و backupها را از بین ببرد.

## 4. نقشهٔ کد

### ریشه
- `server.js`: composition root؛ اتصال config، repositoryها، serviceها، احراز هویت، routeها، retention و HTTP server. پیش از بزرگ‌تر کردن آن، ببینید آیا extraction محدود و تست‌پذیر واقعاً coupling را کم می‌کند.
- `package.json`: scripts و Node engine.
- `.env.example`: فهرست تنظیمات محیطی.
- `Dockerfile`, `render.yaml`: بسته‌بندی و پیکربندی میزبانی.
- `.github/workflows/ci.yml`: CI شامل syntax/test روی Node 22 و 24، تست مرورگر/accessibility smoke و build تصویر Docker (جزئیات jobها را از فایل جاری بخوانید).

### `src/`
- `src/domain/`: قوانین دامنه، اعتبارسنجی محتوا، هویت و policyها؛ نباید به HTTP یا filesystem وابسته شود.
- `src/application/`: use caseها و orchestration مانند auth، content، search، message و notification services.
- `src/http/routes/`: مرز HTTP و endpointها؛ handlerها باید thin باشند و منطق کسب‌وکار را به application بسپارند.
- `src/http/`: ابزار HTTP، امنیت header، encoding، lifecycle، static handling و request context.
- `src/infrastructure/persistence/`: repositoryهای فایل‌محور، snapshot محتوا، پیام‌ها و backup/restore.
- `src/infrastructure/security/`: password hashing، session storage/token/policy.
- `src/infrastructure/storage/`: upload storage.
- `src/infrastructure/logging/`: application و audit logs.
- `src/config/`: default content و پیکربندی startup.
- `src/i18n/`: کاتالوگ ترجمه و ابزار locale.
- `src/views/render.js`: SSR صفحات عمومی و shell مشترک؛ بخش‌های مرتبط را پیش از تغییر صفحات بررسی کنید.

### `public/`
- فایل‌های HTML، CSS و JS مرورگر.
- `public/index.html`, `public/app.js`: shell و تعاملات صفحهٔ اصلی.
- `public/*.html`, `public/page.js`: shell صفحات عمومی ثانویه.
- `public/site-ui.js`: تعاملات مشترک header/navigation/theme/search در شاخهٔ فعال.
- `public/admin.html`, `public/admin.js`: CMS مالک.
- `public/styles/`: design tokens، پایه، layout، components، editorial و استایل CMS.
- `public/theme-init.js`: اعمال theme پیش از اولین paint.
- `public/sw.js`: Service Worker/PWA؛ cache خصوصی و admin/API نباید وارد cache عمومی شود.

### داده و تست
- `data/`: داده‌های runtime؛ در Git نگهداری نشود. snapshot canonical محتوای سایت `data/content-state.json` است؛ فایل‌های قدیمی `profile.json` و `site.json` فقط برای مهاجرت اولیه استفاده می‌شوند.
- `test/`: تست‌های واحد و یکپارچهٔ Node.
- `scripts/check-syntax.js`: پیمایش فایل‌های JS برای بررسی syntax.
- `scripts/browser-smoke.mjs`: smoke tests مرورگری؛ وابستگی‌ها و فرمان دقیق اجرا را در workflow/README جاری بررسی کنید.

## 5. مدل معماری و جریان درخواست

معماری هدف/موجود به‌صورت لایه‌ای:
1. Browser UI یا HTTP client درخواست را می‌فرستد.
2. `src/http/routes/` ورودی، Origin، session و سطح دسترسی را کنترل و payload را parse می‌کند.
3. route، use case مناسب را از `src/application/` فراخوانی می‌کند.
4. application از domain rules و repository/storage interfaceها استفاده می‌کند.
5. `src/infrastructure/` فایل‌ها، session، hashing، backup، logging و upload را مدیریت می‌کند.
6. پاسخ HTTP با status/error contract مشخص برمی‌گردد؛ SSR عمومی از `src/views/render.js` استفاده می‌کند.

قواعد:
- Domain به HTTP، DOM یا filesystem وابسته نشود.
- اعتبارسنجی سمت مرورگر برای UX است؛ مرجع نهایی همیشه سرور است.
- کنترل دسترسی باید روی سرور و برای هر endpoint خصوصی اعمال شود؛ مخفی‌کردن دکمه در UI مجوز محسوب نمی‌شود.
- تغییرات محتوایی باید revision/optimistic concurrency را حفظ کنند تا ویرایش هم‌زمان باعث overwrite خاموش نشود.
- persistence و backup باید atomic، قابل بررسی و fail-closed باشند.
- خروجی‌های HTML، attribute، URL و search result باید با context مناسب encode/validate شوند.
- public API، search، SSR و cache نباید اطلاعات خصوصی CMS، پیام‌ها یا sessionها را افشا کنند.

## 6. محصول و مسیرهای اصلی

صفحات عمومی:
- `/` خانه
- `/work.html` پروژه‌ها
- `/about.html` درباره/خدمات
- `/journal.html` فهرست یادداشت‌ها
- `/post.html?slug=...` جزئیات مطلب
- `/contact.html` تماس
- `/search.html` نتایج جستجو
- `/privacy.html`, `/terms.html` صفحات حقوقی
- `/en/...` نسخهٔ انگلیسی مسیرهای پشتیبانی‌شده
- `/admin.html` ورود و CMS خصوصی مالک

قابلیت‌ها در شاخهٔ فعال:
- SSR مشترک برای محتوا، header/footer، metadata و locale.
- UI دوزبانه و RTL/LTR.
- جستجوی inline در header به‌علاوه صفحه نتایج؛ نتایج باید فقط محتوای منتشرشده را شامل شوند، locale-aware باشند و با فارسی/عربی، نیم‌فاصله و چندواژه‌ای درست رفتار کنند.
- تم روشن/تیره با bootstrap پیش از paint.
- CMS برای پروفایل، پروژه‌ها، تجربه، مهارت، آمار، خدمات، پست‌ها، testimonials، شبکه‌های اجتماعی، ناوبری و تنظیمات پشتیبانی‌شده در schema.
- کتابخانه رسانه، آپلود تصویر، انتخاب تصویر، نمایش مصرف و حذف امن فقط در صورت عدم ارجاع.
- صندوق پیام تماس، اعلان مالک، نشست‌ها، تغییر رمز، backup و restore.
- PWA با offline shell؛ private/admin/API responses نباید cache شوند.

## 7. احراز هویت تک‌مالک و مهاجرت

- تنها یک کاربر با نقش `admin` و وضعیت فعال باید مالک باشد.
- نقش‌های قدیمی `editor` و `member` فقط برای مهاجرت/خواندن legacy ممکن است باقی مانده باشند و نباید امکان ورود یا عملیات مدیریتی داشته باشند.
- migration مالک باید قبل از جایگزینی user store از دادهٔ قدیمی backup خصوصی بگیرد و صحت backup را بررسی کند.
- اگر چند مدیر فعال legacy وجود دارد، بدون `ADMIN_EMAIL` صریح که دقیقاً یک مدیر را مشخص کند، migration باید متوقف شود؛ حدس نزنید.
- اگر وضعیت مدیر مبهم/غیرفعال است یا ایمیل برخورد دارد، fail closed کنید و داده را دست‌کاری نکنید.
- session قدیمی غیرمالک یا بدون owner باید طبق migration policy باطل شود.
- هیچ password reset مخفی، default credential یا مسیر bypass ایجاد نکنید.
- پس از تغییر رمز/هویت، نشست‌های قبلی باید مطابق policy باطل شوند.
- ورود و endpointهای مدیریتی باید وضعیت فعال مالک را از storage بررسی کنند، نه فقط نقش داخل session قدیمی را.

## 8. داده‌ها و ذخیره‌سازی

- canonical content snapshot: `data/content-state.json` با schema/version و revision.
- legacy import: `data/profile.json`, `data/site.json` فقط وقتی snapshot canonical وجود ندارد.
- contact messages: `data/messages.ndjson`.
- کاربران/مالک و نشست‌ها: فایل‌های private در `data/` با permission محدود؛ نام دقیق فایل‌ها را از repositoryهای جاری بخوانید.
- backups: content و messages به‌صورت مجزا و با integrity/checksum، preview و revision/fingerprint guard.
- uploads: فایل‌های UUID و metadata؛ اعتبارسنجی allowlist و magic bytes و محدودیت حجم.
- logs: application و audit NDJSON با چرخش؛ هرگز password/session token را log نکنید.
- topology پشتیبانی‌شده فعلی تک‌process/single-instance است. فایل‌محور بودن و rate-limit/sessionهای محلی برای چند replica کافی نیست؛ برای scale-out ابتدا persistence و session/rate-limit را مشترک کنید.

## 9. امنیت و عملیات

قبل از تغییر بخش‌های حساس، `docs/SECURITY.md`, `docs/DEPLOYMENT.md`, و کدهای route/security را بخوانید.
- Password hashing: scrypt؛ secret فقط از env/secret manager.
- Session cookie در production باید Secure، HttpOnly، SameSite مناسب و host-only باشد.
- Origin/CSRF checks، login/contact rate limit، request body limits، safe URL validation، path traversal defense و CSP را حفظ کنید.
- Proxy headers فقط وقتی trust proxy فعال و peer در allowlist باشد قابل اعتمادند.
- Upload validation، ذخیره‌سازی private، و کنترل ارجاع فایل‌ها را تضعیف نکنید.
- health/readiness و graceful shutdown/log flushing را حفظ کنید.
- دادهٔ `data/` و backupها خصوصی‌اند؛ هیچ‌گاه در static root یا public cache قرار نگیرند.

## 10. CI و وضعیت اعتبارسنجی واقعی

وضعیت تازه‌شده در 2026-11-13:

- merge baseline کد: `2b3f919fd432c5c7422c290bea7a36f7bd88196c`; چهار commit مستنداتی بعدی handoff/branch status را به‌روز کرده‌اند. آخرین snapshot کد پیش از تغییرات جدید UI در `3ae1ed8a94964db82ab269339f58ff37b529c3aa` بود؛ تغییرات بعدی شامل جلوگیری از ذخیرهٔ تکراری CMS، regression browser smoke و به‌روزرسانی audit/handoff هستند.
- آخرین مقایسهٔ زندهٔ `main...design/modern-editorial-overhaul` در 2026-11-13: وضعیت `ahead`، 567 commit جلو و صفر عقب؛ merge-base برابر HEAD فعلی `main` است.
- PR #3 همچنان Open + Draft + Unmerged است؛ GitHub مقدار `mergeable=true` و `mergeable_state=unstable` گزارش می‌کند.
- آخرین candidate ثبت‌شده پیش از اصلاحات جدید UI، commit `3ae1ed8a94964db82ab269339f58ff37b529c3aa` بود و workflow run #43481828486 را ایجاد کرد؛ چهار job مربوط به Node 22، Node 24، Docker و browser/accessibility همگی failure شدند، اما `steps=null` و `logs_url=null` بود. دریافت log هر چهار job نیز با `BlobNotFound` پاسخ 404 داد. این شواهد علت ریشه‌ای را مشخص نمی‌کند و هیچ نتیجهٔ assertion یا اجرای تستی قابل مشاهده نیست. runهای قبلی #43481727956، #43481765129، #43481125452، #43480911699 و #43479627796 نیز الگوی failure بدون step/log داشتند.
- اجرای واقعی قدیمی‌تر روی commit `8b98a0913f9a191b3758015916e6125182436829`، Node 22/24 و Docker را موفق کرد، اما browser smoke در assertion متن سوییچ زبان شکست خورد. commit بعدی `1a4bfbcd345e8846819df32574bfd822c531fb2d` assertion را با متن واقعی انگلیسی هم‌راستا کرد؛ script فعلی `Change language` را بررسی می‌کند، اما اصلاح هنوز روی exact HEAD به‌طور واقعی اجرا و تأیید نشده است.
- تست‌های regression جدید مربوط به permission فایل‌های قدیمی، recovery snapshot پیام‌ها، restore payloadها، مجوز backupهای قدیمی و جلوگیری از دو درخواست هم‌زمان ذخیرهٔ CMS نوشته شده‌اند؛ هیچ‌کدام از این تغییرات جدید در این محیط اجرا نشده‌اند. browser smoke برای دوبار کلیک سریع روی ذخیره گسترش یافته است.
- بنابراین exact-head CI و تست‌ها **تأییدنشده** هستند. ادعای سبز بودن baseline یا production readiness ممنوع است.
- پس از رفع مشکل runner، روی exact latest HEAD اجرا کنید: `npm ci`, `npm run check`, `npm test`, `npm run verify`, browser smoke/accessibility و Docker build. اگر محیط اجرای محلی ندارید، صریحاً بگویید تست اجرا نشده است.

## 11. اولویت‌های ادامهٔ کار

1. **اول وضعیت را تازه‌سازی کن:** branch، HEAD SHA، PR state، diff و CI را دوباره بررسی کن. این handoff ممکن است پس از آخرین push تغییر کرده باشد.
2. **تأیید CI واقعی:** runner issue را برطرف/تشخیص بده؛ workflow باید واقعاً اجرا شود و همهٔ jobهای Node 22/24، browser/accessibility و Docker نتیجهٔ قابل مشاهده داشته باشند.
3. **QA بصری و دسترس‌پذیری:** تمام مسیرهای FA/EN، عرض‌های 320/375/768/1024/1440، light/dark، keyboard-only، focus، Escape، reduced motion، screen reader و کنتراست را بررسی کن.
4. **CMS vertical-slice audit:** برای هر بخش مسیر UI → route → application → domain validation → persistence → permission → errors/loading/empty/success → tests را end-to-end تطبیق بده. قفل ارسال تکراری در `#save-profile` اضافه شده؛ بررسی raceهای ذخیرهٔ ترجمه، بارگذاری رسانه و بازیابی را ادامه بده.
5. **داده و migration:** مسیرهای bootstrap، owner migration، content snapshot، backup/restore و upload reference protection را با دادهٔ آزمایشی و failure cases تست کن؛ هیچ دادهٔ production را دست‌کاری نکن.
6. **SSR و search contract:** محتوای منتشرنشده نباید از SSR/search/API لو برود؛ locale، URL و escaping را بررسی کن.
7. **Deployment readiness:** تنظیمات `.env.example`، Docker، Render، volume پایدار، readiness و proxy trust را با یک محیط staging بررسی کن؛ انتشار واقعی نیازمند مجوز صریح است.
8. **مستندات همگام:** پس از تغییر واقعی کد، این فایل و سند مرتبط را به‌روزرسانی کن؛ از ثبت ادعاهای تست اجرا‌نشده خودداری کن.

## 12. اسناد موجود و اولویت اعتبار

اسناد موجود را حذف نکنید؛ آن‌ها شامل جزئیات امنیت، داده، deployment، تست و audit هستند:
- `docs/DEVELOPMENT-HANDOFF.md`: شروع سریع و نقشه فایل‌ها؛ برخی بخش‌های آن ممکن است با شاخه/وضعیت جدید همگام نباشند.
- `docs/ARCHITECTURE.md`: مرزهای ماژول‌ها؛ بعضی قسمت‌ها target architecture هستند نه الزاماً کد پیاده‌شده.
- `docs/DATA-MODEL.md`: مدل داده و مسیر SQL.
- `docs/SECURITY.md`: کنترل‌های امنیتی.
- `docs/TESTING.md`: تست‌ها و روش اجرا.
- `docs/DEPLOYMENT.md`: استقرار و محیط اجرا.
- `docs/AUDIT.md`, `docs/AUDIT-1.2.md`: ممیزی تاریخی؛ مواردشان را با کد فعلی تطبیق دهید.
- `docs/ENGINEERING-ROADMAP.md`: نقشهٔ راه.
- `docs/RELEASE-CHECKLIST.md`: چک‌لیست انتشار.
- `docs/superpowers/specs/` و `docs/superpowers/plans/`: تصمیم‌ها و برنامه‌های بازطراحی جاری.

اگر بین این فایل‌ها تناقض دیدید، برای وضعیت فعلی به ترتیب به کد شاخهٔ فعال و تست‌های همان شاخه، PR #3 و آخرین design spec/plan، سپس این AI_HANDOFF و بعد اسناد تاریخی رجوع کنید. هیچ سند قدیمی را بدون تطبیق با کد به‌عنوان حقیقت قطعی تکرار نکنید.

## 13. Guardrails برای عامل بعدی

- روی `design/modern-editorial-overhaul` کار کن، مگر آنکه مالک صریحاً شاخهٔ دیگری تعیین کند.
- PR #3 را تا رفع تعارض و عبور CI/test/browser/Docker روی exact HEAD در حالت Draft و unmerged نگه دار. مالک هدف ادغام به main را تأیید کرده است؛ پس از عبور همهٔ gateها، از PR #3 برای انتقال استفاده کن.
- پس از تأیید merge موفق و تطابق main با commit مورد انتظار، شاخه‌های تاریخی را با فهرست refهای تازه بررسی و حذف کن؛ هرگز `main` یا `design/modern-editorial-overhaul` را حذف نکن. در صورت نبود ابزار حذف امن یا ابهام در وضعیت ref، حذف را متوقف و دقیق گزارش کن.
- هدف merge شاخهٔ canonical به `main` و سپس حذف شاخه‌های تاریخی از طرف مالک تأیید شده است؛ این مجوز فقط پس از عبور تمام gateها قابل اجراست. Deploy، تغییر مخرب داده، reset رمز یا پاک‌سازی backup همچنان مجوز جداگانه می‌خواهد.
- تغییرات را کوچک، مرتبط و تست‌محور نگه دار؛ از تغییرات گسترده و هم‌زمان در auth، persistence و UI اجتناب کن.
- قبل از update هر فایل، نسخهٔ همان شاخه را تازه fetch کن و SHA جدید را استفاده کن.
- داده‌های نمونه را به‌عنوان اطلاعات واقعی جا نزن و اطلاعات هویتی را حدس نزن.
- رمز، token، cookie، فایل env یا محتوای خصوصی را در گزارش/commit/چت افشا نکن.
