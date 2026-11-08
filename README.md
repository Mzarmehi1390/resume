# Liquid Glass Portfolio

رزومه/پورتفولیوی فول‌استک و ماژولار با رابط کاربری Liquid Glass. محتوای فعلی یک نمونه کاملاً ساختگی برای نمایش قابلیت‌های سایت است.

## اجرا

```bash
npm run dev
```

سایت در `http://localhost:3000` در دسترس است. اطلاعات نمونه رزومه از `data/profile.json` و محتوای سایت از `data/site.json` خوانده می‌شوند و از طریق `GET /api/profile` و `GET /api/site` در دسترس هستند و پیام‌های فرم تماس در `data/messages.ndjson` ذخیره می‌شوند. برای استقرار production از `npm start` استفاده کنید.

## انتشار عمومی

این پروژه به Node.js 20 یا بالاتر نیاز دارد و روی هر سرویس Node (مثل Render، Railway، Fly.io یا VPS) قابل استقرار است:

1. پروژه را deploy کنید و دستور `npm start` را به‌عنوان start command قرار دهید.
2. متغیر محیطی `PORT` را فقط در صورت نیاز سرویس تنظیم کنید.
3. برای نگهداری پیام‌های تماس، پوشه `data/` را روی یک volume پایدار mount کنید؛ در محیط‌های serverless بهتر است `appendFile` را با دیتابیس یا سرویس ایمیل transactional جایگزین کنید.
4. دامنه را به HTTPS متصل کنید. هدرهای امنیتی، CSP، rate limit پایه، اعتبارسنجی فرم و محافظت Origin در سرور فعال هستند.
5. اگر سرویس پشت reverse proxy مورداعتماد است، `TRUST_PROXY=true` را تنظیم کنید تا rate limit از IP واقعی proxy استفاده کند؛ در غیر این صورت مقدار آن `false` بماند.

نمونه متغیرهای محیطی در [.env.example](./.env.example) قرار دارد. مقدار `SITE_URL` را با دامنه واقعی خود جایگزین کنید تا sitemap مطلق تولید شود. برای Render نیز فایل [render.yaml](./render.yaml) آماده شده است؛ کافی است repository را به Render متصل کنید.

### پنل مدیریت و CMS

پنل مدیریت در `/admin.html` قرار دارد. مقدار `ADMIN_PASSWORD` در production **الزامی** است و اگر تنظیم نشده باشد ورود عمداً غیرفعال می‌شود؛ مقدار پیش‌فرض فقط برای توسعه محلی است. پنل امکان ویرایش مشخصات، مهارت‌ها، پروژه‌ها و تجربه‌ها را دارد و پیام‌های تماس را نمایش می‌دهد. داده‌ی پروفایل در `data/profile.json`، sessionهای ادمین در `data/sessions.json` با permission خصوصی `0600` و پیام‌ها در `data/messages.ndjson` ذخیره می‌شوند؛ پوشه `data/` باید روی volume پایدار باشد. برای چند replica، session store مشترک یا دیتابیس مرکزی توصیه می‌شود.

صفحات مستقل سایت:

- `/` صفحه اصلی
- `/work.html` پروژه‌ها
- `/about.html` درباره و خدمات
- `/journal.html` یادداشت‌ها
- `/contact.html` تماس
- `/privacy.html` حریم خصوصی
- `/terms.html` شرایط استفاده

سایت به‌صورت progressive web app قابل نصب است و Service Worker برای shell عمومی و داده‌های عمومی API، fallback آفلاین دارد. صفحات عمومی شناخته‌شده در حالت آفلاین به نسخه cache‌شده خودشان برمی‌گردند و مسیرهای ناشناخته به صفحه 404 آفلاین می‌روند. مسیرهای `/admin.html` و تمام APIهای مدیریتی عمداً cache نمی‌شوند.

مدل CMS شامل تنظیمات برند و تم، منوی قابل ویرایش، خدمات، پروژه‌ها، تجربه‌ها، مطالب وبلاگ، testimonials و پیام‌های تماس است. از بخش تنظیمات پنل می‌توان ساختار محتوایی را بدون تغییر کد بازطراحی کرد.

### عملیات و مانیتورینگ

- `GET /healthz`: زنده بودن پردازش
- `GET /readyz`: آماده بودن سرویس برای دریافت ترافیک؛ writable بودن پوشه `data/` و در دسترس بودن configuration بارگذاری‌شده را بررسی می‌کند
- لاگ ساختاریافته‌ی درخواست‌ها در stdout و در production در `data/application.ndjson`
- audit log عملیات مدیریتی در `data/audit.ndjson`
- داشبورد پنل شامل uptime، تعداد پیام‌ها و پیام‌های خوانده‌نشده است
- خروجی backup از پروفایل، تنظیمات، محتوای سایت و پیام‌ها از داخل پنل قابل دریافت است

### Docker

```bash
docker build -t liquid-glass-portfolio .
docker run --rm -p 3000:3000 -v portfolio-data:/app/data liquid-glass-portfolio
```

آدرس health check سرویس `GET /healthz` است و برای تنظیم readiness/liveness در پلتفرم‌های ابری قابل استفاده است.

## ساختار

- `server.js`: نقطه ورود HTTP، مسیریابی API و هماهنگی سرویس‌ها
- `src/domain/validation.js`: قوانین اعتبارسنجی داده‌های دامنه
- `src/infrastructure/persistence/file-message-repository.js`: ذخیره‌سازی سریال‌شده پیام‌ها در NDJSON
- `public/index.html`: ساختار ماژول‌های صفحه
- `public/styles.css`: سیستم طراحی Liquid Glass و responsive layout
- `public/app.js`: دریافت داده‌ها، تم، و ارسال فرم تماس
- `public/sw.js`: cache نسخه‌گذاری‌شده و fallback آفلاین برای محتوای عمومی

## تست

```bash
npm test
```

تست‌ها health check، shell اصلی، هدر CSP، API پروفایل و اعتبارسنجی فرم تماس را بررسی می‌کنند. همین تست در GitHub Actions نیز روی push و pull request اجرا می‌شود.

فایل `package-lock.json` عمداً در repository نگهداری می‌شود تا CI و Docker با `npm ci` نسخه‌های وابستگی را دقیقاً یکسان نصب کنند.

### ذخیره‌سازی محتوای سایت

پروفایل و تنظیمات سایت در یک snapshot معتبر و اتمیک به نام `content-state.json` نگهداری می‌شوند. فایل‌های `profile.json` و `site.json` فقط برای واردکردن داده‌های قدیمی در اولین راه‌اندازی استفاده می‌شوند.


### امنیت نشست مدیریت

توکن نشست خام در فایل نشست ذخیره نمی‌شود؛ فقط هش SHA-256 آن نگهداری می‌شود. نشست‌های قدیمی دارای توکن خام هنگام راه‌اندازی به قالب هش‌شده مهاجرت می‌کنند.
