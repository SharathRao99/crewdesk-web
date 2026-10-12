import type { RoleValues } from "./schema";

const list = (items: string[], joiner = "or") =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} ${joiner} ${items[items.length - 1]}`;

/** What a role's rules mean, in plain words. Shown beside the form so the rules can be checked at a glance. */
export function describeRole(v: RoleValues): string[] {
  const lines: string[] = [];
  const langs = v.languages.length ? list(v.languages) : "a language you choose";
  const places = v.locations.length ? list(v.locations) : "the places you choose";

  lines.push(
    `Looks for public GitHub developers in ${places}${v.exclude_locations.length ? `, but not ${list(v.exclude_locations, "or")}` : ""}.`,
  );

  if (v.preferred_locations.length) lines.push(`People in ${list(v.preferred_locations)} are listed first. Nobody is left out for being elsewhere.`);

  const share = Number(v.share_percent);
  const skill = [`${langs} makes up at least ${Number.isFinite(share) ? share : 0}% of their own repos`];
  const kw = Number(v.min_keyword_repos);
  if (v.keywords.length && kw > 0) skill.push(`${kw} or more of their repos mention ${list(v.keywords)}`);
  lines.push(`To count as a match: ${list(skill, "and")}.`);

  if (v.manifest_file && v.manifest_contains.length) {
    lines.push(`If a repo's name or description does not say so, we also look inside ${v.manifest_file} for ${list(v.manifest_contains)}.`);
  }

  const [lo, hi] = [Number(v.min_years), Number(v.max_years)];
  const extras = [`about ${lo} to ${hi} years of public ${v.languages[0] ?? "coding"} work (an estimate from their first repo)`];
  extras.push(`active in the last ${v.active_within_months} months`);
  if (Number(v.min_public_repos) > 0) extras.push(`at least ${v.min_public_repos} public repos`);
  lines.push(`Scored higher for ${list(extras, "and")}.`);

  if (v.budget_max.trim() !== "") {
    const stretch = v.budget_stretch.trim() !== "" ? `, stretch to ${v.budget_stretch}` : "";
    lines.push(`Answers on the salary form are judged against ${v.budget_min.trim() ? `${v.budget_min} to ` : "up to "}${v.budget_max} lakh a year${stretch}.`);
  }
  return lines;
}

/** A rough guide to how long a run takes: GitHub allows about a thousand people an hour, plus searching. */
export function runTimeHint(v: Pick<RoleValues, "languages" | "locations" | "keywords">, pages: number): string {
  const searches = v.languages.length * v.locations.length * pages + v.keywords.length * v.languages.length * pages;
  const minutes = Math.ceil((searches * 2.2) / 60);
  return `${searches} searches (about ${Math.max(1, minutes)} min), then roughly an hour for every thousand people found. A first run often takes two to three hours.`;
}
