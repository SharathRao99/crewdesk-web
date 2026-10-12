import { ModuleShell } from "@/components/shell/module-shell";
import { JobsWatcher } from "@/features/jobs/jobs-watcher";

export default function HiringLayout({ children }: { children: React.ReactNode }) {
  return (
    <ModuleShell moduleId="hiring">
      <JobsWatcher />
      {children}
    </ModuleShell>
  );
}
