import { InstallButton } from "@/components/install-button";
import { ThemeToggle } from "@/components/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-svh items-center justify-center px-4 py-10">
      <div className="absolute right-4 top-4 flex items-center gap-2">
        <InstallButton />
        <ThemeToggle />
      </div>
      {children}
    </main>
  );
}
