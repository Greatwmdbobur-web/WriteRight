"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const path = usePathname();
  const active = path === href || path.startsWith(href + "/");
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`border-b-[3px] pb-1 pt-1 no-underline transition ${active ? "border-brand-500 text-ink" : "border-transparent text-slate-600 hover:border-brand-200 hover:text-ink"}`}
    >
      {children}
    </Link>
  );
}
