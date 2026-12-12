export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden p-5">
      <div className="pointer-events-none absolute -end-24 -top-24 h-96 w-96 rounded-full neu-inset opacity-70" aria-hidden />
      <div className="pointer-events-none absolute -bottom-32 -start-24 h-[28rem] w-[28rem] rounded-full neu-convex opacity-60" aria-hidden />
      <div className="relative w-full max-w-md">{children}</div>
    </div>
  );
}
