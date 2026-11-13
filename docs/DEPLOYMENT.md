# راهنمای استقرار

این سند مسیر اجرا در محیط توسعه، staging و production را مشخص می‌کند. پروژه بدون وابستگی runtime است و فقط به Node.js و یک volume پایدار نیاز دارد.

## ۱. پیش‌نیازها

- Node.js ‏`>= 20.11` (تست‌شده روی 22، 23 و 24).
- فضای دیسک پایدار برای `DATA_DIR` (شامل uploads و پشتیبان‌ها).
- HTTPS در production (کوکی `__Host-` فقط روی HTTPS کار می‌کند).

## ۲. متغیرهای محیطی

| نام | الزام | پیش‌فرض | توضیح |
| --- | --- | --- | --- |
| `NODE_ENV` | خیر | — | `production` باعث HSTS، کوکی `__Host-` و لاگ فایل می‌شود |
| `PORT` | خیر | `3000` | ۱ تا ۶۵۵۳۵ |
| `HOST` | خیر | `0.0.0.0` | آدرس listen |
| `SITE_URL` | production | `http://localhost:3000` | مبنای canonical/sitemap؛ بدون اسلش انتهایی |
| `DATA_DIR` | production | `./data` | مسیر مطلق یا نسبی به ریشه پروژه |
| `ADMIN_PASSWORD` | production | فقط dev | رمز مدیر اولیه؛ حداقل ۱۰ نویسه |
| `ADMIN_EMAIL` | خیر | `admin@example.com` | ایمیل مدیر اولیه |
| `ADMIN_NAME` | خیر | `Site administrator` | نام نمایشی مدیر اولیه |
| `ALLOW_REGISTRATION` | خیر | `true` | `false` ثبت‌نام عمومی را می‌بندد |
| `MESSAGE_RETENTION_DAYS` | خیر | `0` | حذف خودکار پیام‌های قدیمی‌تر از N روز (۰ = غیرفعال) |
| `LOG_LEVEL` | خیر | `info` | `debug/info/warn/error/silent` |
| `TRUST_PROXY` | خیر | `false` | فقط پشت پروکسی معتمد |
| `TRUST_PROXY_ADDRESSES` | خیر | خالی | لیست IP پروکسی‌ها (بدون CIDR) |
| `TRUST_PROXY_HOPS` | خیر | `1` | تعداد hop معتمد از سمت راست |

نمونه کامل در [`.env.example`](../.env.example) است. هیچ‌وقت `.env` را commit نکنید.

## ۳. اجرای محلی

```bash
npm ci
npm run dev          # watch
npm start            # اجرای معمولی
npm run start:env    # خواندن .env (Node 20.6+)
npm run verify       # syntax + همه تست‌ها
```

سایت روی `http://localhost:3000` بالا می‌آید. برای ساخت مالک اولیه باید `ADMIN_PASSWORD` را صریح تنظیم کنید؛ بدون آن هیچ رمز پیش‌فرضی ساخته نمی‌شود. مهاجرت هویت‌های قدیمی فقط پس از پشتیبان‌گیری و در صورت رفع ابهام ادامه می‌یابد.

## ۴. Staging و Production

1. `NODE_ENV=production` و `SITE_URL=https://…` را تنظیم کنید.
2. `ADMIN_PASSWORD` را از secret manager تزریق کنید (نه در فایل تصویر یا repository).
3. یک volume خصوصی و پایدار روی `DATA_DIR` مانت کنید؛ کل پوشه `data/` (شامل `uploads/`، `backups/`، `message-backups/`، `sessions.json`، لاگ‌ها) باید پایدار باشد.
4. پشت پروکسی TLS اجرا کنید. برای Nginx:

```nginx
server {
  listen 443 ssl http2;
  server_name example.com;
  ssl_certificate     /etc/letsencrypt/live/example.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;

  client_max_body_size 3m;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 30s;
  }
}
```

