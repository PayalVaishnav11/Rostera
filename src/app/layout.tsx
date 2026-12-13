
import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { IBM_Plex_Mono, Geist } from "next/font/google";

import "./globals.css";

import { cn } from "@/lib/utils";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const mono = IBM_Plex_Mono({
  variable: "--font-mono",
  weight: ["400", "500"],
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Rostera | Smart Roster Management",
    template: "%s | Rostera",
  },
  description:
    "Coverage-first roster management across brands, processes, and pods.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn("h-full", geist.variable, mono.variable)}
    >
      <body className="min-h-full bg-[#f3efe7] font-sans text-stone-900 antialiased">
        <ClerkProvider>
          <TooltipProvider>
            {children}
          </TooltipProvider>

          <Toaster
            position="top-right"
            richColors
            closeButton
          />
        </ClerkProvider>
      </body>
    </html>
  );
}
