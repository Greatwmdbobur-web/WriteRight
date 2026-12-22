import { getTranslations } from "next-intl/server";

export type InviteRow = { id: string; email: string | null; code: string; role: string; note: string | null; expires_at: string; used_at: string | null };

export default async function InviteTable({ rows }: { rows: InviteRow[] }) {
  const t = await getTranslations("admin");
  if (!rows.length) return <p className="text-sm text-slate-500">{t("none")}</p>;
  const now = Date.now();
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-slate-500">
          <tr><th className="py-2">{t("code")}</th><th>{t("emailOptional")}</th><th>{t("role")}</th><th>{t("status")}</th><th>{t("expires")}</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const status = r.used_at ? t("used") : new Date(r.expires_at).getTime() < now ? t("expired") : t("open");
            return (
              <tr key={r.id} className="border-t border-slate-100">
                <td className="py-2 font-mono">{r.code}</td>
                <td>{r.email ?? "—"}</td>
                <td>{r.role}</td>
                <td>{status}</td>
                <td>{new Date(r.expires_at).toISOString().slice(0, 10)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
