"use client";
import { useTransition } from "react";
import { leaveClass } from "../actions";

export default function LeaveClass({ classId }: { classId: number }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className="link text-xs" disabled={pending}
      onClick={() => { if (confirm("Leave this class? Your past results stay saved.")) start(() => leaveClass(classId)); }}>Leave</button>
  );
}
