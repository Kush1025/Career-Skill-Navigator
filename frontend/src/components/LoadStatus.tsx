// Shared "loading" and "error + Retry" display for anything that waits on
// useSkills(). Keeps the cold-start messaging identical on every page.

import type { SkillsLoadState } from "@/lib/useSkills";

interface LoadStatusProps {
  // WHY Exclude<...>: this component only knows how to show the two
  // not-ready states. Passing a "success" state is a compile-time error,
  // so callers must handle the data case themselves.
  state: Exclude<SkillsLoadState, { status: "success" }>;
  onRetry: () => void;
}

export function LoadStatus({ state, onRetry }: LoadStatusProps) {
  if (state.status === "loading") {
    return (
      // aria-live lets screen readers announce the status change.
      <p role="status" aria-live="polite" className="py-16 text-center text-gray-500">
        Loading skills… (the free-tier backend can take ~30s to wake up)
      </p>
    );
  }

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
        onClick={onRetry}
        className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium
          text-white hover:bg-indigo-700 focus:outline-none focus-visible:ring-2
          focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
      >
        Retry
      </button>
    </div>
  );
}
