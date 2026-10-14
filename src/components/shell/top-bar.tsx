import { LayoutGrid } from "lucide-react";
import Link from "next/link";

import { InstallButton } from "@/components/install-button";
import { UserMenu } from "@/components/shell/user-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";

/**
 * The bar across the top of every signed-in page. Inside a module it has the menu button and a way
 * back to the Apps screen; on the Apps screen itself it just names the company.
 */
export function TopBar({ title, inModule, canSwitch = true }: { title: string; inModule: boolean; canSwitch?: boolean }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:px-4">
      {inModule && <SidebarTrigger className="size-10" />}
      <span className="min-w-0 truncate text-sm font-medium">{title}</span>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        {inModule && canSwitch && (
          <Link href="/" className={buttonVariants({ variant: "outline", className: "h-10 px-3" })} aria-label="All apps">
            <LayoutGrid /> <span className="hidden sm:inline">All apps</span>
          </Link>
        )}
        <InstallButton />
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
