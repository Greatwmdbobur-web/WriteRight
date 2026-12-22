import { getTranslations } from "next-intl/server";
import { signInWithGoogle } from "./actions";

export default async function GoogleButton({ next }: { next?: string }) {
  const t = await getTranslations("common");
  return (
    <form action={signInWithGoogle}>
      <input type="hidden" name="next" value={next ?? "/dashboard"} />
      <button type="submit" className="btn-secondary w-full">{t("continueGoogle")}</button>
    </form>
  );
}
