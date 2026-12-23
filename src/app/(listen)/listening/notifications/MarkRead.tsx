"use client";
import { useTransition } from "react";
import { markAllRead } from "../actions";

export default function MarkRead() {
  const [pending, start] = useTransition();
  return <button type="button" className="la-btn la-btn-ghost la-btn-sm" disabled={pending} onClick={() => start(() => markAllRead())}>Mark all as read</button>;
}
