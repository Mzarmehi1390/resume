import localFont from 'next/font/local';

export const vazirmatn = localFont({
  src: '../fonts/vazirmatn-arabic-wght-normal.woff2',
  variable: '--font-vazir',
  weight: '100 900',
  display: 'swap',
  preload: true,
});

export const inter = localFont({
  src: '../fonts/inter-latin-wght-normal.woff2',
  variable: '--font-inter',
  weight: '100 900',
  display: 'swap',
  preload: true,
});
