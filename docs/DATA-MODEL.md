# مدل داده و ساختار ذخیره‌سازی

این پروژه عمداً بدون وابستگی runtime و با ذخیره‌سازی فایل‌محور اجرا می‌شود. این سند قرارداد دقیق داده‌ها، محدودیت‌ها و مسیر مهاجرت به پایگاه داده رابطه‌ای را مشخص می‌کند.

## ۱. فایل‌های runtime

همه فایل‌ها زیر `DATA_DIR` (پیش‌فرض `data/`) قرار می‌گیرند و نباید در Git ثبت شوند.

| فایل | قالب | نقش | پشتیبان‌گیری |
| --- | --- | --- | --- |
| `content-state.json` | JSON تک‌سند | منبع canonical پروفایل + محتوای سایت با `revision` | از پنل / `backups/` |
| `profile.json`, `site.json` | JSON | فقط import اولیه در نبود `content-state.json` | — |
| `users.json` | JSON تک‌سند | حساب مالک فعال و هش رمز | همراه `data/`؛ نسخه مهاجرت در `backups/identity/` |
| `sessions.json` | JSON آرایه | نشست‌های هش‌شده (SHA-256 توکن) | خیر |
| `messages.ndjson` | NDJSON | پیام‌های فرم تماس | `message-backups/` |
| `notifications.json` | JSON تک‌سند | صندوق اعلان هر حساب | همراه `data/` |
| `uploads/uploads.json` | JSON تک‌سند | فراداده رسانه‌ها | همراه `data/` |
| `uploads/<uuid>.<ext>` | باینری | تصاویر بارگذاری‌شده | همراه `data/` |
| `audit.ndjson` | NDJSON | رخدادهای امنیتی/مدیریتی، چرخش ۵ مگابایت × ۵ نسخه | خیر |
| `application.ndjson` | NDJSON | لاگ درخواست/خطا، چرخش ۵ مگابایت × ۳ نسخه | خیر |
| `backups/`, `message-backups/` | پوشه | نسخه‌های تغییرناپذیر با SHA-256 | خودِ نسخه‌ها |

## ۲. اسکیمای محتوا (`content-state.json`)

```json
{
  "schemaVersion": 1,
  "revision": 12,
  "profile": { "...": "Profile" },
  "site": { "...": "Site" }
}
```

- `revision` با هر نوشتن موفق یک واحد زیاد می‌شود و مبنای کنترل تعارض خوش‌بینانه است.
- نوشتن با فایل موقت + `rename` و mode `0600` انجام می‌شود.
- وضعیت نامعتبر یا نسخه ناشناخته، بارگذاری را متوقف می‌کند (fail closed).

### Profile

| فیلد | نوع | محدودیت |
| --- | --- | --- |
| `name`, `role`, `location`, `availability`, `bio` | string | غیرخالی، حداکثر ۲۰۰۰ |
| `avatar` | string? | `/uploads/<uuid>.<ext>` یا `https://…` |
| `skills` | string[] | ≤ ۳۰، هر مورد ≤ ۱۰۰ |
| `stats[]` | `{value, label}` | ≤ ۲۰ |
| `projects[]` | `{title, type, description, tag, accent}` | ≤ ۵۰، هر مقدار ≤ ۵۰۰ |
| `experience[]` | `{period, company, role, description}` | ≤ ۵۰ |
| `socials[]` | `{label, href}` | ≤ ۲۰، `href` امن |
| `i18n.en` | object | بازنویسی فیلدهای بالا؛ پس از merge باید همان اسکیما را پاس کند |

### Site

| فیلد | نوع | محدودیت |
| --- | --- | --- |
| `settings.siteName`, `tagline`, `description`, `defaultTheme` | string | ≤ ۵۰۰ |
| `settings.accent` | string | `#rrggbb` |
| `settings.showAvailability` | boolean | — |
| `navigation[]` | `{label, href}` | ≤ ۲۰، لینک امن |
| `services[]` | string[] | ≤ ۳۰ |
| `posts[]` | `{slug, title, excerpt, content, date, readTime}` | ≤ ۱۰۰، slug `[a-z0-9-]` |
| `testimonials[]` | `{quote, author, role}` | ≤ ۵۰ |
| `i18n.en` | object | بازنویسی بخش‌ها؛ `settings` به‌صورت merge سطح‌فیلد |

> اعتبارسنجی `i18n.en` با merge روی محتوای پایه و اجرای همان اسکیمای canonical انجام می‌شود؛ بنابراین ترجمه نمی‌تواند لینک ناامن یا فیلد بیش‌ازحد اضافه کند.

## ۳. حساب‌ها (`users.json`)

```json
{
  "schemaVersion": 1,
  "revision": 4,
  "users": [
    {
      "id": "uuid",
      "name": "…",
      "email": "user@example.com",
      "role": "admin",
      "status": "active | disabled",
      "passwordHash": "scrypt$N$r$p$saltBase64$hashBase64",
      "createdAt": "ISO-8601",
      "updatedAt": "ISO-8601",
      "lastLoginAt": "ISO-8601 | null"
    }
  ]
}
```

- ایمیل lowercase و یکتا (بدون حساسیت به حروف بزرگ/کوچک).
- رمز با scrypt (`N=16384, r=8, p=1`, keylen 64، salt 16 بایت) هش می‌شود؛ هش در API هرگز برنمی‌گردد.
- حداکثر ۱۰٬۰۰۰ کاربر؛ نقش/وضعیت نامعتبر یا رکورد خراب باعث عدم بارگذاری می‌شود.
- تضمین: حداقل یک `admin` فعال باقی می‌ماند (حذف/تنزل/غیرفعال‌سازی آخرین مدیر رد می‌شود).

