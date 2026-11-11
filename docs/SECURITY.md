# مدل تهدید و چک‌لیست امنیت

## ۱. دارایی‌ها

- اعتبارنامه و نشست حساب‌ها (admin/editor/member)
- محتوای سایت و توانایی تغییر آن
- پیام‌های تماس (اطلاعات شخصی)
- فایل‌های بارگذاری‌شده
- لاگ‌های audit (اثبات اقدامات)
- در دسترس بودن سرویس

## ۲. بازیگران و تهدیدها

| تهدید | کنترل |
| --- | --- |
| حدس رمز / credential stuffing | scrypt + محدودیت نرخ بر IP و ایمیل + پیام خطای یکسان + audit |
| سرقت نشست | کوکی `HttpOnly` + `SameSite=Strict` + `Secure` و `__Host-` در production؛ توکن فقط هش‌شده ذخیره می‌شود |
| CSRF | بررسی Origin روی همه‌ی درخواست‌های تغییردهنده + نیاز به `Content-Type: application/json` + SameSite |
| XSS | escape در همه‌ی رندرهای سمت کلاینت، CSP سخت، ممنوعیت SVG در آپلود، `nosniff` |
| تزریق مسیر/Path traversal | نرمال‌سازی مسیر، رد `..` و NUL، نام فایل UUID برای آپلود |
| آپلود فایل مخرب یا پرکردن دیسک | allowlist نوع، تشخیص magic bytes، سقف ۲ مگابایت برای هر فایل و ۵۱۲ MiB برای مجموع رسانه، سرو با CSP sandbox و Content-Disposition inline |
| دسترسی افقی (IDOR) | همه‌ی مسیرهای پیام/اعلان/نشست با `userId` نشست محدود می‌شوند |
| افزایش دسترسی | ماتریس capability صریح؛ تغییر نقش/وضعیت نشست‌های قبلی را باطل می‌کند |
| قفل‌شدن حساب مدیر | تضمین حداقل یک admin فعال؛ ممنوعیت تغییر نقش/غیرفعال‌سازی/حذف خود |
| نشت secret در لاگ | لاگ‌ها فقط action/requestId/ip؛ رمز و توکن ثبت نمی‌شود |
| DoS با بدنه بزرگ | سقف بدنه JSON 10KB (محتوا 2MB) و آپلود 2MB، محدودیت نرخ، timeout سرور |
| خرابی داده | نوشتن اتمیک temp+rename، fail-closed در داده‌ی خراب، پشتیبان checksum |
| نشت اطلاعات در خطا | پاسخ خطای عمومی ۵۰۰؛ جزئیات فقط در لاگ سرور |

## ۳. هدرهای امنیتی

`src/http/security-headers.js`:

- `Content-Security-Policy`: `default-src 'self'`، `script-src 'self'`، `object-src 'none'`، `frame-ancestors 'none'`، `base-uri 'self'`، `form-action 'self'`، `worker-src 'self'`.
- `X-Frame-Options: DENY`، `X-Content-Type-Options: nosniff`، `Referrer-Policy: strict-origin-when-cross-origin`، `Permissions-Policy` محدود، COOP/CORP، `Origin-Agent-Cluster`.
- `Strict-Transport-Security` فقط در production.
- پاسخ‌های JSON با CSP `default-src 'none'` و `no-store`.

## ۴. رمزها و نشست‌ها

- scrypt با پارامترهای مستند در هش؛ پارامتر قدیمی‌تر در ورود بعدی rehash می‌شود.
- حداقل ۱۰ نویسه؛ نرمال‌سازی NFKC برای رمزهای فارسی/عربی.
- عمر نشست ۸ ساعت، سقف ۱۰ نشست، ابطال انتخابی و «خروج از همه».
- نشست‌های قدیمی دارای توکن خام در startup مهاجرت می‌کنند.

## ۵. چک‌لیست پیش از انتشار

- [ ] `NODE_ENV=production` و `SITE_URL` به‌صورت origin کامل HTTPS؛ آدرس دارای path، query یا fragment پذیرفته نمی‌شود.
- [ ] `MESSAGE_RETENTION_DAYS` صریحاً تعیین شده؛ مقدار `0` یعنی نگهداری نامحدود.
- [ ] `ALLOW_REGISTRATION=false` بماند، مگر ثبت‌نام عمومی نیاز صریح محصول باشد؛ پیش‌فرض برنامه بسته است.
- [ ] `ADMIN_PASSWORD` تصادفی و طولانی از secret manager؛ `ADMIN_EMAIL` واقعی.
- [ ] پشت TLS؛ کوکی `__Host-` در پاسخ ورود دیده می‌شود.
- [ ] `TRUST_PROXY`/`TRUST_PROXY_ADDRESSES` فقط در صورت وجود پروکسی معتمد و دقیق.
- [ ] volume خصوصی برای `data/`؛ دسترسی فایل‌ها محدود؛ `sessions.json/users.json/uploads.json` mode 0600.
- [ ] `npm run verify` سبز و CI روی Node 22/24 سبز؛ `npm audit --audit-level=moderate` نیز بدون آسیب‌پذیری باشد.
- [ ] بررسی دستی: ورود/خروج، ثبت‌نام (اگر فعال است)، تغییر رمز/نقش، غیرفعال‌سازی/حذف کاربر، آپلود و حذف تصویر، فرم تماس و اعلان ایمیل (اگر پیکربندی شده)، پنل کاربر، `/metrics` بدون نشست 401.
- [ ] هیچ رمز/توکنی در `data/*.ndjson` یا خروجی لاگ نیست.
- [ ] پشتیبان خارج از سرور تهیه و بازیابی در staging تمرین شده است.

## ۶. بررسی دوره‌ای

- [ ] مرور audit برای `auth.login.failed`/`rate_limited`/`login.denied_role`.
- [ ] چرخش `ADMIN_PASSWORD` در صورت تغییر تیم؛ ابطال نشست‌ها.
- [ ] بررسی نسخه Node و به‌روزرسانی patch.
- [ ] پاک‌سازی پیام‌ها/اعلان‌های قدیمی طبق سیاست حریم خصوصی.
- [ ] بازبینی CSP و وابستگی‌های شخص ثالث (در حال حاضر فقط Google Fonts).

## ۷. محدودیت‌های شناخته‌شده

- ایمیل تماس به‌صورت اختیاری از طریق Resend ارسال می‌شود؛ تأیید ایمیل، بازیابی رمز از طریق ایمیل و 2FA وجود ندارد. ارسال ایمیل تماس صف پایدار و تلاش مجدد ندارد.
- rate limit در حافظه‌ی یک فرایند است؛ برای چند replica باید مشترک شود.
- ثبت‌نام عمومی پیش‌فرض بسته است. اگر `ALLOW_REGISTRATION=true` شود، بدون CAPTCHA و با محدودیت نرخ و honeypot محافظت می‌شود؛ برای سایت شخصی فقط در صورت نیاز محصول آن را فعال کنید.
- حساب‌ها حذف سخت می‌شوند؛ سیاست نگهداری داده باید توسط اپراتور تعیین شود.
- پیکربندی production بدون `SITE_URL`، `ADMIN_EMAIL`، `ADMIN_PASSWORD` یا `MESSAGE_RETENTION_DAYS` معتبر نیست و برنامه با خطای تنظیمات شروع نمی‌شود.
