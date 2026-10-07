export default function PublicLayout({ children }: { children: React.ReactNode }) {
  // The candidate form: no menu, no company data, nothing but the form. Phone first.
  return <main className="relative mx-auto min-h-svh w-full max-w-lg px-4 py-8 sm:py-12">{children}</main>;
}
