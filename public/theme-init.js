(() => {
  const validTheme = (value) => value === "light" || value === "dark";
  let cookieTheme = null;
  try {
    cookieTheme = document.cookie
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith("theme="))
      ?.slice(6);
  } catch {
    // Cookie access can be restricted; continue with local storage or SSR.
  }
  let storedTheme = null;
  try {
    storedTheme = localStorage.getItem("theme");
  } catch {
    // Storage can be unavailable; the server-rendered default remains usable.
  }
  const theme = validTheme(cookieTheme)
    ? cookieTheme
    : (validTheme(storedTheme) ? storedTheme : document.documentElement.dataset.theme);
  if (validTheme(theme)) {
    document.documentElement.dataset.theme = theme;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = theme === "light" ? "#f6f5f1" : "#171817";
  }
})();