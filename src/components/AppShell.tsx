"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

type TaskItem = { task: string; label: string; fresh: number };

function Item({ href, active, children, sub }: { href: string; active: boolean; children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`block rounded-md px-4 py-3 text-[16px] lg:py-2.5 no-underline transition ${active ? "bg-[#17191c] font-semibold text-white" : "text-slate-200 hover:bg-white/5 hover:text-white"}`}
    >
      {children}
      {sub}
    </Link>
  );
}

function Group({ title, icon, children, defaultOpen = true }: { title: string; icon: React.ReactNode; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-md bg-[#1f2226] px-4 py-3 text-left text-[17px] font-semibold text-white"
      >
        <span className="text-brand-300">{icon}</span>
        <span className="flex-1">{title}</span>
        <span className={`text-brand-300 transition ${open ? "" : "-rotate-90"}`} aria-hidden="true">▾</span>
      </button>
      {open && <div className="mt-1 space-y-0.5 pl-2">{children}</div>}
    </div>
  );
}

const ListIcon = <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>;
const BookIcon = <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z" /><path d="M8 7h7" /></svg>;
const GearIcon = <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" /></svg>;

export default function AppShell({ name, role, tasks, disclaimer, children }: {
  name: string; role: string; tasks: TaskItem[]; disclaimer: string; children: React.ReactNode;
}) {
  const t = useTranslations("nav");
  const tp = useTranslations("promo");
  const path = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path, sp]);
  const is = (href: string) => path === href || path.startsWith(href + "/");
  const learnTask = path === "/learn" ? sp.get("task") : null;

  const sidebar = (
    <nav aria-label={t("menu")} className="flex h-full flex-col overflow-y-auto bg-[#2b2f33] pb-6">
      <Link href="/settings" className="flex items-center justify-center gap-2 border-b border-white/10 px-4 py-5 text-[17px] text-white no-underline hover:bg-white/5">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
        <span className="truncate">{name}</span>
      </Link>
      <div className="px-3 pt-3">
        <Item href="/dashboard" active={is("/dashboard")}>{t("home")}</Item>
        <Link
          href="/listening"
          className="mt-2 flex items-center gap-3 rounded-lg px-4 py-3 text-[17px] font-bold no-underline shadow-sm transition hover:brightness-105"
          style={{ background: "#F2A541", color: "#142B4A" }}
        >
          <span className="text-2xl" aria-hidden="true">🎧</span>
          <span className="flex-1 leading-tight">{t("listening")}<span className="block text-sm font-normal">{tp("sideSub")}</span></span>
          <span className="rounded-full bg-[#142B4A] px-2 py-0.5 text-xs font-bold text-white">{tp("badge")}</span>
        </Link>
        <Group title={t("writingTasks")} icon={ListIcon}>
          {tasks.map((x) => (
            <Item
              key={x.task}
              href={`/write/t/${x.task}`}
              active={is(`/write/t/${x.task}`)}
              sub={x.fresh > 0 ? <span className="block text-sm font-normal text-brand-300">• {t("newTasks", { n: x.fresh })}</span> : null}
            >
              {x.label}
            </Item>
          ))}
          <Item href="/submissions" active={is("/submissions")}>{t("myWork")}</Item>
        </Group>
        <Group title={t("lessons")} icon={BookIcon}>
          <Item href="/learn" active={path === "/learn" && !learnTask}>{t("allLessons")}</Item>
          {tasks.map((x) => (
            <Item key={x.task} href={`/learn?task=${x.task}`} active={learnTask === x.task || false}>{x.label}</Item>
          ))}
        </Group>
        <Group title={t("account")} icon={GearIcon} defaultOpen={is("/teacher") || is("/admin") || is("/settings")}>
          <Item href="/dashboard#class" active={false}>{t("class")}</Item>
          {(role === "teacher" || role === "admin") && <Item href="/teacher" active={is("/teacher")}>{t("teacher")}</Item>}
          {role === "admin" && <Item href="/admin" active={is("/admin")}>{t("admin")}</Item>}
          <Item href="/settings" active={is("/settings")}>{t("settings")}</Item>
        </Group>
      </div>
    </nav>
  );

  return (
    <div className="flex flex-1">
      <aside className="sticky top-0 hidden h-[calc(100vh-73px)] w-72 shrink-0 lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <button type="button" className="absolute inset-0 bg-black/40" aria-label={t("close")} onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw]">{sidebar}</aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col bg-[#eaf1f1]">
        <div className="sticky top-0 z-30 border-b border-slate-200 bg-white px-2 lg:hidden">
          <button type="button" className="flex min-h-12 items-center gap-2 px-2 font-semibold text-ink" onClick={() => setOpen(true)} aria-expanded={open}>
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            {t("menu")}
          </button>
        </div>
        <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 break-words px-3 py-5 sm:px-4 sm:py-8 lg:px-10">{children}</main>
        <p className="px-4 pb-6 text-center text-xs text-slate-500 lg:px-10">{disclaimer}</p>
      </div>
    </div>
  );
}
