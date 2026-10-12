import { ModuleShell } from "@/components/shell/module-shell";

export default function PeopleLayout({ children }: { children: React.ReactNode }) {
  return <ModuleShell moduleId="people">{children}</ModuleShell>;
}
