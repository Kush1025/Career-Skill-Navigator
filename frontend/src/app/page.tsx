// Home page placeholder (route: "/"). Confirms the scaffold renders and that
// Tailwind classes are applied. Replaced with the real skill grid + chat UI in
// Step 12 (Pages & Routing).

export default function HomePage() {
  // WHY: This is a Server Component (the App Router default — no "use client").
  // It ships zero JavaScript to the browser because it has no interactivity.
  // ALTERNATIVE: marking it "use client" — unnecessary until we add state.
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8">
      <h1 className="text-4xl font-bold tracking-tight">Career Skill Navigator</h1>
      <p className="max-w-md text-center text-gray-600">
        RAG-powered guidance for your software engineering learning path.
      </p>
      <p className="text-sm text-gray-400">Frontend scaffold ready — Step 7 ✓</p>
    </main>
  );
}
