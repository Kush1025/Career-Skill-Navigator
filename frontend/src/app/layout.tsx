// Root layout: wraps every page in the app with shared <html>/<body>, fonts,
// global styles, and site-wide metadata. In the App Router, this file is
// required and is rendered once per request as a Server Component.

import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import "./globals.css";

// WHY: next/font/local self-hosts the Geist font files bundled by the scaffold.
// No request to Google Fonts at runtime = faster first paint, no layout shift,
// and no third-party privacy concerns.
// ALTERNATIVE: next/font/google — same API, but downloads at build time and
// depends on Google being reachable during the Vercel build.
const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

// WHY: The exported `metadata` object is the App Router's way of setting
// <title> and <meta> tags — Next injects them into <head> automatically.
// ALTERNATIVE: a manual <head> element — works, but loses Next's merging of
// per-page metadata with this site-wide default.
export const metadata: Metadata = {
  title: "Career Skill Navigator",
  description:
    "A RAG-powered AI career advisor for software engineering learning paths.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // NOTE: Next.js requires the root layout and page files to use a default
  // export — this is the one exception to our "named exports" rule, which
  // applies to the components we write in src/components/.
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-gray-50
          font-sans antialiased`}
      >
        {/* WHY the header lives in the layout: layouts persist across
            navigations, so it renders on every page and isn't re-mounted
            when moving between / and /skills/[id].
            WHY next/link for the "#" links too: from a skill page they cross
            routes, where a plain <a> would reload the whole app.
            SkillExplorer finishes the scroll once its data has loaded. */}
        <header className="border-b border-gray-200 bg-white">
          <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
            <Link href="/" className="text-lg font-bold tracking-tight text-gray-900">
              Career Skill Navigator
            </Link>
            <div className="flex gap-4 text-sm font-medium text-gray-600">
              <Link href="/#skills" className="hover:text-indigo-600">
                Skills
              </Link>
              <Link href="/#chat" className="hover:text-indigo-600">
                Ask the advisor
              </Link>
            </div>
          </nav>
        </header>
        {/* One shared page container, so every route gets the same width. */}
        <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8">{children}</main>
      </body>
    </html>
  );
}
