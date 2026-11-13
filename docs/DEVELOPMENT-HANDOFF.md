# راهنمای تحویل و ادامه توسعه

این فایل راهنمای تکمیلی توسعه‌دهنده است. برای تحویل به هوش مصنوعی بعدی، ابتدا دو سند canonical زیر را بخوانید:

- [راهنمای اصلی AI و قراردادهای توسعه](./AI-HANDOFF.md)
- [وضعیت پروژه، ممیزی مستندات و مقایسه شاخه‌ها](./PROJECT-STATUS.md)

## وضعیت پایه

- مخزن: `Mzarmehi1390/resume`
- نسخه package: `1.2.0`
- شاخه مبنای این مستند: `main`
- فناوری: Node.js ES modules و HTTP server بومی؛ بدون وابستگی runtime در package.json.
- داده‌های فعلی نمونه هستند و نباید به‌عنوان اطلاعات واقعی صاحب سایت تلقی شوند.
- مدل دسترسی main طبق README چندنقشی است؛ شاخه design دارای تغییر معماری single-owner است. این تصمیم باید پیش از ادغام یا تغییر احراز هویت تعیین شود.

## اجرای محلی

نیازمند Node.js `>=20.11` و npm:

```bash
npm ci
npm run dev
```

سایت روی `http://localhost:3000` در دسترس خواهد بود.

## فرمان‌های توسعه و اعتبارسنجی

```bash
npm run check
npm test
npm run verify
npm start
npm run start:env
```

`npm run verify` بررسی syntax و مجموعه تست Node.js را پشت سر هم اجرا می‌کند. در مستندات فعلی ۲۹۳ تست گزارش شده است؛ تعداد واقعی را با اجرای `npm test` روی همان commit بررسی کنید.

## نقشه کلی کد

| مسیر | مسئولیت |
| --- | --- |
| `server.js` | نقطه ورود و سیم‌کشی سرور |
| `src/domain/` | قواعد دامنه، اعتبارسنجی و نقش‌ها |
| `src/application/` | سرویس‌ها و use caseها |
| `src/http/` | routeها، ابزار HTTP و چرخه عمر سرور |
| `src/infrastructure/` | persistence، امنیت، لاگ و فایل‌ها |
| `src/views/` | رندر سمت سرور |
| `src/i18n/` | پیام‌ها و ابزار زبان |
| `public/` | صفحات و دارایی‌های مرورگر |
| `test/` | تست‌های واحد و یکپارچه |
| `data/` | داده runtime؛ خارج از Git نگه داشته شود |
| `docs/` | معماری، امنیت، تست، استقرار و handoff |

## تنظیمات و داده‌ها

- نمونه متغیرهای محیطی: [../.env.example](../.env.example)
- جزئیات متغیرها و استقرار: [DEPLOYMENT.md](./DEPLOYMENT.md)
- ساختار ذخیره‌سازی: [DATA-MODEL.md](./DATA-MODEL.md)
- تهدیدها و کنترل‌ها: [SECURITY.md](./SECURITY.md)

فایل `.env`، رمزها، نشست‌ها، لاگ‌ها، آپلودها و backupهای واقعی را commit نکنید. پوشه `data/` باید در محیط اجرا persistent و writable باشد. معماری فایل‌محور و rate limit فعلی برای یک replica طراحی شده است.

## قواعد تحویل

- پیش از تغییر، branch و working tree را بررسی کنید.
- کد، تست و قرارداد API را با هم مرور کنید.
- تغییرات رفتاری باید تست regression داشته باشند.
- پس از تغییر، `npm run check` و `npm test` را اجرا کنید.
- برنامه‌ها و specها را با قابلیت پیاده‌سازی‌شده اشتباه نگیرید.
- در گزارش نهایی فقط تست‌ها و CIهایی را موفق اعلام کنید که واقعاً اجرا و تأیید شده‌اند.
- قبل از ادغام شاخه‌ها، بخش branch inventory در [PROJECT-STATUS.md](./PROJECT-STATUS.md) و specهای مرتبط را بخوانید.

برای جزئیات و اولویت‌های ادامه کار، [AI-HANDOFF.md](./AI-HANDOFF.md) و [PROJECT-STATUS.md](./PROJECT-STATUS.md) مرجع اصلی هستند.
