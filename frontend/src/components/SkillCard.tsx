// One clickable card summarising a single skill: name, category, level,
// time estimate, and a short description preview. Purely presentational: it
// receives data through props and reports clicks through `onSelect`. It
// never fetches or holds state, which keeps it trivially reusable.

import type { Skill, SkillLevel } from "@/lib/types";

// WHY a lookup object typed `Record<SkillLevel, string>`: if a new level is
// ever added to the SkillLevel union, TypeScript errors here until it gets a
// colour. Exhaustiveness checking for free.
// ALTERNATIVE: a switch statement or chained ternaries. Same result, but
// noisier and easier to forget a case in.
// NOTE: full class strings (not `bg-${color}-100`) because Tailwind finds
// classes by scanning source text; dynamically built names would be purged.
const LEVEL_STYLES: Record<SkillLevel, string> = {
  beginner: "bg-emerald-100 text-emerald-800",
  intermediate: "bg-amber-100 text-amber-800",
  advanced: "bg-rose-100 text-rose-800",
};

interface SkillCardProps {
  skill: Skill;
  /** Called with the clicked skill. Step 10 uses it to open the detail panel. */
  onSelect?: (skill: Skill) => void;
  /** Highlights the card, e.g. while its detail panel is open. */
  isSelected?: boolean;
}

export function SkillCard({ skill, onSelect, isSelected = false }: SkillCardProps) {
  return (
    // WHY a <button> instead of a clickable <div>: buttons are focusable with
    // Tab, activate with Enter/Space, and are announced as interactive by
    // screen readers. A div needs tabIndex, role and key handlers to match.
    // ALTERNATIVE: a <Link> to /skills/[id]. That's the choice if each skill
    // gets its own page; we're opening an in-page panel instead (Step 10).
    <button
      type="button"
      onClick={() => onSelect?.(skill)}
      aria-pressed={isSelected}
      className={`flex h-full w-full flex-col gap-3 rounded-xl border bg-white p-5
        text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md
        focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
          isSelected ? "border-indigo-500 ring-1 ring-indigo-500" : "border-gray-200"
        }`}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-lg font-semibold text-gray-900">{skill.name}</h3>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
            LEVEL_STYLES[skill.level]
          }`}
        >
          {skill.level}
        </span>
      </div>

      <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">
        {skill.category}
      </p>

      {/* WHY line-clamp-3: descriptions vary in length; clamping keeps every
          card in a row the same height so the grid looks tidy. The full text
          appears in the detail panel. line-clamp is built into Tailwind 3.3+. */}
      <p className="line-clamp-3 text-sm text-gray-600">{skill.description}</p>

      {/* mt-auto pushes the footer to the bottom of the card, so footers line
          up even when descriptions are shorter than three lines. */}
      <p className="mt-auto pt-2 text-xs text-gray-500">
        ~{skill.estimated_weeks} weeks · {skill.prerequisites.length} prerequisite
        {skill.prerequisites.length === 1 ? "" : "s"}
      </p>
    </button>
  );
}
