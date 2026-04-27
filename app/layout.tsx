import type { Metadata } from "next";
import "./globals.css";
import { Instrument_Serif, DM_Sans } from "next/font/google";
import Sidebar from "@/components/layout/Sidebar";

const instrumentSerif = Instrument_Serif({
  weight: ['400'],
  style: ['normal', 'italic'],
  subsets: ['latin'],
  variable: '--font-instrument-serif',
  display: 'swap',
});

const dmSans = DM_Sans({
  weight: ['300', '400', '500'],
  subsets: ['latin'],
  variable: '--font-dm-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: "Iscension",
  description: "Infinite canvas for your blocks",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${instrumentSerif.variable} ${dmSans.variable}`}>
      <body className="font-sans">
        <Sidebar />
        {children}
      </body>
    </html>
  );
}
