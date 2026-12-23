import Footer from "@/components/Footer";

export const metadata = { title: "Terms of use" };

export default function Terms() {
  return (
    <>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 text-slate-800">
        <h1 className="text-3xl font-bold">Terms of use / Foydalanish shartlari</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated: 23 December 2026</p>
        <ul className="mt-6 list-disc space-y-2 pl-6">
          <li>WriteRight is a free learning website for practising English writing and listening.</li>
          <li>Use your real name and keep your password private. Do not share your account.</li>
          <li>Write your own work. Do not post offensive, illegal or copied content, or other people&apos;s personal details.</li>
          <li>Scores and feedback on the site are for practice. They are not official IELTS, Cambridge or CEFR results.</li>
          <li>Listening lessons are original practice material. Some use synthetic (computer-made) voices, and this is marked on each lesson.</li>
          <li>Teachers and the administrator may remove content or accounts that break these rules.</li>
          <li>We may update these terms. The date at the top shows the latest version.</li>
        </ul>
        <p className="mt-6">Sayt bepul o&apos;quv maqsadida. O&apos;z ishingizni yozing, haqoratli yoki ko&apos;chirilgan matn joylamang, boshqalarning shaxsiy ma&apos;lumotlarini tarqatmang. Saytdagi ballar rasmiy natija emas. Ma&apos;lumotlaringiz <a className="underline" href="/privacy">maxfiylik siyosati</a> bo&apos;yicha saqlanadi.</p>
      </main>
      <Footer />
    </>
  );
}
