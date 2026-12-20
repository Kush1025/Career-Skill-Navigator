// Slide-over panel showing one skill's details on top of the home page.
// Built on the native <dialog> element. The body is SkillDetailContent,
// shared with the full /skills/[id] page. Presentational: the parent
// decides which skill is shown.

"use client";
// WHY "use client": we need a ref and an effect to call dialog.showModal(),
// which only exists in the browser.

import Link from "next/link";
import { useEffect, useRef } from "react";

import { SkillDetailContent, SkillHeading } from "@/components/SkillDetailContent";
import type { Skill } from "@/lib/types";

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
            <SkillHeading skill={skill} as="h2" titleId="skill-detail-title" />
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
            {/* WHY link to the full page: the panel is quick to browse but
                has no URL. The page gives a shareable link and Back-button
                navigation through the learning path. */}
            <Link
              href={`/skills/${encodeURIComponent(skill.id)}`}
              className="self-start text-sm font-medium text-indigo-600 hover:underline"
            >
              Open full page →
            </Link>
            <SkillDetailContent
              skill={skill}
              skillsById={skillsById}
              onSelectSkill={onSelectSkill}
            />
          </div>
        </div>
      )}
    </dialog>
  );
}
