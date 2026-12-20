// Custom React hook: fetches every skill once and exposes the load state, a
// by-ID lookup map, and a retry function. Shared by the home page explorer
// and the /skills/[id] page so the fetch/loading/error logic lives in one
// place instead of being copy-pasted into each component.

import { useCallback, useEffect, useMemo, useState } from "react";

import { ApiError, getSkills } from "@/lib/api";
import type { Skill } from "@/lib/types";

// WHY a discriminated union instead of separate isLoading/error/skills
// states: impossible combinations such as "loading AND errored" can't be
// represented, and TypeScript only lets us read `skills` after checking
// `status === "success"`.
export type SkillsLoadState =
  | { status: "loading" }
  | { status: "error"; message: string; isColdStart: boolean }
  | { status: "success"; skills: Skill[] };

export interface UseSkillsResult {
  state: SkillsLoadState;
  /** Every skill by ID. Empty until the load succeeds. */
  skillsById: ReadonlyMap<string, Skill>;
  /** Re-run the fetch, e.g. from a Retry button. */
  retry: () => void;
}

/**
 * Load all skills from the backend.
 *
 * WHY a custom hook: hooks are React's unit of reusable *stateful logic*
 * (components are the unit of reusable *UI*). Two components need the same
 * fetch + loading + error + retry behaviour, so it moves here.
 * ALTERNATIVE: a data library like SWR / React Query, which adds caching
 * across pages and auto-retry, at the cost of a dependency.
 */
export function useSkills(): UseSkillsResult {
  const [state, setState] = useState<SkillsLoadState>({ status: "loading" });
  // Bumping this re-runs the fetch effect: that's how retry works.
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    // WHY the `cancelled` flag: don't set state from a stale request after
    // unmount or a re-run. React 18 Strict Mode runs effects twice in dev,
    // so without this two overlapping fetches would race.
    let cancelled = false;
    setState({ status: "loading" });

    getSkills()
      .then((skills) => {
        if (!cancelled) setState({ status: "success", skills });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        // status 0 = no response at all: usually a sleeping Render dyno.
        const isColdStart = error instanceof ApiError && error.status === 0;
        const message =
          error instanceof Error ? error.message : "Something went wrong.";
        setState({ status: "error", message, isColdStart });
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // WHY a Map: O(1) lookups by ID when resolving prerequisites or a URL
  // param. useMemo so it's rebuilt only when the data changes.
  const skillsById = useMemo(
    () =>
      new Map(
        state.status === "success"
          ? state.skills.map((skill) => [skill.id, skill] as const)
          : [],
      ),
    [state],
  );

  // WHY useCallback: gives callers a stable function identity, so passing
  // `retry` as a prop doesn't make children think it changed every render.
  const retry = useCallback(() => setReloadKey((key) => key + 1), []);

  return { state, skillsById, retry };
}
