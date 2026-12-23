"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const MAIN = [
  { href: "/listening", label: "Home", icon: "🏠" },
  { href: "/listening/explore", label: "Explore", icon: "🧭" },
  { href: "/listening/practice", label: "Listening Practice", icon: "🎧" },
  { href: "/listening/duration/short", label: "Short Listening", icon: "⚡" },
  { href: "/listening/duration/long", label: "Long Listening", icon: "📝" },
  { href: "/listening/exams", label: "IELTS & Cambridge", icon: "🎯" },
  { href: "/listening/vocabulary", label: "My Vocabulary", icon: "📚" },
  { href: "/listening/progress", label: "My Progress", icon: "📈" },
];
const TABS = [
  { href: "/listening", label: "Home", icon: "🏠" },
  { href: "/listening/explore", label: "Explore", icon: "🧭" },
  { href: "/listening/vocabulary", label: "Words", icon: "📚" },
  { href: "/listening/progress", label: "Progress", icon: "📈" },
  { href: "/listening/profile", label: "Profile", icon: "👤" },
];

function isOn(path: string, href: string) {
  return href === "/listening" ? path === href : path === href || path.startsWith(href + "/");
}

export default function TopBar({ staff, admin, unread, theme: initialTheme }: { staff: boolean; admin: boolean; unread: number; theme: "light" | "dark" }) {
  const [theme, setTheme] = useState(initialTheme);
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    document.cookie = `la_theme=${next}; path=/; max-age=31536000; samesite=lax`;
    document.querySelector(".la")?.setAttribute("data-theme", next);
    setTheme(next);
    router.refresh();
  }

  const extra = [
    { href: "/listening/assignments", label: "Assignments", icon: "🗂️" },
    { href: "/listening/leaderboard", label: "Leaderboard", icon: "🏆" },
    ...(staff ? [{ href: "/listening/teach", label: "Teacher studio", icon: "🧑‍🏫" }] : []),
    ...(admin ? [{ href: "/listening/admin", label: "Admin analytics", icon: "📊" }] : []),
    { href: "/listening/profile", label: "Profile", icon: "👤" },
    { href: "/dashboard", label: "Back to WriteRight", icon: "↩️" },
  ];

  return (
    <>
      <header className="la-top">
        <div className="la-container la-top-inner">
          <button type="button" className="la-icon-btn la-menu-btn" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="la-drawer" onClick={() => setOpen((o) => !o)}>
            {open ? "✕" : "☰"}
          </button>
          <Link href="/listening" className="la-brand" aria-label="Listening Academy home">
            <span className="la-brand-mark" aria-hidden>🎧</span>
            <span>Listening<small>Academy</small></span>
          </Link>
          <nav className="la-nav" aria-label="Listening Academy">
            {MAIN.map((m) => (
              <Link key={m.href} href={m.href} aria-current={isOn(path, m.href) ? "page" : undefined}>{m.label}</Link>
            ))}
          </nav>
          <div className="la-top-actions">
            {staff && <Link href="/listening/teach" className="la-icon-btn hidden lg:inline-grid" title="Teacher studio" aria-label="Teacher studio">🧑‍🏫</Link>}
            <Link href="/listening/notifications" className="la-icon-btn" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
              🔔{unread > 0 && <span className="la-dot">{unread > 9 ? "9+" : unread}</span>}
            </Link>
            <button type="button" className="la-icon-btn" onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
              {theme === "dark" ? "☀️" : "🌙"}
            </button>
            <Link href="/listening/profile" className="la-icon-btn hidden lg:inline-grid" aria-label="Profile">👤</Link>
          </div>
        </div>
      </header>
      {open && (
        <nav id="la-drawer" className="la-drawer" aria-label="Menu">
          {[...MAIN, ...extra].map((m) => (
            <Link key={m.href} href={m.href} aria-current={isOn(path, m.href) ? "page" : undefined}>
              <span aria-hidden>{m.icon}</span>{m.label}
            </Link>
          ))}
        </nav>
      )}
      <nav className="la-tabs" aria-label="Quick navigation">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} aria-current={isOn(path, t.href) ? "page" : undefined}>
            <span aria-hidden>{t.icon}</span><span>{t.label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
