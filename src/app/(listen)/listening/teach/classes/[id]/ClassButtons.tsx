"use client";
import { useTransition } from "react";
import { deleteAssignment, removeMember } from "../../actions";

export default function ClassButtons({ kind, id, classId }: { kind: "assignment" | "member"; id: number | string; classId: number }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className="la-btn la-btn-danger la-btn-sm" disabled={pending}
      onClick={() => {
        if (!confirm(kind === "assignment" ? "Delete this assignment? Students' attempts stay saved." : "Remove this student from the class?")) return;
        start(async () => { kind === "assignment" ? await deleteAssignment(Number(id), classId) : await removeMember(classId, String(id)); });
      }}>{kind === "assignment" ? "Delete" : "Remove"}</button>
  );
}
