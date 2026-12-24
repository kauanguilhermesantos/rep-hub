import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "@/app/globals.css";

const interFont = Inter({
  subsets: ["latin"],
});

export const metadata: Metadata = { title: "RepHub" };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className={interFont.className}>
        {children}
      </body>
    </html>
  );
}