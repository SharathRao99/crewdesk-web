import { EmployeeListSkeleton } from "@/features/people/skeletons";

export default function Loading() {
  return <EmployeeListSkeleton rows={4} />;
}
