// Custom 404 page. Next.js renders this automatically for any URL that
// doesn't match a route (e.g. /nope), replacing its plain default page.

import Link from "next/link";

// NOTE: default export required by Next.js for special files like this.
export default function NotFound() {
  return (
    <div className="py-24 text-center">
      <p className="text-sm font-semibold text-indigo-600">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-900">Page not found</h1>
      <p className="mt-2 text-gray-600">That page doesn&apos;t exist.</p>
      <Link
        href="/"
        className="mt-6 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium
          text-white hover:bg-indigo-700"
      >
        Back to all skills
      </Link>
    </div>
  );
}
