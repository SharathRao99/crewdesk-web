"use client";

import { parseAsBoolean, parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { SORTS } from "./constants";

// Everything the candidate list can be filtered or sorted by lives in the URL, so a refresh,
// the back button and a shared link all show the same view. `c` is the open candidate.
export const filterParsers = {
  role: parseAsString,
  q: parseAsString.withDefault(""),
  status: parseAsString,
  min: parseAsInteger.withDefault(0),
  email: parseAsBoolean.withDefault(false),
  phone: parseAsBoolean.withDefault(false),
  linkedin: parseAsBoolean.withDefault(false),
  portfolio: parseAsBoolean.withDefault(false),
  loc: parseAsString.withDefault(""),
  answered: parseAsStringLiteral(["yes", "no"] as const), // has the candidate answered the form?
  budget: parseAsStringLiteral(["within", "stretch", "over"] as const),
  sort: parseAsStringLiteral(SORTS).withDefault("score"),
  order: parseAsStringLiteral(["asc", "desc"] as const).withDefault("desc"),
  page: parseAsInteger.withDefault(1),
  c: parseAsString.withOptions({ history: "push" }), // so the back button closes the panel
};

export type Filters = {
  [K in keyof typeof filterParsers]: ReturnType<(typeof filterParsers)[K]["parseServerSide"]> extends infer T ? T : never;
};

export function useCandidateFilters() {
  return useQueryStates(filterParsers, { history: "replace", clearOnDefault: true });
}

/** `c` holds "<role>:<login>". Logins never contain a colon, and role names never do either. */
export const encodeCandidate = (role: string, login: string) => `${role}:${login}`;
export function decodeCandidate(value: string | null): { role: string; login: string } | null {
  if (!value) return null;
  const i = value.indexOf(":");
  return i > 0 && i < value.length - 1 ? { role: value.slice(0, i), login: value.slice(i + 1) } : null;
}
