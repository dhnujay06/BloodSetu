import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/components/providers/app-provider";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { getCurrentSessionUser } from "@/lib/db";

export const metadata: Metadata = {
  title: "BloodSetu — Every Drop Connects a Life",
  description:
    "India-focused blood availability discovery and emergency voluntary donor connection platform.",
  manifest: "/manifest.json",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialUser = await getCurrentSessionUser();

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-[#F8FAFC] font-sans text-[#172033] dark:bg-slate-950 dark:text-slate-100">
        <AppProvider initialUser={initialUser}>
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <div className="flex-1">{children}</div>
            <Footer />
          </div>
        </AppProvider>
      </body>
    </html>
  );
}
