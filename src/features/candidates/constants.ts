export const STATUSES = ["new", "contacted", "replied", "interviewing", "rejected", "hired"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_OPTIONS = STATUSES.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }));
export const PAGE_SIZE = 25;

export const SORTS = ["score", "name", "est_years", "last_active", "status", "expected_ctc"] as const;
export const SORT_LABELS: Record<(typeof SORTS)[number], string> = {
  score: "Score",
  name: "Name",
  est_years: "Experience",
  last_active: "Last active",
  status: "Status",
  expected_ctc: "Expected salary",
};
