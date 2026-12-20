// Full-page view of one skill, rendered by the /skills/[id] route. Unlike
// the panel, related skills here are real links, so the URL is shareable
// and the browser's Back button walks back along the learning path.

"use client";
// WHY "use client" (fetching in the browser): same reason as the home page.
// A sleeping Render backend must not block the page render or the build.
// ALTERNATIVE: generateStaticParams to pre-build all ~50 pages at build
// time. Best for SEO and speed, but then every Vercel deploy would need
// the Render backend awake, and a cold start could fail the build.

import Link from "next/link";
import { useEffect } from "react";

import { LoadStatus } from "@/components/LoadStatus";
import { SkillDetailContent, SkillHeading } from "@/components/SkillDetailContent";
import { useSkills } from "@/lib/useSkills";

interface SkillPageProps {
  /** The skill ID from the URL, e.g. "fastapi" for /skills/fastapi. */
  id: string;
}

export function SkillPage({ id }: SkillPageProps) {
  // WHY load ALL skills instead of GET /skills/{id}: the page also needs
  // the names of prerequisites and next skills, which only the full list
  // has. One small request (~50 items) beats 1 + N requests.
  const { state, skillsById, retry } = useSkills();
  const skill = skillsById.get(id);

  // WHY set document.title here: the skill's name is only known after the
  // client-side fetch, so the route can't put it in static metadata.
  // ALTERNATIVE: generateMetadata in the route file, which runs on the
  // server and would need the backend awake (same tradeoff as above).
  useEffect(() => {
    if (skill) document.title = `${skill.name} | Career Skill Navigator`;
  }, [skill]);

  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/" className="text-sm font-medium text-indigo-600 hover:underline">
        ← All skills
      </Link>

      <div className="mt-6">
        {state.status !== "success" ? (
          <LoadStatus state={state} onRetry={retry} />
        ) : !skill ? (
          // WHY a message here instead of Next's notFound(): the page has
          // already been served by the time we learn the ID is unknown
          // (client-side fetch), so a real 404 status is no longer possible.
          <div className="py-16 text-center">
            <h1 className="text-2xl font-bold text-gray-900">Skill not found</h1>
            <p className="mt-2 text-gray-600">
              There&apos;s no skill with the ID &ldquo;{id}&rdquo; in the knowledge base.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-8 rounded-xl border border-gray-200 bg-white p-6
            shadow-sm sm:p-8">
            <SkillHeading skill={skill} as="h1" />
            {/* No onSelectSkill: related skills render as <Link>s. */}
            <SkillDetailContent skill={skill} skillsById={skillsById} />
          </div>
        )}
      </div>
    </article>
  );
}
