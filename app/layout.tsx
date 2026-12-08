import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PitStop — Car Rental",
  description: "Simple car rental app powered by Next.js and Supabase",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
