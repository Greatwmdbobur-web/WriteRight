import { requireRole } from "@/lib/auth";

export default async function TeachLayout({ children }: { children: React.ReactNode }) {
  await requireRole(["teacher", "admin"], "/listening/teach");
  return <>{children}</>;
}
