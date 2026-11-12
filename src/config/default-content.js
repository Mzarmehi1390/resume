export const defaultProfile = {
  name: "نام شما",
  role: "عنوان حرفه‌ای شما",
  location: "موقعیت مکانی تنظیم نشده",
  availability: "وضعیت همکاری تنظیم نشده",
  bio: "معرفی هنوز تکمیل نشده است.",
  stats: [],
  skills: [],
  projects: [],
  experience: [],
  socials: [],
  i18n: {
    en: {
      name: "Your name",
      role: "Your professional title",
      location: "Location not set",
      availability: "Availability not set",
      bio: "Your profile introduction has not been added yet.",
      stats: [],
      skills: [],
      projects: [],
      experience: [],
      socials: []
    }
  }
};

export const defaultSite = {
  settings: {
    siteName: "پورتفولیو",
    tagline: "",
    description: "محتوای پورتفولیو هنوز تکمیل نشده است.",
    accent: "#4659a8",
    defaultTheme: "light",
    showAvailability: false
  },
  navigation: [
    { label: "خانه", href: "/" },
    { label: "پروژه‌ها", href: "/work.html" },
    { label: "درباره من", href: "/about.html" },
    { label: "یادداشت‌ها", href: "/journal.html" },
    { label: "ارتباط", href: "/contact.html" }
  ],
  services: [],
  posts: [],
  testimonials: [],
  i18n: {
    en: {
      settings: {
        siteName: "Portfolio",
        tagline: "",
        description: "Portfolio content has not been published yet."
      },
      navigation: [
        { label: "Home", href: "/" },
        { label: "Work", href: "/work.html" },
        { label: "About", href: "/about.html" },
        { label: "Journal", href: "/journal.html" },
        { label: "Contact", href: "/contact.html" }
      ],
      services: [],
      posts: [],
      testimonials: []
    }
  }
};
