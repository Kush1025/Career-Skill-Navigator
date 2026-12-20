// The home page's interactive area: the skill grid, the advisor chat, and
// the detail panel, wired together. Owns the selected-skill state; the
// skill data itself comes from the shared useSkills() hook.

"use client";
// WHY "use client": selection state and event handlers. Data is fetched in
// the browser (via useSkills) so a sleeping Render backend can't block
// the page render or the build.

import { useEffect, useState } from "react";

import { Chat } from "@/components/Chat";
import { LoadStatus } from "@/components/LoadStatus";
import { SkillDetail } from "@/components/SkillDetail";
import { SkillGrid } from "@/components/SkillGrid";
import type { Skill } from "@/lib/types";
import { useSkills } from "@/lib/useSkills";

export function SkillExplorer() {
  const { state, skillsById, retry } = useSkills();
  // WHY store the whole Skill, not just its ID: the panel renders it
  // directly. Safe because the list never changes after loading.
  const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);

  // WHY scroll to the URL hash ourselves: arriving at /#skills from another
  // page, the browser looks for the target immediately, but #skills and #chat
  // only exist once the skills have loaded. So we repeat the jump then.
  // ALTERNATIVE: always render the anchors, even while loading. Simpler, but
  // the content appearing afterwards would shift the target out of place.
  useEffect(() => {
    if (state.status !== "success" || !window.location.hash) return;
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [state.status]);

  if (state.status !== "success") {
    return <LoadStatus state={state} onRetry={retry} />;
  }

  return (
    // WHY CSS grid with a fixed 24rem chat column on large screens: the
    // skills get the flexible space; the chat stays a readable width.
    // minmax(0,1fr) stops long content from stretching the column.
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      {/* WHY the chat comes first in the DOM but `lg:order-2`: on phones it
          stacks ABOVE the grid (the main action), and on desktop CSS moves it
          to the right column. DOM order also sets keyboard Tab order.
          WHY sticky: the chat stays in view while you scroll the skills. */}
      <div id="chat" className="scroll-mt-6 lg:sticky lg:top-6 lg:order-2">
        <Chat skillsById={skillsById} onSelectSkill={setSelectedSkill} />
      </div>
      <div id="skills" className="scroll-mt-6 lg:order-1">
        <SkillGrid
          skills={state.skills}
          onSelectSkill={setSelectedSkill}
          selectedSkillId={selectedSkill?.id ?? null}
        />
      </div>
      <SkillDetail
        skill={selectedSkill}
        skillsById={skillsById}
        onSelectSkill={setSelectedSkill}
        onClose={() => setSelectedSkill(null)}
      />
    </div>
  );
}
