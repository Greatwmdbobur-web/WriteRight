import Footer from "@/components/Footer";

export const metadata = { title: "Privacy policy" };

/** Plain privacy policy, needed for "Continue with Google" and for students. */
export default function Privacy() {
  return (
    <>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 text-slate-800">
        <h1 className="text-3xl font-bold">Privacy policy / Maxfiylik siyosati</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated: 23 December 2026</p>

        <h2 className="mt-8 text-xl font-semibold">What we collect</h2>
        <p className="mt-2">WriteRight is a learning website for English writing and listening practice. When you create an account, we keep your name and email address. If you sign in with Google, Google shares only your name, email address and profile picture with us. We do not receive your Google password.</p>
        <p className="mt-2">While you study, we keep your work so that you and your teacher can see your progress: your essays and exercise answers, listening results, saved words, points and badges.</p>

        <h2 className="mt-8 text-xl font-semibold">How we use it</h2>
        <ul className="mt-2 list-disc space-y-1 pl-6">
          <li>to let you sign in and keep your work;</li>
          <li>to show your progress to you and, if you join a class, to your teacher;</li>
          <li>to run the site safely and fix problems.</li>
        </ul>
        <p className="mt-2">We do not sell your data, we do not show advertising, and we do not share your data with anyone except the services that run the site.</p>

        <h2 className="mt-8 text-xl font-semibold">Where it is stored</h2>
        <p className="mt-2">Accounts and learning data are stored with Supabase (servers in the European Union). The website is hosted by Vercel. Both act only on our behalf.</p>

        <h2 className="mt-8 text-xl font-semibold">Your choices</h2>
        <p className="mt-2">You can change your name in your account settings. To delete your account and all your work, ask your teacher or the site administrator, and it will be removed.</p>

        <h2 className="mt-8 text-xl font-semibold">O&apos;zbekcha qisqacha</h2>
        <p className="mt-2">Sayt faqat ismingiz, emailingiz va o&apos;qishdagi natijalaringizni saqlaydi. Ular faqat sizga va o&apos;qituvchingizga ko&apos;rinadi. Ma&apos;lumotlaringiz sotilmaydi va reklama uchun ishlatilmaydi. Hisobingizni o&apos;chirish uchun o&apos;qituvchingizga yoki sayt administratoriga murojaat qiling.</p>
      </main>
      <Footer />
    </>
  );
}
