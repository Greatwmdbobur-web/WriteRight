import Link from "next/link";
import { requireReady } from "@/lib/auth";
import MarkRead from "./MarkRead";

export const metadata = { title: "Notifications" };

export default async function Notifications() {
  const { supabase } = await requireReady("/listening/notifications");
  const { data } = await supabase.from("listening_notifications").select("*").order("created_at", { ascending: false }).limit(100);
  const unread = (data ?? []).some((n) => !n.read_at);
  return (
    <div className="la-container la-narrow py-8 space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-3xl font-extrabold">Notifications</h1>{unread && <MarkRead />}</div>
      {(data ?? []).length === 0 ? <p className="la-card muted">Nothing yet. You&apos;ll hear about new assignments, teacher feedback and badges here.</p> : (
        <ul className="space-y-2">
          {data!.map((n) => (
            <li key={n.id} className="la-card la-card-tight flex items-center gap-3" style={!n.read_at ? { borderLeft: "4px solid var(--la-blue)" } : undefined}>
              <span className="text-xl" aria-hidden>{({ assignment: "🗂️", feedback: "💬", badge: "🏅", lesson: "🎧" } as Record<string, string>)[n.kind]}</span>
              <span className="flex-1">{n.link ? <Link className="link" href={n.link}>{n.body}</Link> : n.body}</span>
              <span className="text-xs muted">{new Date(n.created_at).toLocaleDateString("en-GB", { timeZone: "Asia/Samarkand" })}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
