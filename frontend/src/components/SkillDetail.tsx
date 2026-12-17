// Slide-over panel showing everything about one skill: full description,
// job relevance, use cases, resources, and clickable prerequisite / next
// skills so the user can walk a learning path. Built on the native <dialog>
// element. Presentational: the parent decides which skill is shown.

"use client";
// WHY "use client": we need a ref and an effect to call dialog.showModal(),
// which only exists in the browser.

import { useEffect, useRef } from "react";

import type { Skill, SkillLevel } from "@/lib/types";

// WHY duplicated from SkillCard instead of shared: two components, three
// strings. Extracting a shared module now is premature; if a third
// component needs it, that's the moment to move it to lib/.
const LEVEL_STYLES: Record<SkillLevel, string> = {
  beginner: "bg-emerald-100 text-emerald-800",
  intermediate: "bg-amber-100 text-amber-800",
  advanced: "bg-rose-100 text-rose-800",
};

interface SkillDetailProps {
  /** The skill to show, or null when the panel is closed. */
  skill: Skill | null;
  /** Every skill by ID, used to turn prerequisite IDs into names. */
  skillsById: ReadonlyMap<string, Skill>;
  /** Called when a prerequisite / next skill is clicked. */
  onSelectSkill: (skill: Skill) => void;
  /** Called when the panel closes (X button, Escape, or backdrop click). */
  onClose: () => void;
}

export function SkillDetail({ skill, skillsById, onSelectSkill, onClose }: SkillDetailProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // WHY sync the dialog with an effect: showModal()/close() are imperative
  // browser APIs, so React can't express "open" as a plain attribute.
  // (Setting the `open` attribute directly opens it NON-modally: no focus
  // trap, no backdrop, no Escape. showModal() is what gives us those.)
  // ALTERNATIVE: a <div> overlay. Full control, but we'd have to hand-write
  // focus trapping, Escape handling and inert background ourselves.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (skill && !dialog.open) dialog.showModal();
    if (!skill && dialog.open) dialog.close();
  }, [skill]);

  // WHY reset scroll on skill change: when the user clicks a prerequisite,
  // the panel swaps content in place; without this they'd land halfway down
  // the new skill's details.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [skill?.id]);

  return (
    // WHY onClose instead of handling Escape ourselves: the browser closes a
    // modal dialog on Escape and fires "close"; we just tell the parent so
    // its state matches what's on screen.
    // WHY the onClick target check: a click on the dimmed backdrop is
    // reported as a click on the <dialog> element itself. Clicks inside the
    // panel hit child elements, so they don't close it.
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      aria-labelledby="skill-detail-title"
      className="fixed inset-y-0 left-auto right-0 m-0 h-full max-h-none w-full
        max-w-lg bg-white p-0 shadow-2xl backdrop:bg-gray-900/40"
    >
      {skill && (
        <div ref={scrollRef} className="flex h-full flex-col overflow-y-auto">
          <header className="sticky top-0 flex items-start justify-between gap-4
            border-b border-gray-200 bg-white px-6 py-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">
                {skill.category}
              </p>
              <h2 id="skill-detail-title" className="mt-1 text-2xl font-bold text-gray-900">
                {skill.name}
              </h2>
              <div className="mt-2 flex items-center gap-2 text-sm text-gray-600">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                    LEVEL_STYLES[skill.level]
                  }`}
                >
                  {skill.level}
                </span>
                <span>~{skill.estimated_weeks} weeks at 10 hrs/week</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close skill details"
              className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900
                focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              ✕
            </button>
          </header>

          <div className="flex flex-col gap-6 px-6 py-6">
            <p className="text-gray-700">{skill.description}</p>

            <Section title="Why it matters for jobs">
              <p className="text-sm text-gray-700">{skill.job_relevance}</p>
            </Section>

            <RelatedSkills
              title="Prerequisites"
              emptyText="None. A great place to start!"
              ids={skill.prerequisites}
              skillsById={skillsById}
              onSelectSkill={onSelectSkill}
            />
            <RelatedSkills
              title="Leads to"
              emptyText="Nothing further in the knowledge base."
              ids={skill.leads_to}
              skillsById={skillsById}
              onSelectSkill={onSelectSkill}
            />

            <Section title="Use cases">
              <BulletList items={skill.use_cases} />
            </Section>
            <Section title="Free resources">
              <BulletList items={skill.resources} />
            </Section>
          </div>
        </div>
      )}
    </dialog>
  );
}

// ---------------------------------------------------------------------------
// Small private helpers. Not exported: they only make sense inside this panel.
// ---------------------------------------------------------------------------

interface SectionProps {
  title: string;
  children: React.ReactNode;
}

function Section({ title, children }: SectionProps) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold text-gray-900">{title}</h3>
      {children}
    </section>
  );
}

interface BulletListProps {
  items: string[];
}

function BulletList({ items }: BulletListProps) {
  return (
    <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

interface RelatedSkillsProps {
  title: string;
  emptyText: string;
  ids: string[];
  skillsById: ReadonlyMap<string, Skill>;
  onSelectSkill: (skill: Skill) => void;
}

function RelatedSkills({ title, emptyText, ids, skillsById, onSelectSkill }: RelatedSkillsProps) {
  return (
    <Section title={title}>
      {ids.length === 0 ? (
        <p className="text-sm text-gray-500">{emptyText}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {ids.map((id) => {
            const related = skillsById.get(id);
            return (
              <li key={id}>
                {/* WHY handle a missing ID: the knowledge base is hand-written,
                    so a typo in a prerequisite ID is possible. Showing the raw
                    ID as plain text beats crashing or silently hiding it. */}
                {related ? (
                  <button
                    type="button"
                    onClick={() => onSelectSkill(related)}
                    className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1
                      text-sm text-indigo-700 hover:bg-indigo-100 focus:outline-none
                      focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    {related.name} →
                  </button>
                ) : (
                  <span className="rounded-full border border-gray-200 px-3 py-1 text-sm text-gray-500">
                    {id}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}
