// Owns the skills data and the current selection, and wires the grid to the
// detail panel. The grid and the panel both need the same skill list, so
// the fetch lives here, in their closest common parent ("lifting state up").

"use client";
// WHY "use client": state, effects and event handlers. See SkillGrid's
// history (Step 9) for why we fetch in the browser, not on the server: a
// sleeping Render backend must not block the page or the build.

import { useEffect, useMemo, useState } from "react";

import { Chat } from "@/components/Chat";
import { SkillDetail } from "@/components/SkillDetail";
import { SkillGrid } from "@/components/SkillGrid";
import { ApiError, getSkills } from "@/lib/api";
import type { Skill } from "@/lib/types";

// WHY a discriminated union instead of separate isLoading/error/skills
// states: impossible combinations such as "loading AND errored" can't be
// represented, and TypeScript only lets us read `skills` after checking
// `status === "success"`.
type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string; isColdStart: boolean }
  | { status: "success"; skills: Skill[] };

export function SkillExplorer() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  // WHY store the whole Skill, not just its ID: the panel renders it
  // directly. Safe because the list never changes after loading.
  const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);
  // Bumping this re-runs the fetch effect: that's how Retry works.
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

  // WHY a Map: O(1) lookups when the panel resolves prerequisite IDs to
  // names. ALTERNATIVE: skills.find() per ID. Fine at 50 skills, but the
  // Map states the intent ("look up by ID") more clearly.
  const skillsById = useMemo(
    () =>
      new Map(
        state.status === "success"
          ? state.skills.map((skill) => [skill.id, skill] as const)
          : [],
      ),
    [state],
  );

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

  return (
    // WHY the chat lives here for now: this component already owns the
    // skill lookup and the selected-skill state, so a source chip can open
    // the detail panel with no extra plumbing. Step 12 decides final layout.
    <div className="flex flex-col gap-10">
      <Chat skillsById={skillsById} onSelectSkill={setSelectedSkill} />
      <SkillGrid
        skills={state.skills}
        onSelectSkill={setSelectedSkill}
        selectedSkillId={selectedSkill?.id ?? null}
      />
      <SkillDetail
        skill={selectedSkill}
        skillsById={skillsById}
        onSelectSkill={setSelectedSkill}
        onClose={() => setSelectedSkill(null)}
      />
    </div>
  );
}
