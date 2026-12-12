/** Runs before paint so the page never flashes the wrong theme. */
export function ThemeScript({ fallback }: { fallback: 'light' | 'dark' | 'system' }) {
  const code = `(function(){try{var s=localStorage.getItem('theme');var f=${JSON.stringify(fallback)};var t=s||f;if(t==='system'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){}})();`;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
