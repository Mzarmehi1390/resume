# Liquid Glass Portfolio

رزومه/پورتفولیوی فول‌استک و ماژولار با رابط کاربری Liquid Glass.

## اجرا

```bash
npm run dev
```

سایت در `http://localhost:3000` در دسترس است. اطلاعات رزومه از `GET /api/profile` خوانده می‌شود و پیام‌های فرم تماس در `data/messages.ndjson` ذخیره می‌شوند. برای استقرار production از `npm start` استفاده کنید.

## انتشار عمومی

این پروژه به Node.js 20 یا بالاتر نیاز دارد و روی هر سرویس Node (مثل Render، Railway، Fly.io یا VPS) قابل استقرار است:

1. پروژه را deploy کنید و دستور `npm start` را به‌عنوان start command قرار دهید.
2. متغیر محیطی `PORT` را فقط در صورت نیاز سرویس تنظیم کنید.
3. برای نگهداری پیام‌های تماس، پوشه `data/` را روی یک volume پایدار mount کنید؛ در محیط‌های serverless بهتر است `appendFile` را با دیتابیس یا سرویس ایمیل transactional جایگزین کنید.
4. دامنه را به HTTPS متصل کنید. هدرهای امنیتی، CSP، rate limit پایه و اعتبارسنجی فرم در سرور فعال هستند.

نمونه متغیرهای محیطی در [.env.example](./.env.example) قرار دارد. مقدار `SITE_URL` را با دامنه واقعی خود جایگزین کنید تا sitemap مطلق تولید شود. برای Render نیز فایل [render.yaml](./render.yaml) آماده شده است؛ کافی است repository را به Render متصل کنید.

### پنل مدیریت و CMS

پنل مدیریت در `/admin.html` قرار دارد. مقدار `ADMIN_PASSWORD` در production **الزامی** است و اگر تنظیم نشده باشد ورود عمداً غیرفعال می‌شود؛ مقدار پیش‌فرض فقط برای توسعه محلی است. پنل امکان ویرایش مشخصات، مهارت‌ها، پروژه‌ها و تجربه‌ها را دارد و پیام‌های تماس را نمایش می‌دهد. داده‌ی پروفایل در `data/profile.json` و پیام‌ها در `data/messages.ndjson` ذخیره می‌شوند؛ پوشه `data/` باید روی volume پایدار باشد.

صفحات مستقل سایت:

- `/` صفحه اصلی
- `/work.html` پروژه‌ها
- `/about.html` درباره و خدمات
- `/journal.html` یادداشت‌ها
- `/contact.html` تماس

مدل CMS شامل تنظیمات برند و تم، منوی قابل ویرایش، خدمات، پروژه‌ها، تجربه‌ها، مطالب وبلاگ، testimonials و پیام‌های تماس است. از بخش تنظیمات پنل می‌توان ساختار محتوایی را بدون تغییر کد بازطراحی کرد.

### عملیات و مانیتورینگ

- `GET /healthz`: زنده بودن پردازش
- `GET /readyz`: آماده بودن سرویس برای دریافت ترافیک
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

- `server.js`: سرور Node.js و APIهای پروفایل و تماس
- `public/index.html`: ساختار ماژول‌های صفحه
- `public/styles.css`: سیستم طراحی Liquid Glass و responsive layout
- `public/app.js`: دریافت داده‌ها، تم، و ارسال فرم تماس

## تست

```bash
npm test
```

تست‌ها health check، shell اصلی، هدر CSP، API پروفایل و اعتبارسنجی فرم تماس را بررسی می‌کنند. همین تست در GitHub Actions نیز روی push و pull request اجرا می‌شود.

فایل `package-lock.json` عمداً در repository نگهداری می‌شود تا CI و Docker با `npm ci` نسخه‌های وابستگی را دقیقاً یکسان نصب کنند.