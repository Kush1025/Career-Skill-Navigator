// Home page (route: "/"): a short intro, then the skill explorer (grid,
// advisor chat, and detail panel). The site header comes from layout.tsx.

import { SkillExplorer } from "@/components/SkillExplorer";

export default function HomePage() {
  // WHY this page stays a Server Component even though SkillExplorer is a
  // client component: Server Components may render client components. Only
  // SkillExplorer's code ships to the browser; this static intro doesn't.
  // ALTERNATIVE: "use client" on the whole page. It works, but sends
  // JavaScript for markup that never changes.
  return (
    <>
      <section className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
          Plan your software engineering learning path
        </h1>
        <p className="mt-2 max-w-2xl text-gray-600">
          Browse 50+ skills with honest time estimates and prerequisites, or ask
          the AI advisor. Its answers are grounded in this knowledge base.
        </p>
      </section>
      <SkillExplorer />
    </>
  );
}
