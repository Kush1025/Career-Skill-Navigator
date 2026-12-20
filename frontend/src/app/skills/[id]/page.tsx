// Route: /skills/[id], e.g. /skills/fastapi. The folder name "[id]" makes
// this a dynamic segment: Next.js passes whatever is in that URL position
// to the page as params.id. No router configuration needed (file-based
// routing).

import { SkillPage } from "@/components/SkillPage";

interface SkillRouteProps {
  // NOTE: in Next.js 14, params is a plain object. (Next 15 makes it a
  // Promise you must await; worth knowing when upgrading.)
  params: { id: string };
}

// WHY this file stays a thin Server Component: it only reads the URL and
// hands the ID to a client component that does the fetching. Keeping the
// route file tiny makes the routing structure easy to see at a glance.
// NOTE: default export is required by Next.js for route files (the one
// exception to our named-exports rule).
export default function SkillRoute({ params }: SkillRouteProps) {
  return <SkillPage id={params.id} />;
}