## ۴. نشست‌ها (`sessions.json`)

```json
[
  { "key": "<sha256(token)>", "userId": "uuid", "role": "admin", "createdAt": 1730000000000 }
]
```

- توکن خام هرگز ذخیره نمی‌شود؛ فقط هش SHA-256.
- رکوردهای قدیمی به شکل `["<hash>", 1730000000000]` همچنان خوانده می‌شوند و در اولین ذخیره به قالب جدید مهاجرت می‌کنند.
- عمر نشست ۸ ساعت؛ سقف ۱۰ نشست فعال با حذف قدیمی‌ترین.
- تغییر نقش/وضعیت/رمز یا حذف حساب، همه نشست‌های آن کاربر را باطل می‌کند.

## ۵. پیام‌ها (`messages.ndjson`)

```json
{"id":"uuid","name":"…","email":"…","message":"…","createdAt":"ISO-8601","status":"unread","userId":"uuid?"}
```

- `userId` فقط برای داده‌های قدیمی نگه داشته می‌شود؛ فرم تماس عمومی دیگر به حساب کاربری متصل نیست.
- پیام‌ها جدیدترین‌اول خوانده می‌شوند؛ فیلتر `all | unread | read | archived` و صفحه‌بندی `limit/offset` دارد.
- خط ناقص انتهایی (crash) در بارگذاری ترمیم می‌شود؛ خطوط کامل خراب باعث توقف (fail closed) می‌شوند.
- هر پیام از پنل قابل حذف است. با تنظیم `MESSAGE_RETENTION_DAYS` (۰ = غیرفعال) پیام‌های قدیمی‌تر از این تعداد روز در startup و سپس هر ۲۴ ساعت حذف می‌شوند.

## ۶. اعلان‌ها (`notifications.json`)

```json
{
  "schemaVersion": 1,
  "notifications": [
    { "id": "uuid", "userId": "uuid", "type": "message.received", "title": "…", "body": "…", "link": "/admin.html", "read": false, "createdAt": "ISO-8601" }
  ]
}
```

- سقف ۵٬۰۰۰ رکورد و حداکثر ۱٬۰۰۰ نویسه body؛ `link` فقط مسیر داخلی `/…`.
- پس از مهاجرت، صندوق اعلان فقط به مالک فعال سایت تعلق دارد؛ رکوردهای قدیمی کاربران دیگر به API عمومی دسترسی ندارند.

## ۷. رسانه‌ها (`uploads/`)

```json
{
  "schemaVersion": 1,
  "files": [
    { "id": "uuid", "extension": "png", "mimeType": "image/png", "size": 12345, "ownerId": "uuid", "createdAt": "ISO-8601" }
  ]
}
```

- فقط PNG/JPEG/WebP/GIF، حداکثر ۲ مگابایت، تشخیص با magic bytes (نه هدر کلاینت)، حداکثر ۵۰۰ فایل.
- نام فایل با UUID تولید می‌شود؛ مسیرهای دلخواه کاربر پذیرفته نمی‌شود.
- سرو عمومی با `Cache-Control: immutable`، `X-Content-Type-Options: nosniff` و CSP sandbox.

## ۸. لاگ‌ها

- `audit.ndjson`: `{timestamp, action, requestId, ip, ...}`؛ بدون رمز/توکن؛ چرخش اندازه‌محور.
- `application.ndjson`: `{timestamp, level, event, ...}`؛ در production نوشته می‌شود؛ سطح با `LOG_LEVEL` کنترل می‌شود.
- هر دو با صف async نوشته می‌شوند و در SIGTERM/SIGINT flush می‌شوند.

## ۹. مسیر مهاجرت به SQL

برای رشد به چند replica، این نگاشت پیشنهاد می‌شود (PostgreSQL):

```sql
CREATE TABLE users (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  email citext UNIQUE NOT NULL,
  role text NOT NULL CHECK (role = 'admin'),
  status text NOT NULL CHECK (status IN ('active','disabled')),
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  last_login_at timestamptz
);

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL,
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL
);

CREATE TABLE content_revisions (
  revision bigint PRIMARY KEY,
  profile jsonb NOT NULL,
  site jsonb NOT NULL,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE messages (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  name text NOT NULL, email text NOT NULL, message text NOT NULL,
  status text NOT NULL DEFAULT 'unread',
  created_at timestamptz NOT NULL
);
CREATE INDEX messages_status_created_idx ON messages (status, created_at DESC);

CREATE TABLE notifications (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  type text NOT NULL, title text NOT NULL, body text NOT NULL DEFAULT '',
  link text, read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL
);
CREATE INDEX notifications_user_unread_idx ON notifications (user_id, read, created_at DESC);

CREATE TABLE uploads (
  id uuid PRIMARY KEY,
  owner_id uuid REFERENCES users(id) ON DELETE SET NULL,
  extension text NOT NULL, mime_type text NOT NULL,
  size integer NOT NULL, created_at timestamptz NOT NULL
);
```

نکات مهاجرت:

1. ابتدا `users`/`sessions` و سپس پیام‌ها و محتوا منتقل شوند؛ قراردادهای API تغییر نکند.
2. `revision` محتوا به `content_revisions` یا ستون `version` تبدیل شود و شرط `If-Match` حفظ شود.
3. rate limit و session store باید به فروشگاه مشترک (Redis/DB) منتقل شوند تا چند replica امن باشد.
