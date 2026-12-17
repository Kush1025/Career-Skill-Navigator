// Home page (route: "/"). For now it renders the skill grid so Step 9 can be
// seen in the browser. Step 12 (Pages & Routing) builds the final layout
// with the detail panel and chat.

import { SkillGrid } from "@/components/SkillGrid";

export default function HomePage() {
  // WHY this page stays a Server Component even though SkillGrid is a client
  // component: Server Components may render client components. Only
  // SkillGrid's code ships to the browser; this static header doesn't.
  // ALTERNATIVE: "use client" on the whole page. It works, but sends
  // JavaScript for markup that never changes.
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-10 sm:px-8">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
          Career Skill Navigator
        </h1>
        <p className="mt-2 max-w-2xl text-gray-600">
          Explore software engineering skills, what they lead to, and how long
          they take to learn.
        </p>
      </header>
      <SkillGrid />
    </main>
  );
}
