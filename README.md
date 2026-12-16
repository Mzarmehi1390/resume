# رزومه و پورتفولیو با CMS اختصاصی

یک سایت رزومه/پورتفولیوی دوزبانه (فارسی و انگلیسی) با رابط نئومورفیسم (Soft UI) و یک سیستم مدیریت محتوای اختصاصی شبیه وردپرس. همه‌چیز، از بک‌اند و پایگاه داده تا پیشخوان و قالب، داخل همین مخزن است.

[English below](#english)

## امکانات

### سایت عمومی
- طراحی نئومورفیسم یکپارچه با حالت روشن، تیره و مطابق سیستم، و شش رنگ تأکیدی قابل انتخاب از پیشخوان
- دو زبان کامل: فارسی (راست‌چین، مسیر `/`) و انگلیسی (مسیر `/en`)
- صفحه اصلی با بخش‌های قابل روشن/خاموش کردن: معرفی، درباره من، خدمات، مهارت‌ها، سوابق، پروژه‌ها، توصیه‌نامه‌ها، وبلاگ و تماس
- صفحه پروژه‌ها با جزئیات (Case study)، رزومه قابل چاپ، وبلاگ با دسته‌بندی، برچسب، جست‌وجو، دیدگاه و فید RSS
- برگه‌های دلخواه (مثل وردپرس)، فرم تماس با محافظت در برابر اسپم، sitemap، robots و کارت‌های اشتراک‌گذاری

### پیشخوان مدیریت (`/admin`)
- **پیشخوان**: آمار، نمودار بازدید، پربازدیدترین مسیرها، پیش‌نویس سریع، آخرین نوشته‌ها، دیدگاه‌ها و پیام‌ها
- **نوشته‌ها و برگه‌ها**: ویرایشگر متنی غنی (Tiptap) با حالت HTML، پیش‌نویس، در انتظار بررسی، زمان‌بندی انتشار، نسخه‌های قبلی (Revisions) با بازگردانی، زباله‌دان، عملیات گروهی، تصویر شاخص، پیش‌نمایش سئو
- **دسته‌ها و برچسب‌ها**، **کتابخانه رسانه** با آپلود کشیدن و رها کردن و بررسی نوع واقعی فایل
- **دیدگاه‌ها** (تأیید، پاسخ، ویرایش، اسپم) و **صندوق پیام‌ها** با خروجی CSV
- **رزومه و پورتفولیو**: پروفایل، پروژه‌ها، تجربه و تحصیلات، مهارت‌ها، خدمات، توصیه‌نامه‌ها
- **نمایش**: رنگ و حالت قالب، بخش‌های صفحه اصلی، ویرایشگر منو (سربرگ و پانویس، برای هر زبان)
- **کاربران و نقش‌ها**: مدیر کل، ویرایشگر، نویسنده (نوشته‌های نویسنده برای بررسی ارسال می‌شود)
- **حساب من**: تغییر گذرواژه، نشست‌های فعال و خروج از دستگاه‌های دیگر
- **ابزارها**: برون‌بری/درون‌ریزی محتوا به JSON، نسخه پشتیبان از پایگاه داده، و گزارش فعالیت

### امنیت
- گذرواژه‌ها با scrypt، نشست‌های امضاشده در پایگاه داده، کوکی HttpOnly و SameSite
- محدودیت تلاش ورود، پاک‌سازی HTML، بررسی نوع فایل‌های آپلودی و جلوگیری از تزریق فرمول در CSV
- سربرگ‌های امنیتی HTTP

## فناوری‌ها
Next.js 15 (App Router و Server Actions)، React 19، TypeScript، Tailwind CSS، SQLite با better-sqlite3، Tiptap، Zod و lucide-react.

## راه‌اندازی

```bash
npm install
cp .env.example .env.local   # اختیاری
npm run dev
```

سپس `http://localhost:3000/admin/setup` را باز کنید و اولین حساب مدیر را بسازید (مثل نصب وردپرس). اگر `ADMIN_EMAIL` و `ADMIN_PASSWORD` را تنظیم کنید، این حساب در اولین اجرا خودکار ساخته می‌شود.

پایگاه داده، جدول‌ها و محتوای نمونه در اولین اجرا خودکار ساخته می‌شوند. همه داده‌ها (پایگاه داده، فایل‌های آپلودی و نسخه‌های پشتیبان) در پوشه `DATA_DIR` (پیش‌فرض `./data`) نگه داری می‌شوند.

### متغیرهای محیطی

| متغیر | توضیح |
| --- | --- |
| `SITE_URL` | آدرس اصلی سایت در زمان اجرا (برای متادیتا، canonical، hreflang، sitemap، RSS، کارت‌های اجتماعی و داده ساختاریافته) |
| `NEXT_PUBLIC_SITE_URL` | همان آدرس؛ اگر هنگام `next build` تنظیم شود در بیلد ثابت می‌شود |
| `DATA_DIR` | محل پایگاه داده، آپلودها و پشتیبان‌ها |
| `APP_SECRET` | اختیاری؛ کلید امضای نشست‌ها (در غیر این صورت خودکار ساخته می‌شود) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | اختیاری؛ ساخت خودکار اولین مدیر |
| `RESEND_API_KEY` / `CONTACT_TO_EMAIL` / `CONTACT_FROM_EMAIL` | اختیاری؛ ارسال پیام‌های فرم تماس به ایمیل |

### اجرا در محیط تولید

```bash
npm run build && npm start
```

یا با Docker:

```bash
docker build -t resume .
docker run -p 3000:3000 -v resume-data:/app/data -e NEXT_PUBLIC_SITE_URL=https://example.com resume
```

پوشه `/app/data` را حتماً به‌صورت Volume نگه دارید. این برنامه به یک سرور Node با دیسک ماندگار نیاز دارد (VPS، Docker، Railway، Fly.io و مانند آن‌ها) و برای میزبانی‌های بدون دیسک مثل Vercel مناسب نیست.

---

<a id="english"></a>

## English

A bilingual (Persian/English) résumé and portfolio site with a neumorphic (soft UI) design and a custom, WordPress-style CMS. The backend, database, admin panel and theme all live in this repository.

**Public site:** light, dark and system themes with six accent colours; Persian (RTL, `/`) and English (`/en`); a home page with toggleable sections; project case studies; a printable résumé; a blog with categories, tags, search, comments and RSS; custom pages; a spam-protected contact form; sitemap, robots and social cards.

**Admin (`/admin`):** a dashboard with stats and charts; posts and pages edited in a rich text editor with drafts, review, scheduling, revisions, trash and bulk actions; categories and tags; a media library; comments and messages (CSV export); profile, projects, experience, skills, services and testimonials; appearance, home sections and a menu editor; users with admin, editor and author roles; account security with active sessions; JSON import/export, database backups and an activity log.

**Stack:** Next.js 15 (App Router, Server Actions), React 19, TypeScript, Tailwind CSS, SQLite (better-sqlite3), Tiptap, Zod.

**Getting started:** run `npm install`, then `npm run dev`. Open `/admin/setup` to create the first administrator, or set `ADMIN_EMAIL` and `ADMIN_PASSWORD`. The schema and sample content are created on first boot. All data lives in `DATA_DIR`. See the table above for the other environment variables.

**Production:** run `npm run build && npm start`, or use the Dockerfile and mount `/app/data` as a volume. The app needs a Node server with persistent disk.
