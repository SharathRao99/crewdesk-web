// Re-mounts on every navigation inside the module, so each new page eases in. Plain CSS (no JavaScript), so the
// server-rendered page is visible straight away; people who ask for reduced motion get no movement.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-in fade-in-0 slide-in-from-bottom-1 duration-200 motion-reduce:animate-none">{children}</div>;
}
