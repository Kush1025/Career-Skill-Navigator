// The body of a skill's details: heading, description, job relevance,
// prerequisites, next skills, use cases and resources. Shared by the
// slide-over panel (SkillDetail) and the full page (SkillPage), so the two
// views can never drift apart.

import Link from "next/link";

import type { Skill, SkillLevel } from "@/lib/types";

// WHY duplicated from SkillCard instead of shared: two components, three
// strings. If a third component needs it, move it into lib/.
const LEVEL_STYLES: Record<SkillLevel, string> = {
  beginner: "bg-emerald-100 text-emerald-800",
  intermediate: "bg-amber-100 text-amber-800",
  advanced: "bg-rose-100 text-rose-800",
};

interface SkillHeadingProps {
  skill: Skill;
  /** h1 on the full page (the page's main title), h2 inside the panel. */
  as: "h1" | "h2";
  /** Lets a dialog point aria-labelledby at the title. */
  titleId?: string;
}

/** Category, name, level badge and time estimate. */
export function SkillHeading({ skill, as: Title, titleId }: SkillHeadingProps) {
  // WHY a configurable heading tag: every page should have exactly one h1.
  // The panel sits on the home page, which already has one, so it uses h2.
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">
        {skill.category}
      </p>
      <Title id={titleId} className="mt-1 text-2xl font-bold text-gray-900">
        {skill.name}
      </Title>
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
  );
}

interface SkillDetailContentProps {
  skill: Skill;
  skillsById: ReadonlyMap<string, Skill>;
  /**
   * If given, related-skill chips are buttons that call this (the panel
   * swaps its content in place). If omitted, they're links to
   * /skills/[id] (the full page navigates, so Back works).
   */
  onSelectSkill?: (skill: Skill) => void;
}

/** Everything below the heading. */
export function SkillDetailContent({ skill, skillsById, onSelectSkill }: SkillDetailContentProps) {
  return (
    <div className="flex flex-col gap-6">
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
  );
}

// ---------------------------------------------------------------------------
// Private helpers.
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

const CHIP_CLASSES =
  "inline-block rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 " +
  "text-sm text-indigo-700 hover:bg-indigo-100 focus:outline-none " +
  "focus-visible:ring-2 focus-visible:ring-indigo-500";

interface RelatedSkillsProps {
  title: string;
  emptyText: string;
  ids: string[];
  skillsById: ReadonlyMap<string, Skill>;
  onSelectSkill?: (skill: Skill) => void;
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
            // WHY handle a missing ID: the knowledge base is hand-written, so
            // a typo in a prerequisite ID is possible. Show it as plain text
            // rather than crashing or silently hiding it.
            if (!related) {
              return (
                <li key={id}>
                  <span className="rounded-full border border-gray-200 px-3 py-1 text-sm text-gray-500">
                    {id}
                  </span>
                </li>
              );
            }
            return (
              <li key={id}>
                {onSelectSkill ? (
                  <button
                    type="button"
                    onClick={() => onSelectSkill(related)}
                    className={CHIP_CLASSES}
                  >
                    {related.name} →
                  </button>
                ) : (
                  // WHY next/link instead of <a>: client-side navigation (no
                  // full page reload) plus automatic prefetching of the
                  // target route's code when the link scrolls into view.
                  <Link href={`/skills/${encodeURIComponent(id)}`} className={CHIP_CLASSES}>
                    {related.name} →
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}