5. اگر پشت پروکسی هستید، `TRUST_PROXY=true` و `TRUST_PROXY_ADDRESSES` را دقیقاً روی IP پروکسی تنظیم کنید. بدون این تنظیم، محدودیت نرخ بر اساس IP پروکسی اعمال می‌شود.
6. سلامت سرویس: `GET /healthz` (زنده بودن) و `GET /readyz` (نوشتنی بودن `data/` + محتوای بارگذاری‌شده).
7. پس از استقرار، `/en/`، `/sitemap.xml`، ورود مالک، نبود مسیر حساب عمومی، فرم تماس، آپلود تصویر و بازیابی پشتیبان را بررسی کنید.

### Docker

```bash
docker build -t liquid-glass-portfolio .
docker run -d --name portfolio \
  -p 3000:3000 \
  -e NODE_ENV=production \
  -e SITE_URL=https://example.com \
  -e ADMIN_EMAIL=owner@example.com \
  -e ADMIN_PASSWORD='<secret>' \
  -v portfolio-data:/app/data \
  liquid-glass-portfolio
```

- healthcheck تصویر روی `/healthz` است.
- کاربر `node` (غیر root) اجرا می‌کند؛ volume باید قابل نوشتن برای این کاربر باشد.
- برای چند replica به‌جای فایل‌محور، session/rate-limit را به فروشگاه مشترک منتقل کنید ([مدل داده](./DATA-MODEL.md)).

### Render

`render.yaml` موجود است: `healthCheckPath: /healthz`، دیسک ۱ گیگابایت روی `.../data` و متغیرهای `SITE_URL`/`ADMIN_*` به‌صورت secret. `ADMIN_PASSWORD` و `SITE_URL` را در داشبورد تنظیم کنید. `HOST=0.0.0.0` و `PORT` توسط پلتفرم مدیریت می‌شود.

## ۵. پشتیبان‌گیری و بازیابی

- از پنل مدیریت: «ساخت پشتیبان» برای محتوا و «پشتیبان پیام‌ها» برای پیام‌ها؛ هر نسخه SHA-256 دارد.
- بازیابی دومرحله‌ای است: پیش‌نمایش (`dryRun`) و سپس تأیید با نسخه/checksum فعلی؛ تغییر هم‌زمان داده باعث `409` می‌شود.
- پشتیبان خارج از سرور: کل `DATA_DIR` را دوره‌ای کپی کنید (شامل uploads). پشتیبان داخل همان دیسک، در برابر خرابی دیسک محافظت نمی‌کند.
- بازیابی را دوره‌ای در staging تمرین کنید و زمان بازیابی را ثبت کنید.

## ۶. ارتقا و rollback

1. قبل از ارتقا: پشتیبان کامل + ثبت commit فعلی.
2. نسخه جدید را در staging با همان `NODE_ENV`/`SITE_URL` تست کنید.
3. داده‌های runtime و `schemaVersion`ها سازگارند؛ مهاجرت خودکار محتوا/نشست در startup انجام می‌شود. برای تغییرات اسکیما، ابتدا پشتیبان بگیرید.
4. rollback: image/commit قبلی را deploy کنید؛ داده را فقط از پشتیبان تأییدشده بازگردانید.
5. پس از rollback، `/healthz`، `/readyz` و ورود مدیر را دوباره بررسی کنید.

## ۷. محدودیت‌های استقرار تک‌نمونه‌ای

- rate limit و session در حافظه/فایل هستند؛ چند replica بدون فروشگاه مشترک پشتیبانی نمی‌شود.
- email ارسال نمی‌شود (اعلان‌ها در پنل هستند)؛ برای بازیابی رمز/تأیید ایمیل باید SMTP اضافه شود.
- سیاست نگهداری پیام با `MESSAGE_RETENTION_DAYS` قابل فعال‌سازی است؛ برای حذف فوری/انتخابی از پنل استفاده کنید.
