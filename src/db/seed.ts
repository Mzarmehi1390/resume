import type Database from 'better-sqlite3';
import type { GeneralSettings, GlobalSettings, ProfileSettings } from '@/lib/types';

/**
 * First-run content. Runs once, inside the initial migration transaction, so a
 * fresh install opens on a complete, bilingual site that can be edited from the
 * admin panel. Nothing here is required by the code: delete any of it freely.
 */
export function seed(db: Database.Database) {
  const setting = db.prepare('INSERT INTO settings (key, locale, value) VALUES (?, ?, ?)');

  const general: Record<'fa' | 'en', GeneralSettings> = {
    fa: {
      siteName: 'آریا نادری',
      tagline: 'از ایده تا تجربه‌ای ساده و ماندگار.',
      description:
        'رزومه و پورتفولیوی آریا نادری؛ توسعه‌دهنده نرم‌افزار و طراح محصول. پروژه‌ها، تجربه‌ها و یادداشت‌ها.',
      footerNote: 'طراحی‌شده با رابط نرم (Neumorphism) و ساخته‌شده با Next.js و SQLite.',
    },
    en: {
      siteName: 'Aria Naderi',
      tagline: 'From an idea to a simple, lasting experience.',
      description:
        'Résumé and portfolio of Aria Naderi, software developer and product designer. Projects, experience and writing.',
      footerNote: 'Designed in soft UI (neumorphism), built with Next.js and SQLite.',
    },
  };

  const profile: Record<'fa' | 'en', ProfileSettings> = {
    fa: {
      name: 'آریا نادری',
      role: 'توسعه‌دهنده نرم‌افزار و طراح محصول',
      headline: 'نرم‌افزارهایی می‌سازم که ساده، سریع و قابل اعتماد باشند.',
      bio: 'توسعه‌دهنده‌ای هستم که از شناخت مسئله تا تحویل محصول را با دقت طی می‌کنم؛ از اپلیکیشن‌های موبایل با Flutter و Kotlin تا وب‌اپلیکیشن‌های فول‌استک با Next.js و ابزارهای توسعه برای عامل‌های هوش مصنوعی. به رابط‌های آرام، معماری تمیز و حریم خصوصی کاربر اهمیت می‌دهم.',
      location: 'تهران، ایران · آماده همکاری دورکاری',
      availability: 'پذیرای پروژه‌های جدید',
      stats: [
        { value: '۵+', label: 'سال تجربه' },
        { value: '۲۰+', label: 'پروژه تحویل‌شده' },
        { value: '۴', label: 'محصول متن‌باز' },
      ],
    },
    en: {
      name: 'Aria Naderi',
      role: 'Software Developer & Product Designer',
      headline: 'I build software that is simple, fast and dependable.',
      bio: 'I am a developer who carries a product carefully from understanding the problem to shipping it — from mobile apps in Flutter and Kotlin to full-stack web applications in Next.js and developer tools for AI coding agents. I care about calm interfaces, clean architecture and user privacy.',
      location: 'Tehran, Iran · Open to remote work',
      availability: 'Open to new projects',
      stats: [
        { value: '5+', label: 'years of experience' },
        { value: '20+', label: 'projects shipped' },
        { value: '4', label: 'open-source products' },
      ],
    },
  };

  const global: GlobalSettings = {
    accent: 'indigo',
    defaultTheme: 'light',
    postsPerPage: 6,
    commentsEnabled: true,
    commentModeration: true,
    showAvailability: true,
    email: 'hello@example.com',
    phone: '',
    socials: [
      { label: 'GitHub', href: 'https://github.com/Mzarmehi1390', icon: 'github' },
      { label: 'LinkedIn', href: 'https://www.linkedin.com/', icon: 'linkedin' },
      { label: 'Telegram', href: 'https://t.me/', icon: 'send' },
    ],
    avatarId: null,
    resumeMediaId: null,
    sections: {
      about: true,
      services: true,
      skills: true,
      experience: true,
      projects: true,
      testimonials: true,
      blog: true,
      contact: true,
    },
    analytics: true,
  };

  for (const l of ['fa', 'en'] as const) {
    setting.run('general', l, JSON.stringify(general[l]));
    setting.run('profile', l, JSON.stringify(profile[l]));
  }
  setting.run('global', '', JSON.stringify(global));

  /* ---------- menus ---------- */
  const menu = db.prepare('INSERT INTO menu_items (locale, location, label, href, sort) VALUES (?, ?, ?, ?, ?)');
  const header = {
    fa: [
      ['درباره', '/#about'],
      ['مهارت‌ها', '/#skills'],
      ['تجربه', '/#experience'],
      ['پروژه‌ها', '/projects'],
      ['وبلاگ', '/blog'],
      ['ارتباط', '/#contact'],
    ],
    en: [
      ['About', '/#about'],
      ['Skills', '/#skills'],
      ['Experience', '/#experience'],
      ['Projects', '/projects'],
      ['Blog', '/blog'],
      ['Contact', '/#contact'],
    ],
  };
  const footer = {
    fa: [
      ['درباره من', '/about'],
      ['پروژه‌ها', '/projects'],
      ['وبلاگ', '/blog'],
      ['جست‌وجو', '/search'],
      ['خوراک RSS', '/feed.xml'],
    ],
    en: [
      ['About me', '/about'],
      ['Projects', '/projects'],
      ['Blog', '/blog'],
      ['Search', '/search'],
      ['RSS feed', '/feed.xml'],
    ],
  };
  for (const l of ['fa', 'en'] as const) {
    header[l].forEach(([label, href], i) => menu.run(l, 'header', label, href, i));
    footer[l].forEach(([label, href], i) => menu.run(l, 'footer', label, href, i));
  }

  /* ---------- skills (language-neutral) ---------- */
  const skill = db.prepare('INSERT INTO skills (name, group_key, level, sort) VALUES (?, ?, ?, ?)');
  (
    [
      ['TypeScript', 'frontend', 92],
      ['React', 'frontend', 92],
      ['Next.js', 'frontend', 90],
      ['HTML & CSS', 'frontend', 95],
      ['Node.js', 'backend', 86],
      ['REST & GraphQL', 'backend', 84],
      ['SQLite / PostgreSQL', 'backend', 80],
      ['Docker', 'backend', 74],
      ['Flutter & Dart', 'mobile', 85],
      ['Kotlin / Android', 'mobile', 78],
      ['Git & CI/CD', 'tools', 88],
      ['Linux', 'tools', 82],
      ['Figma', 'design', 84],
      ['UI/UX Design', 'design', 86],
    ] as const
  ).forEach(([n, g, lv], i) => skill.run(n, g, lv, i));

  /* ---------- services ---------- */
  const service = db.prepare('INSERT INTO services (locale, title, description, icon, sort) VALUES (?, ?, ?, ?, ?)');
  const services = {
    fa: [
      ['توسعه وب فول‌استک', 'وب‌اپلیکیشن‌های سریع و امن با Next.js، TypeScript و پایگاه داده.', 'code'],
      ['اپلیکیشن موبایل', 'اپ‌های اندروید و چندسکویی با Flutter و Kotlin، آفلاین‌محور و روان.', 'smartphone'],
      ['طراحی رابط و تجربه کاربری', 'از پژوهش و وایرفریم تا سیستم طراحی و نمونه اولیه تعاملی.', 'palette'],
      ['ابزار توسعه و هوش مصنوعی', 'ابزارهای خط فرمان و محیط‌های کاری برای عامل‌های کدنویسی هوش مصنوعی.', 'cpu'],
    ],
    en: [
      ['Full-stack web development', 'Fast, secure web applications with Next.js, TypeScript and a real database.', 'code'],
      ['Mobile applications', 'Android and cross-platform apps in Flutter and Kotlin — offline-first and smooth.', 'smartphone'],
      ['UI & UX design', 'From research and wireframes to a design system and interactive prototypes.', 'palette'],
      ['Developer tools & AI', 'Command-line tools and workspaces built for AI coding agents.', 'cpu'],
    ],
  };
  for (const l of ['fa', 'en'] as const) services[l].forEach(([t, d, ic], i) => service.run(l, t, d, ic, i));

  /* ---------- experience & education ---------- */
  const exp = db.prepare(
    'INSERT INTO experiences (locale, kind, organization, title, period, location, description, stack, current, sort) VALUES (?,?,?,?,?,?,?,?,?,?)',
  );
  const experiences = {
    fa: [
      ['work', 'فریلنس / مستقل', 'توسعه‌دهنده ارشد نرم‌افزار', '۱۴۰۳ — اکنون', 'دورکاری', 'طراحی و ساخت محصولات فول‌استک و موبایل برای مشتریان؛ از معماری و پایگاه داده تا رابط کاربری و استقرار.', ['Next.js', 'Flutter', 'Kotlin', 'SQLite'], 1],
      ['work', 'استودیو سپهر', 'توسعه‌دهنده فرانت‌اند', '۱۴۰۱ — ۱۴۰۳', 'تهران', 'پیاده‌سازی سیستم طراحی و کامپوننت‌های قابل استفاده مجدد، بهینه‌سازی عملکرد و دسترس‌پذیری صفحات.', ['React', 'TypeScript', 'Figma'], 0],
      ['work', 'پروژه‌های مستقل', 'طراح رابط کاربری و توسعه‌دهنده', '۱۳۹۹ — ۱۴۰۱', 'تهران', 'طراحی و ساخت وب‌سایت‌ها و صفحات فرود برای کسب‌وکارهای کوچک.', ['HTML & CSS', 'JavaScript'], 0],
      ['education', 'دانشگاه', 'کارشناسی مهندسی نرم‌افزار', '۱۳۹۵ — ۱۳۹۹', 'ایران', 'تمرکز بر مهندسی نرم‌افزار، ساختمان داده و تعامل انسان و رایانه.', [], 0],
    ],
    en: [
      ['work', 'Freelance', 'Senior Software Developer', '2024 — Present', 'Remote', 'Designing and building full-stack and mobile products for clients — from architecture and database to interface and deployment.', ['Next.js', 'Flutter', 'Kotlin', 'SQLite'], 1],
      ['work', 'Sepehr Studio', 'Frontend Developer', '2022 — 2024', 'Tehran', 'Implemented a design system and reusable components; improved page performance and accessibility.', ['React', 'TypeScript', 'Figma'], 0],
      ['work', 'Independent projects', 'UI Designer & Developer', '2020 — 2022', 'Tehran', 'Designed and built websites and landing pages for small businesses.', ['HTML & CSS', 'JavaScript'], 0],
      ['education', 'University', 'B.Sc. Software Engineering', '2016 — 2020', 'Iran', 'Focused on software engineering, data structures and human–computer interaction.', [], 0],
    ],
  };
  for (const l of ['fa', 'en'] as const)
    experiences[l].forEach(([k, o, t, p, loc, d, s, c], i) =>
      exp.run(l, k, o, t, p, loc, d, JSON.stringify(s), c, i),
    );

  /* ---------- projects (from the GitHub profile) ---------- */
  const project = db.prepare(
    `INSERT INTO projects (locale, slug, title, category, year, role, summary, content, stack, source_url, featured, sort)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
  );
  const gh = 'https://github.com/Mzarmehi1390/';
  const projects = {
    fa: [
      ['darsyar', 'درس‌یار', 'اپلیکیشن موبایل', '۲۰۲۶', 'طراحی و توسعه', 'برنامه‌ریز درسی فارسی با زمان‌بندی منعطف، پاسخ‌برگ تعاملی آزمون، محاسبه خودکار نمره و تحلیل پیشرفت تحصیلی.', '<h2>مسئله</h2><p>دانش‌آموزان برای برنامه‌ریزی، ثبت آزمون و محاسبه درصد از چند ابزار جدا استفاده می‌کنند.</p><h2>راه‌حل</h2><p>درس‌یار همه این‌ها را در یک اپ فارسی و راست‌چین جمع می‌کند: برنامه هفتگی منعطف، پاسخ‌برگ تعاملی، محاسبه خودکار نمره با نمره منفی و نمودارهای پیشرفت.</p><ul><li>کاملاً آفلاین و سریع</li><li>رابط راست‌چین با تایپوگرافی فارسی</li><li>تحلیل پیشرفت درس به درس</li></ul>', ['Flutter', 'Dart'], gh + 'DarsYar', 1],
      ['familymesh', 'فمیلی‌مش', 'امنیت و حریم خصوصی', '۲۰۲۶', 'معماری و توسعه', 'پیام‌رسان خانوادگی خصوصی، غیرمتمرکز و رمزنگاری‌شده سرتاسری برای اندروید.', '<h2>چرا</h2><p>گفت‌وگوهای خانوادگی نباید به سرور یک شرکت ثالث وابسته باشند.</p><h2>چگونه</h2><p>فمیلی‌مش پیام‌ها را سرتاسری رمزنگاری می‌کند و بدون سرور مرکزی بین دستگاه‌ها جابه‌جا می‌کند.</p>', ['Kotlin', 'Android', 'E2EE'], gh + 'FamilyMesh', 1],
      ['nexus-terminal', 'نکسوس ترمینال', 'ابزار توسعه', '۲۰۲۶', 'طراحی و توسعه', 'ترمینالی مینیمال برای عامل‌های کدنویسی هوش مصنوعی مثل Claude Code، با مرورگر داخلی و نمایش وضعیت سیستم.', '<h2>ایده</h2><p>محیطی آرام و متمرکز که ترمینال، مرورگر و وضعیت سیستم را برای کار با عامل‌های هوش مصنوعی کنار هم می‌گذارد.</p>', ['JavaScript', 'Electron', 'Node.js'], gh + 'nexus-terminal', 1],
      ['nexus-os', 'نکسوس او‌اس', 'سیستم‌عامل', '۲۰۲۶', 'معماری', 'سیستم‌عاملی سبک و هوش‌مصنوعی‌محور، مهندسی‌شده برای توسعه نرم‌افزار و امنیت سایبری.', '<p>نکسوس او‌اس محیطی سبک و از پیش پیکربندی‌شده برای توسعه‌دهندگان و متخصصان امنیت فراهم می‌کند که ابزارهای هوش مصنوعی در آن شهروند درجه یک هستند.</p>', ['Linux', 'Shell', 'AI'], gh + 'nexus-os', 0],
    ],
    en: [
      ['darsyar', 'DarsYar', 'Mobile app', '2026', 'Design & development', 'A modern Persian study planner with flexible scheduling, interactive exam answer sheets, automatic score calculation and academic progress analytics.', '<h2>The problem</h2><p>Students juggle separate tools to plan study time, record exams and calculate their scores.</p><h2>The solution</h2><p>DarsYar brings all of it into one right-to-left Persian app: a flexible weekly plan, interactive answer sheets, automatic scoring with negative marking and progress charts.</p><ul><li>Fully offline and fast</li><li>RTL interface with Persian typography</li><li>Per-subject progress analytics</li></ul>', ['Flutter', 'Dart'], gh + 'DarsYar', 1],
      ['familymesh', 'FamilyMesh', 'Security & privacy', '2026', 'Architecture & development', 'Private, decentralized, end-to-end encrypted family messaging for Android.', '<h2>Why</h2><p>Family conversations should not depend on a third party\'s server.</p><h2>How</h2><p>FamilyMesh encrypts messages end to end and moves them between devices without a central server.</p>', ['Kotlin', 'Android', 'E2EE'], gh + 'FamilyMesh', 1],
      ['nexus-terminal', 'Nexus Terminal', 'Developer tool', '2026', 'Design & development', 'A minimal terminal for AI coding agents such as Claude Code, with a built-in browser and system status.', '<h2>The idea</h2><p>A calm, focused workspace that puts the terminal, a browser and system status side by side for working with AI agents.</p>', ['JavaScript', 'Electron', 'Node.js'], gh + 'nexus-terminal', 1],
      ['nexus-os', 'Nexus OS', 'Operating system', '2026', 'Architecture', 'A lightweight, AI-native operating system engineered for software development and cybersecurity.', '<p>Nexus OS provides a lightweight, preconfigured environment for developers and security engineers where AI tools are first-class citizens.</p>', ['Linux', 'Shell', 'AI'], gh + 'nexus-os', 0],
    ],
  };
  for (const l of ['fa', 'en'] as const)
    projects[l].forEach(([slug, t, cat, y, r, s, c, st, src, f], i) =>
      project.run(l, slug, t, cat, y, r, s, c, JSON.stringify(st), src, f, i),
    );

  /* ---------- testimonials ---------- */
  const testimonial = db.prepare('INSERT INTO testimonials (locale, quote, author, role, sort) VALUES (?,?,?,?,?)');
  testimonial.run('fa', 'توجه به جزئیات و ارتباط شفاف در طول پروژه، روند ساخت محصول را برای کل تیم ساده‌تر کرد.', 'نگار محمدی', 'مدیر محصول', 0);
  testimonial.run('fa', 'کدی تمیز، مستند و قابل نگهداری تحویل گرفتیم؛ دقیقاً همان چیزی که لازم داشتیم.', 'سینا رضایی', 'مدیر فنی', 1);
  testimonial.run('en', 'Attention to detail and clear communication made the whole build process simpler for the entire team.', 'Negar Mohammadi', 'Product Manager', 0);
  testimonial.run('en', 'We received clean, documented, maintainable code — exactly what we needed.', 'Sina Rezaei', 'CTO', 1);

  /* ---------- taxonomy ---------- */
  const term = db.prepare('INSERT INTO terms (taxonomy, locale, name, slug, description) VALUES (?,?,?,?,?)');
  const t = {
    fa: {
      design: term.run('category', 'fa', 'طراحی', 'design', 'یادداشت‌هایی درباره طراحی رابط و تجربه کاربری').lastInsertRowid,
      dev: term.run('category', 'fa', 'توسعه', 'development', 'یادداشت‌های فنی درباره ساخت نرم‌افزار').lastInsertRowid,
      ux: term.run('tag', 'fa', 'تجربه-کاربری', 'ux', '').lastInsertRowid,
      css: term.run('tag', 'fa', 'css', 'css', '').lastInsertRowid,
    },
    en: {
      design: term.run('category', 'en', 'Design', 'design', 'Notes on interface and experience design').lastInsertRowid,
      dev: term.run('category', 'en', 'Development', 'development', 'Technical notes on building software').lastInsertRowid,
      ux: term.run('tag', 'en', 'ux', 'ux', '').lastInsertRowid,
      css: term.run('tag', 'en', 'css', 'css', '').lastInsertRowid,
    },
  };

  /* ---------- posts & pages ---------- */
  const post = db.prepare(
    `INSERT INTO posts (type, locale, slug, title, excerpt, content, content_text, status, published_at, pinned)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
  );
  const link = db.prepare('INSERT INTO post_terms (post_id, term_id) VALUES (?, ?)');
  const strip = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const day = (d: number) => new Date(Date.now() - d * 86400000).toISOString();

  const posts = {
    fa: [
      ['soft-ui-done-right', 'نئومورفیسم، درست و دسترس‌پذیر', 'رابط نرم زیباست، اما بدون کنتراست کافی و حالت‌های روشن تعاملی به‌سرعت ناخوانا می‌شود. چند قاعده برای استفاده درست از آن.', '<p>نئومورفیسم با سایه‌های نرم و دوگانه، حس فیزیکی و آرامی به رابط می‌دهد. اما بزرگ‌ترین خطر آن کنتراست پایین است.</p><h2>سه قاعده</h2><ol><li><strong>متن همیشه کنتراست کافی داشته باشد.</strong> سایه‌ها برای سطح‌ها هستند، نه برای متن.</li><li><strong>حالت فعال را با رنگ نشان دهید.</strong> فرورفتگی به‌تنهایی کافی نیست.</li><li><strong>فوکوس کیبورد را پنهان نکنید.</strong> یک حلقه رنگی واضح لازم است.</li></ol><blockquote><p>سطح نرم، اما تصمیم‌ها سخت‌گیرانه.</p></blockquote><p>با این قواعد، رابط نرم هم زیباست و هم قابل استفاده برای همه.</p>', 'design', ['ux', 'css'], 2, 1],
      ['designing-for-clarity', 'چطور یک رابط کاربری ساده و قابل فهم بسازیم؟', 'چند اصل کاربردی برای کاهش پیچیدگی و کمک به کاربران در رسیدن به هدفشان.', '<p>یک رابط خوب قرار نیست همه قابلیت‌ها را هم‌زمان نمایش دهد؛ باید مسیر اصلی کاربر را روشن کند.</p><h2>از مسئله شروع کنید</h2><p>ابتدا مسئله را دقیق تعریف کنید، سپس اطلاعات را اولویت‌بندی کنید و در هر صفحه فقط اقدام‌های مرتبط را برجسته نگه دارید.</p><h2>الگوهای آشنا</h2><p>استفاده از واژه‌های آشنا، بازخورد روشن و الگوهای یکسان باعث می‌شود کاربر با اطمینان بیشتری از محصول استفاده کند.</p>', 'design', ['ux'], 20, 0],
      ['sqlite-in-production', 'SQLite در محیط تولید؛ کی و چطور؟', 'برای بسیاری از سایت‌ها و ابزارهای شخصی، SQLite ساده‌ترین و سریع‌ترین انتخاب است.', '<p>SQLite یک فایل است، اما یک پایگاه داده کامل با تراکنش، ایندکس و جست‌وجوی متنی.</p><h2>کی مناسب است؟</h2><ul><li>یک سرور و ترافیک خواندنی بالا</li><li>نیاز به پشتیبان‌گیری ساده</li><li>بدون تیم عملیات</li></ul><h2>تنظیمات مهم</h2><pre><code>PRAGMA journal_mode = WAL;\nPRAGMA foreign_keys = ON;\nPRAGMA busy_timeout = 5000;</code></pre><p>این سایت هم دقیقاً با همین تنظیمات اجرا می‌شود.</p>', 'dev', [], 45, 0],
    ],
    en: [
      ['soft-ui-done-right', 'Neumorphism, done right and accessible', 'Soft UI is beautiful, but without enough contrast and clear active states it quickly becomes unreadable. A few rules for using it well.', '<p>Neumorphism gives an interface a calm, physical feel through soft, paired shadows. Its biggest risk is low contrast.</p><h2>Three rules</h2><ol><li><strong>Text always has enough contrast.</strong> Shadows are for surfaces, not for text.</li><li><strong>Show the active state with colour.</strong> A pressed surface alone is not enough.</li><li><strong>Never hide keyboard focus.</strong> A clear coloured ring is required.</li></ol><blockquote><p>Soft surfaces, strict decisions.</p></blockquote><p>With these rules, soft UI is both beautiful and usable for everyone.</p>', 'design', ['ux', 'css'], 2, 1],
      ['designing-for-clarity', 'How do we build a simple, understandable interface?', 'Practical principles for reducing complexity and helping users reach their goal.', '<p>A good interface does not need to show every feature at once; it should make the primary path obvious.</p><h2>Start from the problem</h2><p>Define the problem precisely, then prioritise information and keep only relevant actions prominent on each page.</p><h2>Familiar patterns</h2><p>Familiar language, clear feedback and consistent patterns help users move through the product with confidence.</p>', 'design', ['ux'], 20, 0],
      ['sqlite-in-production', 'SQLite in production: when and how', 'For many sites and personal tools, SQLite is the simplest and fastest choice.', '<p>SQLite is a single file, yet a complete database with transactions, indexes and full-text search.</p><h2>When it fits</h2><ul><li>One server and read-heavy traffic</li><li>Simple backups</li><li>No operations team</li></ul><h2>Settings that matter</h2><pre><code>PRAGMA journal_mode = WAL;\nPRAGMA foreign_keys = ON;\nPRAGMA busy_timeout = 5000;</code></pre><p>This very site runs on exactly these settings.</p>', 'dev', [], 45, 0],
    ],
  };
  for (const l of ['fa', 'en'] as const) {
    for (const [slug, title, excerpt, content, cat, tags, ago, pinned] of posts[l]) {
      const id = post.run('post', l, slug, title, excerpt, content, strip(content as string), 'published', day(ago as number), pinned)
        .lastInsertRowid;
      link.run(id, t[l][cat as 'design' | 'dev']);
      for (const tag of tags as string[]) link.run(id, t[l][tag as 'ux' | 'css']);
    }
  }

  const pages = {
    fa: [
      ['about', 'درباره من', 'داستان کوتاه من، ارزش‌ها و شیوه کارم.', '<p>سلام! من توسعه‌دهنده نرم‌افزار و طراح محصول هستم. از کودکی به ساختن چیزها علاقه داشتم و امروز این علاقه را در قالب نرم‌افزارهایی ساده و قابل اعتماد دنبال می‌کنم.</p><h2>شیوه کار من</h2><ul><li><strong>شفافیت:</strong> گزارش منظم پیشرفت و تصمیم‌های مستند.</li><li><strong>کیفیت:</strong> کد تمیز، تست‌شده و قابل نگهداری.</li><li><strong>همدلی:</strong> طراحی بر اساس نیاز واقعی کاربر.</li></ul><h2>خارج از کار</h2><p>مطالعه درباره امنیت، ساخت ابزارهای متن‌باز و یادگیری زبان‌های جدید.</p>'],
      ['privacy', 'حریم خصوصی', 'اطلاعاتی که این سایت جمع‌آوری می‌کند و نحوه استفاده از آن.', '<p>این سایت فقط اطلاعاتی را که خودتان در فرم تماس یا دیدگاه وارد می‌کنید ذخیره می‌کند. آدرس IP به‌صورت هش‌شده و فقط برای جلوگیری از اسپم نگهداری می‌شود. هیچ کوکی ردیابی شخص ثالثی استفاده نمی‌شود.</p>'],
    ],
    en: [
      ['about', 'About me', 'My short story, values and the way I work.', '<p>Hi! I am a software developer and product designer. I have loved building things since I was a child, and today I pursue that through simple, dependable software.</p><h2>How I work</h2><ul><li><strong>Transparency:</strong> regular progress updates and documented decisions.</li><li><strong>Quality:</strong> clean, tested, maintainable code.</li><li><strong>Empathy:</strong> design driven by real user needs.</li></ul><h2>Outside work</h2><p>Reading about security, building open-source tools and learning new languages.</p>'],
      ['privacy', 'Privacy', 'What this site collects and how it is used.', '<p>This site only stores what you enter in the contact or comment forms. IP addresses are kept as a hash, only to prevent spam. No third-party tracking cookies are used.</p>'],
    ],
  };
  for (const l of ['fa', 'en'] as const)
    for (const [slug, title, excerpt, content] of pages[l])
      post.run('page', l, slug, title, excerpt, content, strip(content), 'published', day(60), 0);

  /* ---------- a sample comment ---------- */
  const first = db.prepare("SELECT id FROM posts WHERE type='post' AND locale='fa' AND slug='soft-ui-done-right'").get() as {
    id: number;
  };
  db.prepare("INSERT INTO comments (post_id, author_name, author_email, content, status) VALUES (?,?,?,?, 'approved')").run(
    first.id,
    'مریم',
    'maryam@example.com',
    'نکته کنتراست خیلی مهم بود؛ ممنون از توضیح روشن.',
  );
}
