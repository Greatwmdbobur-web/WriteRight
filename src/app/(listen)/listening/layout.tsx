import type { Metadata } from "next";
import { cookies } from "next/headers";
import { requireReady } from "@/lib/auth";
import TopBar from "@/components/listening/TopBar";
import "./listening.css";

export const metadata: Metadata = {
  title: { default: "Listening Academy", template: "%s · Listening Academy" },
  description: "Listen at your level. Practise at your pace. Improve every day.",
};

export default async function ListeningLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await requireReady("/listening");
  const theme = (await cookies()).get("la_theme")?.value === "dark" ? "dark" : "light";
  const { count } = await supabase
    .from("listening_notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  return (
    <div className="la" data-theme={theme} lang="en">
      <a href="#la-main" className="sr-only focus:not-sr-only">Skip to content</a>
      <TopBar staff={profile.role !== "student"} admin={profile.role === "admin"} unread={count ?? 0} theme={theme} />
      <main id="la-main" className="la-main">{children}</main>
    </div>
  );
}
