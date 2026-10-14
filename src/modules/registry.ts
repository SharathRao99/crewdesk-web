// The single list of product modules. The launcher, the sidebars and the route guards all read this.
// The API mirrors the ids in sourcer/modules.py: a module the API does not grant is refused there too.
import { Briefcase, CalendarDays, History, Inbox, Laptop, Mail, PartyPopper, Radar, ScrollText, Send, Users, UsersRound, type LucideIcon } from "lucide-react";

export const MODULE_IDS = ["hiring", "people"] as const;
export type ModuleId = (typeof MODULE_IDS)[number];

export type NavItem = { href: string; label: string; icon: LucideIcon };

export type ModuleDef = {
  id: ModuleId;
  label: string;
  tagline: string;
  icon: LucideIcon;
  basePath: string;
  /** "soon" modules show on the launcher but cannot be opened yet. */
  status: "ready" | "soon";
  /** The menu for administrators (and anyone without a menu of their own below). */
  nav: NavItem[];
  /** The menu an employee sees: only their own things. */
  selfNav?: NavItem[];
};

export const MODULES: Record<ModuleId, ModuleDef> = {
  hiring: {
    id: "hiring",
    label: "Hiring",
    tagline: "Find, score and contact developers for your open roles.",
    icon: Briefcase,
    basePath: "/hiring",
    status: "ready",
    nav: [
      { href: "/hiring/candidates", label: "Candidates", icon: Users },
      { href: "/hiring/roles", label: "Roles and budget", icon: Briefcase },
      { href: "/hiring/jobs", label: "Sourcing runs", icon: Radar },
      { href: "/hiring/templates", label: "Email templates", icon: Mail },
    ],
  },
  people: {
    id: "people",
    label: "People",
    tagline: "Employee profiles, leave policy and who is off when.",
    icon: UsersRound,
    basePath: "/people",
    status: "ready",
    nav: [
      { href: "/people/employees", label: "Employees", icon: UsersRound },
      { href: "/people/requests", label: "Requests", icon: Inbox },
      { href: "/people/leave", label: "Leave", icon: CalendarDays },
      { href: "/people/wfh", label: "Work from home", icon: Laptop },
      { href: "/people/holidays", label: "Holidays", icon: PartyPopper },
      { href: "/people/policy", label: "Company rules", icon: ScrollText },
    ],
    selfNav: [
      { href: "/people/me", label: "My leave", icon: CalendarDays },
      { href: "/people/me/requests", label: "My requests", icon: Send },
      { href: "/people/me/wfh", label: "Work from home", icon: Laptop },
      { href: "/people/me/leave", label: "Leave history", icon: History },
      { href: "/people/me/holidays", label: "Holidays", icon: PartyPopper },
    ],
  },
};

export const isModuleId = (value: string): value is ModuleId => (MODULE_IDS as readonly string[]).includes(value);

/** The modules a user may open, in launcher order. Unknown ids from the API are ignored. */
export function modulesFor(ids: readonly string[]): ModuleDef[] {
  return MODULE_IDS.filter((id) => ids.includes(id)).map((id) => MODULES[id]);
}

/** The module a path belongs to (`/hiring/roles/x` is hiring), or null for the launcher and platform pages. */
export function moduleOfPath(pathname: string): ModuleDef | null {
  return Object.values(MODULES).find((m) => pathname === m.basePath || pathname.startsWith(m.basePath + "/")) ?? null;
}

/** Where reporting managers decide their team's requests (HR has the same page in its full menu). */
export const TEAM_REQUESTS: NavItem = { href: "/people/requests", label: "Team requests", icon: Inbox };
export const TEAM_WFH: NavItem = { href: "/people/wfh", label: "Team work from home", icon: Laptop };

/** The menu to show a user inside a module: employees get their own (plus the team's requests if they may decide them), everyone else the full one. */
export function navFor(module: ModuleDef, role: string, canApprove = false): NavItem[] {
  if (role === "employee" && module.selfNav) return canApprove && module.id === "people" ? [...module.selfNav, TEAM_REQUESTS, TEAM_WFH] : module.selfNav;
  return module.nav;
}

/** Where to send someone right after sign-in: straight into their only module, else the launcher. */
export function homeFor(ids: readonly string[], role = "admin"): string {
  const open = modulesFor(ids).filter((m) => m.status === "ready");
  return open.length === 1 ? navFor(open[0], role)[0].href : "/";
}

/** Is there another app to switch to? With one app the "All apps" button would lead nowhere, so it is hidden. */
export function canSwitchApps(ids: readonly string[]): boolean {
  return modulesFor(ids).filter((m) => m.status === "ready").length > 1;
}
