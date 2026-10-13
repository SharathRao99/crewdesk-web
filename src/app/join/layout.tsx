import { ThemeToggle } from "@/components/theme-toggle";

export default function JoinLayout({ children }: { children: React.ReactNode }) {
  // The setup link from HR: no menu, no company data, nothing but choosing a password. Phone first.
  return (
    <main className="relative flex min-h-svh items-center justify-center px-4 py-10">
      <ThemeToggle className="absolute right-4 top-4 size-10" />
      {children}
    </main>
  );
}
