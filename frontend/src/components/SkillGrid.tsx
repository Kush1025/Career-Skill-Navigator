// Responsive grid of SkillCards with category filter chips. Presentational:
// it receives the skill list from its parent (SkillExplorer, which owns the
// fetch) and only manages its own UI state, the active category filter.

"use client";
// WHY "use client": the category filter uses useState and click handlers.

import { useMemo, useState } from "react";

import { SkillCard } from "@/components/SkillCard";
import type { Skill } from "@/lib/types";

/** Sentinel filter value meaning "show every category". */
const ALL = "All";

interface SkillGridProps {
  skills: Skill[];
  /** Forwarded to each card; the parent opens the detail panel with it. */
  onSelectSkill?: (skill: Skill) => void;
  /** ID of the currently selected skill, so its card can be highlighted. */
  selectedSkillId?: string | null;
}

export function SkillGrid({ skills, onSelectSkill, selectedSkillId = null }: SkillGridProps) {
  // WHY the filter stays here rather than in the parent: no other component
  // needs it. State should live as low as possible and only be lifted when
  // something else has to share it.
  const [activeCategory, setActiveCategory] = useState<string>(ALL);

  // WHY useMemo: recompute only when the list changes, not on every chip
  // click. WHY derive from data instead of hardcoding SkillCategory: chips
  // only appear for categories that actually have skills.
  const categories = useMemo(() => {
    const unique = new Set(skills.map((skill) => skill.category));
    return [ALL, ...Array.from(unique).sort()];
  }, [skills]);

  // WHY filter on the client: all ~50 skills are already in memory, so
  // switching category is instant and costs no API calls.
  // ALTERNATIVE: a ?category= query param on GET /skills. Needed at
  // thousands of items; overkill here.
  const visibleSkills =
    activeCategory === ALL
      ? skills
      : skills.filter((skill) => skill.category === activeCategory);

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
        Showing {visibleSkills.length} of {skills.length} skills
      </p>

      {visibleSkills.length === 0 ? (
        <p className="py-16 text-center text-gray-500">No skills in this category.</p>
      ) : (
        // WHY CSS grid with breakpoints: 1 column on phones, 2 from tablets
        // up. Capped at 2 because on desktop the grid shares the row with
        // the chat column, and 3 cards would be too cramped to read.
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
