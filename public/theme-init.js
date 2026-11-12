(() => {
  const validTheme = (value) => value === "light" || value === "dark";
  const cookieTheme = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("theme="))
    ?.slice(6);
  let storedTheme = null;
  try {
    storedTheme = localStorage.getItem("theme");
  } catch {
    // Storage can be unavailable; the server-rendered default remains usable.
  }
  const theme = validTheme(cookieTheme)
    ? cookieTheme
    : (validTheme(storedTheme) ? storedTheme : document.documentElement.dataset.theme);
  if (validTheme(theme)) document.documentElement.dataset.theme = theme;
})();