// Fetches every skill from the backend and shows them as a responsive grid
// of SkillCards, with category filter chips and explicit loading, error and
// empty states. This is the first component that talks to the API.

"use client";
// WHY "use client": this component needs state (useState), side effects
// (useEffect) and click handlers, all of which only run in the browser.
// ALTERNATIVE: fetch in a Server Component. Better first paint and SEO, but
// a sleeping Render backend would block the whole page for ~30s with nothing
// on screen, and could break `next build`. Fetching client-side lets us show
// a "waking up" message instead.

import { useEffect, useMemo, useState } from "react";

import { SkillCard } from "@/components/SkillCard";
import { ApiError, getSkills } from "@/lib/api";
import type { Skill } from "@/lib/types";

// WHY a discriminated union instead of three separate useState calls
// (isLoading, error, skills): impossible combinations such as "loading AND
// errored" can't be represented, and TypeScript only lets us read `skills`
// after checking `status === "success"`.
type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string; isColdStart: boolean }
  | { status: "success"; skills: Skill[] };

/** Sentinel filter value meaning "show every category". */
const ALL = "All";

interface SkillGridProps {
  /** Forwarded to each card. Step 10 uses it to open the detail panel. */
  onSelectSkill?: (skill: Skill) => void;
  /** ID of the currently selected skill, so its card can be highlighted. */
  selectedSkillId?: string | null;
}

export function SkillGrid({ onSelectSkill, selectedSkillId = null }: SkillGridProps) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [activeCategory, setActiveCategory] = useState<string>(ALL);
  // WHY a counter: bumping it re-runs the fetch effect, which is how the
  // Retry button works without duplicating the fetch logic.
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    // WHY the `cancelled` flag: if the component unmounts (or the effect
    // re-runs) before the request finishes, we must not set state from a
    // stale request. React 18 Strict Mode also runs effects twice in dev,
    // so without this you'd see two overlapping fetches race.
    // ALTERNATIVE: pass an AbortController signal into getSkills(). That
    // cancels the network request itself, but needs an API change for
    // little gain on a single small GET.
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

  // WHY useMemo: derived from the skills list, so recompute only when the
  // list changes, not on every render (e.g. every chip click).
  // WHY derive categories from data instead of hardcoding the SkillCategory
  // list: chips only appear for categories that actually have skills.
  const categories = useMemo(() => {
    if (state.status !== "success") return [];
    const unique = new Set(state.skills.map((skill) => skill.category));
    return [ALL, ...Array.from(unique).sort()];
  }, [state]);

  if (state.status === "loading") {
    return (
      // aria-live lets screen readers announce the status change.
      <p role="status" aria-live="polite" className="py-16 text-center text-gray-500">
        Loading skills… (the free-tier backend can take ~30s to wake up)
      </p>
    );
  }

  if (state.status === "error") {
    return (
      <div role="alert" className="mx-auto max-w-md py-16 text-center">
        <p className="font-medium text-gray-900">
          {state.isColdStart
            ? "Couldn't reach the server. It may still be waking up."
            : "Failed to load skills."}
        </p>
        <p className="mt-1 text-sm text-gray-500">{state.message}</p>
        <button
          type="button"
          onClick={() => setReloadKey((key) => key + 1)}
          className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium
            text-white hover:bg-indigo-700 focus:outline-none focus-visible:ring-2
            focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
        >
          Retry
        </button>
      </div>
    );
  }

  // WHY filter on the client: all ~50 skills are already in memory, so
  // switching category is instant and costs no API calls.
  // ALTERNATIVE: a ?category= query param on GET /skills. Needed at
  // thousands of items; overkill here.
  const visibleSkills =
    activeCategory === ALL
      ? state.skills
      : state.skills.filter((skill) => skill.category === activeCategory);

  return (
    <section aria-label="Skills" className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
        {categories.map((category) => {
          const isActive = category === activeCategory;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setActiveCategory(category)}
              aria-pressed={isActive}
              className={`rounded-full border px-3 py-1 text-sm transition
                focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  isActive
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-gray-300 bg-white text-gray-700 hover:border-indigo-400"
                }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      <p className="text-sm text-gray-500">
        Showing {visibleSkills.length} of {state.skills.length} skills
      </p>

      {visibleSkills.length === 0 ? (
        <p className="py-16 text-center text-gray-500">No skills in this category.</p>
      ) : (
        // WHY CSS grid with breakpoints: 1 column on phones, 2 on tablets, 3
        // on desktops. Pure CSS, no JS resize listeners.
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleSkills.map((skill) => (
            // WHY key={skill.id}: stable unique IDs let React reuse DOM nodes
            // when the filter changes. Array index keys would mismatch.
            <li key={skill.id}>
              <SkillCard
                skill={skill}
                onSelect={onSelectSkill}
                isSelected={skill.id === selectedSkillId}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
