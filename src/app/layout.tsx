import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Header } from "@/components/Header";

export const metadata: Metadata = {
  title: { default: "Dance Overlap", template: "%s | Dance Overlap" },
  description:
    "Share the partner dances you know, find dancers in your city who share your dances, and see where you overlap.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">
        <Header />
        <main className="mx-auto w-full max-w-4xl px-4 pb-24 pt-6 sm:px-6">{children}</main>
        <footer className="mx-auto max-w-4xl px-4 pb-10 text-xs text-stone-500 sm:px-6 text-center">
          Dance Overlap shares only your display name, city and dance styles. Your email and age range
          stay private.
        </footer>
      </body>
    </html>
  );
}
