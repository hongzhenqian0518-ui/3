import type { Metadata } from "next";
import { Navbar } from "@/components/layout/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "AssetShare",
  description: "公司素材共享库"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <Navbar />
        <main className="mx-auto min-h-[calc(100vh-56px)] w-full max-w-7xl px-4 py-6">
          {children}
        </main>
      </body>
    </html>
  );
}
