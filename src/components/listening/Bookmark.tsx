"use client";
import { useState, useTransition } from "react";
import { toggleBookmark } from "@/app/(listen)/listening/actions";

export default function Bookmark({ lessonId, initial }: { lessonId: number; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <button type="button" className="la-btn la-btn-ghost la-btn-sm" aria-pressed={on} disabled={pending}
      onClick={() => start(async () => setOn(await toggleBookmark(lessonId, !on)))}>
      {on ? "🔖 Bookmarked" : "🔖 Bookmark"}
    </button>
  );
}
