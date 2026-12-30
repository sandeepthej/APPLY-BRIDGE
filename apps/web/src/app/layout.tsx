import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "APPLY BRIDGE — Your Career. Our Responsibility.",
  description:
    "Managed job application service for busy professionals. Dedicated executives, genuine submission proof, and transparent interview tracking.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white font-sans text-[#111827]">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
