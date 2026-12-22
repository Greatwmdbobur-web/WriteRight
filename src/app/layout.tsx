import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Source_Sans_3 } from "next/font/google";
import Header from "@/components/Header";
import "./globals.css";

const sourceSans = Source_Sans_3({ subsets: ["latin", "latin-ext"], variable: "--font-source-sans", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("home");
  return { title: "Writing Academy", description: t("subtitle") };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslations("common");
  return (
    <html lang={locale} className={sourceSans.variable}>
      <body className="flex min-h-screen flex-col overflow-x-hidden font-sans">
        <NextIntlClientProvider>
          <Header />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
          <footer className="mt-8 border-t border-slate-200 bg-slate-50"><p className="mx-auto max-w-6xl px-4 py-6 text-sm text-slate-600">{t("disclaimer")}</p></footer>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
